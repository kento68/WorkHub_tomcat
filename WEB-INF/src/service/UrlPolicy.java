package service;

import java.net.URI;
import java.util.*;

import util.*;

/**
 * 許可されたHTTP/HTTPSオリジンだけを起動先として認める。Hostヘッダーは信用しない。
 */
public final class UrlPolicy {
	private UrlPolicy() {
	}

	public static String resolve(String raw) {
		return resolve(raw, Config.get("HUB_PUBLIC_ORIGIN", ""), Config.get("HUB_ALLOWED_ORIGINS", ""));
	}

	public static String resolve(String raw, String publicOrigin, String allowed) {
		String value = Input.normalize(raw);
		// 同じTomcat内のアプリはルート相対URLで保存・起動できるため、公開オリジンを要求しない。
		// 検証専用の固定オリジンを使い、リクエストのHostヘッダーは信用しない。
		if (publicOrigin == null || publicOrigin.isBlank()) {
			if (!value.startsWith("/") || value.startsWith("//")) {
				throw new IllegalArgumentException(
						"同じサーバーのアプリは /アプリ名/ で指定してください。絶対URLにはHUB_PUBLIC_ORIGINと許可先の設定が必要です。");
			}
			resolve(value, "https://workhub.invalid", "");
			String relative = URI.create(value).normalize().toASCIIString();
			if (relative.startsWith("//"))
				throw new IllegalArgumentException("起動URLが不正です。");
			return relative;
		}

		if (value.isEmpty() || value.length() > 2000 || value.matches(".*[\\s\\\\<>\"'`].*")
				|| value.codePoints()
						.anyMatch(c -> Character.isISOControl(c) || Character.getType(c) == Character.FORMAT)
				|| value.matches("(?i).*(%0[ad]|%00|%5c|%25).*"))
			throw new IllegalArgumentException("起動URLに使用できない文字が含まれています。");
		try {
			URI base = URI.create(publicOrigin);
			String baseOrigin = origin(base);
			if (!(base.getPath().isEmpty() || base.getPath().equals("/")) || base.getQuery() != null
					|| base.getFragment() != null)
				throw new IllegalArgumentException();
			URI uri = URI.create(value);
			if (!uri.isAbsolute()) {
				if (!value.startsWith("/") || value.startsWith("//"))
					throw new IllegalArgumentException();
				uri = URI.create(baseOrigin).resolve(uri);
			}
			Set<String> origins = new HashSet<>();
			origins.add(baseOrigin);
			for (String item : allowed.split(","))
				if (!item.isBlank())
					origins.add(origin(URI.create(item.trim())));
			if (!origins.contains(origin(uri)))
				throw new IllegalArgumentException();
			return uri.normalize().toASCIIString();
		} catch (RuntimeException e) {
			throw new IllegalArgumentException("起動URLは /コンテキストパス/ または許可されたHTTP/HTTPS接続先を指定してください。");
		}
	}

	/** 標準ポート80・443を省略した比較用オリジンを作り、許可先の表記ゆれを吸収する。 */
	private static String origin(URI u) {
		String scheme = u.getScheme();
		if (scheme == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))
				|| u.getHost() == null || u.getUserInfo() != null || u.getPort() > 65535)
			throw new IllegalArgumentException();
		int port = u.getPort();
		return scheme.toLowerCase(Locale.ROOT) + "://" + u.getHost().toLowerCase(Locale.ROOT)
				+ (port == -1 || port == 80 && scheme.equalsIgnoreCase("http")
						|| port == 443 && scheme.equalsIgnoreCase("https") ? "" : ":" + port);
	}
}
