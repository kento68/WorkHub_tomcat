<%-- 詳細画面：app・images・versions属性を表示し、起動操作はCSRF付きPOSTで送信する。 --%>

<%@ include file="header.jspf" %>

<%
	var a = (Map<String, Object>) request.getAttribute("app");
%>

<a class="back-link" href="<%= ctx %>/apps">‹ アプリ一覧へ戻る</a>
<section class="panel detail-hero">
	<div class="app-icon large <%= View.h(a.get("color")) %>">

				<%
					if (a.get("icon_id") != null) {
				%>

		<img src="<%= ctx %>/image?id=<%= a.get("icon_id") %>" alt="">

				<%
					} else {
				%>

		<svg>
			<use href="<%= ctx %>/images/icons.svg#grid" />
		</svg>

				<%
					}
				%>

	</div>
	<div><span class="badge"><%= View.h(a.get("category_name")) %></span>
		<span class="badge"><%= View.deviceLabel(a.get("device_target")) %></span>
		<span class="app-kind" data-kind="<%= View.h(a.getOrDefault("app_kind", "business")) %>"><%= View.kindLabel(a.get("app_kind")) %></span>
		<h1><%= View.h(View.title(a)) %></h1>
				<% if (!View.title(a).equals(View.s(a, "name"))) { %>
					<div class="footer-app-name"><%= View.h(a.get("name")) %></div>
				<% } %>
		<p class="muted"><%= View.h(View.versionLabel(a.get("version"))) %> ・ 更新日時 <%= View.h(a.get("updated_at")) %></p>
	</div>
	<button class="favorite" data-favorite="<%= a.get("id") %>" aria-label="お気に入りに登録" aria-pressed="false">
		<svg>
			<use href="<%= ctx %>/images/icons.svg#star" />
		</svg>
	</button>
	<div class="detail-actions">
		<a class="button secondary" href="<%= ctx %>/inquiry?capture=1&amp;app_id=<%= a.get("id") %>&amp;source=<%= ctx %>/app">このアプリを問い合わせる</a>
		<% if (View.canLaunch(a, ctx)) { %>
		<form method="post" action="<%= ctx %>/launch" target="_blank" rel="noopener">
			<input type="hidden" name="csrf" value="<%= View.h(token) %>">
			<input type="hidden" name="id" value="<%= a.get("id") %>">
			<button class="button primary">アプリを開く ↗</button>
		</form><a class="button secondary shortcut"
			href="<%= ctx %>/shortcut?id=<%= a.get("id") %>">デスクトップに追加</a>
		<% } else { %>
		<button class="button secondary" disabled><%= View.yes(a.get("maintenance_active")) ? "メンテナンス中" : "Web起動対象外" %></button>
		<% } %>
	</div>
</section>
<% if (!View.maintenanceLabel(a).isBlank()) { %><p class="maintenance-notice" role="note"><%= View.h(View.maintenanceLabel(a)) %></p><% } %>
<div class="detail-columns">
	<section class="panel">
		<h2>このアプリについて</h2>
		<p class="long-text"><%= View.h(a.get("description")) %></p>
		<h2>利用方法</h2>
		<p class="long-text"><%= View.s(a, "usage_text").isEmpty() ? "「アプリを開く」からアクセスしてください。" : View.h(a.get("usage_text")) %></p>
		<h2>スクリーンショット</h2>
		<div class="screenshots">

						<%
							boolean hasShot = false;
							for (var im : (List<Map<String, Object>>) request.getAttribute("images")) {
								if (View.s(im, "kind").equals("screenshot")) {
									hasShot = true;
						%>

			<a href="<%= ctx %>/image?id=<%= im.get("id") %>" target="_blank" rel="noopener">
				<img src="<%= ctx %>/image?id=<%= im.get("id") %>" alt="<%= View.h(View.title(a)) %>の画面"
					loading="lazy">
			</a>

						<%
							}
							}
							if (!hasShot) {
						%>

			<p class="muted">スクリーンショットは未登録です。</p>

						<%
							}
						%>

		</div>
	</section>
	<aside>
		<section class="panel">
			<h2>アプリ情報</h2>
			<dl>
				<dt>通常版URL</dt>
				<dd><%= View.s(a, "launch_url").isEmpty() ? "Web起動対象外" : View.h(a.get("launch_url")) %></dd>
				<dt>Tomcat版URL</dt>
				<dd><%= View.s(a, "launch_url_tomcat").isEmpty() ? "通常版と共用" : View.h(a.get("launch_url_tomcat")) %></dd>
				<dt>担当部署</dt>
				<dd><%= View.s(a, "department").isEmpty() ? "未登録" : View.h(a.get("department")) %></dd>
				<dt>開発担当者</dt>
				<dd><%= View.s(a, "developer").isEmpty() ? "未登録" : View.h(a.get("developer")) %></dd>
				<dt>カテゴリ</dt>
				<dd><%= View.h(a.get("category_name")) %></dd>
			</dl>
		</section>
		<section class="panel">
			<h2>更新履歴</h2>

						<%
							for (var v : (List<Map<String, Object>>) request.getAttribute("versions")) {
						%>

			<div class="history"><strong>Ver. <%= View.h(v.get("version")) %></strong><small><%= View.h(v.get("created_at")) %></small>
				<p><%= View.h(v.get("changes")) %></p>
			</div>

						<%
							}
						%>

		</section>
	</aside>
</div>
<section class="panel subtle">
	<h2>デスクトップから直接アクセス</h2>
	<p>「デスクトップに追加」でダウンロードした.urlファイルを、デスクトップへ移動してください。ダブルクリックで対象アプリが開きます。URL変更後は再ダウンロードが必要です。</p>
	<p class="muted">PWA対応アプリでは、対象アプリを開き、Edge / Chromeのインストールアイコンから追加することもできます。表示されないアプリには.urlショートカットをご利用ください。</p>
</section>

<%@ include file="footer.jspf" %>
