<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" import="util.View,dao.UserDAO" %>
<% String ctx=request.getContextPath(); UserDAO.Identity player=(UserDAO.Identity)session.getAttribute("tomcatUser"); %>
<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>tomcat playground | WorkHub</title><link rel="icon" href="<%=ctx%>/images/logo.svg"><link rel="stylesheet" href="<%=ctx%>/css/workhub-cat.css?v=1.8.2"><link rel="stylesheet" href="<%=ctx%>/css/tomcat-play.css?v=1.8.2"><script src="<%=ctx%>/js/tomcat-motion.js?v=1.8.2" defer></script>
		<script src="<%=ctx%>/js/tomcat-play.js?v=20261126.18" defer></script></head>
<body class="play-page" data-layout-owner="<%=player.id()%>" data-bond-url="<%=ctx%>/tomcat-bond" data-csrf="<%=View.h(session.getAttribute("csrf"))%>">

<%-- 画面上部：ログイン者とWorkHubへの戻り口。 --%>
<header class="play-header">
  <div class="play-header-main">
    <span class="eyebrow">WORKHUB / SECRET ROOM</span>
    <h1>tomcat<span>.play();</span></h1>
    <p>仕事の合間に、ちょっとだけ猫と遊ぼう。<strong><%=View.h(player.name())%></strong> 専用のtomcatルームです。</p>
    <div class="hero-chips" hidden aria-label="遊び場の特徴">
      <span>🐾 自由行動エリアを大きく表示</span>
      <span>🎮 一画面で完結</span>
      <span>💾 仲良し度はログイン者ごとに保存</span>
      <span>✨ 仲良し度に応じてモーション解放</span>
    </div>
  </div>
  <div class="play-header-side">
    <a class="back" href="<%=ctx%>/home">← WorkHubに戻る</a>
    <form method="post" action="<%=ctx%>/tomcat-logout" class="bond-logout"><input type="hidden" name="csrf" value="<%=View.h(session.getAttribute("csrf"))%>"><button type="submit">ログアウト</button></form>
  </div>
</header>
<main class="play-layout">
  <section class="play-main">
    <div class="play-shell play-panel">
      
