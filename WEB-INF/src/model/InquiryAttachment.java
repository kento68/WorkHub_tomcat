package model;

import java.io.IOException;
import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpSession;
import javax.servlet.http.Part;

import util.Input;

/** 問い合わせの添付。公開フォルダーやDBへ保存せず、本人のセッション内だけで保持する。 */
public final class InquiryAttachment implements Serializable {
	private static final long serialVersionUID = 1L;
	public static final int MAX_FILES = 5;
	public static final int MAX_FILE_BYTES = 5 * 1024 * 1024;
	public static final int MAX_TOTAL_BYTES = 10 * 1024 * 1024;
	private static final Map<String, String> TYPES = Map.ofEntries(Map.entry("png", "image/png"),
			Map.entry("jpg", "image/jpeg"), Map.entry("jpeg", "image/jpeg"), Map.entry("gif", "image/gif"),
			Map.entry("webp", "image/webp"), Map.entry("pdf", "application/pdf"), Map.entry("txt", "text/plain"),
			Map.entry("csv", "text/csv"), Map.entry("log", "text/plain"),
			Map.entry("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
			Map.entry("xls", "application/vnd.ms-excel"),
			Map.entry("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
			Map.entry("doc", "application/msword"),
			Map.entry("pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
			Map.entry("ppt", "application/vnd.ms-powerpoint"), Map.entry("zip", "application/zip"));

	/** 表示・メールに使う検証済みのファイル名。保存先パスには使用しない。 */
	private final String name;
	/** MIME型はブラウザー申告を信用せず、許可した拡張子の定義から選ぶ。 */
	private final String contentType;
	/** 容量上限内の添付本体。メール作成時までセッションに保持する。 */
	private final byte[] content;

	private InquiryAttachment(String name, String contentType, byte[] content) {
		this.name = name;
		this.contentType = contentType;
		this.content = content;
	}

	public String getName() {
		return name;
	}

	public String getContentType() {
		return contentType;
	}

	public byte[] getContent() {
		return content;
	}

	public int getSize() {
		return content.length;
	}

	/** セッションが未設定・旧形式でも空の一覧を返す。ほかの利用者の添付は取得しない。 */
	public static List<InquiryAttachment> stored(HttpSession session) {
		Object value = session.getAttribute("inquiryAttachments");
		if (!(value instanceof List<?>))
			return List.of();
		List<InquiryAttachment> files = new ArrayList<>();
		for (Object item : (List<?>) value) {
			if (item instanceof InquiryAttachment)
				files.add((InquiryAttachment) item);
		}
		return files;
	}

	/**
	 * 既存添付の削除選択と新規添付を検証し、すべて成功した場合にだけ差し替え候補を返す。 ファイルを展開・実行せず、名称・拡張子・件数・容量をサーバーでも再確認する。
	 */
	public static List<InquiryAttachment> read(HttpServletRequest request) throws IOException, ServletException {
		List<InquiryAttachment> previous = stored(request.getSession());
		var removed = new java.util.HashSet<Integer>();
		String[] values = request.getParameterValues("remove_attachment");
		if (values != null) {
			for (String value : values) {
				removed.add((int) Input.number(value, "添付ファイル番号", 0, Math.max(0, previous.size() - 1)));
			}
		}
		List<InquiryAttachment> files = new ArrayList<>();
		int total = 0;
		for (int i = 0; i < previous.size(); i++) {
			if (!removed.contains(i)) {
				files.add(previous.get(i));
				total += previous.get(i).getSize();
			}
		}
		String requestType = request.getContentType();
		// 更新前のフォームから添付なしで送信された場合も、従来の入力確認を継続できるようにする。
		if (requestType == null || !requestType.toLowerCase(java.util.Locale.ROOT).startsWith("multipart/form-data"))
			return files;
		for (Part part : request.getParts()) {
			if (!"attachments".equals(part.getName()))
				continue;
			String raw = part.getSubmittedFileName();
			if (raw == null || raw.isBlank())
				continue;
			if (files.size() >= MAX_FILES)
				throw new IllegalArgumentException("添付ファイルは最大5件です。");
			if (part.getSize() <= 0 || part.getSize() > MAX_FILE_BYTES) {
				throw new IllegalArgumentException("添付ファイルは1件5MB以内の空でないファイルを選択してください。");
			}
			// ------------------------------------------------------------
			// 処理概要：添付名をメール作成前に正規化・検証する
			// 目的 ：パス混入、ヘッダー注入、表示崩れを防止する
			// 処理内容：ファイル名だけを取り出し、半角変換・不正文字チェックを行う
			// ------------------------------------------------------------
			String name = raw.replace('\\', '/');
			name = Input.text(name.substring(name.lastIndexOf('/') + 1), "添付ファイル名", 150, true);
			int dot = name.lastIndexOf('.');
			String extension = dot < 1 ? "" : name.substring(dot + 1).toLowerCase(java.util.Locale.ROOT);
			String type = TYPES.get(extension);
			if (type == null)
				throw new IllegalArgumentException("添付できない形式です。画像・PDF・Office文書・テキスト・ZIPを選択してください。");
			if (total + part.getSize() > MAX_TOTAL_BYTES)
				throw new IllegalArgumentException("添付ファイルの合計は10MB以内にしてください。");
			byte[] data;
			try (var input = part.getInputStream()) {
				data = input.readNBytes(MAX_FILE_BYTES + 1);
			}
			if (data.length != part.getSize())
				throw new IllegalArgumentException("添付ファイルを正常に読み込めませんでした。");
			files.add(new InquiryAttachment(name, type, data));
			total += data.length;
		}
		return files;
	}
}
