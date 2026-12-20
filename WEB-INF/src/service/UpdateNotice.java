package service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;

import util.View;

/** お知らせの内容を識別し、既読後にタイトル・本文が変更された場合も再び新着として扱う。 */
public final class UpdateNotice {
	private UpdateNotice() {
	}

	public static String revision(Map<String, Object> notice) {
		return digest(View.s(notice, "title") + "\n" + View.s(notice, "body") + "\n" + View.s(notice, "publish_date"));
	}

	public static String digest(String value) {
		try {
			return HexFormat.of()
					.formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
		} catch (java.security.NoSuchAlgorithmException e) {
			throw new IllegalStateException("更新情報の識別子を生成できません。", e);
		}
	}

	/** JSON文字列をエスケープする。DBの文字を実行可能なJavaScriptとして組み立てない。 */
	public static String json(String value) {
		StringBuilder output = new StringBuilder("\"");
		for (char c : value.toCharArray()) {
			switch (c) {
			case '"' -> output.append("\\\"");
			case '\\' -> output.append("\\\\");
			case '\n' -> output.append("\\n");
			case '\r' -> output.append("\\r");
			case '\t' -> output.append("\\t");
			default -> {
				if (c < 32)
					output.append(String.format(java.util.Locale.ROOT, "\\u%04x", (int) c));
				else
					output.append(c);
			}
			}
		}
		return output.append('"').toString();
	}
}
