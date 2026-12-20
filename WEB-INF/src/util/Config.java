package util;

/**
 * 環境変数を参照する。秘密情報をログや画面へ出力しない。
 */
public final class Config {
	private Config() {
	}

	public static String get(String key, String fallback) {
		String value = System.getenv(key);
		return value == null || value.isBlank() ? fallback : value.trim();
	}

	public static String required(String key) {
		String value = get(key, "");
		if (value.isEmpty())
			throw new IllegalStateException("環境変数が未設定です: " + key);
		return value;
	}
}
