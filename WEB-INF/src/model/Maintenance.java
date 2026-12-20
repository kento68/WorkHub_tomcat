package model;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.ResolverStyle;
import javax.servlet.http.HttpServletRequest;
import util.Input;

/** 停止予定の検証済みデータ。空欄開始は即時、空欄終了は再開未定として扱う。 */
public record Maintenance(boolean enabled, Timestamp start, Timestamp end, String message) {
	/** フォームの日時・必須理由・開始終了の前後関係を登録前に再検証する。 */
	public static Maintenance from(HttpServletRequest request) {
		boolean enabled = "1".equals(request.getParameter("maintenance_enabled"));
		Timestamp start = dateTime(request.getParameter("maintenance_start"));
		Timestamp end = dateTime(request.getParameter("maintenance_end"));
		String message = Input.freeText(request.getParameter("maintenance_message"), "停止理由", 500, enabled);
		if (start != null && end != null && !end.after(start)) {
			throw new IllegalArgumentException("再開予定は停止開始より後の日時を指定してください。");
		}
		return new Maintenance(enabled, start, end, message);
	}

	/** 入力値を半角・前後空白除去後、実在する日時か厳密に確認してDB用の型へ変換する。 */
	private static Timestamp dateTime(String raw) {
		String value = Input.normalize(raw);
		if (value.isBlank())
			return null;
		try {
			return Timestamp.valueOf(LocalDateTime.parse(value,
					DateTimeFormatter.ofPattern("uuuu-MM-dd'T'HH:mm").withResolverStyle(ResolverStyle.STRICT)));
		} catch (RuntimeException e) {
			throw new IllegalArgumentException("停止・再開予定は正しい年月日時分を指定してください。");
		}
	}
}
