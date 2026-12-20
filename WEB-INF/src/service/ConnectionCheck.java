package service;

import java.net.HttpURLConnection;
import java.net.URI;
import java.util.LinkedHashSet;
import java.util.Map;

import util.Config;
import util.Input;

/** 公開前の疎通確認。許可済みURLだけをHEADで確認し、認証情報やCookieは送信しない。 */
public final class ConnectionCheck {
	private ConnectionCheck() {
	}

	/** availableは到達可否。アプリ内部のログイン・操作権限を保証する値ではない。 */
	public record Result(boolean available, int code, String message) {
	}

	/** リダイレクトは追跡しない。ログインへの転送・401・403は「認証が必要だが到達可能」と区別する。 */
	public static Result check(String raw) {
		HttpURLConnection connection = null;
		try {
			String url = UrlPolicy.resolve(Input.normalize(raw));
			if (url.startsWith("/")) {
				// Hostヘッダーは使用しない。同じTomcatの既定ポート以外は運用設定で明示する。
				URI origin = URI.create(Config.get("HUB_CHECK_ORIGIN", "http://127.0.0.1:8080"));
				if (origin.getHost() == null || origin.getUserInfo() != null || origin.getQuery() != null
						|| origin.getFragment() != null || !(origin.getPath().isEmpty() || "/".equals(origin.getPath()))
						|| !("http".equals(origin.getScheme()) || "https".equals(origin.getScheme()))) {
					throw new IllegalArgumentException("HUB_CHECK_ORIGINの設定を確認してください。");
				}
				url = origin.resolve(url).toASCIIString();
			}
			connection = (HttpURLConnection) URI.create(url).toURL().openConnection();
			connection.setInstanceFollowRedirects(false);
			connection.setConnectTimeout(2000);
			connection.setReadTimeout(2000);
			connection.setRequestMethod("HEAD");
			connection.setRequestProperty("User-Agent", "WorkHub-ConnectionCheck");
			int code = connection.getResponseCode();
			boolean available = code >= 200 && code < 400 || code == 401 || code == 403;
			String text = resultMessage(code, available);
			return new Result(available, code, text);
		} catch (java.io.IOException e) {
			return new Result(false, 0, "接続を確認できませんでした。URL・ネットワーク・対象サーバーの起動を確認してください。");
		} finally {
			if (connection != null)
				connection.disconnect();
		}
	}

	/** 通常版とTomcat版の空欄・共用URLを整理して、重複する接続確認を省く。 */
	public static String report(String normal, String tomcat) {
		StringBuilder report = new StringBuilder();
		for (String url : urls(normal, tomcat)) {
			Result result = check(url);
			report.append(url).append(" : HTTP ").append(result.code()).append(" ").append(result.message())
					.append('\n');
		}
		return report.length() == 0 ? "URL未設定：Web起動対象外として掲載します。" : report.toString();
	}

	/** 新規公開とURL変更時だけ再検証する。接続失敗でも非公開保存は許可する。 */
	public static void requirePublish(boolean published, String normal, String tomcat, Map<String, Object> old) {
		if (!published)
			return;
		if (old != null && util.View.yes(old.get("published")) && normal.equals(util.View.s(old, "launch_url"))
				&& tomcat.equals(util.View.s(old, "launch_url_tomcat")))
			return;
		for (String url : urls(normal, tomcat)) {
			Result result = check(url);
			if (!result.available())
				throw new IllegalArgumentException(
						"公開を中止しました。" + result.message() + " HTTP " + result.code() + "。非公開にすると内容を保存できます。");
		}
	}

	/** HTTPステータスの分類順を明示し、認証が必要な到達先と接続失敗を区別する。 */
	private static String resultMessage(int code, boolean available) {
		if (code == 401 || code == 403) {
			return "接続できました。利用にはログイン・権限の確認が必要です。";
		}
		if (code >= 300 && code < 400) {
			return "接続できました。転送先はブラウザーで確認してください。";
		}
		if (available) {
			return "接続できました。";
		}
		if (code == 405 || code == 501) {
			return "HEAD確認に未対応です。管理者に確認してください。";
		}
		return "接続先からエラーが返されました。公開前にURLと稼働状態を確認してください。";
	}

	/** URLを一度だけ正規化し、空欄を除いて通常版・Tomcat版の登録順に重複を除く。 */
	private static LinkedHashSet<String> urls(String normal, String tomcat) {
		var urls = new LinkedHashSet<String>();
		for (String value : new String[] { normal, tomcat }) {
			String normalized = Input.normalize(value);
			if (!normalized.isBlank()) {
				urls.add(normalized);
			}
		}
		return urls;
	}
}
