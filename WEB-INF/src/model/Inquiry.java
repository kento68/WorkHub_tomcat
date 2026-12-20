package model;

import java.io.Serializable;
import java.util.List;
import java.util.Map;

import javax.servlet.http.HttpServletRequest;

import util.Input;
import util.View;

/** 確認画面とメール送信で共用する検証済みの問い合わせ。PIN等の認証情報は含めない。 */
public final class Inquiry implements Serializable {
	private static final long serialVersionUID = 1L;
	// 画面と検証で同じ順序・値を使用し、追加項目の反映漏れを防ぐ。
	public static final List<String> TYPES = List.of("改造", "相談", "質問", "使い方", "不具合報告", "改善要望");

	/** 対象アプリの日本語題名。確認後に書き換えないためfinalで保持する。 */
	private final String appName;

	/** 対象アプリのfooter表記。確認後に書き換えないためfinalで保持する。 */
	private final String footerName;

	/** 問い合わせ種別。確認後に書き換えないためfinalで保持する。 */
	private final String type;

	/** 問い合わせ本人の氏名。確認後に書き換えないためfinalで保持する。 */
	private final String person;

	/** 本人の所属。確認後に書き換えないためfinalで保持する。 */
	private final String department;

	/** 所属組織内の役職。任意の文字列でなく共通選択肢から取得する。 */
	private final String role;

	/** 本人のメールアドレス。確認後に書き換えないためfinalで保持する。 */
	private final String email;

	/** 問い合わせの件名。確認後に書き換えないためfinalで保持する。 */
	private final String subject;

	/** 改行を保持した本文。確認後に書き換えないためfinalで保持する。 */
	private final String body;

	/** 本人が確認して送信を選んだ画面情報。確認後に変更しない。 */
	private String contextDetails = "";

	/** 構造化した不具合情報。旧セッションのnullも空の情報へ戻して扱う。 */
	private BugReport bugReport = BugReport.EMPTY;

	/** サーバーで検証した値のみで、メール作成用の確認内容を構築する。 */
	public Inquiry(String appName, String footerName, String type, String person, String department, String role,
			String email, String subject, String body) {
		this.appName = appName;
		this.footerName = footerName;
		this.type = type;
		this.person = person;
		this.department = department;
		this.role = role;
		this.email = email;
		this.subject = subject;
		this.body = body;
	}

	public String getAppName() {
		return appName;
	}

	public String getFooterName() {
		return footerName;
	}

	public String getType() {
		return type;
	}

	public String getPerson() {
		return person;
	}

	public String getDepartment() {
		return department;
	}

	public String getRole() {
		return role == null ? "未選択" : role;
	}

	public String getEmail() {
		return email;
	}

	public String getSubject() {
		return subject;
	}

	public String getBody() {
		return body;
	}

	/** 版更新前から保持しているセッションも読み取れるよう、追加フィールドのnullを補う。 */
	public BugReport getBugReport() {
		return bugReport == null ? BugReport.EMPTY : bugReport;
	}

	/** 追加前のセッションでも空文字を返し、画面・メールへnullを出さない。 */
	public String getContextDetails() {
		return contextDetails == null ? "" : contextDetails;
	}

	/** サーバー側でも必須・不正文字を検証し、改ざんされたアプリ名は使用しない。 */
	public static Inquiry from(HttpServletRequest request, Map<String, Object> app) {
		if (app == null) {
			throw new IllegalArgumentException("対象のアプリを選択してください。");
		}
		String type = Input.text(request.getParameter("type"), "問い合わせ種別", 10, true);
		if (!TYPES.contains(type)) {
			throw new IllegalArgumentException("問い合わせ種別を選択してください。");
		}
		String department = Input.text(request.getParameter("department"), "所属", 150, true);
		if (!InquiryOptions.isDepartment(department)) {
			throw new IllegalArgumentException("所属は一覧から選択してください。");
		}
		String role = Input.text(request.getParameter("role"), "役職", 50, true);
		if (!InquiryOptions.ROLES.contains(role)) {
			throw new IllegalArgumentException("役職は一覧から選択してください。");
		}
		// 通常の問い合わせ本文と、不具合報告時の任意の補足を区別して検証する。
		Inquiry inquiry = new Inquiry(View.title(app), View.s(app, "name"), type,
				Input.freeText(request.getParameter("person"), "氏名", 100, true), department, role,
				Input.email(request.getParameter("email")),
				Input.freeText(request.getParameter("subject"), "件名", 150, true),
				readBody(request.getParameter("body"), type));
		// 本文の検証後に4項目をまとめ、確認画面・メールで同じ値を使用する。
		inquiry.bugReport = BugReport.from(request, type);
		if ("1".equals(request.getParameter("include_context"))) {
			InquiryContext context = InquiryContext.find(request, request.getParameter("context_key"));
			if (context != null)
				inquiry.contextDetails = context.describe(View.versionLabel(app.get("version")));
		}
		return inquiry;
	}

	/**
	 * 不具合報告では空欄の補足を許可する。それ以外の本文は既存どおり必須にする。
	 * <p>
	 * 空白だけでも極端に長い入力は検証を省略せず、既存の文字数上限を適用する。
	 */
	private static String readBody(String raw, String type) {
		if ("不具合報告".equals(type)) {
			boolean emptySupplement = raw == null || raw.length() <= 10000 && Input.normalize(raw).isBlank();
			if (emptySupplement) {
				return "";
			}
		}
		return Input.multiline(raw, "問い合わせ内容", 5000);
	}

	/** メール本文に誰が・どのアプリについて・何を問い合わせたかをまとめる。 */
	public String mailBody() {
		// 不具合の4項目と補足を分離し、通常の問い合わせへ不要な項目を混ぜない。
		String bodySection = "";
		if (!body.isBlank()) {
			String label = "不具合報告".equals(type) ? "【補足】\n" : "【問い合わせ内容】\n";
			bodySection = label + body + "\n";
		}
		String context = getContextDetails();
		String contextSection = context.isBlank() ? "" : "\n【画面情報】\n" + context + "\n";
		return "WorkHub お問い合わせ\n" + "========================================\n\n"
				+ "【お問い合わせの概要】\n"
				+ "件名：" + subject + "\n"
				+ "対象アプリ：" + appName + "\n"
				+ "footer表記：" + footerName + "\n"
				+ "種別：" + type + "\n"
				+ "\n【ご連絡者】\n" + "氏名：" + person + "\n"
				+ "所属：" + department + "\n"
				+ "役職：" + getRole() + "\n"
				+ "返信先：" + email + "\n"
				+ "\n----------------------------------------\n\n"
				+ getBugReport().mailBody()
				+ bodySection
				+ contextSection;
	}
}
