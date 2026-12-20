'use strict';
(() => {
	// form入力値をDB登録前に正規化する。サーバーでも同じ検証を行いJS無効時の送信に備える。
	const normalize = (value) =>
		value
			.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
			.replace(/　/g, ' ')
			.trim()
			.replace(/ +/g, ' ');
	// 自由入力のカタカナは半角へ統一。URLはパスの意味が変わるため変換しない。
	const kanaMap = new Map();
	for (let code = 0xff61; code <= 0xff9f; code++) {
		const half = String.fromCharCode(code);
		kanaMap.set(half.normalize('NFKC'), half);
	}
	const halfKana = value => Array.from(value)
		.map(c => Array.from(/[ァ-ヿ]/u.test(c) ? c.normalize('NFD') : c)
			.map(p => kanaMap.get(p) || p).join(''))
		.join('');
	const invalid = /[<>"'`\\;&|\p{Cc}\p{Cf}\p{Cs}]|[\u{10000}-\u{10FFFF}]/u;
	// 入力欄の用途に応じて通常文字列とURLを検証し、ブラウザーのエラー表示へ渡す。
	function check(input) {
		// 問い合わせ本文だけは段落を保持し、各行の半角変換・前後空白除去を行う。
		const multiline = input.matches('[data-multiline]');
		input.value = multiline
			? input.value.replace(/\r\n?/g, '\n').split('\n').map(normalize).join('\n').trim()
			: normalize(input.value);
		if (!input.matches('[data-url]')) input.value = halfKana(input.value);
		const checkedValue = multiline ? input.value.replace(/\n/g, '') : input.value;
		input.setCustomValidity(
			(input.matches('[data-normalize]') || multiline) && invalid.test(checkedValue)
				? '使用できない記号・改行・制御文字が含まれています。'
				: '',
		);
		if (input.matches('[data-url]')) {
			const value = input.value;
			// URL未設定のプロジェクトは説明のみ掲載できるため、任意項目の空欄を許可する。
			if (!value && !input.required) {
				input.setCustomValidity('');
				return;
			}
			input.setCustomValidity(
				/^(\/[^/]|\/$|https?:\/\/)/i.test(value) && !/[\s\\<>"'`]/.test(value)
					? ''
					: '起動URLは /コンテキストパス/ またはHTTP/HTTPSのURLを指定してください。',
			);
		}
	}
	document.querySelectorAll('[data-normalize],[data-url],[data-multiline]').forEach((input) => {
		input.addEventListener('blur', () => check(input));
		input.addEventListener('input', () => input.setCustomValidity(''));
	});
	document.querySelectorAll('form').forEach((form) => {
		// submit直前に再正規化し、必須・桁数・形式を確認してから保存確認を行う。
		form.addEventListener('submit', (event) => {
			form.querySelectorAll('[data-normalize],[data-url],[data-multiline]').forEach(check);
			if (!form.reportValidity()) {
				event.preventDefault();
				return;
			}
			let totalSize = 0;
			for (const input of form.querySelectorAll('input[type=file]')) {
				// 問い合わせ添付は画像登録とは別の件数・容量・拡張子ルールで検証する。
				if (input.matches('[data-inquiry-attachments]')) {
					if (!checkAttachments(input)) event.preventDefault();
					continue;
				}
				for (const file of input.files) {
					totalSize += file.size;
					if (file.size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg'].includes(file.type)) {
						event.preventDefault();
						toast('画像はPNGまたはJPEG、1枚5MB以内で選択してください。', 'error');
						return;
					}
				}
			}
			if (totalSize > 34 * 1024 * 1024) {
				event.preventDefault();
				toast('画像の合計を34MB以内にしてください。', 'error');
				return;
			}
			if (form.dataset.confirm && !confirm(form.dataset.confirm)) event.preventDefault();
		});
	});
	/** 保持中の添付と今回の選択を合算する。サーバー側でも同じ上限を再検証する。 */
	function checkAttachments(input) {
		const retained = [...input.form.querySelectorAll('[data-existing-attachment]')].filter(
			(row) => !row.querySelector('[name=remove_attachment]').checked,
		);
		const files = [...input.files];
		let message = '';
		if (retained.length + files.length > 5) message = '添付ファイルは最大5件です。';
		else if (
			files.some(
				(file) => !/\.(png|jpe?g|gif|webp|pdf|txt|csv|log|xlsx?|docx?|pptx?|zip)$/i.test(file.name),
			)
		) {
			message = '添付できない形式です。画像・PDF・Office文書・テキスト・ZIPを選択してください。';
		} else if (files.some((file) => invalid.test(normalize(file.name)))) {
			message = '添付ファイル名に使用できない記号が含まれています。ファイル名を変更してください。';
		} else if (files.some((file) => file.size <= 0 || file.size > 5 * 1024 * 1024)) {
			message = '添付ファイルは1件5MB以内の空でないファイルを選択してください。';
		} else if (
			retained.reduce((total, row) => total + Number(row.dataset.size), 0) +
				files.reduce((total, file) => total + file.size, 0) >
			10 * 1024 * 1024
		) {
			message = '添付ファイルの合計は10MB以内にしてください。';
		}
		input.setCustomValidity(message);
		if (message) toast(message, 'error');
		return !message;
	}
	const attachmentInput = document.querySelector('[data-inquiry-attachments]');
	attachmentInput?.addEventListener('change', () => {
		const list = document.getElementById('selected-attachments');
		list.replaceChildren();
		for (const file of attachmentInput.files) {
			const item = document.createElement('li');
			item.textContent = `${file.name}（${Math.ceil(file.size / 1024)}KB）`;
			list.append(item);
		}
		checkAttachments(attachmentInput);
	});
	document.querySelectorAll('[name=remove_attachment]').forEach((input) =>
		input.addEventListener('change', () => {
			if (attachmentInput) checkAttachments(attachmentInput);
		}),
	);
	// タブレットではサイドメニューを開閉し、支援技術にも状態を通知する。
	const menu = document.getElementById('menu-toggle');
	menu?.addEventListener('click', () => {
		const open = document.body.classList.toggle('menu-open');
		menu.setAttribute('aria-expanded', String(open));
	});
	// 同じホーム内の作業別メニューへ移動するときも、開いたサイドメニューを閉じて作業領域を見せる。
	document.querySelector('.sidebar nav')?.addEventListener('click', (event) => {
		if (event.target.closest('a[href]') && matchMedia('(max-width: 900px)').matches) {
			document.body.classList.remove('menu-open');
			menu?.setAttribute('aria-expanded', 'false');
		}
	});
	// カテゴリ・並び順をhidden項目へ反映し、検索語を保持して再検索する。
	const search = document.getElementById('search-form');
	document.querySelectorAll('[data-category]').forEach((button) =>
		button.addEventListener('click', () => {
			document.getElementById('category-value').value = button.dataset.category;
			search.requestSubmit();
		}),
	);
	document.getElementById('sort')?.addEventListener('change', (event) => {
		document.getElementById('sort-value').value = event.target.value;
		search.requestSubmit();
	});
	// 保存キーをWorkHubへ統一する。旧キーは移行時の読み取りだけに使用する。
	const key = 'workHub.favorites.v1';
	const viewKey = 'workHub.view';
	// 同一オリジンに保存済みのお気に入り・表示形式を引き継ぎ、保存成功後に旧キーを整理する。
	function readStored(currentKey, legacyKey) {
		const current = localStorage.getItem(currentKey);
		if (current !== null) return current;
		const legacy = localStorage.getItem(legacyKey);
		if (legacy !== null) {
			try {
				localStorage.setItem(currentKey, legacy);
				localStorage.removeItem(legacyKey);
			} catch (_) {
				/* 保存制限時でも読み取れた設定は今回の画面で利用する。 */
			}
		}
		return legacy;
	}
	// 一覧はページ内で再生成しないため、繰り返し使うDOMは初期表示時に取得する。
	const favoriteButtons = document.querySelectorAll('[data-favorite]');
	const grid = document.getElementById('app-grid');
	const appCards = grid ? [...grid.querySelectorAll('[data-app-id]')] : [];
	const appCount = document.getElementById('app-count');
	const emptyState = document.getElementById('empty-state');
	const toastNode = document.getElementById('toast');
	let favorites = new Set();
	// localStorageが無効・破損していても一覧を利用できるようにする。
	try {
		const stored = JSON.parse(readStored(key, 'kakuichiHub.favorites.v1') || '[]');
		if (Array.isArray(stored))
			favorites = new Set(stored.filter((x) => /^\d+$/.test(x)).map(String));
	} catch (_) {}
	/** 成功・案内・入力エラーを同じ位置と操作で通知する。HTML文字列は挿入しない。 */
	function toast(message, tone = 'success', showNotices = false) {
		if (!toastNode) return;
		clearTimeout(toastNode.timer);
		toastNode.hidden = false;
		toastNode.dataset.tone = tone;
		toastNode.setAttribute('role', tone === 'error' ? 'alert' : 'status');
		toastNode.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite');
		document.getElementById('toast-message').textContent = message;
		document.getElementById('toast-icon').textContent =
			tone === 'error' ? '!' : tone === 'info' ? 'i' : '✓';
		const noticeLink = document.getElementById('toast-notices-link');
		if (noticeLink) noticeLink.hidden = !showNotices;
		toastNode.classList.add('visible');
		toastNode.timer = setTimeout(dismissToast, tone === 'error' ? 8000 : 4000);
	}

	function dismissToast() {
		if (!toastNode) return;
		clearTimeout(toastNode.timer);
		toastNode.classList.remove('visible');
		toastNode.hidden = true;
	}
	document.getElementById('toast-close')?.addEventListener('click', dismissToast);
	const operationNotice = document.querySelector('[data-operation-notice]');
	if (operationNotice) {
		toast(operationNotice.textContent.trim());
		// JavaScript無効時は従来どおり画面内の成功案内を表示する。
		operationNotice.hidden = true;
	}

	// お知らせの既読はブラウザー単位で保持する。本文・個人情報・認証情報は保存しない。
	const noticeReadKey = `workHub.noticesRead.v1:${document.body.dataset.context}`;
	const noticeShownKey = `workHub.noticesShown.v1:${document.body.dataset.context}`;
	function noticeState(key) {
		try {
			const value = JSON.parse(localStorage.getItem(key) || '{}');
			if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
			return Object.fromEntries(
				Object.entries(value).filter(
					([id, revision]) => /^\d+$/.test(id) && /^[a-f0-9]{64}$/.test(revision),
				),
			);
		} catch (_) {
			return {};
		}
	}
	const noticeRead = noticeState(noticeReadKey);
	const renderedNotices = document.querySelectorAll('[data-notice-id]');
	for (const article of renderedNotices) {
		const { noticeId, noticeRevision } = article.dataset;
		article.querySelector('[data-notice-new]').hidden = noticeRead[noticeId] === noticeRevision;
		noticeRead[noticeId] = noticeRevision;
	}
	if (renderedNotices.length) {
		try {
			localStorage.setItem(noticeReadKey, JSON.stringify(noticeRead));
		} catch (_) {}
	}
	let currentNotices = [];
	function refreshNoticeCount() {
		const read = { ...noticeRead, ...noticeState(noticeReadKey) };
		const count = currentNotices.filter((notice) => read[notice.id] !== notice.revision).length;
		document.querySelectorAll('[data-unread-count]').forEach((badge) => {
			badge.hidden = count === 0;
			badge.textContent = count > 99 ? '99+' : String(count);
			badge.parentElement.setAttribute(
				'aria-label',
				count ? `お知らせ（未読${count}件）` : 'お知らせ',
			);
		});
	}
	let checkingNotices = false;
	let lastNoticeCheck = 0;
	let shownNotices = noticeState(noticeShownKey);
	/** 開いている画面を1分ごとに確認し、未読の新着が届いた場合だけ通知する。 */
	async function checkNotices() {
		if (document.hidden || checkingNotices || Date.now() - lastNoticeCheck < 30000) return;
		checkingNotices = true;
		lastNoticeCheck = Date.now();
		try {
			const response = await fetch(`${document.body.dataset.context}/updates`, {
				credentials: 'same-origin',
				cache: 'no-store',
			});
			if (!response.ok) return;
			const data = await response.json();
			if (!Array.isArray(data.notices)) return;
			currentNotices = data.notices.filter(
				(notice) => /^\d+$/.test(notice.id) && /^[a-f0-9]{64}$/.test(notice.revision),
			);
			refreshNoticeCount();
			const read = { ...noticeRead, ...noticeState(noticeReadKey) };
			shownNotices = { ...shownNotices, ...noticeState(noticeShownKey) };
			const fresh = currentNotices.filter(
				(notice) =>
					read[notice.id] !== notice.revision && shownNotices[notice.id] !== notice.revision,
			);
			if (fresh.length) {
				toast(
					fresh.length === 1
						? `新しいお知らせ：${String(fresh[0].title)}`
						: `新しいお知らせが${fresh.length}件あります。`,
					'info',
					true,
				);
			}
			// 公開中のIDだけを残し、古い履歴によって保存領域が増え続けることを防ぐ。
			shownNotices = Object.fromEntries(
				currentNotices.map((notice) => [notice.id, notice.revision]),
			);
			try {
				localStorage.setItem(noticeShownKey, JSON.stringify(shownNotices));
			} catch (_) {}
		} catch (_) {
			// 一時的な通信断でフォーム入力を妨げず、次の定期確認で再試行する。
		} finally {
			checkingNotices = false;
		}
	}
	window.addEventListener('storage', (event) => {
		if (event.key === noticeReadKey || event.key === null) refreshNoticeCount();
	});
	window.addEventListener('focus', checkNotices);
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden) checkNotices();
	});
	setInterval(checkNotices, 60000);
	checkNotices();

	// 星の状態とお気に入り専用一覧の表示件数・空表示を同期する。
	function updateFavorites() {
		favoriteButtons.forEach((button) => {
			const selected = favorites.has(button.dataset.favorite);
			button.classList.toggle('is-favorite', selected);
			button.setAttribute('aria-pressed', String(selected));
			button.title = selected ? 'お気に入りから解除' : 'お気に入りに登録';
		});
		if (grid?.dataset.favoritesOnly === 'true') {
			appCards.forEach((card) => (card.hidden = !favorites.has(card.dataset.appId)));
		}
		if (grid) {
			const count = appCards.filter((card) => !card.hidden).length;
			appCount.textContent = `（${count}件）`;
			emptyState.hidden = count !== 0;
		}
	}
	favoriteButtons.forEach((button) =>
		button.addEventListener('click', () => {
			const id = button.dataset.favorite;
			favorites.has(id) ? favorites.delete(id) : favorites.add(id);
			try {
				localStorage.setItem(key, JSON.stringify([...favorites]));
				toast(favorites.has(id) ? 'お気に入りに追加しました' : 'お気に入りから解除しました');
			} catch (_) {
				toast('このブラウザーでは保存できません。今回の画面のみ反映します。', 'error');
			}
			updateFavorites();
		}),
	);
	window.addEventListener('storage', (event) => {
		if (event.key === key) {
			try {
				const data = JSON.parse(event.newValue || '[]');
				if (Array.isArray(data)) favorites = new Set(data.map(String));
			} catch (_) {}
			updateFavorites();
		}
	});
	updateFavorites();
	// カード／一覧の切替を保存し、次回表示でも利用者の選択を維持する。
	function setView(list) {
		grid?.classList.toggle('list-layout', list);
		for (const id of ['grid-view', 'list-view']) {
			const button = document.getElementById(id);
			const selected = (id === 'list-view') === list;
			button?.classList.toggle('selected', selected);
			button?.setAttribute('aria-pressed', String(selected));
		}
		try {
			localStorage.setItem(viewKey, list ? 'list' : 'grid');
		} catch (_) {}
	}
	document.getElementById('grid-view')?.addEventListener('click', () => setView(false));
	document.getElementById('list-view')?.addEventListener('click', () => setView(true));
	try {
		setView(readStored(viewKey, 'kakuichiHub.view') === 'list');
	} catch (_) {}
	// 最近の起動先はIDだけを保存し、現在公開中の候補から表示する。通常版とTomcat版は別履歴。
	const recentKey = `workHub.recent.v1:${document.body.dataset.context}`;
	const recentList = document.getElementById('recent-apps');
	const recentNodes = recentList
		? new Map(
				[...recentList.querySelectorAll('[data-recent-id]')].map((node) => [
					node.dataset.recentId,
					node,
				]),
			)
		: new Map();
	function renderRecent() {
		if (!recentList) return;
		let history = [];
		try {
			const stored = JSON.parse(localStorage.getItem(recentKey) || '[]');
			if (Array.isArray(stored))
				history = [...new Set(stored.filter((id) => /^\d+$/.test(String(id))).map(String))].slice(
					0,
					5,
				);
		} catch (_) {}
		recentNodes.forEach((node) => (node.hidden = true));
		let visible = 0;
		for (const id of history) {
			const node = recentNodes.get(id);
			if (!node) continue;
			node.hidden = false;
			recentList.append(node);
			visible++;
		}
		document.getElementById('recent-empty').hidden = visible > 0;
		document.getElementById('clear-recent').hidden = history.length === 0;
	}
	document.getElementById('clear-recent')?.addEventListener('click', () => {
		try {
			localStorage.removeItem(recentKey);
			renderRecent();
			toast('最近使ったアプリの履歴を消去しました。');
		} catch (_) {
			toast('このブラウザーでは履歴を変更できません。', 'error');
		}
	});
	window.addEventListener('storage', (event) => {
		if (event.key === recentKey || event.key === null) renderRecent();
	});
	window.addEventListener('focus', renderRecent);
	renderRecent();

	// 氏名・所属・役職・メールアドレスだけを、本人が希望した場合に限って記憶する。
	const inquiryForm = document.getElementById('inquiry-form');
	const rememberContact = document.getElementById('remember-inquiry-contact');
	const contactKey = 'workHub.inquiryContact.v1';
	const contactNames = ['person', 'department', 'role', 'email'];
	if (inquiryForm && rememberContact) {
		try {
			const profile = JSON.parse(localStorage.getItem(contactKey) || 'null');
			if (profile && profile.enabled === true) {
				rememberContact.checked = true;
				for (const name of contactNames) {
					const field = inquiryForm.querySelector(`[name="${name}"]`);
					const value = profile[name];
					// 確認画面から戻った内容は上書きせず、組織変更で廃止された選択値も復元しない。
					if (!field || field.value || typeof value !== 'string' || value.length > 254) continue;
					if (
						field.tagName === 'SELECT' &&
						![...field.options].some((option) => option.value === value)
					)
						continue;
					field.value = value;
				}
			}
		} catch (_) {}
		rememberContact.addEventListener('change', () => {
			if (rememberContact.checked) {
				toast('内容を確認するときに、連絡先情報をこのブラウザーへ保存します。', 'info');
			} else {
				try {
					localStorage.removeItem(contactKey);
					toast('問い合わせ情報の保存を解除しました。');
				} catch (_) {
					toast('保存済みの情報を削除できません。ブラウザー設定を確認してください。', 'error');
				}
			}
		});
		inquiryForm.addEventListener('submit', (event) => {
			if (event.defaultPrevented) return;
			try {
				if (rememberContact.checked) {
					const profile = { enabled: true };
					for (const name of contactNames)
						profile[name] = inquiryForm.querySelector(`[name="${name}"]`).value;
					localStorage.setItem(contactKey, JSON.stringify(profile));
				} else localStorage.removeItem(contactKey);
			} catch (_) {
				toast('連絡先はブラウザーに保存できませんが、内容の確認はできます。', 'error');
			}
		});
	}

	// レスポンスを確認してから取得成功を案内し、エラー画面を.urlとして保存しない。
	const help = document.getElementById('shortcut-help');
	document.querySelectorAll('.shortcut').forEach((link) =>
		link.addEventListener('click', async (event) => {
			event.preventDefault();
			if (link.getAttribute('aria-busy') === 'true') return;
			link.setAttribute('aria-busy', 'true');
			try {
				const response = await fetch(link.href, { credentials: 'same-origin' });
				if (
					!response.ok ||
					!response.headers.get('Content-Type')?.includes('application/json')
				) {
					toast(
						response.status === 404
							? 'このアプリは現在利用できません。画面を更新してください。'
							: 'ショートカットを取得できません。管理者へ接続先の設定を確認してください。',
						'error',
					);
					return;
				}
				const data = await response.json();
				const title = String(data.name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 60);
				const filename = `${title}${data.key.endsWith('-tomcat') ? '-Tomcat' : ''}-デスクトップ追加.zip`;
				const blobUrl = URL.createObjectURL(window.WorkHubDesktopShortcut.create(data));
				const download = document.createElement('a');
				download.href = blobUrl;
				download.download = filename;
				document.body.append(download);
				download.click();
				download.remove();
				setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
				toast('アイコン付きショートカットの追加用ZIPを取得しました。');
				if (help && !help.open) help.showModal();
			} catch (_) {
				toast('通信できませんでした。しばらく待ってから再度お試しください。', 'error');
			} finally {
				link.removeAttribute('aria-busy');
			}
		}),
	);
	document.getElementById('close-shortcut')?.addEventListener('click', () => help.close());
})();
