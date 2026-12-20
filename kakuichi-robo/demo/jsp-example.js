// 実際のServlet連携では、保存のHTTP応答やAI処理の開始・終了を受け取った場所でsetStateを呼ぶ。
'use strict';
(async () => {
	const status = document.getElementById('jsp-status');
	const robo = new KakuichiRobo('#jsp-robo', {size:240, animate:false});
	try {
		await robo.ready;
		status.textContent = '表示の準備ができました。';
	} catch (_) {
		status.textContent = '素材の配置先を確認してください。';
		return;
	}
	document.querySelectorAll('[data-robo-state]').forEach(button => button.addEventListener('click', () => {
		robo.setState(button.dataset.roboState);
		status.textContent = `表示状態：${button.textContent}`;
	}));
	document.getElementById('jsp-stop').addEventListener('click', () => {
		robo.stop();
		status.textContent = 'アニメーションを停止しました。';
	});
})();
