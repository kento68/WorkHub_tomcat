package servlet;

import java.io.IOException;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.List;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import dao.HubDao;
import model.Inquiry;
import model.InquiryAttachment;
import model.InquiryContext;
import service.InquiryMessage;
import util.Input;

/** 問い合わせを入力・確認し、利用者自身のメールソフトで送信するための下書きを作成する。 */
public class InquiryServlet extends HttpServlet {
	private static final long serialVersionUID = 1L;
	// 再表示用に保持する通常項目。PINやファイル本体をこの一覧へ追加しない。
	private static final List<String> FORM_FIELDS = List.of("app_id", "type", "person", "department", "role", "email",
			"subject", "body", "context_key", "include_context", "bug_steps", "bug_expected", "bug_actual",
			"bug_impact");

	private final HubDao dao = new HubDao();

	/** 入力・確認ページを表示し、確認済みの内容だけをメール下書きとして取得する。 */
	@Override
	protected void doGet(HttpServletRequest request, HttpServletResponse response)
			throws ServletException, IOException {
		try {
			if ("draft".equals(request.getParameter("download"))) {
				Object value = request.getSession().getAttribute("inquiryDraft");
				if (!(value instanceof Inquiry)) {
					response.sendRedirect(request.getContextPath() + "/inquiry");
					return;
				}
				// 下書きには個人情報が含まれるため、共通Filterのno-storeを維持する。
				response.setContentType("message/rfc822");
				response.setHeader("Content-Disposition", "attachment; filename=WorkHub-inquiry.eml");
				InquiryMessage.writeDraft((Inquiry) value, InquiryAttachment.stored(request.getSession()),
						response.getOutputStream());
				return;
			}
			show(request, response, "confirm".equals(request.getParameter("view")));
		} catch (SQLException e) {
			failure(request, response, e);
		}
	}

	/** CSRF検証後に入力を確認する。確認ページはGETへ転送してブラウザーの再POSTを避ける。 */
	@Override
	protected void doPost(HttpServletRequest request, HttpServletResponse response)
			throws ServletException, IOException {
		if (request.getContentLengthLong() > 11L * 1024 * 1024) {
			response.sendError(413, "問い合わせ内容が大きすぎます。");
			return;
		}
		// 入力不備やDB接続失敗でも、再入力せず修正できるよう項目を保持する。
		var fields = new LinkedHashMap<String, Object>();
		for (String key : FORM_FIELDS) {
			String value = request.getParameter(key);
			fields.put(key, value == null ? "" : value.substring(0, Math.min(value.length(), 5100)));
		}
		request.getSession().setAttribute("inquiryFields", fields);
		request.getSession().removeAttribute("inquiryDraft");
		try {
			if ("clear".equals(request.getParameter("op"))) {
				request.getSession().removeAttribute("inquiryAttachments");
				request.getSession().removeAttribute("inquiryFields");
				response.sendRedirect(request.getContextPath() + "/inquiry");
				return;
			}
			// ------------------------------------------------------------
			// 処理概要：メール作成前に問い合わせ入力を正規化・検証する
			// 目的 ：未入力・不正文字・メールヘッダーへの改行混入を防ぐ
			// 処理内容：アプリ再検索、必須判定、半角変換、文字数・形式チェック
			// ------------------------------------------------------------
			long appId = Input.number(request.getParameter("app_id"), "対象アプリ", 1, Integer.MAX_VALUE);
			Inquiry draft = Inquiry.from(request, dao.app(appId, false));
			List<InquiryAttachment> attachments = InquiryAttachment.read(request);
			// 確認後に修正へ戻っても、正規化した名前・所属・メール・本文を保持する。
			fields.put("person", draft.getPerson());
			fields.put("department", draft.getDepartment());
			fields.put("role", draft.getRole());
			fields.put("email", draft.getEmail());
			fields.put("subject", draft.getSubject());
			fields.put("body", draft.getBody());
			var report = draft.getBugReport();
			fields.put("bug_steps", report.steps());
			fields.put("bug_expected", report.expected());
			fields.put("bug_actual", report.actual());
			fields.put("bug_impact", report.impact());
			request.getSession().setAttribute("inquiryDraft", draft);
			request.getSession().setAttribute("inquiryAttachments", attachments);
			response.sendRedirect(request.getContextPath() + "/inquiry?view=confirm");
		} catch (IllegalArgumentException e) {
			response.setStatus(400);
			request.setAttribute("error", e.getMessage() + " 新しく選択した添付ファイルは再選択してください。");
			try {
				show(request, response, false);
			} catch (SQLException ex) {
				failure(request, response, ex);
			}
		} catch (SQLException e) {
			failure(request, response, e);
		} finally {
			// multipartが作った一時ファイルは、確認済みデータをセッションへ移した後に片付ける。
			String type = request.getContentType();
			if (type != null && type.toLowerCase(java.util.Locale.ROOT).startsWith("multipart/form-data")) {
				for (var part : request.getParts()) {
					try {
						part.delete();
					} catch (IOException e) {
						getServletContext().log("WorkHub：問い合わせ添付の一時ファイルを解放できませんでした。", e);
					}
				}
			}
		}
	}

	/** アプリ候補・ナビゲーション状態をrequestでJSPへ渡す。 */
	private void show(HttpServletRequest request, HttpServletResponse response, boolean confirm)
			throws SQLException, ServletException, IOException {
		// 画面情報のキーだけを受け取り、内容は本人のセッションから取得する。
		String contextKey = request.getParameter("context_key");
		if ("1".equals(request.getParameter("capture")))
			contextKey = InquiryContext.capture(request);
		if (contextKey == null) {
			Object saved = request.getSession().getAttribute("inquiryFields");
			if (saved instanceof java.util.Map<?, ?>)
				contextKey = String.valueOf(((java.util.Map<?, ?>) saved).get("context_key"));
		}
		request.setAttribute("inquiryContextKey", contextKey == null ? "" : contextKey);
		request.setAttribute("inquiryContext", InquiryContext.find(request, contextKey));
		request.setAttribute("page", "/inquiry");
		request.setAttribute("inquiryAttachments", InquiryAttachment.stored(request.getSession()));
		// 一般のアプリ一覧と同じ公開条件で絞り、非表示アプリを候補へ混ぜない。
		var apps = dao.apps(false, "", 0, "name");
		request.setAttribute("inquiryApps", apps);
		if ("1".equals(request.getParameter("capture")) && request.getParameter("app_id") == null) {
			for (var app : apps) {
				String name = util.View.s(app, "name");
				if ("WorkHub".equals(name) || name.startsWith("WorkHub ")) {
					request.setAttribute("inquirySelectedApp", util.View.s(app, "id"));
					break;
				}
			}
		}
		if (confirm && !(request.getSession().getAttribute("inquiryDraft") instanceof Inquiry)) {
			request.setAttribute("error", "確認内容の有効期限が切れました。もう一度入力してください。");
		}
		request.setAttribute("inquiryConfirmed", confirm);
		request.getRequestDispatcher("/WEB-INF/view/inquiry.jsp").forward(request, response);
	}

	/** DB例外の詳細はログへ記録し、接続資格情報を画面へ出さない。 */
	private void failure(HttpServletRequest request, HttpServletResponse response, SQLException error)
			throws ServletException, IOException {
		getServletContext().log("WorkHub inquiry failure", error);
		response.setStatus(503);
		request.setAttribute("error", "現在アプリ情報を取得できません。入力内容を保持しています。時間をおいて再表示してください。");
		request.getRequestDispatcher("/WEB-INF/view/error.jsp").forward(request, response);
	}
}
