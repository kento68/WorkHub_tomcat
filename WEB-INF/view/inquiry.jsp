<%@ page import="model.BugReport,model.Inquiry,model.InquiryOptions,model.InquiryAttachment,service.InquiryMessage,util.Input" %>
<%@ include file="header.jspf" %>
<%
	// 入力保持は当該セッションに限定し、確認画面を含めて出力時にHTMLエスケープする。
	Object storedFields = session.getAttribute("inquiryFields");
	Map<String, Object> fields = storedFields instanceof Map<?, ?>
			? (Map<String, Object>) storedFields : new LinkedHashMap<>();
	boolean confirmed = Boolean.TRUE.equals(request.getAttribute("inquiryConfirmed"));
	String selectedType = "bug".equals(request.getParameter("report")) ? "不具合報告" : View.s(fields, "type");
	Inquiry draft = session.getAttribute("inquiryDraft") instanceof Inquiry
			? (Inquiry) session.getAttribute("inquiryDraft") : null;
	String selectedApp = request.getAttribute("inquirySelectedApp") != null ? String.valueOf(request.getAttribute("inquirySelectedApp")) : request.getParameter("app_id") != null
			? Input.normalize(request.getParameter("app_id")) : View.s(fields, "app_id");
	List<InquiryAttachment> attachments = (List<InquiryAttachment>) request.getAttribute("inquiryAttachments");
	if (attachments == null) attachments = List.of();
%>

<% model.InquiryContext sourceContext = (model.InquiryContext) request.getAttribute("inquiryContext"); %>
<div class="page-heading">
	<div>
		<h1 class="page-title-with-icon">
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<rect x="3" y="5" width="18" height="14" rx="2" />
				<path d="m3 7 9 6 9-6" />
			</svg>
			お問い合わせ
		</h1>
		<p class="muted">アプリの改造・相談・質問・使い方、不具合報告・改善要望を受け付けます。</p>
	</div>
</div>

<p class="muted">内容を確認した後、各自のOutlookなどで送信します。メールソフトで本人の送信元アカウントを確認してください。</p>

