<%-- エラー画面：詳細な接続情報を表示せず、ホームへの復帰手段を案内する。 --%>

<%@ include file="header.jspf" %>

<%
	// sendErrorによる転送とServletからのforwardの両方で、実際のステータスを表示する。
	Object errorStatus = request.getAttribute("javax.servlet.error.status_code");
	int statusCode = errorStatus instanceof Number ? ((Number) errorStatus).intValue() : response.getStatus();
	String guidance;
	switch (statusCode) {
		case 400 :
			guidance = "入力内容を確認して、もう一度操作してください。";
			break;
		case 403 :
			guidance = "操作を許可できませんでした。画面を再表示して、もう一度操作してください。";
			break;
		case 404 :
			guidance = "指定されたページ・アプリが存在しないか、非公開になっています。";
			break;
		case 413 :
			guidance = String.valueOf(request.getAttribute("javax.servlet.error.request_uri")).endsWith("/inquiry")
					? "送信サイズが上限を超えています。添付は最大5件、1件5MB以内・合計10MB以内で選択してください。"
					: "送信サイズが上限を超えています。画像は1枚5MB以内、合計34MB以内で選択してください。";
			break;
		case 503 :
			guidance = "現在処理を完了できません。管理者にDB接続設定とTomcatログの確認を依頼してください。";
			break;
		default :
			guidance = "処理中にエラーが発生しました。管理者に操作内容とTomcatログの確認を依頼してください。";
	}
%>

<%-- 例外の詳細や接続情報は出力せず、原因の区分と復帰手段だけを案内する。 --%>

<section class="panel empty-state">
	<h1>ページを表示できませんでした</h1>
	<p><%= View.h(guidance) %></p>

		<%
			if (statusCode >= 400) {
		%>

	<p>エラーコード：<%= statusCode %></p>

		<%
			}
		%>

	<a class="button secondary inquiry-context-link" href="<%= ctx %>/inquiry">このエラーを問い合わせる</a>
	<a class="button secondary" href="<%= ctx %>/guide#guide-trouble">トラブルの確認手順</a>
	<a class="button primary" href="<%= ctx %>/home">ホームへ戻る</a>
</section>

<%@ include file="footer.jspf" %>
