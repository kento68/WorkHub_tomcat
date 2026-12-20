/* 問い合わせ種別に応じて不具合の4項目を表示する。入力値の採否・必須判定はサーバーでも再確認する。 */
'use strict';
(() => {
	const form = document.getElementById('inquiry-form');
	const fields = document.getElementById('bug-report-fields');
	if (!form || !fields) return;
	const type = form.elements.namedItem('type');
	const body = form.elements.namedItem('body');
	/** 種別を切り替えても入力途中の値は画面内に残し、対象外の項目は送信しない。 */
	function reflectType() {
		const bug = type.value === '不具合報告';
		fields.hidden = !bug;
		// 非表示にするだけでは古い入力が送信されるため、対象外の項目は送信自体を止める。
		fields.disabled = !bug;
		for (const input of fields.querySelectorAll('textarea,select')) input.required = bug;
		body.required = !bug;
		document.getElementById('inquiry-body-label').textContent = bug
			? '補足（任意）'
			: '問い合わせ内容';
		document.getElementById('inquiry-body-required').hidden = bug;
		body.setAttribute('aria-required', String(!bug));
	}
	type.addEventListener('change', reflectType);
	// 戻る・進むで復元された選択値にも、表示と必須条件を合わせ直す。
	window.addEventListener('pageshow', reflectType);
	reflectType();
})();