<%-- 遊具・家具・操作パレット。ドラッグイベントはJSで管理。 --%>
<div class="control-dock">
        <div class="dock-block">
          <div class="dock-title"><span>🎲</span><strong>遊びモード</strong><small>ドラッグして遊び場へ</small></div>
          <div class="palette-tabs" role="group" aria-label="アイテム分類"><button id="tab-toys" type="button" aria-pressed="true">遊び・おもちゃ</button><button id="tab-furniture" type="button" aria-pressed="false">生活設備</button></div><div id="toy-palette"><div class="play-modes" role="group" aria-label="遊びの種類">
            <button type="button" data-mode="free" aria-pressed="true"><span class="play-icon">🐾</span><strong>自由行動</strong><small>ひとりでお散歩</small></button>
            <button type="button" data-mode="feather" aria-pressed="false"><span class="play-icon"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/feather.svg" alt="" draggable="false"></span><strong>猫じゃらし</strong><small>カーソルを追いかける</small></button>
            <button type="button" data-mode="laser" aria-pressed="false"><span class="play-icon"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/laser.svg" alt="" draggable="false"></span><strong>レーザー</strong><small>赤い光を追う</small></button>
            <button type="button" data-mode="ball" aria-pressed="false"><span class="play-icon"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/ball.svg" alt="" draggable="false"></span><strong>ボール</strong><small>転がして遊ぶ</small></button>
            <button type="button" data-mode="mouse" aria-pressed="false"><span class="play-icon"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/mouse.svg" alt="" draggable="false"></span><strong>ネズミ</strong><small>捕まえて遊ぶ</small></button>
            <button type="button" data-mode="feed" aria-pressed="false"><span class="play-icon"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/feed.svg" alt="" draggable="false"></span><strong>ごはん</strong><small>おやつタイム</small></button>
            <button type="button" data-mode="pet" aria-pressed="false"><span class="play-icon"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/pet.svg" alt="" draggable="false"></span><strong>なでる</strong><small>ゴロゴロさせる</small></button>
            <button type="button" data-mode="leash" aria-pressed="false"><span class="play-icon"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/leash.svg" alt="" draggable="false"></span><strong>リード散歩</strong><small>一緒に歩く</small></button>
            <button type="button" data-mode="hide" aria-pressed="false"><span class="play-icon">📦</span><strong>かくれんぼ</strong><small>箱から探す</small></button>
            <button type="button" data-mode="course" aria-pressed="false"><span class="play-icon">🏁</span><strong>ミニコース</strong><small>3つの目印</small></button>
            <button type="button" data-mode="nap" aria-pressed="false"><span class="play-icon">💤</span><strong>お昼寝</strong><small>ゆっくり休む</small></button>
          </div>
          <div class="toy-toolbar" role="group" aria-label="追加のおもちゃ"><strong>おもちゃ</strong>
          <button type="button" data-mode="yarn" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/yarn.svg" alt="" draggable="false">毛糸玉</button><button type="button" data-mode="butterfly" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/butterfly.svg" alt="" draggable="false">ちょうちょ</button><button type="button" data-mode="bell" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/bell.svg" alt="" draggable="false">鈴</button><button type="button" data-mode="scratch" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/scratch.svg" alt="" draggable="false">爪とぎ</button><button type="button" data-mode="tunnel" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/tunnel.svg" alt="" draggable="false">トンネル</button><button type="button" data-mode="bubble" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/bubble.svg" alt="" draggable="false">シャボン玉</button><button type="button" data-mode="paper" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/paper.svg" alt="" draggable="false">紙ボール</button><button type="button" data-mode="robotmouse" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/robotmouse.svg" alt="" draggable="false">自走ネズミ</button><button type="button" data-mode="fishing" aria-pressed="false"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/fishing.svg" alt="" draggable="false">魚釣り</button><button type="button" data-mode="starball" data-item-unlock="60" aria-pressed="false" disabled><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/starball.svg" alt="" draggable="false">星ボール</button></div>
