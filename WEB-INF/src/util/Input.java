package util;

import java.time.LocalDate;
import java.util.regex.Pattern;

/**
 * 画面と管理ツールの入力をDB保存前に検証する。URLとパスワードは専用処理で扱う。
 */
public final class Input {
	private static final java.util.Map<Integer, Integer> HALF_KANA = createKanaMap();
	private static final Pattern BAD = Pattern.compile("[<>\"'`\\\\;&|\\p{Cc}\\p{Cf}\\p{Cs}]");

	private Input() {
	}

	/** 変換表を起動時に一度だけ作り、入力の一文字ごとに正規化処理を繰り返さない。 */
	private static java.util.Map<Integer, Integer> createKanaMap() {
		java.util.Map<Integer, Integer> map = new java.util.HashMap<>();
		for (int half = 0xff61; half <= 0xff9f; half++) {
			String wide = java.text.Normalizer.normalize(String.valueOf((char) half), java.text.Normalizer.Form.NFKC);
			if (wide.codePointCount(0, wide.length()) == 1) {
				map.put(wide.codePointAt(0), half);
			}
		}
		return java.util.Map.copyOf(map);
	}

	/** カタカナだけを半角へ変換する。漢字・ひらがな、URL・PINの元文字は変更しない。 */
	public static String halfKana(String raw) {
		if (raw == null) {
			return "";
		}
		StringBuilder out = new StringBuilder();
		for (int c : raw.codePoints().toArray()) {
			String letter = new String(Character.toChars(c));
			if (c >= 0x30a0 && c <= 0x30ff) {
				letter = java.text.Normalizer.normalize(letter, java.text.Normalizer.Form.NFD);
			}
			for (int part : letter.codePoints().toArray()) {
				int converted = HALF_KANA.getOrDefault(part, part);
				out.appendCodePoint(converted);
			}
		}
		return out.toString();
	}

	/** 自由入力の名前・説明等は半角カタカナへ統一してから必須・文字数・不正文字を検証する。 */
	public static String freeText(String raw, String label, int max, boolean required) {
		return text(halfKana(raw), label, max, required);
	}

	// ------------------------------------------------------------
	// 処理概要：form入力値をDB登録前に正規化する
	// 目的 ：表記ゆれ、登録エラー、画面表示不具合を防止する
	// 処理内容：全角英数字・記号・空白を半角化し、連続空白を整理する
	// 注意点 ：日本語名称を維持するため、互換漢字の一括NFKC変換はしない
	// ------------------------------------------------------------
	public static String normalize(String raw) {
		if (raw == null)
			return "";
		StringBuilder out = new StringBuilder();
		raw.codePoints()
				.forEach(c -> out.appendCodePoint(c == 0x3000 ? 32 : c >= 0xff01 && c <= 0xff5e ? c - 0xfee0 : c));
		return out.toString().trim().replaceAll(" +", " ");
	}

	/**
	 * 日本語名称を保持して正規化し、必須・最大文字数・不正文字を検証する。
	 */
	public static String text(String raw, String label, int max, boolean required) {
		String value = normalize(raw);
		if (required && value.isEmpty())
			throw new IllegalArgumentException(label + "を入力してください。");
		if (value.length() > max)
			throw new IllegalArgumentException(label + "は" + max + "文字以内で入力してください。");
		if (BAD.matcher(value).find() || value.codePoints().anyMatch(c -> c > 0xffff))
			throw new IllegalArgumentException(label + "に使用できない記号・制御文字が含まれています。");
		return value;
	}

	/** 問い合わせ本文は段落を許可し、各行には通常の正規化・不正文字検査を適用する。 */
	public static String multiline(String raw, String label, int max) {
		if (raw != null && raw.length() > max * 2) {
			throw new IllegalArgumentException(label + "は" + max + "文字以内で入力してください。");
		}
		String source = raw == null ? "" : raw.replace("\r\n", "\n").replace('\r', '\n');
		StringBuilder result = new StringBuilder();
		for (String line : source.split("\n", -1)) {
			if (result.length() > 0)
				result.append('\n');
			result.append(freeText(line, label, max, false));
		}
		String value = result.toString().trim();
		if (value.isEmpty())
			throw new IllegalArgumentException(label + "を入力してください。");
		if (value.length() > max)
			throw new IllegalArgumentException(label + "は" + max + "文字以内で入力してください。");
		return value;
	}

	/** 返信先はアドレス1件に限定し、改行や複数宛先によるメールヘッダー注入を防ぐ。 */
	public static String email(String raw) {
		String value = text(raw, "返信先メールアドレス", 254, true);
		if (!value.matches("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,63}") || value.contains("..")
				|| value.startsWith(".") || value.contains(".@")) {
			throw new IllegalArgumentException("返信先メールアドレスを正しく入力してください。");
		}
		return value;
	}

	/** 並び替え用の読みは英数字・ひらがなへ揃える。表示する題名自体は変更しない。 */
	public static String reading(String raw) {
		String source = java.text.Normalizer.normalize(normalize(raw), java.text.Normalizer.Form.NFKC);
		StringBuilder converted = new StringBuilder();
		source.codePoints().forEach(c -> converted.appendCodePoint(c >= 0x30a1 && c <= 0x30f6 ? c - 0x60 : c));
		String value = text(converted.toString(), "並び替え用の読み", 100, false);
		if (!value.matches("[A-Za-z0-9ぁ-ゖー ._()\\-]*")) {
			throw new IllegalArgumentException("並び替え用の読みは、ひらがな・カタカナ・英数字で入力してください。");
		}
		return value;
	}

	/**
	 * 全角数字を半角化して整数範囲を検証する。空欄は0に置換せずエラーにする。
	 */
	public static long number(String raw, String label, long min, long max) {
		String value = normalize(raw);
		if (!value.matches("[0-9]{1,18}"))
			throw new IllegalArgumentException(label + "は半角数字で入力してください。");
		long n = Long.parseLong(value);
		if (n < min || n > max)
			throw new IllegalArgumentException(label + "が範囲外です。");
		return n;
	}

	/**
	 * 日付の表記と実在日を検証し、yyyy-MM-dd形式で返す。
	 */
	public static String date(String raw) {
		String value = normalize(raw);
		if (!value.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))
			throw new IllegalArgumentException("日付はyyyy-MM-dd形式で入力してください。");
		try {
			return LocalDate.parse(value).toString();
		} catch (RuntimeException e) {
			throw new IllegalArgumentException("日付が正しくありません。");
		}
	}
}