<% if (confirmed && draft != null) { %>
	<section class="panel inquiry-panel">
		<h2>送信内容の確認</h2>
		<% if (!draft.getContextDetails().isBlank()) { %><h3>引き継いだ画面情報</h3><pre class="inquiry-context"><%= View.h(draft.getContextDetails()) %></pre><% } %>
		<dl class="inquiry-review-grid">
			<div class="inquiry-review-field wide">
				<dt>送信先</dt>
				<dd><%= View.h(InquiryMessage.RECIPIENT) %></dd>
			</div>
			<div class="inquiry-review-field">
				<dt>対象アプリ</dt>
				<dd><%= View.h(draft.getAppName()) %></dd>
			</div>
			<div class="inquiry-review-field">
				<dt>問い合わせ種別</dt>
				<dd><%= View.h(draft.getType()) %></dd>
			</div>
			<div class="inquiry-review-field">
				<dt>氏名</dt>
				<dd><%= View.h(draft.getPerson()) %></dd>
			</div>
			<div class="inquiry-review-field">
				<dt>所属</dt>
				<dd><%= View.h(draft.getDepartment()) %></dd>
			</div>
			<div class="inquiry-review-field">
				<dt>役職</dt>
				<dd><%= View.h(draft.getRole()) %></dd>
			</div>
			<div class="inquiry-review-field">
				<dt>あなたのメールアドレス</dt>
				<dd><%= View.h(draft.getEmail()) %></dd>
			</div>
			<div class="inquiry-review-field wide">
				<dt>件名</dt>
				<dd><%= View.h(draft.getSubject()) %></dd>
			</div>
			<div class="inquiry-review-field wide">
				<dt><%= "不具合報告".equals(draft.getType()) ? "補足" : "問い合わせ内容" %></dt>
				<dd class="long-text"><%= draft.getBody().isBlank() ? "補足なし" : View.h(draft.getBody()) %></dd>
			</div>
			<%-- 確認後の正規化済みデータを表示し、メールの記載内容と一致させる。 --%>
			<% if ("不具合報告".equals(draft.getType())) { var report = draft.getBugReport(); %>
			<div class="inquiry-review-field wide">
				<dt>発生手順</dt>
				<dd class="long-text"><%= View.h(report.steps()) %></dd>
			</div>
			<div class="inquiry-review-field wide">
				<dt>期待した結果</dt>
				<dd class="long-text"><%= View.h(report.expected()) %></dd>
			</div>
			<div class="inquiry-review-field wide">
				<dt>実際の結果</dt>
				<dd class="long-text"><%= View.h(report.actual()) %></dd>
			</div>
			<div class="inquiry-review-field wide">
				<dt>業務への影響</dt>
				<dd><%= View.h(report.impact()) %></dd>
			</div>
			<% } %>
			<div class="inquiry-review-field wide">
				<dt>添付ファイル</dt>
				<dd>
					<% if (attachments.isEmpty()) { %>なし<% } else { %>
					<ul class="attachment-list">
						<% for (InquiryAttachment file : attachments) { %>
						<li><%= View.h(file.getName()) %> <span class="muted">（<%= (file.getSize() + 1023) / 1024 %>KB）</span></li>
						<% } %>
					</ul>
					<% } %>
				</dd>
			</div>
		</dl>
		<%-- メール作成へ渡す値は確認済みdraftを使用し、送信完了と誤表示しない。 --%>
		<div class="inquiry-actions">
			<a class="button secondary" href="<%= ctx %>/inquiry?edit=1">入力内容を修正</a>
			<% if (attachments.isEmpty()) { %>
			<a class="button secondary" href="<%= ctx %>/inquiry?download=draft">整理した書式のメール下書き（.eml）</a>
			<a class="button primary" href="<%= View.h(InquiryMessage.mailto(draft)) %>">Outlook等でメールを作成</a>
			<% } else { %>
			<%-- mailtoでは添付を引き継げないため、添付がある場合は下書きへ一本化する。 --%>
			<a class="button primary" href="<%= ctx %>/inquiry?download=draft">添付付きメール下書きをダウンロード</a>
			<% } %>
		</div>
		<p class="muted">下書きファイル（.eml）をOutlookなど対応するメールソフトで開き、本人の送信元・添付・内容を確認して送信してください。メールソフトによっては下書きの取り込み操作が必要です。この画面では送信完了にはなりません。</p>
		<form method="post" action="<%= ctx %>/inquiry" data-confirm="入力内容と添付ファイルを破棄しますか？">
			<input type="hidden" name="csrf" value="<%= View.h(token) %>">
			<input type="hidden" name="op" value="clear">
			<button type="submit" class="button secondary">入力内容・添付を破棄する</button>
		</form>
	</section>
<% } else { %>
	<form method="post" action="<%= ctx %>/inquiry" enctype="multipart/form-data" class="panel validated-form inquiry-panel" id="inquiry-form">
		<input type="hidden" name="csrf" value="<%= View.h(token) %>">
		<% if (sourceContext != null) { %>
		<fieldset class="service-settings">
			<legend>引き継いだ画面情報</legend>
			<input type="hidden" name="context_key" value="<%= View.h(request.getAttribute("inquiryContextKey")) %>">
			<label class="checkbox-label"><input type="checkbox" name="include_context" value="1" <%= !"POST".equals(request.getMethod()) && !fields.containsKey("include_context") || "1".equals(View.s(fields, "include_context")) ? "checked" : "" %>>画面情報をメールに含める</label>
			<pre class="inquiry-context"><%= View.h(sourceContext.describe("対象アプリの選択内容から取得します")) %></pre>
			<p class="muted">アプリ名・版数は選択したアプリの登録情報から取得します。画面URLの検索条件や入力内容は引き継ぎません。</p>
		</fieldset>
		<% } %>

		<input type="hidden" name="op" value="preview">
		<p class="muted">＊は必須です。送信先：<%= View.h(InquiryMessage.RECIPIENT) %></p>

		<%-- 対象・本人情報・内容を枠で分け、入力の順序と目的を明確にする。 --%>
		<fieldset class="inquiry-group">
			<legend><span class="inquiry-step">1</span>問い合わせの対象</legend>
			<div class="inquiry-grid">
				<label class="inquiry-field">対象アプリ <span class="required">＊</span>
					<select name="app_id" required>
						<option value="">アプリを選択してください</option>
						<% for (var app : (List<Map<String, Object>>) request.getAttribute("inquiryApps")) { %>
							<option value="<%= app.get("id") %>" <%= selectedApp.equals(View.s(app, "id")) ? "selected" : "" %>><%= View.h(View.title(app)) %></option>
						<% } %>
					</select>
					<small>アプリ一覧で表示・公開されているアプリから選択できます。</small>
				</label>
				<label class="inquiry-field">問い合わせ種別 <span class="required">＊</span>
					<select name="type" required>
						<option value="">種別を選択してください</option>
						<% for (String type : Inquiry.TYPES) { %>
							<option value="<%= View.h(type) %>" <%= type.equals(selectedType) ? "selected" : "" %>><%= View.h(type) %></option>
						<% } %>
					</select>
					<small>不具合の報告や、より使いやすくするための改善要望も選べます。</small>
				</label>
			</div>
		</fieldset>

		<fieldset class="inquiry-group">
			<legend><span class="inquiry-step">2</span>お問い合わせされる方</legend>
			<div class="inquiry-grid">
				<%-- 氏名と所属を同じ行へ置き、誰がどこから問い合わせるかを確認しやすくする。 --%>
				<label class="inquiry-field">氏名 <span class="required">＊</span>
					<input name="person" maxlength="100" required data-normalize autocomplete="name" value="<%= View.h(fields.get("person")) %>">
				</label>
				<label class="inquiry-field">所属 <span class="required">＊</span>
					<select name="department" required>
						<option value="">所属を選択してください</option>
						<% for (var group : InquiryOptions.DEPARTMENTS.entrySet()) { %>
							<optgroup label="<%= View.h(group.getKey()) %>">
								<% for (String department : group.getValue()) { %>
									<option value="<%= View.h(department) %>" <%= department.equals(View.s(fields, "department")) ? "selected" : "" %>><%= View.h(department) %></option>
								<% } %>
							</optgroup>
						<% } %>
					</select>
				</label>
				<label class="inquiry-field">役職 <span class="required">＊</span>
					<select name="role" required>
						<option value="">役職を選択してください</option>
						<% for (String role : InquiryOptions.ROLES) { %>
							<option value="<%= View.h(role) %>" <%= role.equals(View.s(fields, "role")) ? "selected" : "" %>><%= View.h(role) %></option>
						<% } %>
					</select>
				</label>
				<label class="inquiry-field">あなたのメールアドレス <span class="required">＊</span>
					<input type="email" name="email" maxlength="254" required data-normalize autocomplete="email" value="<%= View.h(fields.get("email")) %>">
				</label>
			</div>
			<label class="inquiry-remember">
				<input type="checkbox" id="remember-inquiry-contact">
				<span>氏名・所属・役職・メールアドレスをこのブラウザーに保存する</span>
			</label>
			<p class="small muted">チェックした場合だけ、内容確認時に保存します。問い合わせ本文は保存しません。共用端末ではチェックを外してください。</p>
		</fieldset>

		<fieldset class="inquiry-group">
			<legend><span class="inquiry-step">3</span>お問い合わせの内容</legend>
			<div class="inquiry-grid">
				<label class="inquiry-field wide">件名 <span class="required">＊</span>
					<input name="subject" maxlength="150" required data-normalize value="<%= View.h(fields.get("subject")) %>">
				</label>
				<%-- JavaScript無効時も入力可能にし、必須判定・種別ごとの採否はサーバーで再確認する。 --%>
				<fieldset class="bug-report-fields wide" id="bug-report-fields" aria-describedby="bug-report-guidance">
					<legend>不具合報告の入力補助</legend>
					<p class="small muted" id="bug-report-guidance">不具合報告では4項目を入力してください。分からない内容は「未確認」と記入できます。PIN・パスワードは記載しないでください。</p>
					<label class="inquiry-field">発生手順 <span class="required">＊</span>
						<textarea name="bug_steps" rows="4" maxlength="1500" data-multiline placeholder="例：1. 対象画面を開く 2. 内容を入力する 3. 保存を押す"><%= View.h(fields.get("bug_steps")) %></textarea>
					</label>
					<div class="inquiry-grid">
						<label class="inquiry-field">期待した結果 <span class="required">＊</span>
							<textarea name="bug_expected" rows="3" maxlength="1000" data-multiline
								placeholder="例：保存した内容が一覧に表示される"><%= View.h(fields.get("bug_expected")) %></textarea>
						</label>
						<label class="inquiry-field">実際の結果 <span class="required">＊</span>
							<textarea name="bug_actual" rows="3" maxlength="1500" data-multiline
								placeholder="例：エラー503が表示され、一覧に反映されない"><%= View.h(fields.get("bug_actual")) %></textarea>
						</label>
					</div>
					<label class="inquiry-field">業務への影響 <span class="required">＊</span>
						<select name="bug_impact">
							<option value="">選択してください</option>
							<% for (String impact : BugReport.IMPACTS) { %>
							<option value="<%= View.h(impact) %>" <%= impact.equals(View.s(fields, "bug_impact")) ? "selected" : "" %>><%= View.h(impact) %></option>
							<% } %>
						</select>
					</label>
				</fieldset>
				<label class="inquiry-field wide"><span><span id="inquiry-body-label">問い合わせ内容</span> <span class="required" id="inquiry-body-required">＊</span></span>
					<textarea name="body" rows="9" maxlength="5000" data-multiline placeholder="現在の状況、困っていること、希望する変更や質問を具体的に記入してください。"><%= View.h(fields.get("body")) %></textarea>
					<small>改行できます。最大5000文字。</small>
				</label>
			</div>
		</fieldset>

		<fieldset class="inquiry-group">
			<legend><span class="inquiry-step">4</span>添付ファイル（任意）</legend>
			<p class="muted">画面の画像、資料、CSVなどを添付できます。最大5件、1件5MB・合計10MB以内です。</p>
			<%-- 添付は当該セッション内だけで保持し、確認から戻る場合も再選択せず利用できる。 --%>
			<% if (!attachments.isEmpty()) { %>
			<ul class="attachment-list existing-attachments">
				<% for (int i = 0; i < attachments.size(); i++) { InquiryAttachment file = attachments.get(i); %>
				<li data-existing-attachment data-size="<%= file.getSize() %>">
					<span><%= View.h(file.getName()) %>（<%= (file.getSize() + 1023) / 1024 %>KB）</span>
					<label class="checkbox-label"><input type="checkbox" name="remove_attachment" value="<%= i %>">削除する</label>
				</li>
				<% } %>
			</ul>
			<% } %>
			<label class="inquiry-field">ファイルを追加
				<input type="file" name="attachments" multiple data-inquiry-attachments
					accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.csv,.log,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.zip" aria-describedby="attachment-guidance">
			</label>
			<ul class="attachment-list" id="selected-attachments" aria-live="polite"></ul>
			<p class="small muted" id="attachment-guidance">画像・PDF・Office文書・テキスト・ZIPに対応します。添付はメール下書きにまとめます。添付と本文はブラウザーの保存機能へ保存せず、入力破棄またはセッション終了でサーバーの保持を終了します。</p>
		</fieldset>

		<div class="inquiry-actions">
			<button class="button primary">内容を確認する</button>
		</div>
	</form>
<% } %>

<%@ include file="footer.jspf" %>
