/* カクイチクンの実務補助。入力中の静止・操作対象からの退避・画面案内・問い合わせ情報を表示層で管理する。 */
'use strict';
(() => {
	const root = document.querySelector('.platform-robo');
	if (!root) return;
	const context = document.body.dataset.context;
	const agent = document.getElementById('robo-agent');
	let guided = false,
		lastMove = 0,
		focusTimer;
	const editable =
		'input:not([type=hidden]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=true]';
	const intersects = (a, b) =>
		a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
	/** 問い合わせへは画面パスとHTTPコードだけを渡す。URLの検索条件・入力値・PINを収集しない。 */
	function inquiryUrl(appId = '') {
		const query = new URLSearchParams({ capture: '1', source: location.pathname });
		const id = appId || document.body.dataset.currentAppId;
		if (/^\d+$/.test(id || '')) query.set('app_id', id);
		if (/^[45]\d\d$/.test(document.body.dataset.errorCode || ''))
			query.set('code', document.body.dataset.errorCode);
		return context + '/inquiry?' + query;
	}
	// 動的に追加された会話内のリンクも、本人がクリックした時点で安全な画面情報へ置き換える。
	document.addEventListener(
		'click',
		(event) => {
			const anchor = event.target.closest('a[href]');
			if (!anchor || location.pathname === context + '/inquiry') return;
			const url = new URL(anchor.href, location.href);
			if (
				url.origin === location.origin &&
				url.pathname === context + '/inquiry' &&
				!url.searchParams.has('download') &&
				!url.searchParams.has('view')
			) {
				const destination = new URL(
					inquiryUrl(url.searchParams.get('app_id') || ''),
					location.origin,
				);
				if (url.searchParams.get('report') === 'bug') destination.searchParams.set('report', 'bug');
				anchor.href = destination.href;
			}
		},
		true,
	);
	/** 入力中は自動動作だけを止める。長押し移動・案内の開閉は引き続き利用できる。 */
	function reflectWork() {
		const focused = document.activeElement;
		const busy = guided || Boolean(focused?.matches(editable) && !root.contains(focused));
		if (root.dataset.workmode === String(busy)) return;
		root.dataset.workmode = String(busy);
		document.dispatchEvent(new CustomEvent('workhub:robo-workmode', { detail: { busy } }));
		if (busy && focused instanceof Element) retreat(focused);
	}
	/** 操作対象と重なる場合だけ空いている画面角へ移す。無意味に動き続けないよう間隔を制限する。 */
	function retreat(target) {
		if (
			agent?.open ||
			root.dataset.interaction === 'grabbed' ||
			performance.now() - lastMove < 1000 ||
			root.contains(target)
		)
			return;
		const box = root.getBoundingClientRect(),
			obstacle = target.getBoundingClientRect();
		if (!intersects(box, obstacle)) return;
		const workspace = document.querySelector('.workspace')?.getBoundingClientRect();
		const topbar = document.querySelector('.topbar')?.getBoundingClientRect();
		const right = Math.max(8, innerWidth - box.width - 8),
			bottom = Math.max(8, innerHeight - box.height - 8);
		const left = Math.min(right, Math.max(8, (workspace?.left || 0) + 8)),
			top = Math.min(bottom, Math.max(8, (topbar?.bottom || 0) + 8));
		const spots = [
			[left, bottom],
			[right, bottom],
			[left, top],
			[right, top],
		];
		const distance = ([x, y]) =>
			Math.hypot(
				x + box.width / 2 - (obstacle.left + obstacle.width / 2),
				y + box.height / 2 - (obstacle.top + obstacle.height / 2),
			);
		spots.sort((a, b) => distance(b) - distance(a));
		lastMove = performance.now();
		Object.assign(root.style, {
			left: spots[0][0] + 'px',
			top: spots[0][1] + 'px',
			right: 'auto',
			bottom: 'auto',
		});
	}
	document.addEventListener('focusin', reflectWork);
	document.addEventListener('focusout', () => {
		clearTimeout(focusTimer);
		focusTimer = setTimeout(reflectWork, 100);
	});
	document.addEventListener(
		'pointermove',
		(event) => {
			if (event.buttons || guided || agent?.open || root.dataset.interaction === 'escaping') return;
			// キャラクターに隠れたボタンもelementsFromPointで見つけ、実際のクリックより前に退避する。
			const target = document
				.elementsFromPoint(event.clientX, event.clientY)
				.map((n) => n.closest('button,a,input,textarea,select'))
				.find((n) => n && !root.contains(n) && !n.closest('#robo-tour'));
			if (target) retreat(target);
		},
		{ passive: true },
	);
	const check = document.getElementById('check-app-connection');
	check?.addEventListener('click', async () => {
		const form = check.form,
			output = document.getElementById('connection-check-result');
		check.disabled = true;
		output.textContent = '接続を確認しています…';
		const body = new URLSearchParams();
		for (const key of ['csrf', 'launch_url', 'launch_url_tomcat'])
			body.set(key, form.elements.namedItem(key).value);
		try {
			const response = await fetch(context + '/admin/connection-check', {
				method: 'POST',
				body,
				credentials: 'same-origin',
				cache: 'no-store',
			});
			const data = await response.json();
			output.textContent = data.message || '結果を取得できませんでした。';
		} catch (_) {
			output.textContent =
				'接続確認を完了できませんでした。ログイン状態とネットワークを確認してください。';
		} finally {
			check.disabled = false;
		}
	});
	// ------------------------------------------------------------
	// 処理概要：対象箇所を強調して手順を表示する
	// 目的　　：本人が操作を確認しながら進められるようにし、代理のクリックや登録を行わない
	// ------------------------------------------------------------
	const tours = {
		favorites: [
			[
				'.app-card .favorite, .detail-hero .favorite',
				'星ボタンでお気に入りを登録・解除します。ご本人で押して確認してください。',
			],
			[
				'a[href="' + context + '/favorites"]',
				'登録したアプリは「お気に入り」から開けます。保存先はこのブラウザーです。',
			],
		],
		search: [
			[
				'#search-form input[name=q]',
				'日本語題名・英語名・説明・カテゴリに含まれる言葉を入力します。',
			],
			[
				'#search-form button[type=submit],#search-form button',
				'検索を押すと条件に合う公開アプリを表示します。',
			],
		],
		inquiry: [
			[
				'a[href="' + context + '/inquiry"]',
				'「お問い合わせ」へ進み、対象アプリと種別・氏名・所属を入力します。',
			],
			[
				'a[href="' + context + '/guide"]',
				'詳しい入力手順と添付方法は「使い方」で確認できます。メールの最後の送信は本人が行います。',
			],
		],
	};
	const tour = document.createElement('section');
	tour.id = 'robo-tour';
	tour.hidden = true;
	tour.setAttribute('role', 'region');
	tour.setAttribute('aria-label', 'カクイチクンの操作案内');
	const title = document.createElement('strong'),
		text = document.createElement('p'),
		buttons = document.createElement('div');
	const previous = document.createElement('button'),
		next = document.createElement('button'),
		stop = document.createElement('button');
	for (const [button, label] of [
		[previous, '戻る'],
		[next, '次へ'],
		[stop, '終了'],
	]) {
		button.type = 'button';
		button.textContent = label;
		buttons.append(button);
	}
	tour.append(title, text, buttons);
	document.body.append(tour);
	let steps = [],
		index = 0,
		target = null,
		returnFocus = null;
	/** 強調対象の位置へ説明を寄せ、スクロールや画面回転でも操作ボタンを見える位置へ収める。 */
	function placeTour() {
		if (!guided || !target) return;
		const b = target.getBoundingClientRect(),
			h = tour.offsetHeight,
			w = Math.min(350, innerWidth - 24);
		const y = b.bottom + 12 + h < innerHeight - 12 ? b.bottom + 12 : Math.max(12, b.top - h - 12);
		Object.assign(tour.style, {
			width: w + 'px',
			left: Math.max(12, Math.min(innerWidth - w - 12, b.left)) + 'px',
			top: y + 'px',
		});
	}
	/** 案内の強調とお仕事モードを解除し、開始前のフォーカスへ戻す。 */
	function endTour() {
		guided = false;
		target?.classList.remove('robo-guide-target');
		target = null;
		tour.hidden = true;
		reflectWork();
		returnFocus?.focus({ preventScroll: true });
	}
	/** 閉じたサイドメニューなど画面外の要素を案内対象から除外する。 */
	function visibleTarget(selector) {
		return [...document.querySelectorAll(selector)].find((n) => {
			const b = n.getBoundingClientRect();
			return b.width > 0 && b.right > 0 && b.left < innerWidth;
		});
	}
	/** 現在の手順だけを強調する。対象アプリへのクリックや入力は本人が行う。 */
	function showStep() {
		target?.classList.remove('robo-guide-target');
		target = visibleTarget(steps[index][0]);
		if (!target) {
			endTour();
			return;
		}
		target.classList.add('robo-guide-target');
		target.scrollIntoView({ block: 'center', behavior: 'instant' });
		title.textContent = 'カクイチクンの操作案内 ' + (index + 1) + ' / ' + steps.length;
		text.textContent = steps[index][1];
		previous.disabled = index === 0;
		next.textContent = index === steps.length - 1 ? '完了' : '次へ';
		tour.hidden = false;
		placeTour();
		next.focus({ preventScroll: true });
	}
	/** 定義済みの手順だけを開始する。対象がない画面では対応するホーム・使い方へ案内する。 */
	function startTour(kind) {
		if (!tours[kind]) return;
		const available = tours[kind].filter((step) => visibleTarget(step[0]));
		if (!available.length || (kind === 'favorites' && !document.querySelector('.favorite'))) {
			location.assign(
				location.pathname === context + '/home'
					? context +
							'/guide#guide-' +
							(kind === 'search' ? 'search' : kind === 'inquiry' ? 'inquiry' : 'favorites')
					: context + '/home?walkthrough=' + encodeURIComponent(kind),
			);
			return;
		}
		agent?.close();
		returnFocus = document.activeElement;
		guided = true;
		steps = available;
		index = 0;
		reflectWork();
		showStep();
	}
	previous.addEventListener('click', () => {
		if (index > 0) {
			index--;
			showStep();
		}
	});
	next.addEventListener('click', () => {
		if (index === steps.length - 1) endTour();
		else {
			index++;
			showStep();
		}
	});
	stop.addEventListener('click', endTour);
	document.addEventListener('keydown', (event) => {
		if (guided && event.key === 'Escape') {
			event.preventDefault();
			endTour();
		}
	});
	window.addEventListener('resize', placeTour);
	window.addEventListener('scroll', placeTour, { passive: true });
	document.addEventListener('click', (event) => {
		const button = event.target.closest('[data-agent-tour]');
		if (button) startTour(button.dataset.agentTour);
	});
	window.WorkHubAssist = Object.freeze({ inquiryUrl, startTour });
	const requested = new URLSearchParams(location.search).get('walkthrough');
	if (tours[requested]) startTour(requested);
	reflectWork();
})();