</div><div id="furniture-palette" hidden><div class="furniture-grid"><button type="button" data-furniture="tower" title="ドラッグで設置・クリックでも設置"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/tower.svg" alt="" draggable="false"><strong>キャットタワー</strong></button><button type="button" data-furniture="cushion" title="ドラッグで設置・クリックでも設置"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/cushion.svg" alt="" draggable="false"><strong>クッション</strong></button><button type="button" data-furniture="water" title="ドラッグで設置・クリックでも設置"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/water.svg" alt="" draggable="false"><strong>水飲み場</strong></button><button type="button" data-furniture="hammock" title="ドラッグで設置・クリックでも設置"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/hammock.svg" alt="" draggable="false"><strong>ハンモック</strong></button><button type="button" data-furniture="window" title="ドラッグで設置・クリックでも設置"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/window.svg" alt="" draggable="false"><strong>窓</strong></button><button type="button" data-furniture="aquarium" title="ドラッグで設置・クリックでも設置"><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/aquarium.svg" alt="" draggable="false"><strong>水槽</strong></button><button type="button" data-furniture="royalbed" data-item-unlock="80" disabled><img class="toy-icon" src="<%=ctx%>/images/tomcat-toys/royalbed.svg" alt="" draggable="false"><strong>特別ベッド</strong></button></div><p class="furniture-hint">ドラッグで設置・移動。設備をクリックすると猫が遊びます。パレットへ戻すと片付きます。</p></div>
        </div>
        <div class="dock-strip">
          <div class="dock-title compact"><span>🎨</span><strong>お部屋</strong></div>
          <div class="themes" role="group" aria-label="背景">
            <button type="button" data-theme="room" aria-pressed="true">🛋️ リビング</button>
            <button type="button" data-theme="garden" aria-pressed="false">🌿 庭</button>
            <button type="button" data-theme="terminal" aria-pressed="false">💻 開発室</button><button type="button" data-theme="night" aria-pressed="false">🌙 夜</button>
          </div>
          <div class="dock-title compact"><span>⚡</span><strong>コマンド</strong></div>
          <div class="command-list compact-commands">
            <button type="button" data-command="meow">meow();</button>
            <button type="button" data-command="jump">jump();</button>
            <button type="button" data-command="pet">purr();</button>
            <button type="button" data-command="nap">sleep();</button>
            <button type="button" data-command="wake">wakeUp();</button>
          </div>
        </div>
      </div>
      <div class="stage-card">
        <div class="play-stage-head">
          <div>
            <span class="eyebrow">PLAY AREA</span>
            <h2 id="mode-title">自由行動</h2>
          </div>
          <div class="play-actions"><button id="pause" type="button" aria-pressed="false">一時停止</button><button id="center" type="button">呼び寄せる</button><button id="clear-toy" type="button" aria-pressed="false" title="猫がおもちゃを順番に家へ運ぶ／再クリックで中止">片付け</button><button id="home-cat" type="button">⌂ おうち</button><button id="park-toy" type="button" disabled title="今のおもちゃを遊び場に置いておく">＋ 置く</button><button id="life-settings" type="button" title="生活・演出・アルバム">⚙ 生活設定</button><button id="focus-play" type="button" aria-pressed="false">拡大</button></div>
        </div>
        <p id="instructions">自由に歩くtomcatを眺めたり、クリックしてなでたりできます。</p>
        
