<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>

<%
	// Home Servletで一覧・カテゴリを取得した後、この画面へforwardする。
	// index.jspへの直接アクセスではDAOを呼ばず、Home Servletへ遷移する。
	if (request.getAttribute("apps") == null) {
		response.sendRedirect(request.getContextPath() + "/home");
		return;
	}
%>

<%@ include file="/WEB-INF/view/header.jspf" %>

<%-- 添付デザインを基にしたウェルカムバナー。装飾画像と本文を分けて小画面でも読めるようにする。 --%>

<section class="hero">
	<div class="hero-copy">
		<div class="hero-title">
			<img src="<%= ctx %>/images/logo.svg" alt="">
			<h1>WorkHub</h1>
		</div>
		<h2>社内の業務アプリを、ここから</h2>
		<p>必要なアプリにすぐアクセスできる、社内アプリストアです。</p>
	</div>
	<img class="hero-art" src="<%= ctx %>/images/hero.svg" alt="業務アプリをまとめたノートパソコンのイラスト">
</section>

<%@ include file="/WEB-INF/view/work-tasks.jspf" %>

<%@ include file="/WEB-INF/view/recent.jspf" %>

<%@ include file="/WEB-INF/view/catalog.jspf" %>

<%@ include file="/WEB-INF/view/footer.jspf" %>
