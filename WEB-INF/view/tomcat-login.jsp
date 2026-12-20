<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" import="util.View" %>
<%
    String ctx = request.getContextPath();
    Object candidates = request.getAttribute("playUsers");
    String selectedId = util.Input.normalize(request.getParameter("username"));
%>
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>遊び場ﾛｸﾞｲﾝ | WorkHub</title>
    <link rel="stylesheet" href="<%= ctx %>/css/hub.css">
    <link rel="stylesheet" href="<%= ctx %>/css/login-fit.css">
</head>
<body class="login-screen">
<main>
    <section class="panel login-panel" aria-labelledby="play-login-title">
        <%-- 猫の原画は遊び場と共用し、家と並べてﾛｸﾞｲﾝ画面の目印にする。 --%>
        <svg class="play-login-art" width="190" height="95" viewBox="0 0 128 64" aria-hidden="true" focusable="false">
            <%-- 屋根・壁・入口を個別に塗り、共通SVGの線画設定を継承させない。 --%>
            <g stroke="none">
                <path d="M10 27 36 9l26 18v29H10z" fill="#ffe7b3" stroke="#82532e" stroke-width="2"/>
                <path d="M27 56V43a9 9 0 0 1 18 0v13z" fill="#704521"/>
                <path d="M4 27 36 4l32 23-5 5-27-20L9 32z" fill="#d93838" stroke="#982525" stroke-width="2" stroke-linejoin="round"/>
            </g>
            <%-- 線画アイコン用の共通設定を猫に継承させず、原画の塗りを保つ。 --%>
            <g transform="translate(39 27) scale(.205)" fill="#000" stroke="none">
                <%@ include file="tomcat-art.jspf" %>
            </g>
        </svg>
        <p class="eyebrow">TOMCAT PLAY</p>
        <h1 id="play-login-title">遊び場ﾛｸﾞｲﾝ</h1>
        <p class="muted">ﾛｸﾞｲﾝすると、tomcatとの仲良し度を保存できます。</p>
        <% if (request.getAttribute("loginError") != null) { %>
        <p class="alert error" role="alert"><%= View.h(request.getAttribute("loginError")) %></p>
        <% } %>
        <%-- 選択したIDとPINを既存の遊び場認証へ渡し、PINは再表示しない。 --%>
        <form method="post" action="<%= ctx %>/tomcat-login" class="validated-form">
            <input type="hidden" name="csrf" value="<%= View.h(session.getAttribute("csrf")) %>">
            <label>ﾕｰｻﾞｰID
                <select name="username" required autocomplete="username">
                    <option value="">ﾕｰｻﾞｰを選択してください</option>
                    <% if (candidates instanceof java.util.List<?>) {
                        for (Object item : (java.util.List<?>) candidates) {
                            java.util.Map<?, ?> candidate = (java.util.Map<?, ?>) item;
                            String id = String.valueOf(candidate.get("userid"));
                    %>
                    <option value="<%= View.h(id) %>" <%= id.equals(selectedId) ? "selected" : "" %>><%= View.h(id) %> <%= View.h(candidate.get("name")) %></option>
                    <%  }
                       } %>
                </select>
            </label>
            <label>PIN
                <input type="password" name="password" required maxlength="128"
                       autocomplete="current-password" inputmode="numeric">
            </label>
            <button type="submit" class="button primary full">ﾛｸﾞｲﾝ</button>
        </form>
        <p class="small muted">userMasterに登録された個人ｱｶｳﾝﾄのPINを使用してください。連続した試行が制限された場合は15分後にお試しください。遊び場にﾛｸﾞｲﾝすると管理者ｾｯｼｮﾝは終了します。</p>
        <p class="small"><a href="<%= ctx %>/home">WorkHubに戻る</a></p>
    </section>
</main>
</body>
</html>

