/* WorkHub共通画面の常設キャラクター。認証・フォーム送信・DAO処理には介入しない。 */
'use strict';
(async () => {
	const host = document.getElementById('platform-robo-character');
	const button = document.getElementById('platform-robo-motion');
	if (!host || !button || typeof KakuichiRobo !== 'function') return;
	const fallback = host.querySelector('img')?.cloneNode(true);
	const key = 'workHub.robo.motionStopped.v1';
	let stopped = false;
	try {
		stopped = localStorage.getItem(key) === 'true';
	} catch (_) {}
	const robo = new KakuichiRobo(host, { size: 128, state: 'idle', animate: !stopped });
	try {
		await robo.ready;
	} catch (_) {
		// 素材を読み込めなくても業務画面を継続し、利用可能な静止画へ戻す。
		robo.destroy();
		if (fallback) host.replaceChildren(fallback);
		return;
	}
	function updateButton() {
		button.textContent = stopped ? '動きを再生' : '動きを停止';
		button.setAttribute('aria-pressed', String(stopped));
		button.setAttribute(
			'aria-label',
			stopped ? 'カクイチクンの動きを再開' : 'カクイチクンの動きを停止',
		);
	}
	button.hidden = false;
	updateButton();
	button.addEventListener('click', () => {
		stopped = !stopped;
		stopped || workmode ? robo.stop() : robo.start();
		updateButton();
		document.dispatchEvent(new CustomEvent('workhub:robo-motion', { detail: { stopped } }));
		try {
			localStorage.setItem(key, String(stopped));
		} catch (_) {}
	});
	host.closest('.platform-robo').dataset.roboReady = 'true';
	// 実際に表示された通知にだけ表情を連動する。送信完了・保存成功を独自に推測しない。
	const toast = document.getElementById('toast');
	const pageError =
		host.closest('.platform-robo').dataset.pageError === 'true' ||
		Boolean(document.querySelector('.alert.error'));
	let displayed = '';
	let agentState = '';
	let interactionState = '';
	let pairState = '';
	let workmode = host.closest('.platform-robo').dataset.workmode === 'true';
	function reflectMessage() {
		const tone = toast && !toast.hidden ? toast.dataset.tone : '';
		const state =
			(workmode ? 'resting' : '') ||
			interactionState ||
			(tone === 'error' || pageError
				? 'error'
				: agentState || (tone === 'success' ? 'success' : pairState || 'idle'));
		if (state === displayed && host.dataset.workmode === String(workmode)) return;
		host.dataset.workmode = String(workmode);
		displayed = state;
		robo.setState(state, { animate: !stopped && !workmode });
	}
	reflectMessage();
	function syncStopped(value) {
		if (stopped === value) return;
		stopped = value;
		stopped || workmode ? robo.stop() : robo.start();
		updateButton();
	}
	document.addEventListener('workhub:robo-motion', e => syncStopped(e.detail?.stopped === true));
	window.addEventListener('storage', e => { if (e.key === key && stopped !== (e.newValue === 'true')) document.dispatchEvent(new CustomEvent('workhub:robo-motion', {detail:{stopped:e.newValue === 'true'}})); });
	document.addEventListener('workhub:robo-pair-gesture', e => {
		pairState = e.detail?.state === 'walking' ? 'walking' : '';
		reflectMessage();
	});
	document.addEventListener('workhub:robo-workmode', (event) => {
		workmode = event.detail?.busy === true;
		reflectMessage();
	});
	// マウス反応の表示だけを一時的に優先する。操作終了後は案内・通知の表情へ戻す。
	document.addEventListener('workhub:robo-gesture', (event) => {
		const value = event.detail?.state || '';
		if (
			![
				'',
				'fleeing',
				'grabbed',
				'grabbed-head',
				'grabbed-body',
				'landing',
				'petting',
				'resting',
				'yawning',
				'sleeping',
				'waking',
				'tripping',
				'shy',
				'celebrating',
				'walking',
				'looking-around',
				'jumping',
				'stretching',
			].includes(value)
		)
			return;
		interactionState = value;
		reflectMessage();
	});
	document.addEventListener('workhub:robo-look', (event) => {
		if (stopped || workmode || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			robo.setGaze(0, 0);
			return;
		}
		if (Number.isFinite(event.detail?.x) && Number.isFinite(event.detail?.y))
			robo.setGaze(event.detail.x, event.detail.y);
	});
	// エージェントの表示状態だけを受け取る。イベント経由で起動・保存・外部送信は実行しない。
	document.addEventListener('workhub:robo-state', (event) => {
		const value = event.detail?.state || '';
		if (!['', 'greeting', 'thinking', 'speaking', 'error'].includes(value)) return;
		agentState = value;
		reflectMessage();
	});
	let idleTimer;
	let faceIndex = 0;
	function beginIdleFaces() {
		clearInterval(idleTimer);
		idleTimer = setInterval(() => {
			// 動作停止・非表示タブ・OSの動作抑制では、待機中の自動表情変化も止める。
			if (
				stopped ||
				document.hidden ||
				displayed !== 'idle' ||
				matchMedia('(prefers-reduced-motion: reduce)').matches
			)
				return;
			robo.setExpression(['normal', 'smile', 'wink', 'smile'][faceIndex++ % 4]);
		}, 6500);
	}
	beginIdleFaces();
	window.addEventListener('pagehide', () => clearInterval(idleTimer));
	window.addEventListener('pageshow', beginIdleFaces);
	if (toast) {
		const observer = new MutationObserver(reflectMessage);
		observer.observe(toast, { attributes: true, attributeFilter: ['hidden', 'data-tone'] });
		window.addEventListener('pagehide', () => observer.disconnect());
		// 戻る・進むでページが復元された場合も、通知と表情の連動を再開する。
		window.addEventListener('pageshow', () => {
			observer.observe(toast, { attributes: true, attributeFilter: ['hidden', 'data-tone'] });
			reflectMessage();
		});
	}
	// サーバーが保存を確定して発行した通知だけを祝う。お気に入りやメール下書きを保存完了とは扱わない。
	const operation = document.querySelector('[data-operation-notice]');
	if (operation && /保存しました|登録しました/.test(operation.textContent)) {
		document.dispatchEvent(new CustomEvent('workhub:robo-celebrate'));
	}
})();
