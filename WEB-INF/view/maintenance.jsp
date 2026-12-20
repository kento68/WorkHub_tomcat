<%@ include file="header.jspf" %>
<% var a = (Map<String, Object>) request.getAttribute("app"); %>
<%-- 停止中は対象へ転送せず、理由・再開予定と復帰手段を明示する。 --%>
<section class="panel">
	<h1><%= View.h(View.title(a)) %>はメンテナンス中です</h1>
	<p class="maintenance-notice"><%= View.h(View.maintenanceLabel(a)) %></p>
	<p>再開予定をご確認のうえ、時間をおいてアクセスしてください。</p>
	<a class="button secondary" href="<%= ctx %>/inquiry?capture=1&amp;app_id=<%= a.get("id") %>&amp;source=<%= ctx %>/app&amp;code=503">このアプリを問い合わせる</a>
	<a class="button secondary" href="<%= ctx %>/guide#guide-trouble">起動トラブルの確認手順</a>
	<a class="button primary" href="<%= ctx %>/home">ホームへ戻る</a>
</section>
<%@ include file="footer.jspf" %>
