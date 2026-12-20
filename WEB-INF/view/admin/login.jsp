<%-- userMasterの有効な管理者候補を表示する。PINは再表示・hidden保存しない。 --%>

<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" import="java.util.*,util.View" %>
<% String ctx = request.getContextPath(); String token = String.valueOf(session.getAttribute("csrf")); %>
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>管理者ﾛｸﾞｲﾝ | WorkHub</title>
    <link rel="stylesheet" href="<%= ctx %>/css/hub.css">
    <link rel="stylesheet" href="<%= ctx %>/css/login-fit.css">
</head>
<body class="login-screen">
<main>

<section class="panel login-panel">
	<img src="<%= ctx %>/images/logo.svg" alt="" class="login-logo">
	<p class="eyebrow">ADMINISTRATOR</p>
	<h1>管理者ﾛｸﾞｲﾝ</h1>
	<p class="muted">ｱﾌﾟﾘの登録・公開・管理を行います。</p>

<%-- 既存の送信先・CSRFを維持し、選択したuseridとPINをPOSTする。 --%>

	<% if (request.getAttribute("error") != null) { %>
    <p class="alert error" role="alert"><%= View.h(request.getAttribute("error")) %></p>
    <% } %>
    <form method="post" action="<%= ctx %>/admin/login" class="validated-form">
		<input type="hidden" name="csrf" value="<%= View.h(token) %>">
		<label>ﾕｰｻﾞｰ
			<select name="username" required autocomplete="username">
				<option value="">ﾕｰｻﾞｰを選択してください</option>

								<%
									Object candidates = request.getAttribute("loginUserList");
									if (candidates instanceof List<?>) {
										for (Object item : (List<?>) candidates) {
											Map<?, ?> candidate = (Map<?, ?>) item;
											String userId = String.valueOf(candidate.get("userid"));
								%>

				<option value="<%= View.h(userId) %>" <%= userId.equals(util.Input.normalize(request.getParameter("username"))) ? "selected" : "" %>><%= View.h(userId) %> <%= View.h(candidate.get("name")) %>
				</option>

								<%
									}
									}
								%>

			</select>
		</label>
		<label>PIN
			<input type="password" name="password" required maxlength="128" data-normalize
				autocomplete="current-password">
		</label>
		<button class="button primary full">ﾛｸﾞｲﾝ</button>
	</form>
	<p class="small muted">userMasterに登録された有効な管理者のPINを使用してください。連続した試行が制限された場合は15分後にお試しください。</p>
</section>

</main>
</body>
</html>

