/* 公開カタログと定義済みの操作案内を使うエージェント。外部AI・任意コード実行・会話の永続保存は行わない。 */
'use strict';
(() => {
	const panel = document.getElementById('robo-agent');
	const toggle = document.getElementById('robo-agent-toggle');
	if (!panel || !toggle || typeof panel.show !== 'function') return;
	const context = document.body.dataset.context;
	const log = document.getElementById('robo-agent-log');
	const input = document.getElementById('robo-agent-question');
	const form = document.getElementById('robo-agent-form');
	const send = document.getElementById('robo-agent-send');
	const status = document.getElementById('robo-agent-status');
	const character = toggle.closest('.platform-robo');
	let controller;
	let turn = 0;
	let resetTimer;
	const state = (value) =>
		document.dispatchEvent(new CustomEvent('workhub:robo-state', { detail: { state: value } }));
	const normalize = (value) =>
		value
			.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
			.replace(/　/g, ' ')
			.trim()
			.replace(/ +/g, ' ');
	const forbidden = /[<>"'`\\;&|\p{Cc}\p{Cf}\p{Cs}]|[\u{10000}-\u{10ffff}]/u;
	const fold = (value) =>
		normalize(value)
			.toLowerCase()
			.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));

	/** メッセージはtextContentだけで表示する。会話は最新24件に制限して画面内にだけ保持する。 */
	function message(text, mine = false) {
		const node = document.createElement('article');
		node.className = mine ? 'agent-message mine' : 'agent-message';
		const author = document.createElement('strong');
		author.textContent = mine ? 'あなた' : 'カクイチクン';
		const body = document.createElement('p');
		body.textContent = text;
		node.append(author, body);
		log.append(node);
		while (log.children.length > 24) log.firstElementChild.remove();
		log.scrollTop = log.scrollHeight;
		return node;
	}
	function link(node, label, path) {
		const anchor = document.createElement('a');
		anchor.className = 'agent-link';
		anchor.textContent = label;
		anchor.href = context + path;
		node.append(anchor);
	}
	/** 強調する場所は固定の手順IDから選び、利用者の文字列をセレクターにしない。 */
	function tourButton(node, kind) {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'agent-more';
		button.dataset.agentTour = kind;
		button.textContent = '画面を指し示して説明';
		node.append(button);
	}
	function settle(value = 'speaking') {
		clearTimeout(resetTimer);
		state(value);
		resetTimer = setTimeout(() => state(''), 1800);
	}
	/** 案内を閉じた後に古い検索結果や表情が戻らないよう、通信と応答タイマーを止める。 */
	function cancel() {
		turn++;
		controller?.abort();
		clearTimeout(resetTimer);
		send.disabled = false;
		log.removeAttribute('aria-busy');
		state('');
	}
	/**
	 * 吹き出しをロボの相対座標で配置する。ドラッグで親が移動しても案内を置き去りにしない。
	 * 左右に幅が取れない端末では上下へ切り替え、閉じるボタンと入力欄を表示領域内に収める。
	 */
	function positionGuide() {
		if (!panel.open || !character) return;
		const box = character.getBoundingClientRect();
		const viewport = window.visualViewport;
		const left = (viewport?.offsetLeft || 0) + 12;
		const top = (viewport?.offsetTop || 0) + 12;
		const right = left + (viewport?.width || innerWidth) - 24;
		const bottom = top + (viewport?.height || innerHeight) - 24;
		const gap = 18;
		const centerX = box.left + box.width / 2;
		const centerY = box.top + box.height / 2;
		const clamp = (value, min, max) => Math.max(min, Math.min(Math.max(min, max), value));
		const width = Math.min(390, right - left);
		const height = Math.min(550, bottom - top);
		const leftRoom = box.left - gap - left;
		const rightRoom = right - box.right - gap;
		let w = width,
			h = height,
			x,
			y,
			side;
		if (Math.max(leftRoom, rightRoom) >= Math.min(300, width)) {
			// 横長画面では左右を優先し、ロボと吹き出しを同時に操作できるようにする。
			const onLeft = leftRoom >= rightRoom;
			w = Math.min(width, onLeft ? leftRoom : rightRoom);
			x = onLeft ? box.left - gap - w : box.right + gap;
			y = clamp(centerY - h * 0.7, top, bottom - h);
			side = onLeft ? 'right' : 'left';
		} else {
			const above = box.top - gap - top;
			const below = bottom - box.bottom - gap;
			const onTop = above >= below;
			const room = onTop ? above : below;
			h = Math.min(height, Math.max(280, room));
			x = clamp(centerX - w * 0.7, left, right - w);
			y = clamp(onTop ? box.top - gap - h : box.bottom + gap, top, bottom - h);
			// 極端に狭い画面では読める高さを優先し、重なる場合は矢印だけを省略する。
			side = room >= h ? (onTop ? 'bottom' : 'top') : 'none';
		}
		panel.dataset.tail = side;
		Object.assign(panel.style, {
			left: `${x - box.left}px`,
			top: `${y - box.top}px`,
			width: `${w}px`,
			height: `${h}px`,
		});
		panel.style.setProperty('--agent-tail-x', `${clamp(centerX - x, 24, w - 24)}px`);
		panel.style.setProperty('--agent-tail-y', `${clamp(centerY - y, 24, h - 24)}px`);
	}
	// 位置更新は1フレームにつき1回まで。閉じている間は常駐アニメーションを動かさない。
	let positionFrame = 0;
	function schedulePosition() {
		if (!panel.open || positionFrame) return;
		positionFrame = requestAnimationFrame(() => {
			positionFrame = 0;
			positionGuide();
		});
	}
	const positionObserver = new MutationObserver(schedulePosition);
	const sizeObserver = new ResizeObserver(schedulePosition);
	/** 案内を開いている間だけ、キャラクターの位置・寸法の変更を監視する。 */
	function followCharacter() {
		if (!character) return;
		positionObserver.observe(character, { attributes: true, attributeFilter: ['style'] });
		sizeObserver.observe(character);
		schedulePosition();
	}
	/** 閉じた案内の位置計算を続けないよう、監視と予約済みの描画を解除する。 */
	function stopFollowing() {
		positionObserver.disconnect();
		sizeObserver.disconnect();
		cancelAnimationFrame(positionFrame);
		positionFrame = 0;
	}
	window.addEventListener('resize', schedulePosition);
	window.visualViewport?.addEventListener('resize', schedulePosition);
	window.visualViewport?.addEventListener('scroll', schedulePosition);
	window.addEventListener('pagehide', stopFollowing);
	window.addEventListener('pageshow', () => {
		if (panel.open) followCharacter();
	});
	toggle.hidden = false;
	toggle.addEventListener('click', () => {
		if (panel.open) {
			panel.close();
			return;
		}
		panel.show();
		positionGuide();
		followCharacter();
		toggle.setAttribute('aria-expanded', 'true');
		if (!log.children.length) {
			message(
				'こんにちは！アプリ探しやWorkHubの操作をご案内します。「成形の日報」「QRコード」「お気に入り」などを入力してください。私の動かし方は「操作説明」で確認できます。',
			);
		}
		settle('greeting');
		input.focus();
	});
	document.getElementById('robo-agent-close').addEventListener('click', () => panel.close());
	panel.addEventListener('close', () => {
		stopFollowing();
		cancel();
		toggle.setAttribute('aria-expanded', 'false');
		toggle.focus();
	});
	panel.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			panel.close();
		}
	});
	window.addEventListener('pagehide', cancel);

	/** よくある操作は登録済みの説明へ案内する。PIN・権限の変更やフォームの代理送信はしない。 */
	function help(question) {
		const q = fold(question);
		const intent = q
			.replace(
				/(教えてください|教えて|ください|お願いします|について|開きたい|開いて|したい|知りたい|見たい|に行きたい|ふぉーむ|フォーム|表示して|を|が|は)/g,
				'',
			)
			.replace(/[?？!！。\s]/g, '');
		// ロボ自身の説明はアプリ検索へ送らず、その場で読める定義済み案内を返す。
		if (/かくいちくん|かくいちろぼ|ろぼの?(操作|使い方|ご案内)/.test(q) || intent === '操作説明') {
			const node = message(
				'カクイチクンの操作説明です。\n' +
					'・空き領域を自律歩行し、方向転換・ジャンプ・見回し・伸びをします。入力・相談中は停止します。\n' +
					'・短くクリック／Enter・Space：案内を開く・閉じる。\n' +
					'・案内欄：アプリ名、使い方、お問い合わせなどを入力する。\n' +
					'・長押しして移動：つかんで移動。頭と胴体で反応が変わります。\n' +
					'・頭の上を左右になでる：笑顔とハート。\n' +
					'・背後からマウスを近づける：煙を上げて逃走。ときどきつまずきます。\n' +
					'・45秒無操作：あくび・休憩。75秒で居眠りし、近づく・操作すると起きます。\n' +
					'・保存成功：ジャンプ・拍手・紙吹雪。\n' +
					'・「動きを停止」：自動の動きを止める。OSの動きを減らす設定にも対応します。',
			);
			link(node, '操作説明をページで見る', '/guide#guide-agent');
			link(node, 'WorkHub全体の使い方', '/guide');
			return true;
		}
		if (
			/開けない|起動できない|接続できない|起動とらぶる|ろぐいんできない|ログインできない|権限がない|権限|403|404|503/.test(
				q,
			)
		) {
			let text =
				'接続できない場合は、社内ネットワーク・VPN、対象URL、メンテナンス予定を確認し、再読み込みしてください。404はURL、503は対象サーバーの稼働状態を管理者へ確認します。';
			if (/ろぐいん|ログイン/.test(q))
				text =
					'ログインできない場合は、対象アプリ、選択したユーザー、PIN・有効状態を確認してください。WorkHub管理者ログインはユーザーマスタに従います。PINは問い合わせ本文に記載しないでください。';
			else if (/権限|403/.test(q))
				text =
					'権限がない・403の場合は、対象アプリへ正しいユーザーでログインし、必要な利用権限を管理者へ確認してください。再ログインでも改善しない場合は、対象アプリと画面情報を添えて問い合わせます。';
			const node = message(text);
			link(node, '確認手順を見る', '/guide#guide-trouble');
			link(node, '画面情報を添えて問い合わせる', '/inquiry');
			for (const label of ['接続できない', 'ログインできない', '権限がない']) {
				const button = document.createElement('button');
				button.type = 'button';
				button.className = 'agent-more';
				button.textContent = label;
				button.addEventListener('click', () => answer(label));
				node.append(button);
			}
			return true;
		}
		if (/作業別|作業から|目的から|作業めにゅー/.test(q)) {
			const node = message(
				'日報入力、生産実績、在庫・入出庫、QR読取、読取実績、ユーザー管理から目的を選べます。公開中の該当アプリに絞り込みます。各アプリの利用権限は変わりません。',
			);
			link(node, '作業別メニューを開く', '/home#work-tasks');
			return true;
		}
		if (/不具合報告|不具合の報告|不具合を報告/.test(q)) {
			const node = message(
				'不具合報告を選ぶと、発生手順・期待した結果・実際の結果・業務への影響を入力できます。分からない項目は未確認と記入してください。内容を確認して、ご本人のメールソフトから送信します。',
			);
			link(node, '不具合報告を作成する', '/inquiry?report=bug');
			return true;
		}
		if (/お気に入り/.test(q)) {
			const node = message(
				'アプリの星ボタンでお気に入りを登録・解除できます。保存先はこのブラウザーです。',
			);
			link(node, 'お気に入りを開く', '/favorites');
			tourButton(node, 'favorites');
			return true;
		}
		if (/ログイン|管理者|ぱすわーど|password|pin/.test(q)) {
			const node = message(
				'管理者ログインは、ユーザーマスタに登録された有効な管理者とPINを使います。各業務アプリのログインは、そのアプリ側の設定に従います。',
			);
			link(node, '管理者ログイン', '/admin/login');
			link(node, '使い方を見る', '/guide#guide-admin');
			return true;
		}
		if (/お知らせ|更新通知|更新情報/.test(q)) {
			const node = message(
				'アプリの更新は「お知らせ」で確認できます。WorkHubを開いている間は約1分ごとに新着を確認し、未読件数を表示します。',
			);
			link(node, 'お知らせを開く', '/announcements');
			return true;
		}
		if (/しょーとかっと|でぃすくとっぷ|ですくとっぷ|shortcut|desktop/.test(q)) {
			const node = message(
				'対象アプリの「デスクトップに追加」でZIPを取得し、「すべて展開」してinstall.cmdを実行します。登録アイコン付きショートカットがWindowsのデスクトップに作成されます。追加後は展開フォルダーを削除できます。',
			);
			link(node, '追加方法を見る', '/guide#guide-desktop');
			return true;
		}
		if (/添付/.test(q)) {
			const node = message(
				'お問い合わせに最大5件、1件5MB・合計10MBまで添付できます。添付付きのメール下書き（.eml）をOutlook等で開き、ご本人のアカウントから送信します。',
			);
			link(node, 'お問い合わせを開く', '/inquiry');
			tourButton(node, 'inquiry');
			return true;
		}
		if (/検索方法|検索の仕方|検索の使い方/.test(q)) {
			const node = message(
				'検索欄へアプリ名・説明・カテゴリに含まれる言葉を入力し、検索を押します。',
			);
			tourButton(node, 'search');
			return true;
		}
		if (/^(使い方|操作方法|へるぷ|help)$/.test(intent)) {
			const node = message(
				'アプリの起動、検索、お気に入り、デスクトップへの追加、お問い合わせの操作を使い方ページにまとめています。',
			);
			link(node, '使い方を見る', '/guide');
			tourButton(node, 'search');
			return true;
		}
		if (/^(問い合わせ|お問い合わせ|相談|改造|不具合|えらー|質問|改善要望)$/.test(intent)) {
			const node = message(
				'対象アプリ、問い合わせ種別、氏名・所属などを選択して内容を確認します。最後の送信はご本人のOutlook等で行います。',
			);
			link(node, 'お問い合わせを開く', '/inquiry');
			tourButton(node, 'inquiry');
			return true;
		}
		return false;
	}
	/** 指示語を整理し、正式名・日本語題名・説明・カテゴリの一致と業務用の別名を比較する。 */
	function rank(apps, question) {
		const clean = fold(question)
			.replace(
				/(お問い合わせ|問い合わせ|使い方|操作方法|開きたい|開いて|開く|探したい|探して|教えて|したい|について|できますか|どこ|ください|改造|相談|不具合|エラー|アプリ|あぷり|しすてむ|システム|一覧|登録されている|表示して|利用できる|公開中|全て|すべて|全部)/gi,
				' ',
			)
			.replace(/[をのがはへとにで?？!！。、]/g, ' ')
			.trim();
		const tokens = clean.split(/\s+/).filter(Boolean);
		if (!tokens.length && /アプリ|あぷり|一覧|全部|すべて|全て/.test(question)) return apps;
		const synonyms = [
			[/組み?立て?|組立/, /assembly/],
			[/成形/, /molding/],
			[/仕上/, /finishing/],
			[/在庫/, /inventory/],
			[/入出庫/, /warehousing/],
			[/月次/, /monthly/],
			[/ゆーざー|ユーザー|user/, /usermaster/],
			[/うぃき|wiki/, /wiki/],
			[/qr|ＱＲ/, /qrcode/],
		];
		const ranked = apps
			.map((app) => {
				const title = fold(app.title),
					name = fold(app.name);
				const text = fold([app.title, app.name, app.description, app.category_name].join(' '));
				let score = tokens.reduce(
					(total, token) =>
						total +
						(title.includes(token) ? 15 : name.includes(token) ? 12 : text.includes(token) ? 3 : 0),
					0,
				);
				for (const [inputPattern, namePattern] of synonyms)
					if (inputPattern.test(fold(question)) && namePattern.test(name)) score += 12;
				return { app, score };
			})
			.filter((row) => row.score > 0)
			.sort((a, b) => b.score - a.score || apps.indexOf(a.app) - apps.indexOf(b.app));
		// 「組立の日報」などは一致度の高い候補に絞り、日報という共通語だけの別アプリを混ぜない。
		const threshold = ranked.length ? ranked[0].score * 0.55 : 0;
		return ranked.filter((row) => row.score >= threshold).map((row) => row.app);
	}
	/** 公開候補を4件ずつ表示する。起動は既存のCSRF付きPOSTへ渡し、自動では実行しない。 */
	function cards(node, apps) {
		let offset = 0;
		const list = document.createElement('div');
		list.className = 'agent-apps';
		node.append(list);
		const more = document.createElement('button');
		more.type = 'button';
		more.className = 'agent-more';
		more.textContent = 'ほかの候補を見る';
		function append() {
			for (const app of apps.slice(offset, offset + 4)) {
				const card = document.createElement('section');
				card.className = 'agent-app';
				const name = document.createElement('h3');
				name.textContent = app.title;
				const description = document.createElement('p');
				description.textContent = app.description;
				card.append(name, description);
				if (app.maintenance) {
					const note = document.createElement('p');
					note.className = 'maintenance-notice';
					note.textContent = app.maintenance;
					card.append(note);
				}
				link(card, '詳細', `/app?id=${app.id}`);
				link(card, '問い合わせ', `/inquiry?app_id=${app.id}`);
				if (app.canLaunch) {
					const launch = document.createElement('form');
					launch.method = 'post';
					launch.action = context + '/launch';
					launch.target = '_blank';
					launch.rel = 'noopener';
					for (const [key, value] of [
						['csrf', document.getElementById('robo-agent-csrf').value],
						['id', app.id],
					]) {
						const hidden = document.createElement('input');
						hidden.type = 'hidden';
						hidden.name = key;
						hidden.value = value;
						launch.append(hidden);
					}
					const open = document.createElement('button');
					open.type = 'submit';
					open.textContent = '開く ↗';
					launch.append(open);
					card.append(launch);
				} else {
					const note = document.createElement('small');
					note.textContent = app.maintenance
						? 'メンテナンス中のため起動を停止しています。'
						: 'Web起動対象外のため、詳細の実行方法をご確認ください。';
					card.append(note);
				}
				list.append(card);
			}
			offset += 4;
			more.hidden = offset >= apps.length;
		}
		more.addEventListener('click', append);
		node.append(more);
		append();
	}
	/** 入力を確認後、定義済みの操作案内または公開カタログの検索結果を表示する。 */
	async function answer(raw) {
		// ------------------------------------------------------------
		// 処理概要：案内欄の入力を正規化・検証する
		// 目的　　：表記ゆれと画面表示不具合を防ぎ、不正な文字を表示処理へ渡さない
		// 注意点　：質問文はAPIへ送らず、公開カタログとの照合をブラウザー内で行う
		// ------------------------------------------------------------
		const question = normalize(raw);
		input.value = question;
		if (!question || question.length > 200 || forbidden.test(question)) {
			status.textContent =
				'200文字以内でアプリ名や操作を入力してください。使用できない記号・制御文字は入力できません。';
			input.focus();
			return;
		}
		cancel();
		const current = turn;
		input.value = '';
		message(question, true);
		if (help(question)) {
			settle();
			status.textContent = '案内を表示しました。';
			log.scrollTop = log.scrollHeight;
			return;
		}
		send.disabled = true;
		log.setAttribute('aria-busy', 'true');
		status.textContent = '公開中のアプリを確認しています。';
		state('thinking');
		controller = new AbortController();
		const activeController = controller;
		const timeout = setTimeout(() => activeController.abort(), 10000);
		try {
			const response = await fetch(context + '/agent/apps', {
				credentials: 'same-origin',
				cache: 'no-store',
				signal: activeController.signal,
			});
			if (!response.ok) throw new Error('catalog');
			const data = await response.json();
			if (current !== turn) return;
			if (!Array.isArray(data.apps)) throw new Error('catalog');
			const results = rank(
				data.apps.filter((app) => /^\d+$/.test(app.id)),
				question,
			);
			if (results.length) {
				const node = message(
					`候補が${results.length}件あります。「開く」でアプリを起動できます。個別の操作方法は「詳細」、改造・不具合のご相談は「問い合わせ」へ進んでください。`,
				);
				cards(node, results);
			} else {
				const node = message(
					'該当する公開アプリを見つけられませんでした。「成形」「在庫」「QR」など短い言葉でもう一度お試しください。この案内ではWorkHubの操作と登録アプリについてご案内できます。',
				);
				link(node, 'アプリ一覧', '/apps');
				link(node, 'お問い合わせ', '/inquiry');
			}
			settle();
			status.textContent = '案内を表示しました。';
		} catch (_) {
			if (current !== turn) return;
			const node = message(
				'アプリ情報を取得できませんでした。時間をおいて再度お試しください。使い方・お問い合わせの案内は引き続き利用できます。',
			);
			link(node, 'アプリ一覧', '/apps');
			link(node, '使い方', '/guide');
			settle('error');
			status.textContent = 'アプリ情報を取得できませんでした。';
		} finally {
			clearTimeout(timeout);
			if (current === turn) {
				send.disabled = false;
				log.removeAttribute('aria-busy');
				log.scrollTop = log.scrollHeight;
			}
		}
	}
	form.addEventListener('submit', (event) => {
		event.preventDefault();
		answer(input.value);
	});
	input.addEventListener('blur', () => {
		input.value = normalize(input.value);
	});
	panel
		.querySelectorAll('[data-agent-prompt]')
		.forEach((button) =>
			button.addEventListener('click', () => answer(button.dataset.agentPrompt)),
		);
})();
