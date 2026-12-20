/* キャラクターへの近接・長押し・ドラッグを表示だけに反映する。業務フォームのイベントは変更しない。 */
'use strict';
(() => {
	const root = document.querySelector('.platform-robo');
	const handle = document.getElementById('robo-agent-toggle');
	const host = document.getElementById('platform-robo-character');
	const panel = document.getElementById('robo-agent');
	if (!root || !handle || !host) return;
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	const gesture = (state) =>
		document.dispatchEvent(new CustomEvent('workhub:robo-gesture', { detail: { state } }));
	let facing = -1;
	let previousDistance = Infinity;
	let cooldown = 0;
	let active = null;
	let landingTimer;
	let dashFrame;
	let blockedUntil = 0;
	let reactionTimer;
	let idleTimer;
	let gazeFrame;
	let latestPointer;
	let lastActivity = Date.now();
	let restReason = '';
	let escapeCount = 0;
	let celebrated = false;
	let petCooldown = 0;
	let strokes = { x: null, direction: 0, turns: 0, distance: 0, time: 0 };
	const effects = document.createElement('div');
	effects.className = 'robo-effects';
	effects.setAttribute('aria-hidden', 'true');
	document.body.append(effects);
	root.dataset.facing = 'left';
	root.dataset.interaction = 'idle';

	/** 業務入力中・非表示タブ・OSの動作抑制中は、自動のしぐさを開始しない。 */
	function canAnimate() {
		return (
			root.dataset.workmode !== 'true' &&
			host.dataset.playing === 'true' &&
			!reduced.matches &&
			!document.hidden
		);
	}
	/** 座標は表示領域内の数値だけに制限し、ドラッグや画面回転でキャラクターが見失われないようにする。 */
	function bounded(x, y) {
		const box = root.getBoundingClientRect();
		// 固定メニューやヘッダーの背後に入り、再びつかめなくなることを防ぐ。
		const workspace = document.querySelector('.workspace')?.getBoundingClientRect();
		const topbar = document.querySelector('.topbar')?.getBoundingClientRect();
		const maxX = Math.max(8, innerWidth - box.width - 8);
		const maxY = Math.max(8, innerHeight - box.height - 8);
		const minX = Math.min(maxX, Math.max(8, (workspace?.left || 0) + 8));
		const minY = Math.min(maxY, Math.max(8, (topbar?.bottom || 0) + 8));
		return {
			x: Math.max(minX, Math.min(maxX, x)),
			y: Math.max(minY, Math.min(maxY, y)),
		};
	}
	function place(x, y) {
		const point = bounded(x, y);
		Object.assign(root.style, {
			left: `${point.x}px`,
			top: `${point.y}px`,
			right: 'auto',
			bottom: 'auto',
		});
		return point;
	}
	/** 移動の途中でつかむ場合も、現在位置へ確定して古い移動タイマーを残さない。 */
	function stopDash() {
		cancelAnimationFrame(dashFrame);
		const box = root.getBoundingClientRect();
		root.dataset.interaction = 'idle';
		place(box.left, box.top);
	}

	// 自律動作は同じ座標制御を使用する。フォーム値やクリックには一切介入しない。
	let roam = null, roamTimer = 0, roamFrame = 0, nextRoam = performance.now() + 3200;
	let lastUserAction = performance.now(), suspended = false;
	const autoStates = ['idle', 'walking', 'looking-around', 'jumping', 'stretching'];
	const obstacleSelector = 'a[href],button,input,textarea,select,[contenteditable=true],'
		+ '[role=button],[role=link],[role=menuitem],.app-card,.work-task,table,dialog[open],'
		+ '#toast:not([hidden]),#robo-tour:not([hidden]),.robo-guide-target,.alert,#workhub-cat:not([hidden])';
	function obstacles() {
		return [...document.querySelectorAll(obstacleSelector)].filter(n => {
			if (root.contains(n) || n.closest('[hidden]')) return false;
			return n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
		}).map(n => n.getBoundingClientRect()).filter(b => b.width && b.height &&
			b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight);
	}
	function overlap(x, y, w, h, b, pad = 8) {
		return Math.max(0, Math.min(x + w, b.right + pad) - Math.max(x, b.left - pad)) *
			Math.max(0, Math.min(y + h, b.bottom + pad) - Math.max(y, b.top - pad));
	}
	function allowed(x, y, from, boxes, lift = 0) {
		if (lift && y - lift < bounded(x, -10000).y) return false;
		return boxes.every(b => {
			const before = overlap(from.left, from.top, from.width, from.height, b);
			const after = overlap(x, y - lift, from.width, from.height + lift, b);
			// 初期位置が重なっていた場合だけ、重なりを増やさず抜け出すことを許す。
			return after === 0 || (!lift && before > 0 && after <= before + 0.01);
		});
	}
	function routeClear(from, to, boxes, requireClearEnd = true) {
		const distance = Math.hypot(to.x - from.left, to.y - from.top);
		const steps = Math.max(1, Math.ceil(distance / 8));
		let previous = from;
		for (let i = 1; i <= steps; i++) {
			const x = from.left + (to.x - from.left) * i / steps;
			const y = from.top + (to.y - from.top) * i / steps;
			if (!allowed(x, y, previous, boxes)) return false;
			previous = { left: x, top: y, width: from.width, height: from.height };
		}
		return !requireClearEnd || !boxes.some(b => overlap(to.x, to.y, from.width, from.height, b));
	}
	function destination(from, boxes, dash = false) {
		const angles = dash ? [0, -Math.PI / 4, Math.PI / 4, Math.PI, -Math.PI / 2, Math.PI / 2]
			: [0, -Math.PI / 4, Math.PI / 4, -Math.PI / 2, Math.PI / 2, Math.PI, 3 * Math.PI / 4, -3 * Math.PI / 4];
		const options = [];
		for (const angle of angles) for (const length of (dash ? [190, 110, 65] : [160, 105, 55])) {
			const to = bounded(from.left + facing * Math.cos(angle) * length, from.top + Math.sin(angle) * length);
			const distance = Math.hypot(to.x - from.left, to.y - from.top);
			if (distance < 30 || !routeClear(from, to, boxes)) continue;
			if (latestPointer && overlap(to.x, to.y, from.width, from.height,
				{left: latestPointer.x-45, right: latestPointer.x+45, top: latestPointer.y-45, bottom: latestPointer.y+45}, 0)) continue;
			options.push(to);
		}
		return dash ? options[0] : options[Math.floor(Math.random() * options.length)];
	}
	function face(dx) {
		facing = root.dataset.facing === 'right' ? 1 : -1;
		if (Math.abs(dx) > 2) facing = dx < 0 ? -1 : 1;
		root.dataset.facing = facing < 0 ? 'left' : 'right';
	}
	function stopRoam(delay = 2500) {
		cancelAnimationFrame(roamFrame);
		roamFrame = 0;
		if (roam) {
			roam = null;
			delete root.dataset.roaming;
			gesture('');
		}
		nextRoam = performance.now() + delay;
	}
	function canRoam() {
		return root.dataset.catPair !== 'true' && !suspended && root.dataset.roboReady === 'true' && canAnimate() && !active &&
			!panel?.open && !document.querySelector('dialog[open],.menu-open') &&
			root.dataset.interaction === 'idle' && autoStates.includes(host.dataset.state) &&
			!handle.matches(':focus-visible') && performance.now() >= cooldown &&
			performance.now() - lastUserAction > 1500;
	}
	function pointerNear(box) {
		return latestPointer && latestPointer.x > box.left - 45 && latestPointer.x < box.right + 45 &&
			latestPointer.y > box.top - 45 && latestPointer.y < box.bottom + 45;
	}
	function roamTick(now) {
		roamFrame = 0;
		if (!roam) return;
		const from = root.getBoundingClientRect();
		if (!canRoam() || pointerNear(from) || Date.now() - lastActivity >= 45000) return stopRoam();
		if (roam.kind !== 'walking') {
			if (now >= roam.end || !allowed(from.left, from.top, from, obstacles(), roam.kind === 'jumping' ? 23 : roam.kind === 'stretching' ? 8 : 0)) return stopRoam();
		} else {
			// 実時間で一定速度。スクロール・動的DOM変更で障害物が変化しても毎フレーム再確認。
			const dx = roam.to.x - from.left, dy = roam.to.y - from.top;
			const distance = Math.hypot(dx, dy);
			if (distance < 1) return stopRoam(1800 + Math.random() * 2200);
			const step = Math.min(distance, 38 * Math.min(50, now - roam.last) / 1000);
			const x = from.left + dx / distance * step, y = from.top + dy / distance * step;
			const point = bounded(x, y);
			if (Math.abs(point.x-x) > .5 || Math.abs(point.y-y) > .5 || !allowed(x, y, from, obstacles())) return stopRoam();
			place(x, y);
			roam.last = now;
		}
		roamFrame = requestAnimationFrame(roamTick);
	}
	function beginRoam() {
		clearInterval(roamTimer);
		roamTimer = setInterval(() => {
			const now = performance.now();
			if (roam || now < nextRoam || !canRoam() || Date.now() - lastActivity >= 45000) return;
			const from = root.getBoundingClientRect();
			if (pointerNear(from)) return;
			const boxes = obstacles(), to = destination(from, boxes);
			const choice = Math.random();
			let kind = 'walking';
			if (choice < .16 && allowed(from.left, from.top, from, boxes, 23)) kind = 'jumping';
			else if (choice < .30 || !to) kind = 'looking-around';
			else if (choice < .42 && allowed(from.left, from.top, from, boxes, 8)) kind = 'stretching';
			if (kind === 'walking') face(to.x - from.left);
			else if (kind === 'looking-around' && !to) face(-facing * 10);
			roam = { kind, to, last: now, end: now + (kind === 'jumping' ? 900 : 1500) };
			root.dataset.roaming = kind;
			gesture(kind);
			roamFrame = requestAnimationFrame(roamTick);
		}, 250);
	}
	beginRoam();
	for (const type of ['pointerdown', 'keydown', 'wheel', 'focusin']) document.addEventListener(type, () => {
		lastUserAction = performance.now();
		stopRoam();
	}, { passive: true, capture: true });
	window.addEventListener('scroll', () => stopRoam(), { passive: true, capture: true });
	document.addEventListener('workhub:robo-state', () => stopRoam());
	document.addEventListener('workhub:robo-pair-start', () => stopRoam());
	document.addEventListener('workhub:robo-motion', () => resetInteraction());
	window.addEventListener('focus', () => { suspended = false; nextRoam = performance.now() + 2500; });
	window.addEventListener('blur', () => { suspended = true; stopRoam(); });
	window.addEventListener('pagehide', () => { suspended = true; stopRoam(); clearInterval(roamTimer); });
	window.addEventListener('pageshow', () => { suspended = false; beginRoam(); });

	function clearEffects() {
		effects.replaceChildren();
	}
	function idle() {
		root.dataset.interaction = 'idle';
		restReason = '';
		gesture('');
	}
	/** 一時的な反応は一つだけにし、押す・離す・画面移動で古い反応が再発しないようにする。 */
	function react(state, duration, next = idle) {
		stopRoam();
		clearTimeout(reactionTimer);
		root.dataset.interaction = state;
		gesture(state);
		reactionTimer = setTimeout(() => {
			if (!active) next();
		}, duration);
	}
	function rest(reason, duration = 0) {
		stopRoam();
		clearTimeout(reactionTimer);
		restReason = reason;
		root.dataset.interaction = 'resting';
		gesture('resting');
		if (duration) reactionTimer = setTimeout(idle, duration);
	}
	function wake() {
		if (!['sleeping', 'resting', 'yawning'].includes(root.dataset.interaction)) return;
		lastActivity = Date.now();
		cooldown = performance.now() + 1200;
		react('waking', 800);
	}
	/** 操作時刻を更新する。単なる遠方のマウス移動では居眠りから無理に起こさない。 */
	function noteActivity(event) {
		lastActivity = Date.now();
		if (event.type !== 'pointermove') wake();
	}
	function atEdge() {
		const box = root.getBoundingClientRect();
		return (
			Math.abs(box.left - bounded(-10000, box.top).x) < 18 ||
			Math.abs(box.left - bounded(10000, box.top).x) < 18
		);
	}
	function afterEscape() {
		if (atEdge()) rest('edge', 4000);
		else idle();
	}
	function trip() {
		stopDash();
		react('tripping', 650, () => react('shy', 1100, afterEscape));
	}
	/** ハート・紙吹雪は小さな表示図形だけを使い、入力イベントも個人情報も扱わない。 */
	function particle(type, x, y, index) {
		const node = document.createElement('i');
		node.className = `robo-${type}`;
		node.style.left = `${x}px`;
		node.style.top = `${y}px`;
		node.style.setProperty('--particle-x', `${(index % 2 ? 1 : -1) * (18 + index * 7)}px`);
		node.style.animationDelay = `${index * 25}ms`;
		if (type === 'heart') node.textContent = '♥';
		else node.style.background = ['#1688d3', '#f1b736', '#d56d92', '#4dbac7'][index % 4];
		effects.append(node);
		node.addEventListener('animationend', () => node.remove(), { once: true });
		setTimeout(() => node.remove(), 1800);
	}
	function pet() {
		petCooldown = performance.now() + 3000;
		react('petting', 1600);
		if (canAnimate()) {
			const box = root.getBoundingClientRect();
			for (let i = 0; i < 3; i++)
				particle('heart', box.left + box.width * 0.5, box.top + box.height * 0.3, i);
		}
	}
	/** 頭の上を往復した動きだけを「なでる」と判定し、通常の接近と区別する。 */
	function tryPet(event, box) {
		const x = (event.clientX - box.left) / box.width,
			y = (event.clientY - box.top) / box.height;
		if (x < 0.25 || x > 0.79 || y < 0.12 || y > 0.42) {
			strokes.x = null;
			return false;
		}
		// 頭の上をなでている間は、背後接近判定より優先して反応する。
		if (!['idle', 'resting'].includes(root.dataset.interaction)) return true;
		const now = Date.now();
		if (!strokes.x || now - strokes.time > 700)
			strokes = { x: event.clientX, direction: 0, turns: 0, distance: 0, time: now };
		const delta = event.clientX - strokes.x;
		if (Math.abs(delta) > 4) {
			const direction = Math.sign(delta);
			if (strokes.direction && strokes.direction !== direction) strokes.turns++;
			strokes.direction = direction;
			strokes.distance += Math.abs(delta);
			strokes.x = event.clientX;
			strokes.time = now;
		}
		if (
			strokes.turns >= 2 &&
			strokes.distance > box.width * 0.7 &&
			performance.now() > petCooldown
		) {
			strokes = { x: null, direction: 0, turns: 0, distance: 0, time: 0 };
			pet();
		}
		return true;
	}
	/** 1ページにつき一度だけ保存完了を祝う。実際の完了判定はサーバーの通知を使う。 */
	function celebrate() {
		if (celebrated || active) return;
		celebrated = true;
		react('celebrating', 1800);
		if (canAnimate()) {
			const box = root.getBoundingClientRect();
			for (let i = 0; i < 16; i++)
				particle('confetti', box.left + box.width * 0.5, box.top + box.height * 0.4, i);
		}
	}
	document.addEventListener('workhub:robo-celebrate', celebrate);
	/** 操作がない時間に応じて休憩・居眠りへ移る。案内表示中や入力中は動作を控える。 */
	function beginIdle() {
		clearInterval(idleTimer);
		idleTimer = setInterval(() => {
			if (root.dataset.roboReady !== 'true') return;
			const saved = document.querySelector('[data-operation-notice]');
			if (!celebrated && saved && /保存しました|登録しました/.test(saved.textContent)) celebrate();
			if (root.dataset.catPair === 'true' || !canAnimate() || active || panel?.open) return;
			const phase = root.dataset.interaction;
			const quiet = Date.now() - lastActivity;
			if (quiet >= 75000 && (phase === 'idle' || (phase === 'resting' && restReason === 'idle'))) {
				stopRoam();
				clearTimeout(reactionTimer);
				root.dataset.interaction = 'sleeping';
				gesture('sleeping');
			} else if (quiet >= 45000 && phase === 'idle') react('yawning', 1800, () => rest('idle'));
		}, 1000);
	}
	beginIdle();
	for (const type of ['pointerdown', 'keydown', 'wheel'])
		document.addEventListener(type, noteActivity, { passive: true });
	/** 煙は固定座標の小さなCSS図形。クリックを受け取らず、単発表示の終了後に削除する。 */
	function smoke(from, destination) {
		if (!canAnimate()) return;
		while (effects.children.length > 6) effects.firstElementChild.remove();
		for (let i = 0; i < 5; i++) {
			const puff = document.createElement('i');
			puff.className = 'robo-smoke';
			puff.style.left = `${from.left + from.width * 0.5 + ((destination.x - from.left) * i) / 7}px`;
			puff.style.top = `${from.bottom - 28 - i * 3}px`;
			puff.style.setProperty('--smoke-drift', `${-facing * (20 + i * 7)}px`);
			puff.style.animationDelay = `${i * 45}ms`;
			effects.append(puff);
			puff.addEventListener('animationend', () => puff.remove(), { once: true });
			// OS設定が途中で変わりanimationendが発火しなくても、図形を残さない。
			setTimeout(() => puff.remove(), 1100);
		}
	}
	function flee() {
		stopDash();
		stopRoam();
		const from = root.getBoundingClientRect();
		const target = destination(from, obstacles(), true);
		if (!target) { face(-facing * 10); react('looking-around', 1400); cooldown = performance.now() + 1800; return; }
		face(target.x - from.left);
		cooldown = performance.now() + 1800;
		previousDistance = Infinity;
		gesture('fleeing');
		const stumble = ++escapeCount % 4 === 0;
		// ダッシュも毎フレーム進路を検査する。
		root.dataset.interaction = 'escaping';
		smoke(from, target);
		const started = performance.now();
		const duration = stumble ? 430 : 650;
		const advance = now => {
			if (active || !canAnimate() || panel?.open || document.querySelector('dialog[open],.menu-open')) {
				stopDash(); idle(); return;
			}
			const t = Math.min(1, (now - started) / duration);
			const progress = 1 - Math.pow(1 - t, 2);
			const box = root.getBoundingClientRect();
			const x = from.left + (target.x - from.left) * progress;
			const y = from.top + (target.y - from.top) * progress;
			if (!routeClear(box, { x, y }, obstacles(), false)) { stopDash(); idle(); return; }
			place(x, y);
			if (t < 1) dashFrame = requestAnimationFrame(advance);
			else if (stumble) trip();
			else afterEscape();
		};
		dashFrame = requestAnimationFrame(advance);
	}
	/** 長押し・一定距離の移動で「つかむ」に移行する。短いクリックは案内を開く操作として残す。 */
	function grab() {
		if (!active || active.held) return;
		clearTimeout(active.timer);
		active.held = true;
		root.dataset.interaction = 'grabbed';
		root.dataset.grip = active.grip;
		gesture(active.grip === 'head' ? 'grabbed-head' : 'grabbed-body');
	}
	handle.addEventListener('pointerdown', (event) => {
		if (!event.isPrimary || event.button !== 0 || active) return;
		stopDash();
		clearTimeout(landingTimer);
		clearTimeout(reactionTimer);
		restReason = '';
		gesture('');
		const box = root.getBoundingClientRect();
		active = {
			id: event.pointerId,
			x: event.clientX,
			y: event.clientY,
			offsetX: event.clientX - box.left,
			offsetY: event.clientY - box.top,
			held: false,
			grip: (event.clientY - box.top) / box.height < 0.62 ? 'head' : 'body',
		};
		active.timer = setTimeout(grab, 330);
		// 要素の外へドラッグしても離した操作を確実に受け取り、つかんだままの状態を残さない。
		try {
			handle.setPointerCapture(event.pointerId);
		} catch (_) {}
	});

	document.addEventListener(
		'pointermove',
		(event) => {
			noteActivity(event);
			latestPointer = { x: event.clientX, y: event.clientY };
			if (roam && pointerNear(root.getBoundingClientRect())) stopRoam();
			if (!gazeFrame)
				gazeFrame = requestAnimationFrame(() => {
					gazeFrame = 0;
					if (!canAnimate() || active || ['sleeping', 'yawning'].includes(root.dataset.interaction))
						return;
					const b = root.getBoundingClientRect();
					document.dispatchEvent(
						new CustomEvent('workhub:robo-look', {
							detail: {
								x: (latestPointer.x - b.left - b.width / 2) / 200,
								y: (latestPointer.y - b.top - b.height * 0.4) / 150,
							},
						}),
					);
				});
			if (active && event.pointerId === active.id) {
				if (!active.held && Math.hypot(event.clientX - active.x, event.clientY - active.y) > 8)
					grab();
				if (active.held) place(event.clientX - active.offsetX, event.clientY - active.offsetY);
				return;
			}
			if (
				root.dataset.catPair === 'true' ||
				event.pointerType !== 'mouse' ||
				event.buttons ||
				active ||
				panel?.open ||
				root.dataset.roboReady !== 'true' ||
				!canAnimate() ||
				performance.now() < cooldown
			)
				return;
			const box = root.getBoundingClientRect();
			const dx = event.clientX - (box.left + box.width / 2);
			const dy = event.clientY - (box.top + box.height / 2);
			const distance = Math.hypot(dx, dy);
			if (distance < 150 && ['sleeping', 'resting', 'yawning'].includes(root.dataset.interaction)) {
				wake();
				return;
			}
			if (tryPet(event, box)) return;
			if (root.dataset.interaction !== 'idle') return;
			const approaching = previousDistance > distance + 2;
			previousDistance = distance;
			// 直近の移動方向の反対側を背後とする。初期状態は左向きなので、右側からの接近に反応する。
			facing = root.dataset.facing === 'right' ? 1 : -1;
			if (dx * facing < -12 && Math.abs(dy) < 95 && distance < 120 && approaching) flee();
		},
		{ passive: true },
	);

	/** 長押し解除と短いクリックを分け、ドラッグ後に案内が誤って開くことを防ぐ。 */
	function release(event, cancelled = false) {
		if (!active || (event && event.pointerId !== active.id)) return;
		const held = active.held;
		const id = active.id;
		clearTimeout(active.timer);
		active = null;
		try {
			if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
		} catch (_) {}
		root.dataset.interaction = 'idle';
		cooldown = performance.now() + 1400;
		previousDistance = Infinity;
		if (held) {
			// 長押し終了直後のclickで相談パネルが意図せず開くことを防ぐ。
			blockedUntil = performance.now() + 700;
			gesture(cancelled ? '' : 'landing');
			clearTimeout(landingTimer);
			if (!cancelled) landingTimer = setTimeout(afterEscape, 700);
		} else gesture('');
	}
	document.addEventListener('pointerup', (event) => release(event));
	document.addEventListener('pointercancel', (event) => release(event, true));
	handle.addEventListener('lostpointercapture', (event) => {
		if (active?.id === event.pointerId) release(event, true);
	});
	handle.addEventListener(
		'click',
		(event) => {
			if (event.detail > 0 && performance.now() < blockedUntil) {
				event.preventDefault();
				event.stopImmediatePropagation();
			}
		},
		true,
	);
	handle.addEventListener('dragstart', (event) => event.preventDefault());
	handle.addEventListener('contextmenu', (event) => event.preventDefault());
	/** 画面移動・サイズ変更・動作停止に備え、つかみ・移動・一時演出をまとめて解放する。 */
	function resetInteraction() {
		stopRoam();
		release(null, true);
		stopDash();
		clearTimeout(landingTimer);
		clearTimeout(reactionTimer);
		cancelAnimationFrame(gazeFrame);
		gazeFrame = 0;
		document.dispatchEvent(new CustomEvent('workhub:robo-look', { detail: { x: 0, y: 0 } }));
		clearEffects();
		gesture('');
		previousDistance = Infinity;
		restReason = '';
		lastActivity = Date.now();
	}
	document.addEventListener('workhub:robo-workmode', (event) => {
		if (event.detail?.busy) resetInteraction();
	});
	window.addEventListener('resize', resetInteraction);
	window.addEventListener('blur', resetInteraction);
	window.addEventListener('pagehide', resetInteraction);
	window.addEventListener('pagehide', () => clearInterval(idleTimer));
	window.addEventListener('pageshow', beginIdle);
	document.addEventListener('visibilitychange', () => {
		if (document.hidden) resetInteraction();
	});
	reduced.addEventListener('change', resetInteraction);
})();
