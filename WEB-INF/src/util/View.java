package util;

import java.util.Map;

/**
 * JSP出力時のHTMLエスケープ。入力制限に依存せず表示時にもXSSを防ぐ。
 */
public final class View {
	private View() {
	}

	/** DBの端末コードを表示用名称へ変換する。未設定は両方の端末名を併記する。 */
	public static String deviceLabel(Object value) {
		return switch (String.valueOf(value)) {
		case "tablet" -> "ﾀﾌﾞﾚｯﾄ";
		case "desktop" -> "ﾃﾞｽｸﾄｯﾌﾟ";
		default -> "ﾀﾌﾞﾚｯﾄ/ﾃﾞｽｸﾄｯﾌﾟ";
		};
	}

	/** 区分コードを画面用の日本語へ変換する。未知・未設定は業務用として扱う。 */
	public static String kindLabel(Object value) {
		return switch (String.valueOf(value)) {
		case "sample" -> "学習用";
		case "desktop" -> "デスクトップ";
		case "python" -> "Python";
		default -> "業務用";
		};
	}

	/** 一覧と詳細は日本語題名を優先し、未登録のアプリは従来の題名へ戻す。 */
	public static String title(Map<String, Object> app) {
		String japanese = s(app, "name_ja");
		return japanese.isBlank() ? s(app, "name") : japanese;
	}

	/** footerに版数のないプロジェクトを、推測したバージョンで表示しない。 */
	public static String versionLabel(Object value) {
		String version = value == null ? "" : value.toString().trim();
		return version.isEmpty() || "未設定".equals(version) ? "版数記載なし" : "Ver. " + version;
	}

	/** WorkHubの版に合わせた起動先を選ぶ。Tomcat版未作成なら通常版を共用する。 */
	public static String launchUrl(Map<String, Object> app, String contextPath) {
		String tomcatUrl = s(app, "launch_url_tomcat");
		return contextPath.endsWith("_tomcat") && !tomcatUrl.isBlank() ? tomcatUrl : s(app, "launch_url");
	}

	/**
	 * 起動URLがあり、現在メンテナンス期間中でないアプリだけ起動を許可する。
	 */
	public static boolean canLaunch(Map<String, Object> app, String contextPath) {
		return !launchUrl(app, contextPath).isBlank() && !yes(app.get("maintenance_active"));
	}

	/** 現在停止中と将来の予定を区別し、再開未定のNULLも読める文章へ整形する。 */
	public static String maintenanceLabel(Map<String, Object> app) {
		if (!yes(app.get("maintenance_enabled")))
			return "";
		Object end = app.get("maintenance_end");
		if (end instanceof java.sql.Timestamp && ((java.sql.Timestamp) end).before(new java.util.Date()))
			return "";
		return (yes(app.get("maintenance_active")) ? "メンテナンス中" : "メンテナンス予定") + " / 開始："
				+ (s(app, "maintenance_start").isBlank() ? "即時" : s(app, "maintenance_start")) + " / 再開予定："
				+ (end == null ? "未定" : end.toString()) + " / " + s(app, "maintenance_message");
	}

	/** datetime-local用に秒を除く。未設定のNULLは空欄を維持する。 */
	public static String localDateTime(Object value) {
		if (value == null)
			return "";
		String text = value.toString().replace(' ', 'T');
		return text.length() >= 16 ? text.substring(0, 16) : "";
	}

	/** 出力先に応じたエスケープは呼び出し元で行い、ここではHTML用に変換する。 */
	public static String h(Object value) {
		return value == null ? ""
				: value.toString().replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
						.replace("\"", "&quot;").replace("'", "&#39;");
	}

	/**
	 * 検索結果のNULLカラムを空文字にしてJSPへ渡す。
	 */
	public static String s(Map<String, Object> row, String key) {
		Object value = row.get(key);
		return value == null ? "" : value.toString();
	}

	/**
	 * JDBCが返すBooleanと数値1の両方を公開フラグとして扱う。
	 */
	public static boolean yes(Object value) {
		return Boolean.TRUE.equals(value) || "1".equals(String.valueOf(value));
	}

	/**
	 * カテゴリ名に応じた同梱SVGを選ぶ。任意のパスをHTMLへ出力しない。
	 */
	public static String icon(Object category) {
		return switch (String.valueOf(category)) {
		case "生産管理" -> "factory";
		case "品質管理" -> "shield";
		case "人事・労務" -> "users";
		case "情報共有" -> "book";
		case "業務支援" -> "folder";
		default -> "chart";
		};
	}
}
