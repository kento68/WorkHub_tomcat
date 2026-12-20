<%-- 管理一覧：非公開を含むアプリを表示し、削除・公開切替は確認付きPOSTで実行する。 --%>

<%@ include file="../header.jspf" %>

<div class="page-heading">
	<h1>アプリ管理</h1>
	<a class="button primary" href="<%= ctx %>/admin/app-edit">＋ アプリ新規登録</a>
</div>

<%@ include file="nav.jspf" %>

<section class="panel">
	<form method="get" class="admin-search">
		<input name="q" data-normalize maxlength="100" placeholder="アプリ名・説明・カテゴリで検索" aria-label="アプリ検索"
			value="<%= View.h(request.getAttribute("q")) %>">
		<label>対象端末 <select name="device">
		<% for (String device : model.Application.DEVICES) { %>
		<option value="<%= device %>" <%= device.equals(request.getAttribute("device")) ? "selected" : "" %>><%= "all".equals(device) ? "すべての端末" : View.deviceLabel(device) %></option>
		<% } %></select></label>
		<label>公開状態 <select name="publication">
			<option value="all" <%= "all".equals(request.getAttribute("publication")) ? "selected" : "" %>>すべて</option>
			<option value="published" <%= "published".equals(request.getAttribute("publication")) ? "selected" : "" %>>公開済み</option>
			<option value="unpublished" <%= "unpublished".equals(request.getAttribute("publication")) ? "selected" : "" %>>非公開</option>
		</select></label>
		<button class="button secondary">絞り込む</button>
	</form>
	<div class="table-scroll">
		<table>
			<thead>
				<tr>
					<th>順序</th>
					<th>アプリ名 / バージョン</th>
					<th>カテゴリ</th>
					<th>公開状態</th>
					<th>対象端末</th>
					<th>操作</th>
				</tr>
			</thead>
			<tbody>

								<%
									for (var a : (List<Map<String, Object>>) request.getAttribute("apps")) {
								%>

				<tr>
					<td><%= a.get("display_order") %></td>
					<td><strong><%= View.h(View.title(a)) %></strong>
				<% if (!View.title(a).equals(View.s(a, "name"))) { %>
					<div class="footer-app-name"><%= View.h(a.get("name")) %></div>
				<% } %><small>Ver. <%= View.h(a.get("version")) %></small></td>
					<td><%= View.h(a.get("category_name")) %></td>
					<td><span class="badge <%= View.yes(a.get("published")) ? "live" : "" %>"><%= View.yes(a.get("published")) ? "公開中" : "非公開" %></span></td>
					<td><%= View.deviceLabel(a.get("device_target")) %></td>
					<td>
						<div class="row-actions"><a class="button secondary small"
								href="<%= ctx %>/admin/app-edit?id=<%= a.get("id") %>">編集</a>
							<form method="post" action="<%= ctx %>/admin/apps">
								<input type="hidden" name="csrf" value="<%= View.h(token) %>">
								<input type="hidden" name="id" value="<%= a.get("id") %>">
								<input type="hidden" name="op" value="publish">
								<input type="hidden" name="published" value="<%= View.yes(a.get("published")) ? "0" : "1" %>">
								<button class="button secondary small"><%= View.yes(a.get("published")) ? "公開停止" : "公開" %></button>
							</form>
							<form method="post" action="<%= ctx %>/admin/apps"
								data-confirm="アプリと関連する画像・履歴・起動ログを削除します。よろしいですか？">
								<input type="hidden" name="csrf" value="<%= View.h(token) %>">
								<input type="hidden" name="id" value="<%= a.get("id") %>">
								<input type="hidden" name="op" value="delete">
								<button class="button danger small">削除</button>
							</form>
						</div>
					</td>
				</tr>

								<%
									}
								%>

			</tbody>
		</table>
	</div>
</section>

<%@ include file="../footer.jspf" %>
