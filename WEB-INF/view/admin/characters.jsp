<%@ include file="../header.jspf" %>
<div class="page-heading"><div><p class="eyebrow">ADMINISTRATION</p><h1>キャラクター設定</h1></div></div>
<%@ include file="nav.jspf" %>
<section class="panel">
    <h2>表示するキャラクター</h2>
    <p class="muted">全利用者に共通の設定です。保存後、各画面の再表示・移動時に反映されます。選択しただけでは変更されません。</p>
    <% if (!characterSettingsAvailable) { %>
    <div class="alert error" role="alert">設定を取得できません。DB接続と update.sql の適用を確認してください。取得できない間はキャラクターを非表示にし、設定変更を停止します。</div>
    <% } else { %>
    <p class="character-current"><strong>現在の保存済み設定：</strong><%= "robo".equals(characterMode) ? "カクイチクンのみ" : "cat".equals(characterMode) ? "tomcatのみ" : "both".equals(characterMode) ? "両方表示" : "非表示" %></p>
    <% } %>
    <% if (request.getAttribute("error") != null) { %>
    <div class="alert error" role="alert"><%= View.h(request.getAttribute("error")) %></div>
    <% } %>
    <form method="post" action="<%= ctx %>/admin/characters">
        <input type="hidden" name="csrf" value="<%= View.h(token) %>">
        <fieldset class="character-options" <%= characterSettingsAvailable ? "" : "disabled" %>>
            <legend>表示モード</legend>
            <label class="character-option"><input type="radio" name="character_mode" value="robo" required <%= "robo".equals(characterMode) ? "checked" : "" %>><span><strong>カクイチクンのみ</strong><small>業務案内・自律動作</small></span></label>
            <label class="character-option"><input type="radio" name="character_mode" value="cat" <%= "cat".equals(characterMode) ? "checked" : "" %>><span><strong>tomcatのみ</strong><small>装飾・自律動作（会話案内なし）</small></span></label>
            <label class="character-option"><input type="radio" name="character_mode" value="both" <%= "both".equals(characterMode) ? "checked" : "" %>><span><strong>両方表示</strong><small>リード付きのお散歩・業務案内</small></span></label>
            <label class="character-option"><input type="radio" name="character_mode" value="none" <%= "none".equals(characterMode) ? "checked" : "" %>><span><strong>非表示</strong><small>キャラクターを表示しない</small></span></label>
        </fieldset>
        <button class="button primary" type="submit" <%= characterSettingsAvailable ? "" : "disabled" %>>設定を保存</button>
    </form>
</section>
<section class="panel character-spec-panel" aria-labelledby="character-spec-title">
    <h2 id="character-spec-title">キャラクター仕様・操作方法</h2>
    <p class="muted">表示モードにかかわらず、各キャラクターの機能を確認できます。見出しをクリックすると開閉できます。</p>
    <div class="character-spec-grid">
        <details class="character-spec" open>
            <summary><span><strong>カクイチクン</strong><small>業務案内エージェント</small></span></summary>
            <dl>
                <dt>業務案内</dt><dd>短くクリックすると案内を開閉。アプリ検索・起動案内、WorkHubの操作方法、問い合わせや接続トラブルの案内に対応します。生成AIではなく定義済みの案内と公開アプリ情報を使用します。</dd>
                <dt>自律行動</dt><dd>空き領域を歩行し、方向転換・ジャンプ・見回し・伸びを行います。マウスの方向へ視線を向け、背後から近づくと煙を出して逃走することがあります。</dd>
                <dt>クリック・長押し</dt><dd>短くクリック（Enter・Spaceでも可）で案内を開閉。長押ししてドラッグすると移動できます。頭と胴体で反応が異なります。</dd>
                <dt>なでる</dt><dd>頭の上でマウスを左右に動かすと、笑顔とハートで反応します。</dd>
                <dt>休憩・居眠り</dt><dd>45秒無操作であくび・休憩、75秒で居眠り。近づく、または操作すると起きます。</dd>
                <dt>登録・保存成功</dt><dd>ジャンプ・拍手・紙吹雪でお祝いします。</dd>
            </dl>
        </details>
        <details class="character-spec" open>
            <summary><span><strong>tomcat</strong><small>装飾・自律行動キャラクター（会話案内なし）</small></span></summary>
            <dl>
                <dt>自律行動</dt><dd>元の足の形を活かした歩行、しっぽの揺れ、方向転換・加減速・ジャンプ。空いている場所を探して移動します。</dd>
                <dt>マウスへの反応</dt><dd>約220px以内の動くカーソルに興味を示し、追跡します。近くでにおいを嗅ぐ仕草やじゃれる動作、急接近時に驚く動作を行います。</dd>
                <dt>短くクリック</dt><dd>なでられたような反応をし、<code>purr();</code> を表示します。</dd>
                <dt>7回連続クリック</dt><dd>約0.9秒以内の間隔で7回短くクリックすると、専用の遊び場へ移動します。長押しは回数に含みません。遊び場からはホームに戻れます。</dd><dt>仲良し度</dt><dd>個人アカウントでログインし、遊びの記録をDBへ保存します。20・40・60・80・100で新しいモーションが解放されます。通常画面でもなでたときの反応が変化します。</dd>
                <dt>長押し（約0.55秒）</dt><dd>リードを表示し、カーソルについて歩く手動お散歩モードに切り替えます。マウスではボタンを離しても継続します。タッチ操作では離すと解除します。</dd>
                <dt>手動散歩の解除</dt><dd>猫の再クリック、Escキー、業務画面の操作などで解除します。</dd>
                <dt>コード風の吹き出し</dt><dd><code>meow();</code> <code>tomcat.meow();</code> <code>meow(&quot;nya&quot;);</code> などを動作に応じて表示します。45秒無操作で居眠りします。</dd>
            </dl>
        </details>
        <details class="character-spec character-spec-wide" open>
            <summary><span><strong>両方表示時のお散歩</strong><small>カクイチクン ＋ tomcat</small></span></summary>
            <dl>
                <dt>自動ペア散歩</dt><dd>条件がそろうとtomcatがカクイチクンの横に合流し、手元と猫の首元をリードでつないで一緒に歩きます。歩行速度・停止・方向転換を連動させます。</dd>
                <dt>手動お散歩</dt><dd>tomcatを長押しすると、カクイチクンとのペア散歩からマウス追従のお散歩に切り替えられます。</dd>
                <dt>散歩の中断</dt><dd>十分な移動スペースがない場合はペア散歩を中断または開始せず、単独行動に戻ることがあります。キャラクターへの接近や業務操作時にも停止・中断します。</dd>
            </dl>
        </details>
    </div>
    <div class="character-spec-note"><strong>共通仕様</strong><p>ボタン・入力欄・アプリカードなどを避けて移動します。入力や案内中は自律動作を控えます。両方表示時の停止操作は2体に共通です。「動きを停止」や端末の動きを減らす設定にも対応します。非表示モードではキャラクターを表示しません。</p></div>
</section>
<%@ include file="../footer.jspf" %>
