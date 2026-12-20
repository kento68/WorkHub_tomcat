# カクイチクン 共通キャラクターキット 1.3.1

角一化成の採用済み画像を基準にした、SVG素材・透過PNG・HTML/CSS/JavaScript表示部品です。Web表示では外部ライブラリを使用しません。Java17 / JSP / Servlet / Tomcat9でも利用できます。

## デザインの基準と確認事項

- `assets/reference/adopted-character.png`は支給された採用画像そのものです。正面の頭部・フェイス・耳・胴体・手足をこの画像に合わせてSVGで再構成しました。完全なピクセル一致や、公式のベクター原画の復元ではありません。デモの比較欄で原画像と確認できます。
- `reference.svg`は採用画像と同じウインク・手振りの再現です。`front-normal.svg`が通常状態です。8表情・8ポーズは同じ形状定義から生成し、形や配色の不一致を抑えています。
- 支給ロゴ原本は133×123pxで右端・下端が切れています。KAKUICHIの不足文字を補作せず、採用画像内のロゴを元の向き・色のまま使っています。原本は`original-logo.png`として変更せず保管しています。
- 頭部ロゴのみラスター画像をSVGへ埋め込んでいます。大きく拡大した際のロゴの鮮明さは支給画像の解像度に制限されます。完全なロゴ原本が提供されたら`brand-raster`の画像素材を差し替えます。本体の輪郭はベクターです。
- 斜め向き・側面・背面は、ご指示に基づき正面から派生させた**暫定案**です。正式な側面・背面図ではありません。デモと素材一覧に明記しています。背面・真横では顔の表情は見えません。新しい背面装飾や別のロゴは追加していません。
- 静的SVGにスクリプト・イベント属性・外部画像URLはありません。背景は透明で、地面の影・採用画像右上の飾りは素材へ追加していません。

## フォルダー

```text
kakuichi-robo/
  assets/
    svg/          共通マスター、23種類の素材、ロゴ切り出し用SVG
    png/          23種類×256px/1024pxの透明PNG、ロゴ原寸PNG
    reference/    支給原本2点（未変更）
    manifest.json 素材名・表情・ポーズ・向きの対応表
  css/kakuichi-robo.css
  js/kakuichi-robo.js
  demo/           デザイン比較、切替デモ、JSP組み込み例
  scripts/        SVGの共通生成定義・PNG書き出し処理
  README.md
```

## デモを開く

HTTP経由で`demo/index.html`を開きます。ファイルを直接ダブルクリックした場合は、ブラウザーのfetch制限で操作部品を読み込めません。

単独で確認する場合、キットのフォルダー内で次を実行します。

```powershell
python -m http.server 8766 --bind 127.0.0.1
```

その後、`http://127.0.0.1:8766/demo/index.html`を開きます。Ctrl+Cでサーバーを停止します。

既存Tomcatアプリへ配置する場合は、アプリの公開領域直下へ`kakuichi-robo`をコピーします。

| プロジェクト形式 | 配置先 |
| --- | --- |
| 通常のEclipse Webプロジェクト | `src/main/webapp/kakuichi-robo/` |
| Tomcat版 | Web公開フォルダー直下の`kakuichi-robo/` |
| WorkHubのデモURL | `/WorkHub/kakuichi-robo/demo/index.html` |
| JSP組み込み例 | `/WorkHub/kakuichi-robo/demo/jsp-example.jsp` |

公開用には`assets/`、`css/`、`js/`が必要です。デモが不要なアプリでは`demo/`を省けます。生成スクリプトはWeb公開領域へコピーする必要がありません。既存画面での自動表示・アプリの起動処理・ログイン・DAO・DBは変更しません。

## HTML / JSPへ組み込む

HTMLのheadでCSSとJavaScriptを読み込みます。JSPではコンテキストパスを付けてください。Tomcat9の`javax.servlet.*`やServletのURLマッピングの変更は不要です。

```jsp
<link rel="stylesheet" href="<%= request.getContextPath() %>/kakuichi-robo/css/kakuichi-robo.css">
<script src="<%= request.getContextPath() %>/kakuichi-robo/js/kakuichi-robo.js" defer></script>
<script src="<%= request.getContextPath() %>/js/my-robo-ui.js" defer></script>
```

専用の表示先を用意します。

```html
<div id="robo"></div>
```

`my-robo-ui.js`などの外部JavaScriptで初期化します。WorkHubのCSPに対応するため、インラインスクリプトやonclick属性は使いません。

