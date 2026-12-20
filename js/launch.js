'use strict';
(() => {
	const { appId, context, target } = document.body.dataset;
	if (!target || !/^\d+$/.test(appId || '')) return;
	// 保存するのは検証済みのIDだけ。起動URL・氏名・問い合わせ本文は保存しない。
	try {
		const key = `workHub.recent.v1:${context}`;
		let stored = [];
		try {
			stored = JSON.parse(localStorage.getItem(key) || '[]');
		} catch (_) {}
		const history = Array.isArray(stored)
			? [...new Set(stored.filter((id) => /^\d+$/.test(String(id))).map(String))]
			: [];
		localStorage.setItem(
			key,
			JSON.stringify([appId, ...history.filter((id) => id !== appId)].slice(0, 5)),
		);
	} catch (_) {
		// 保存が禁止・破損していても、業務アプリの起動は継続する。
	}
	window.location.replace(target);
})();
