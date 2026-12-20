package model;

import java.io.Serializable;
import java.time.ZonedDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import javax.servlet.http.HttpServletRequest;
import util.Input;

/** 問い合わせ元の安全な画面情報。URLの検索条件・入力値・認証情報は記録しない。 */
public record InquiryContext(String source, String observedAt, String code) implements Serializable {

	private static final long serialVersionUID = 1L;

	/** 利用者が明示的に問い合わせへ進んだ時だけ作成し、セッション内に最大8画面分を保持する。 */
	public static String capture(HttpServletRequest request) {
		String source = Input.normalize(request.getParameter("source"));
		try {
			var uri = java.net.URI.create(source);
			if (uri.isAbsolute() || uri.getRawAuthority() != null
					|| !uri.getPath().startsWith(request.getContextPath() + "/") || uri.getPath().contains("..")
					|| source.length() > 300 || source.matches(".*[\\p{Cc}\\p{Cf}\\\\<>\"'`].*")) {
				throw new IllegalArgumentException();
			}
			source = Input.text(uri.getPath(), "画面パス", 300, true);
		} catch (RuntimeException e) {
			source = request.getContextPath() + "/home";
		}
		String code = Input.normalize(request.getParameter("code"));
		if (!code.matches("[45][0-9]{2}"))
			code = "なし";
		String timestamp = ZonedDateTime.now(ZoneId.of("Asia/Tokyo"))
				.format(DateTimeFormatter.ofPattern("yyyy/MM/dd HH:mm:ss z"));
		String key = UUID.randomUUID().toString();
		synchronized (request.getSession()) {
			var contexts = stored(request);
			while (contexts.size() >= 8)
				contexts.remove(contexts.keySet().iterator().next());
			contexts.put(key, new InquiryContext(source, timestamp, code));
			request.getSession().setAttribute("inquiryContexts", contexts);
		}
		return key;
	}

	/** 同期された呼び出し元で使う作業コピー。別リクエストの保持情報を直接書き換えない。 */
	@SuppressWarnings("unchecked")
	private static LinkedHashMap<String, InquiryContext> stored(HttpServletRequest request) {
		Object value = request.getSession().getAttribute("inquiryContexts");
		return value instanceof LinkedHashMap<?, ?> ? new LinkedHashMap<>((Map<String, InquiryContext>) value)
				: new LinkedHashMap<>();
	}

	/** 推測したキーでは取得できない。別タブの問い合わせ情報とも混ぜない。 */
	public static InquiryContext find(HttpServletRequest request, String key) {
		if (key == null || !key.matches("[a-f0-9-]{36}"))
			return null;
		synchronized (request.getSession()) {
			return stored(request).get(key);
		}
	}

	public String describe(String version) {
		return "対象アプリの版数：" + version + "\n画面：" + source + "\n発生・確認日時：" + observedAt + "\nエラーコード：" + code;
	}
}