```javascript
const robo = new KakuichiRobo('#robo', {size:200, animate:false});
robo.ready.then(() => {
  // AI処理を開始したときに指定する
  robo.setState('thinking');
}).catch(() => {
  // キャラクターの読み込み失敗で、業務処理自体を停止しない
});
```

SDKは自分のscript URLを基準に`../assets/`を参照します。コンテキスト名を固定せず、WorkHub_tomcatやほかのアプリでも同じコードで動きます。

## JavaScript API

| 操作 | 例 | 内容 |
| --- | --- | --- |
| 読み込み完了 | `await robo.ready` | Promiseで完了・失敗を確認 |
| 状態一括指定 | `robo.setState('speaking')` | 表情・ポーズ・動作をまとめて指定 |
| 表情 | `robo.setExpression('wink')` | 顔の表示のみ変更 |
| ポーズ | `robo.setPose('point')` | 身体のポーズのみ変更 |
| 向き | `robo.setView('back')` | 暫定の背面を表示 |
| 動作開始 | `robo.start('wave')` | 現在のポーズに動作を適用 |
| 動作停止 | `robo.stop()` | 現在の表情・ポーズの静止画へ戻す |
| サイズ | `robo.setSize(80)` | 16～2048px、親要素の幅以内で表示 |
| 表示 | `robo.show()` | 非表示を解除 |
| 非表示 | `robo.hide()` | DOMを残して非表示 |
| 利用終了 | `robo.destroy()` | 専用表示先とDOM参照を解放 |

各メソッドは連結できます。表情やポーズは読み込み完了前に指定しても、読み込んだ後へ反映します。未知の識別子はRangeErrorを返します。新しい状態を外部HTMLとして挿入する仕組みはありません。

```javascript
robo.setExpression('smile').setPose('point').setSize(160).show();
robo.stop();
```

| 種類 | 識別子 |
| --- | --- |
| 表情 | `normal`, `smile`, `happy`, `thinking`, `worried`, `surprised`, `sorry`, `wink` |
| ポーズ | `normal`, `wave`, `bow`, `point`, `explain`, `think`, `cheer`, `sit`, `inspect`, `clap` |
| 向き | `front`, `three-quarter`, `side`, `back` |
| 動作 | `idle`, `walk`, `run`, `grabbed`, `grabbed-body`, `land`, `pet`, `rest`, `sleep`, `yawn`, `trip`, `celebrate`, `wave`, `thinking`, `speaking`, `complete`, `error` |
| 状態 | `normal`, `idle`, `walking`, `fleeing`, `grabbed`, `grabbed-head`, `grabbed-body`, `landing`, `petting`, `resting`, `yawning`, `sleeping`, `waking`, `tripping`, `shy`, `celebrating`, `greeting`, `thinking`, `speaking`, `success`, `complete`, `happy`, `error` |

状態一括指定の対応は次のとおりです。

| 状態 | 表情 | ポーズ | 動作 |
| --- | --- | --- | --- |
| normal / idle | 通常 | 通常 | 上下にゆっくり動く |
| greeting | ウインク | 手を振る | 手振り |
| thinking | 考え中 | 考える | 顔の3点が順番に変化 |
| speaking | 笑顔 | 説明 | 身体・口が軽く動く |
| success / complete | 笑顔 | 通常 | 完了動作を1回 |
| happy | 大喜び | ガッツポーズ | 完了動作を1回 |
| error | 困っている | 通常 | 小さい横揺れを1回 |

`setState('thinking', {animate:false})`で状態だけを変えられます。`prefers-reduced-motion: reduce`をCSSで尊重し、OS設定で動きを減らす場合はstartを呼んでもアニメーションを実行しません。停止中に非表示のタイマーは動きません。表示部品は常駐タイマーやイベントを作りません。デモのAI応答は表示遷移だけで、AI接続・チャット送信は行いません。

## 静止画として使う

JavaScriptを使わず、imgでSVGまたはPNGを指定できます。SVGは自己完結した素材で、ロゴも内部へ埋め込み済みです。

```html
<img src="kakuichi-robo/assets/svg/front-smile.svg"
     alt="カクイチクンがにっこりしています" width="120" height="120">
```

アイコンには256px PNGを32～64pxで縮小表示できます。16px程度ではロゴや表情が判別しづらいため、用途に合わせて表示サイズを確認してください。SVGやPNGの縦横比は1:1です。

## 安全性と複数同時表示

SDKは許可したSVG要素・属性だけを読み込み、スクリプト・外部リンク・foreignObject・イベント属性を拒否します。素材URLは同一オリジンに限定します。SVG内部のidと参照先へ各インスタンス固有の接頭辞を付けるため、同じ画面に複数体を置いてもグラデーションやクリッピングを取り違えません。

