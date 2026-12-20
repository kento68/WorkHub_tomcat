/* デモ操作だけを担当する。既存アプリはこのファイルを読み込む必要がない。 */
'use strict';
(async () => {
	const ui = Object.fromEntries(['state','expression','pose','view','motion','size','animate','visible'].map(id => [id,document.getElementById(id)]));
	const status = document.getElementById('demo-status');
	let manifest;
	try {
		const response = await fetch('../assets/manifest.json');
		if (!response.ok) throw new Error('素材一覧を取得できませんでした。');
		manifest = await response.json();
	} catch (_) { status.textContent = 'HTTPサーバー経由でデモを開いてください。READMEに起動手順があります。'; return; }
	for (const [id,key] of [['expression','expressions'],['pose','poses'],['view','views']]) {
		for (const [value,label] of Object.entries(manifest[key])) {
			const option = document.createElement('option'); option.value = value; option.textContent = label; ui[id].append(option);
		}
	}
	const robo = new KakuichiRobo('#robo', {size:300, animate:false});
	let timers = [];
	function cancelSequence() { timers.forEach(clearTimeout); timers=[]; document.getElementById('ai-demo').disabled=false; }
	function sync() {
		ui.expression.value=robo.expression; ui.pose.value=robo.pose; ui.view.value=robo.view; ui.motion.value=robo.motion;
		ui.animate.checked=robo.playing; ui.visible.checked=!robo.element.hidden;
		document.getElementById('view-note').hidden=robo.view==='front';
		document.getElementById('size-value').value=`${ui.size.value}px`;
		document.getElementById('code-example').textContent=`const robo = new KakuichiRobo('#robo', {\n  size: ${ui.size.value}, animate: ${robo.playing},\n  expression: '${robo.expression}', pose: '${robo.pose}', view: '${robo.view}'\n});\nawait robo.ready;\nrobo.${robo.playing ? `start('${robo.motion}')` : 'stop()'};`;
	}
	try { await robo.ready; } catch (_) { status.textContent='素材を読み込めません。HTTP経由の配置先を確認してください。'; return; }
	document.getElementById('ai-demo').disabled=false; document.getElementById('reset').disabled=false;
	status.textContent='正面・通常のカクイチクンです。'; sync();
	ui.state.addEventListener('change', () => {
		cancelSequence(); if (!ui.state.value) return;
		robo.setState(ui.state.value,{animate:ui.animate.checked}); sync(); status.textContent=`状態：${ui.state.selectedOptions[0].textContent}`;
	});
	for (const id of ['expression','pose','view','motion']) ui[id].addEventListener('change', () => {
		cancelSequence(); ui.state.value='';
		robo.setExpression(ui.expression.value).setPose(ui.pose.value).setView(ui.view.value);
		if (ui.animate.checked) robo.start(ui.motion.value); else robo.motion=ui.motion.value;
		sync(); status.textContent=`${manifest.expressions[robo.expression]} / ${manifest.poses[robo.pose]} / ${manifest.views[robo.view]}`;
	});
	ui.animate.addEventListener('change', () => { cancelSequence(); ui.animate.checked ? robo.start(ui.motion.value) : robo.stop(); sync(); status.textContent=robo.playing?'アニメーションを開始しました。':'静止画に戻しました。'; });
	ui.visible.addEventListener('change', () => { ui.visible.checked?robo.show():robo.hide(); status.textContent=ui.visible.checked?'表示しました。':'非表示にしました。'; });
	ui.size.addEventListener('input', () => { robo.setSize(Number(ui.size.value)); sync(); });
	document.getElementById('reset').addEventListener('click', () => { cancelSequence(); robo.setView('front').setState('normal',{animate:false}).setSize(300).show(); ui.state.value='normal';ui.size.value='300';sync();status.textContent='初期状態に戻しました。'; });
	document.getElementById('ai-demo').addEventListener('click', () => {
		cancelSequence(); document.getElementById('ai-demo').disabled=true; robo.show().setView('front').setState('thinking');ui.state.value='thinking';sync();status.textContent='デモ：質問を考えています。';
		timers.push(setTimeout(() => {robo.setState('speaking');ui.state.value='speaking';sync();status.textContent='デモ：回答を表示しています。';},1600));
		timers.push(setTimeout(() => {robo.setState('success');ui.state.value='success';sync();status.textContent='デモ：回答が完了しました。';document.getElementById('ai-demo').disabled=false;},3800));
	});
	const reduced=matchMedia('(prefers-reduced-motion: reduce)');
	function motionNote() { document.getElementById('motion-note').textContent=reduced.matches?'OSの設定により、動きを停止しています。':'動作は「アニメーションを再生」で開始できます。'; }
	reduced.addEventListener('change',motionNote);motionNote();
	document.getElementById('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(document.getElementById('code-example').textContent);status.textContent='設定コードをコピーしました。';}catch(_){status.textContent='コード欄から選択してコピーしてください。';}});

	function gallery(kind) {
		const grid=document.getElementById('asset-gallery');grid.replaceChildren();
		const entries=kind==='expressions'?manifest.variants.filter(v=>v.file.startsWith('expression-')):kind==='poses'?manifest.variants.filter(v=>v.file.startsWith('pose-')):manifest.variants.filter(v=>['front-normal','front-smile','three-quarter','side','back'].includes(v.file));
		for (const item of entries) {
			const card=document.createElement('article');card.className='asset-card';
			const img=document.createElement('img');img.src=`../assets/svg/${item.file}.svg`;img.alt=`カクイチクン：${manifest.expressions[item.expression]}、${manifest.poses[item.pose]}、${manifest.views[item.view]}`;img.loading='lazy';img.width=256;img.height=256;
			const heading=document.createElement('h3');heading.textContent=kind==='expressions'?manifest.expressions[item.expression]:kind==='poses'?manifest.poses[item.pose]:item.file==='front-smile'?'正面・笑顔':manifest.views[item.view];
			const caption=document.createElement('p');caption.textContent=item.file+(item.view==='front'?'':' / 暫定案');
			const links=document.createElement('div');links.className='asset-links';
			for(const [label,url]of [['SVG',`../assets/svg/${item.file}.svg`],['PNG',`../assets/png/${item.file}-1024.png`]]){const a=document.createElement('a');a.textContent=label;a.href=url;a.download='';links.append(a);}
			const button=document.createElement('button');button.type='button';button.textContent='試す';button.addEventListener('click',()=>{cancelSequence();robo.setView(item.view).setExpression(item.expression).setPose(item.pose).stop().show();ui.state.value='';sync();status.textContent=`表示中：${heading.textContent}`;document.getElementById('playground').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});});
			links.append(button);card.append(img,heading,caption,links);grid.append(card);
		}
		document.querySelectorAll('[data-gallery]').forEach(button=>{const selected=button.dataset.gallery===kind;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});
	}
	document.querySelectorAll('[data-gallery]').forEach(button=>button.addEventListener('click',()=>gallery(button.dataset.gallery)));
	gallery('expressions');
})();
