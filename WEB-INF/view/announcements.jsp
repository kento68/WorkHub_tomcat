<%-- お知らせ画面：Servletが取得した公開日・公開状態の条件を満たす内容を表示する。 --%>

<%@ page import="service.UpdateNotice" %>
<%@ include file="header.jspf" %>

<div class="page-heading">
	<div>
		<p class="eyebrow">INFORMATION</p>
		<h1>お知らせ</h1>
		<p class="muted">アプリの更新や、社内からのご案内。</p>
	</div>
</div>

<%
	var notices = (List<Map<String, Object>>) request.getAttribute("announcements");
	for (var n : notices) {
%>

<article class="panel notice" id="notice-<%= n.get("id") %>" data-notice-id="<%= n.get("id") %>" data-notice-revision="<%= UpdateNotice.revision(n) %>">
	<span class="badge"><%= n.get("application_id") == null ? "お知らせ" : "アプリ更新" %></span>
	<span class="notice-new" data-notice-new hidden>新着</span>
	<time><%= View.h(n.get("publish_date")) %></time>
	<h2><%= View.h(n.get("title")) %></h2>
	<p class="long-text"><%= View.h(n.get("body")) %></p>
	<% if (n.get("application_id") != null) { %>
	<a class="button secondary" href="<%= ctx %>/app?id=<%= n.get("application_id") %>">対象アプリの詳細</a>
	<% } %>
</article>

<%
	}
	if (notices.isEmpty()) {
%>

<div class="empty-state">現在お知らせはありません。</div>

<%
	}
%>

<%@ include file="footer.jspf" %>
