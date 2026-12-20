# WorkHub — Ver. 1.8.2（2026-11-26）

社内アプリ統合プラットフォーム。通常版とTomcat版を同一ソースで管理します。Java 17 / Tomcat 9 / javax.servlet / MariaDB・MySQL / Maven / Eclipse。

## 既存環境への更新（今回の添付DB用）

1. `work_hub` と現在のWorkHub配備フォルダをバックアップする。
2. phpMyAdminで `work_hub` を選択し、`db/update.sql` をインポートする。既存DBの全体ダンプや `schema.sql` は再実行しない。
3. `SHOW CREATE TABLE tomcat_bond` の結果を確認する。`character_mode` は従来の `cat` のまま。既存のテーブルやデータは変更しない。
4. 配布WARのDB接続先・ユーザー・パスワードを環境に合わせて設定する。配布ファイルのユーザー名・パスワードは空欄にしている。従来の認証情報を再設定すること。
5. Tomcatを停止し、旧WAR・旧展開フォルダをバックアップ先へ移し、新WARを配備する。古いファイルに上書きしない。起動後にブラウザを再読み込みする。
6. 管理者ログイン、アプリ起動、キャラクター設定、猫の7回クリック、遊び場ログイン、個人別保存を確認する。

## プロジェクト構成

```text
WorkHub/
  .project / .classpath / .settings/  Eclipse設定
  pom.xml                           Java17・依存関係・WAR名
  db/                               schema.sql（新規構築専用）、update.sql（今回の既存DB用）
  scripts/                          build.ps1、robo/（素材生成ツール）
  src/main/java/                    DAO、Servlet、業務処理、モデル、認証・共通処理
  src/main/webapp/                  JSP、CSS、JS、画像、カクイチクン素材
  README.md                         この手順書
  THIRD_PARTY_TOMCAT_NOTICE.txt     猫の原画のライセンス・注意事項
```

生成されたtargetとWorkHub_tomcatのソース複製は配布しない。Eclipse・Mavenの標準階層とJavaのパッケージは役割があるため維持。

## ビルド・配置

Eclipseでは File > Import > Existing Maven Projects から `WorkHub` を1件だけインポート。JDK 17、Tomcat 9を設定。Maven利用時はプロジェクト直下で `mvn clean package`。Windowsの代替は `./scripts/build.ps1 -TomcatHome "C:\apache-tomcat-9" -MysqlJar "C:\lib\mysql-connector-j-8.2.0.jar"`。

ビルド結果は `target/WorkHub.war`。通常版はそのまま、Tomcat版は同一WARを `WorkHub_tomcat.war` にリネームして配置する。既存のURL `/WorkHub/`、`/WorkHub_tomcat/` は維持される。通常版は `launch_url`、Tomcat版は `launch_url_tomcat` を使用する。Tomcat版のURLが空欄の場合は通常版を共用する。

## DB接続・環境設定

- 既定のJNDI: `jdbc/jsp`。`src/main/webapp/META-INF/context.xml` が原本。添付DBはlocalhost:3307、Raspberry Piなどは実環境のポートを指定する。ユーザー名・パスワードは配備先で設定する。Tomcat外部のContext設定を利用する場合は既存の構成に合わせる。
- 環境変数 `HUB_DB_URL`、`HUB_DB_USER`、`HUB_DB_PASSWORD` を指定する直接接続方式も従来どおり利用可能。必要に応じ `HUB_DB_JNDI` を指定する。
- `work_hub` に対するアプリのSELECT/INSERT/UPDATE/DELETE権限と、`user_master.users` に対するSELECT権限が必要。DDLはDB管理者が実行。共通ユーザーマスタは変更しない。`max_allowed_packet` は既存の画像登録仕様に合わせる。
- `HUB_PUBLIC_ORIGIN` と `HUB_ALLOWED_ORIGINS` は社内URLに合わせる。`WEB-INF/web.xml` の `workhub.projectRoot` は更新通知のfooter検索先。必要に応じて既存値を設定する。
- 本番ではHTTPSと専用DBユーザーを使用し、接続先のTLS設定を環境に合わせる。

## キャラクターの実装位置

| 原本 | 役割 |
|---|---|
| `WEB-INF/view/tomcat-art.jspf` | 業務画面と遊び場に共通の猫の原画 |
| `js/tomcat-motion.js` | 共通の足・しっぽの歩行計算 |
| `js/workhub-cat.js` | 業務画面の自律行動、マウス追跡、7回クリック、ペア散歩 |
| `js/tomcat-play.js` | 遊び場、個人記録、遊具、収納、生活設定、行動コード表示 |
| `css/workhub-cat.css` | 猫の共通外観・モーション |
| `css/tomcat-play.css` | 遊び場レイアウトと遊具 |
| `dao/TomcatBond.java` | 個人記録と報酬の保存 |
| `servlet/TomcatProfile.java` | 遊び場専用ログイン・API |

猫の仲良し度・遊び回数・バッジ関連の記録はDBに保存。家具配置、性格、季節、首輪、写真は従来どおり個人別のブラウザ内保存。端末やコンテキストが変わるとブラウザ内記録は引き継がれない。

## 注意事項

新規DBを作る場合だけ `db/schema.sql` を使用し、管理画面でアプリを登録する。今回の既存DB用更新は `db/update.sql` だけでよい。旧登録用seed・個別の旧移行SQLは今回の配布から除外した（旧版ZIPで参照可能）。添付DBの旧 `administrators` テーブルは現在未使用だが削除しない。アプリ登録名・URL・データは変更しない。

カクイチクンの素材は外部利用との互換性のため既存ファイル名・フォルダを維持する。通常版とTomcat版の別ソース編集は行わない。

## 既存業務機能

検索・カテゴリ・読み順・お気に入り・履歴・登録アイコン付きWindowsショートカット・お知らせ・メンテナンス・更新通知・問い合わせ・管理者認証を維持。利用者の認証・権限は共通ユーザーマスタを参照し、対象アプリ自体の権限は各アプリ側で管理する。画像はPNG/JPEG、1枚5MB以内、4096px以内かつ1000万画素以内、再エンコード後8MB以内。スクリーンショットは最大6枚。問い合わせは利用者の既定メールソフトまたはEML下書きで送信する。

## 配備状態と配備前後ﾁｪｯｸ

管理画面の「配備状態」で、現在の版数、DB接続、必要なﾃｰﾌﾞﾙの参照状態を確認できます。両版はそれぞれの配備状態を表示します。

両版が登録されている環境で、切替前に `./scripts/check-deployment.ps1 -Phase Before`、切替後に `./scripts/check-deployment.ps1 -Phase After -ExpectedVersion 1.8.2` を実行します。別の接続先は `-Origin`、遊び場が無効な環境では `-PlayDisabled` を指定します。各項目の合否を表示し、失敗時は終了ｺｰﾄﾞ1を返します。
