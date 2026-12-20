<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" import="util.View" %>
<%-- 起動先はServletで公開状態とURLを検証済み。成功した起動だけを履歴へ追加する。 --%>
<!DOCTYPE html>
<html lang="ja">
	<head>
		<meta charset="UTF-8">
		<meta name="viewport" content="width=device-width,initial-scale=1">
		<title>アプリを開く | WorkHub</title>
		<link rel="stylesheet" href="<%= request.getContextPath() %>/css/hub.css?v=20261116.1">
		<script src="<%= request.getContextPath() %>/js/launch.js?v=20261116.1" defer></script>
	</head>
	<body class="launch-page" data-context="<%= request.getContextPath() %>"
		data-app-id="<%= request.getAttribute("launchAppId") %>" data-target="<%= View.h(request.getAttribute("launchTarget")) %>">
		<main class="panel launch-panel">
			<h1>アプリを開いています</h1>
			<p>自動的に開かない場合は、次のボタンを押してください。</p>
			<a class="button primary" href="<%= View.h(request.getAttribute("launchTarget")) %>" rel="noopener">アプリを開く</a>
		</main>
	</body>
</html>
