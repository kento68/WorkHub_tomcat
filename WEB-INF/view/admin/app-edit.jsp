<%-- アプリ編集：app・categories・images属性を表示し、画像と入力値をmultipart形式でPOST送信する。 --%>

<%@ include file="../header.jspf" %>

<%
	var a = (Map<String, Object>) request.getAttribute("app");
	boolean isNew = !a.containsKey("id") || View.s(a, "id").equals("0");
%>

<div class="page-heading">
	<h1><%= isNew ? "アプリ新規登録" : "アプリ情報を編集" %></h1>
	<a href="<%= ctx %>/admin/apps" class="back-link">アプリ管理へ戻る</a>
</div>

<%@ include file="nav.jspf" %>

<%-- multipart POSTでアプリ情報と画像を同時保存する。ID=0は新規登録。 --%>

<form method="post" enctype="multipart/form-data" action="<%= ctx %>/admin/app-edit"
	class="panel validated-form" data-confirm="この内容でアプリ情報を保存しますか？">
	<input type="hidden" name="csrf" value="<%= View.h(token) %>">
	<input type="hidden" name="id" value="<%= isNew ? "0" : View.h(a.get("id")) %>">
	<p class="muted">＊は必須項目です。入力値は保存前に半角変換・空白整理を行います。</p>
	<div class="form-grid">
		<label class="wide">footer準拠の題名 <span class="required">＊</span>
			<input name="name" maxlength="100" required data-normalize value="<%= View.h(a.get("name")) %>">
		</label>
		<label class="wide">日本語題名
			<input name="name_ja" maxlength="100" data-normalize value="<%= View.h(a.get("name_ja")) %>">
			<small>入力した場合はカード・詳細の主見出しに使用し、footer準拠の題名も併記します。</small>
		</label>
		<label class="wide">並び替え用の読み
			<input name="name_reading" maxlength="100" data-normalize value="<%= View.h(a.get("name_reading")) %>" placeholder="くみたてさぎょうにっぽう / WorkHub">
			<small>漢字の題名は読みを指定すると、あいうえお順で並びます。英字の題名は英字を先頭に指定します。</small>
		</label>
		<label class="wide">アプリ説明 <span class="required">＊</span>
			<textarea name="description" maxlength="2000" rows="3" required
				data-normalize><%= View.h(a.get("description")) %></textarea>
			<small>改行は使わず、文章を続けて入力してください。</small>
		</label>
		<label>カテゴリ <span class="required">＊</span>
			<select name="category_id" required>
				<option value="">選択してください</option>

								<%
									for (var c : (List<Map<String, Object>>) request.getAttribute("categories")) {
								%>

				<option value="<%= c.get("id") %>" <%= View.s(c, "id").equals(View.s(a, "category_id")) ? "selected" : "" %>><%= View.h(c.get("name")) %></option>

								<%
									}
								%>

			</select>
		</label>
		<label>バージョン <span class="required">＊</span>
			<input name="version" required maxlength="30" data-normalize value="<%= View.h(a.getOrDefault("version", "1.0.0")) %>">
		</label>
		<label class="wide">通常版の起動URL
			<input name="launch_url" maxlength="2000" data-url
				placeholder="/ProductionManagement/ または https://許可済みサーバー/" value="<%= View.h(a.get("launch_url")) %>">
			<small>同じサーバーのアプリは /アプリ名/ で指定します。絶対URLはHUB_PUBLIC_ORIGINとHUB_ALLOWED_ORIGINSの設定が必要です。</small>
		</label>
		<label class="wide">Tomcat版の起動URL
			<input name="launch_url_tomcat" maxlength="2000" data-url
				placeholder="/dailyMoldingWork_tomcat/Login" value="<%= View.h(a.get("launch_url_tomcat")) %>">
			<small>WorkHub_tomcatから開く場合に使用します。空欄は通常版と共用。両方空欄は説明のみ掲載します。</small>
		</label>
		<%-- 端末分類はプロジェクト区分・公開状態とは別に保存する。 --%>
		<label>対象端末
			<select name="device_target" required>
				<% for (String device : model.Application.DEVICES) { %>
				<option value="<%= device %>" <%= device.equals(a.getOrDefault("device_target", "all")) ? "selected" : "" %>><%= View.deviceLabel(device) %></option>
				<% } %>
			</select>
		</label>
		<label>アプリ区分
			<select name="app_kind" required>
				<% for (String kind : model.Application.KINDS) { %>
					<option value="<%= kind %>" <%= kind.equals(a.getOrDefault("app_kind", "business")) ? "selected" : "" %>><%= View.kindLabel(kind) %></option>
				<% } %>
			</select>
		</label>
		<label>担当部署
			<input name="department" maxlength="100" data-normalize value="<%= View.h(a.get("department")) %>">
		</label>
		<label>開発担当者
			<input name="developer" maxlength="100" data-normalize value="<%= View.h(a.get("developer")) %>">
		</label>
		<label class="wide">利用方法
			<textarea name="usage_text" rows="3" maxlength="2000" data-normalize><%= View.h(a.get("usage_text")) %></textarea>
		</label>
		<label class="wide">今回の更新内容
			<textarea name="changes" rows="3" maxlength="2000" data-normalize><%= View.h(a.get("changes")) %></textarea>
			<small>バージョン変更時または更新内容入力時に履歴へ追加します。</small>
		</label>
		<label>表示順 <span class="required">＊</span>
			<input name="display_order" inputmode="numeric" pattern="[0-9]{1,5}" required data-normalize
				value="<%= View.h(a.getOrDefault("display_order", 0)) %>"><small>小さい数字から表示します。0〜99999。</small>
		</label>
		<label>アイコンカラー
			<select name="color">

								<%
									String[] colors = {"blue", "green", "purple", "orange", "cyan"};
									String[] labels = {"ブルー", "グリーン", "パープル", "オレンジ", "シアン"};
									for (int i = 0; i < colors.length; i++) {
								%>

				<option value="<%= colors[i] %>" <%= colors[i].equals(View.s(a, "color")) ? "selected" : "" %>><%= labels[i] %></option>

								<%
									}
								%>

			</select>
		</label>
		<label>アプリアイコン
			<input type="file" name="icon" accept="image/png,image/jpeg"><small>PNG /
				JPEG、5MB以内。指定すると既存アイコンを置き換えます。</small>
		</label>
		<label>スクリーンショット
			<input type="file" name="screenshots" accept="image/png,image/jpeg" multiple><small>PNG /
				JPEG、1枚5MB以内、登録済みと合わせて6枚まで。</small>
		</label>
	</div>

		<%
			var existing = (List<Map<String, Object>>) request.getAttribute("images");
			if (existing != null && !existing.isEmpty()) {
		%>

	<h2>登録済み画像</h2>
	<div class="image-edit-grid">

				<%
					for (var im : existing) {
				%>

		<label>
			<img src="<%= ctx %>/image?id=<%= im.get("id") %>" alt="登録済み<%= View.s(im, "kind").equals("icon") ? "アイコン" : "スクリーンショット" %>"><span>
				<input type="checkbox" name="remove_image" value="<%= im.get("id") %>"> この画像を削除
			</span>
		</label>

				<%
					}
				%>

	</div>

		<%
			}
		%>

	<%-- 停止予定とURL確認。未入力開始は即時、終了未入力は再開未定としてサーバーでも検証する。 --%>
	<fieldset class="service-settings">
		<legend>公開前の接続確認・メンテナンス</legend>
		<button type="button" class="button secondary" id="check-app-connection">通常版・Tomcat版の接続を確認</button>
		<pre id="connection-check-result" role="status">公開開始・URL変更時には保存前にも接続を確認します。</pre>
		<label class="checkbox-label"><input type="checkbox" name="maintenance_enabled" value="1" <%= View.yes(a.get("maintenance_enabled")) ? "checked" : "" %>>メンテナンス予定を有効にする</label>
		<div class="form-grid">
			<label>停止開始（空欄は即時）<input type="datetime-local" name="maintenance_start" value="<%= View.h(View.localDateTime(a.get("maintenance_start"))) %>"></label>
			<label>再開予定（空欄は未定）<input type="datetime-local" name="maintenance_end" value="<%= View.h(View.localDateTime(a.get("maintenance_end"))) %>"></label>
			<label class="wide">停止理由<input name="maintenance_message" maxlength="500" data-normalize value="<%= View.h(a.get("maintenance_message")) %>"></label>
		</div>
		<p class="muted">日時はサーバーの日本時間で扱います。停止期間中は、起動ボタンと直接の起動要求の両方を止めます。</p>
	</fieldset>
	<div class="form-footer">
		<label class="checkbox-label">
			<input type="checkbox" name="published" value="1" <%= View.yes(a.get("published")) ? "checked" : "" %>>一般利用者に公開する
		</label>
		<button class="button primary">内容を保存</button>
	</div>
</form>

<%@ include file="../footer.jspf" %>
