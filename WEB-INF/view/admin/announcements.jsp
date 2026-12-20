<%-- お知らせ管理：タイトル・本文・公開日・公開状態をPOSTで送信する。 --%>

<%@ include file="../header.jspf" %>

<div class="page-heading">
	<h1>お知らせ管理</h1>
</div>

<%@ include file="nav.jspf" %>

<%
	var allNotices = new ArrayList<Map<String, Object>>();
	allNotices.add(new LinkedHashMap<>());
	allNotices.addAll((List<Map<String, Object>>) request.getAttribute("announcements"));
	for (var n : allNotices) {
		boolean fresh = n.isEmpty();
%>

<section class="panel">
	<h2><%= fresh ? "お知らせを追加" : "お知らせを編集" %></h2>
	<form method="post" action="<%= ctx %>/admin/announcements" class="validated-form">
		<input type="hidden" name="csrf" value="<%= View.h(token) %>">
		<input type="hidden" name="id" value="<%= n.getOrDefault("id", 0) %>">
		<div class="form-grid">
			<label class="wide">タイトル ＊
				<input name="title" required maxlength="150" data-normalize value="<%= View.h(n.get("title")) %>">
			</label>
			<label class="wide">本文 ＊
				<%-- 自動更新通知と同様に段落を許可し、サーバーでも行単位で正規化・検証する。 --%>
				<textarea name="body" required maxlength="3000" rows="3" data-multiline><%= View.h(n.get("body")) %></textarea>
			</label>
			<label>公開日 ＊
				<input type="date" name="publish_date" required value="<%= View.h(n.getOrDefault("publish_date", java.time.LocalDate.now())) %>">
			</label>
			<label class="checkbox-label">
				<input type="checkbox" name="published" value="1" <%= View.yes(n.get("published")) ? "checked" : "" %>>公開する（未来日は当日から表示）
			</label>
		</div>
		<button class="button primary"><%= fresh ? "登録" : "保存" %></button>
	</form>

		<%
			if (!fresh) {
		%>

	<form method="post" action="<%= ctx %>/admin/announcements" class="delete-notice"
		data-confirm="このお知らせを削除しますか？">
		<input type="hidden" name="csrf" value="<%= View.h(token) %>">
		<input type="hidden" name="id" value="<%= n.get("id") %>">
		<input type="hidden" name="op" value="delete">
		<button class="button danger">削除</button>
	</form>

		<%
			}
		%>

</section>

<%
	}
%>

<%@ include file="../footer.jspf" %>
