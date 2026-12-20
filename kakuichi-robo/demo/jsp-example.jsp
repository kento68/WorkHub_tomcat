<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%-- Tomcat9 / Java17の組み込み例。ServletやDBに変更を加えず、公開領域の静的資材を参照する。 --%>
<!doctype html>
<html lang="ja">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width,initial-scale=1">
	<title>カクイチクン | JSP組み込み例</title>
	<link rel="stylesheet" href="<%= request.getContextPath() %>/kakuichi-robo/css/kakuichi-robo.css">
	<link rel="stylesheet" href="<%= request.getContextPath() %>/kakuichi-robo/demo/demo.css">
	<script src="<%= request.getContextPath() %>/kakuichi-robo/js/kakuichi-robo.js" defer></script>
	<script src="<%= request.getContextPath() %>/kakuichi-robo/demo/jsp-example.js" defer></script>
</head>
<body>
	<main class="section">
		<p class="eyebrow">JSP / SERVLET / TOMCAT9</p>
		<h1>状態を業務処理から指定する</h1>
		<div id="jsp-robo"></div>
		<div class="control-actions">
			<button class="button secondary" type="button" data-robo-state="normal">待機</button>
			<button class="button secondary" type="button" data-robo-state="thinking">考え中</button>
			<button class="button secondary" type="button" data-robo-state="speaking">回答中</button>
			<button class="button secondary" type="button" data-robo-state="success">保存成功</button>
			<button class="button secondary" type="button" data-robo-state="error">エラー</button>
			<button class="button secondary" type="button" id="jsp-stop">動作停止</button>
		</div>
		<p id="jsp-status" role="status">表示を準備しています。</p>
		<p>このページは表示のサンプルです。保存・送信・AIへの問い合わせは実行しません。</p>
		<a class="button primary" href="index.html">デモへ戻る</a>
	</main>
</body>
</html>