<%-- 自由行動エリア。位置情報はステージ内座標で統一。 --%>
<div id="stage" class="stage" data-theme="room" tabindex="0" aria-label="遊び場。矢印キーで目標を動かし、Enterで遊ぶ">
          <div id="season-decor" class="season-decor" aria-hidden="true"></div><div id="robo-visitor" hidden aria-hidden="true"><img src="<%=ctx%>/kakuichi-robo/assets/png/front-smile-256.png" alt=""><span>hello();</span></div><div class="action-terminal" id="action-terminal" data-state="idle" aria-label="tomcatの現在の行動">
            <div class="action-terminal-head"><span class="action-terminal-dot" aria-hidden="true"></span><span>tomcat / state</span><span id="action-state-mode">FREE</span></div>
            <div class="action-terminal-code"><span class="action-prompt">&gt;</span> <code><span class="action-object">tomcat.</span><span id="action-state-function">idle</span><span class="action-punctuation">();</span></code></div>
            <div id="action-state-caption" class="action-terminal-caption">待機中</div>
          </div><div id="room-items" class="room-items" aria-label="配置済みアイテム"></div><div class="stage-decoration" aria-hidden="true"><span>tomcat / playground</span><i></i><i></i><i></i></div><button id="cat-house" type="button" class="cat-house" aria-label="猫の家。クリックで出入り、ドラッグで移動、遊具を落として収納" title="クリックで帰宅・外出／ドラッグで移動／遊具を落として収納" data-occupied="false"><svg viewBox="0 0 168 132" aria-hidden="true"><ellipse cx="84" cy="121" rx="75" ry="9" fill="#24433a" opacity=".13"/><path d="M21 57H147V119H21Z" fill="#f4d9ad" stroke="#895b39" stroke-width="2.5"/><path d="M8 58 84 8 160 58 149 65 84 22 19 65Z" fill="#b76a4c" stroke="#824a36" stroke-width="2.5" stroke-linejoin="round"/><path d="M55 119V88Q55 62 84 62Q113 62 113 88V119Z" fill="#634a40"/><path d="M60 116Q84 102 108 116V119H60Z" fill="#96b7a3"/><rect x="29" y="69" width="20" height="24" rx="4" fill="#b8e1e9" stroke="#895b39" stroke-width="2"/><path d="M39 69V93M29 81H49" stroke="#fff" stroke-width="2"/><rect x="119" y="69" width="20" height="24" rx="4" fill="#b8e1e9" stroke="#895b39" stroke-width="2"/><path d="M129 69V93M119 81H139" stroke="#fff" stroke-width="2"/><rect x="57" y="40" width="54" height="16" rx="4" fill="#fff4dd"/><text x="84" y="51" text-anchor="middle" font-family="monospace" font-size="11" font-weight="bold" fill="#70442d">tomcat</text><g class="house-sleeper" fill="#f8dc75" stroke="#2c2823" stroke-width="1.5"><path d="M65 104V87L73 92Q83 87 94 92L103 87V104Q84 115 65 104Z"/><path d="M73 99q4 4 8 0m6 0q4 4 8 0" fill="none"/></g></svg><span class="house-label">猫の家・収納</span><span class="house-zzz">Z z</span></button><div id="toy" class="toy" hidden role="button" tabindex="0" aria-label="おもちゃを移動（ドラッグ）"></div><div id="tidy-carry" class="tidy-carry" hidden aria-hidden="true"></div><div id="effect" class="effect" hidden aria-hidden="true"></div><div id="hiding" class="hiding" hidden><button type="button" data-box="0">箱 A</button><button type="button" data-box="1">箱 B</button><button type="button" data-box="2">箱 C</button></div><div id="course" class="course" hidden><button type="button" aria-label="目印1">1</button><button type="button" aria-label="目印2">2</button><button type="button" aria-label="目印3">3</button></div><svg id="play-lead" class="play-lead" aria-hidden="true" hidden><path/></svg><div id="play-cat" class="workhub-cat" role="button" tabindex="0" aria-label="tomcatをなでる"><div class="wh-cat-shadow"></div><div class="wh-cat-bubble"><code>meow();</code></div><div class="wh-cat-motion"><svg class="wh-cat-art" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260.162 184.413" width="260.162" height="184.413"><%@ include file="tomcat-art.jspf" %>
<g id="life-accessory-art" pointer-events="none" visibility="hidden"><path d="M150 102 Q167 123 192 126" fill="none" stroke="#397d9a" stroke-width="7" stroke-linecap="round"/><circle cx="173" cy="119" r="6" fill="#f5c454" stroke="#815c23" stroke-width="1.5"/><g id="life-ribbon-art" visibility="hidden" fill="#e66a84" stroke="#a23c58" stroke-width="2"><path d="M171 120 154 106 152 125Z M175 120 192 106 194 125Z"/><circle cx="173" cy="120" r="5"/></g></g></svg></div></div></div>
        <div class="stage-footer"><span id="status" role="status" aria-live="polite">tomcat is ready.</span><span class="keyboard"><span id="tidy-count" hidden></span> <span id="room-count">設備・遊具 0/8</span> <button id="layout-reset" type="button">配置リセット</button></span></div>
      </div>
      <div class="tips-row" aria-label="遊び方のヒント">
        <div class="tip-card"><strong>🐾 おすすめ</strong><small>猫の家をクリックすると帰宅・外出できます。</small></div>
        <div class="tip-card"><strong>💡 ポイント</strong><small>ミニコースやかくれんぼを成功すると、より多くポイントを獲得できます。</small></div>
        <div class="tip-card"><strong>⌨ ショートカット</strong><small>矢印キーでカーソル移動、Enterで実行、Escで一時停止できます。</small></div>
      </div>
    </div>
  </section>
  