画像を別ドメインのCDN等に配置する運用はこの版の対象外です。CSPは`script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'`で表示できます。表示幅はJavaScriptのstyleプロパティへ検証済みの数値だけを設定します。

## 素材を再生成する開発者向け手順

通常の利用では再生成は不要です。形状の原本は`scripts/build-assets.py`です。PNG書き出しだけ、開発時に[@resvg/resvg-js](https://github.com/thx/resvg-js)を使用します。依存ライブラリをWebアプリへ同梱する必要はありません。

上記のscriptsは共通素材ZIP内の配置です。WorkHubでは素材・表示部品・デモを`src/main/webapp/kakuichi-robo`に集約し、生成ツールは非公開の`scripts/robo`に置いています。WorkHubから再生成する場合は、以下のコマンドの`scripts/`を`scripts/robo/`へ読み替えます。共通素材を別途配布する場合は、素材と開発ツールを必要に応じて取り出してください。Webアプリ内に生成ツールを配信する必要はありません。

```powershell
python scripts/build-assets.py
# 開発用ツールを別フォルダーへインストールした場合は、環境変数でその場所を指定
$env:ROBO_RENDERER_ROOT = 'C:\開発ツール\robo-render'
# 指定先には npm install @resvg/resvg-js@2.6.2 を実行しておく
node scripts/export-png.cjs --logo-only
python scripts/build-assets.py
node scripts/export-png.cjs
```

ロゴはSVGで支給画像の表示範囲を指定して原寸PNGへ書き出し、その小さな画像を共有マスターに一度だけ埋め込みます。ロゴの描き直し・文字の置換は行いません。共通マスターは約400KBです。各インスタンスの素材取得はページ内で共有します。


## その場歩きと表情（1.1.0）

`robo.setState('walking')`で、左右の足・腕を交互に動かす足踏みを開始します。表示位置は固定したまま、小さい体重移動で歩いているように見せます。ロゴや全身の左右反転は行いません。`robo.start('walk')`でも現在のポーズに歩く動作を指定できます。通常・笑顔・ウインクにはまばたきを加え、回答中は口が動きます。動作停止・OSの動作抑制設定ではアニメーションを止めます。


## トゥーン風の反応（1.2.0）

`setState('fleeing')`は驚いた顔でのダッシュ、`setState('grabbed')`は困った顔と宙づりのばたつき、`setState('landing')`は笑顔の着地です。ロゴを含む全身の左右反転は行いません。共通SDKは表情・手足の動きを担当します。WorkHubではjs/robo-play.jsが背後からの接近、330msの長押し、ドラッグと煙の位置を管理し、表示状態だけをSDKへ伝えます。

WorkHubでは通常時はキャラクターのみ表示し、短いクリック・Enter・Spaceで案内を開きます。動作の停止・再開ボタンは案内パネル内へ置いています。初期は左を進行方向として扱い、右側の背後から近づくマウスに反応します。画面端では逃げる向きを変え、画面外へ出ないようにします。案内を開いている間・動作停止中・OSの動作抑制設定中は自動で逃げません。


## しぐさの追加（1.3.0）

なでられるpetting、休憩resting、あくびyawning、居眠りsleeping、起床waking、つまずきtripping、照れ笑いshy、保存のお祝いcelebrating、頭をつかむgrabbed-head・胴体をつかむgrabbed-bodyをsetStateで指定できます。拍手用clapポーズを共通形状から追加しました。`setGaze(x,y)`は-1～1の座標で視線・頭の小さな傾きを指定します。頭部ロゴを反転・変形しません。

WorkHubでは頭の上を左右になでると笑顔とハート、頭・胴体の長押しは異なる反応になります。45秒無操作であくび・着席、75秒で居眠りし、近づく・操作すると起きます。端での休憩は約4秒です。4回目ごとの逃走ではつまずいて照れ笑いします。保存のお祝いはサーバーの保存完了通知がある場合だけ、ジャンプ・拍手・小さい紙吹雪を表示します。お気に入りやメール作成を保存完了と誤認しません。動作停止・非表示タブ・OSの動作抑制では自動のしぐさや効果を停止します。


## 名称（1.3.1）

表示名はカクイチクンです。既存システムの組み込みを維持するため、専用ディレクトリkakuichi-roboとJavaScript API KakuichiRoboの識別子は変更していません。素材の形状・配色・ロゴ画像は変更していません。WorkHub側の実務補助はjs/robo-work.jsに分離しています。
