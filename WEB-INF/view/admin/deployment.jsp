<%-- 接続先ごとの稼働状態を表示する。管理者認証は共通SecurityFilterに委ねる。 --%>
<%@ include file="../header.jspf" %>
<%@ include file="nav.jspf" %>
<%
    service.DeploymentStatus.Result deployment =
        (service.DeploymentStatus.Result) request.getAttribute("deployment");
    // 稼働先のフッターから版数を取得し、画面と配備状態の表記を揃える。
    String version = "未確認";
    try (java.io.InputStream in = application.getResourceAsStream("/footer.jsp")) {
        if (in != null) {
            String footerSource = new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
            java.util.regex.Matcher value = java.util.regex.Pattern
                .compile("WorkHub Application Ver:\\s*([0-9]+(?:\\.[0-9]+)+)\\s*</p>").matcher(footerSource);
            if (value.find()) {
                version = value.group(1);
            }
        }
    } catch (java.io.IOException e) {
        application.log("WorkHub: フッターの版数を取得できませんでした。", e);
    }
    boolean tomcatEdition = ctx.endsWith("_tomcat");
%>
<section class="panel">
    <h1>配備状態</h1>
    <p><strong><%= tomcatEdition ? "Tomcat版" : "通常版" %></strong> <%= View.h(ctx) %> ／ Ver: <%= View.h(version) %></p>
    <p>DB接続：<strong><%= deployment.connected() ? "正常" : "失敗" %></strong></p>
    <p><a href="<%= ctx %>/admin/deployment">再ﾁｪｯｸ</a> ／
        <a href="<%= tomcatEdition ? "/WorkHub" : "/WorkHub_tomcat" %>/admin/deployment"><%= tomcatEdition ? "通常版を確認" : "Tomcat版を確認" %></a></p>
    <div class="table-scroll">
        <table>
            <thead><tr><th scope="col">必要なﾃｰﾌﾞﾙ</th><th scope="col">状態</th></tr></thead>
            <tbody>
            <% for (Map.Entry<String, String> item : deployment.tables().entrySet()) { %>
                <tr><td><%= View.h(item.getKey()) %></td><td><%= View.h(item.getValue()) %></td></tr>
            <% } %>
            </tbody>
        </table>
    </div>
</section>
<%@ include file="../footer.jspf" %>
