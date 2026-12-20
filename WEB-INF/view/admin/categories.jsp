<%-- カテゴリ管理：追加・更新・削除をPOSTで送信し、サーバー側で入力と参照関係を再検証する。 --%>

<%@ include file="../header.jspf" %>

<div class="page-heading">
	<h1>カテゴリ管理</h1>
</div>

<%@ include file="nav.jspf" %>

<section class="panel">
	<h2>カテゴリを追加</h2>
	<form method="post" action="<%= ctx %>/admin/categories" class="inline-form validated-form">
		<input type="hidden" name="csrf" value="<%= View.h(token) %>">
		<input type="hidden" name="id" value="0">
		<label>カテゴリ名
			<input name="name" required maxlength="50" data-normalize>
		</label>
		<label>表示順
			<input name="display_order" value="0" required pattern="[0-9]{1,5}" inputmode="numeric" data-normalize>
		</label>
		<button class="button primary">追加</button>
	</form>
</section>
<section class="panel">
	<h2>登録済みカテゴリ</h2>
	<p class="muted">アプリが使用しているカテゴリは削除できません。</p>

		<%
			for (var c : (List<Map<String, Object>>) request.getAttribute("categories")) {
		%>

	<div class="editable-row">
		<form method="post" action="<%= ctx %>/admin/categories" class="inline-form validated-form">
			<input type="hidden" name="csrf" value="<%= View.h(token) %>">
			<input type="hidden" name="id" value="<%= c.get("id") %>">
			<label>カテゴリ名
				<input name="name" required maxlength="50" data-normalize value="<%= View.h(c.get("name")) %>">
			</label>
			<label>表示順
				<input name="display_order" required pattern="[0-9]{1,5}" inputmode="numeric" data-normalize
					value="<%= c.get("display_order") %>">
			</label>
			<button class="button secondary">保存</button>
		</form>
		<form method="post" action="<%= ctx %>/admin/categories" data-confirm="このカテゴリを削除しますか？">
			<input type="hidden" name="csrf" value="<%= View.h(token) %>">
			<input type="hidden" name="id" value="<%= c.get("id") %>">
			<input type="hidden" name="op" value="delete">
			<button class="button danger">削除</button>
		</form>
	</div>

		<%
			}
		%>

</section>

<%@ include file="../footer.jspf" %>