<%-- 個人別仲良し度・解放済みモーション・バッジ。 --%>
<aside class="play-info">
    <div class="play-panel status-panel"><span class="eyebrow">CAT STATUS</span><h2>tomcatの状態</h2><div class="meter"><label for="friend">なかよし度</label><progress id="friend" value="0" max="100"></progress><output id="friend-val">0</output></div><p id="bond-rank" class="bond-rank">読み込み中</p><p id="bond-next" class="note"></p><p id="bond-save" role="status" class="note">記録を読み込み中</p><div class="meter"><label for="energy">元気</label><progress id="energy" value="100" max="100"></progress><output id="energy-val">100</output></div><div class="meter"><label for="full">満腹度</label><progress id="full" value="60" max="100"></progress><output id="full-val">60</output></div><div class="stats"><div><small>遊んだ回数</small><strong id="count">0</strong></div><div><small>獲得バッジ</small><strong id="badge-count">0</strong></div></div><p class="note">状態は遊びの演出です。放置しても悪化しません。</p></div>
    <div class="play-panel"><h2>仲良しモーション</h2><div id="bond-motions" class="command-list"><button data-special="greet" data-unlock="20" type="button" disabled>greet(); · 20</button><button data-special="stretch" data-unlock="40" type="button" disabled>stretch(); · 40</button><button data-special="happy" data-unlock="60" type="button" disabled>happy(); · 60</button><button data-special="snuggle" data-unlock="80" type="button" disabled>snuggle(); · 80</button><button data-special="love" data-unlock="100" type="button" disabled>love(); · 100</button></div><p class="note">仲良し度に応じてモーションが解放され、なでたときの反応も変わります。</p></div>
    <div class="play-panel"><h2>バッジ</h2><ul id="badges" class="badges"></ul><button id="reset" type="button" class="reset">遊びの記録をリセット</button><p class="note">記録はログイン者ごとにWorkHubのDBへ保存されます。端末を変えても同じ記録を利用できます。</p></div>
  </aside>
</main>
<%-- 生活設定ダイアログ。部屋やアルバムは端末内の個人別記録。 --%>
<dialog id="life-dialog" class="life-dialog" aria-labelledby="life-title"><div class="life-head"><h2 id="life-title">tomcat.life();</h2><button id="life-close" type="button">閉じる ×</button></div><div class="life-grid"><section><h3>🐾 生活・性格</h3><label>性格 <select id="life-personality"><option value="curious">好奇心旺盛</option><option value="friendly">甘えん坊</option><option value="calm">のんびり屋</option></select></label><p id="life-favorite">お気に入り：まだありません</p><p id="life-mood">気分：ごきげん</p><div class="life-commands"><button data-life-motion="groom" type="button">毛づくろい</button><button data-life-motion="sunbathe" type="button">ひなたぼっこ</button><button data-life-motion="yawn" type="button">あくび</button></div></section><section><h3>🎨 お部屋・演出</h3><label>昼夜 <select id="life-clock"><option value="manual">手動背景</option><option value="auto">時刻に合わせる</option></select></label><label>季節 <select id="life-season"><option value="auto">自動</option><option value="none">なし</option><option value="spring">春</option><option value="summer">夏</option><option value="autumn">秋</option><option value="winter">冬</option></select></label><label>アクセサリー <select id="life-accessory"><option value="none">なし</option><option value="collar">首輪（20）</option><option value="ribbon">リボン（60）</option></select></label><label><input type="checkbox" id="life-sound"> 効果音（合成音）</label><label><input type="checkbox" id="life-visitor"> カクイチクンの訪問</label><button id="visit-now" type="button">カクイチクンを呼ぶ</button></section><section class="life-album"><h3>📷 写真アルバム</h3><p>現在の部屋をイラスト写真として保存（最大5枚・このブラウザ内）。</p><button id="life-photo" type="button">写真を撮る</button><div id="life-photos"></div></section></div><p id="life-message" role="status"></p></dialog><footer class="play-footer">WorkHub · tomcat playground / 非業務・個人別ミニゲーム</footer></body></html>