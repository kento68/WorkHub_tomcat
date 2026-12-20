package filter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

import javax.servlet.*;
import javax.servlet.annotation.WebFilter;
import javax.servlet.http.*;

/**
 * 文字コード、セキュリティヘッダー、認証、全POSTのCSRF検証を一元管理する。
 */
@WebFilter("/*")
public class SecurityFilter implements Filter {

	/**
	 * UTF-8設定後に管理画面の認証とPOSTのCSRFトークンを検証する。
	 */
	@Override
	public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain)
			throws IOException, ServletException {
		HttpServletRequest r = (HttpServletRequest) req;
		HttpServletResponse s = (HttpServletResponse) res;
		r.setCharacterEncoding("UTF-8");
		s.setCharacterEncoding("UTF-8");
		s.setHeader("X-Content-Type-Options", "nosniff");
		s.setHeader("X-Frame-Options", "DENY");
		s.setHeader("Referrer-Policy", "same-origin");
		s.setHeader("Content-Security-Policy",
				"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
		String path = r.getServletPath();
		// 静的ファイルにはセッションを作成せず、画面だけで認証・CSRFを管理する。
		if (path.startsWith("/css/") || path.startsWith("/js/") || path.startsWith("/images/")) {
			chain.doFilter(r, s);
			return;
		}
		s.setHeader("Cache-Control", "no-store");
		HttpSession session = r.getSession();
		// 初回表示で生成したトークンをJSPのhidden項目と照合する。
		if (session.getAttribute("csrf") == null) {
			byte[] token = new byte[32];
			new SecureRandom().nextBytes(token);
			session.setAttribute("csrf", Base64.getUrlEncoder().withoutPadding().encodeToString(token));
		}
		if (path.startsWith("/admin") && !path.equals("/admin/login") && session.getAttribute("admin") == null) {
			s.sendRedirect(r.getContextPath() + "/admin/login");
			return;
		}
		if ("POST".equals(r.getMethod())) {
			String token;
			try {
				// Tomcatは容量超過時のgetParameterでnullを返す場合があるため、
				// multipartを先に解析し、CSRF失敗と画像容量超過を区別する。
				String contentType = r.getContentType();
				if (contentType != null
						&& contentType.toLowerCase(java.util.Locale.ROOT).startsWith("multipart/form-data")) {
					r.getParts();
				}
				token = r.getParameter("csrf");
			} catch (IllegalStateException e) {
				s.sendError(413, "送信サイズが上限を超えています。");
				return;
			} catch (ServletException e) {
				s.sendError(400, "送信形式が不正です。画面を再表示して送信してください。");
				return;
			}
			if (token == null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8),
					session.getAttribute("csrf").toString().getBytes(StandardCharsets.UTF_8))) {
				s.sendError(403, "画面の有効期限が切れました。画面を再表示してください。");
				return;
			}
		}
		chain.doFilter(r, s);
	}
}
