package service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.io.IOException;

import model.Inquiry;
import model.InquiryAttachment;

/** 利用者自身のメールソフトへ、宛先・件名・本文を引き継ぐ。サーバーからは送信しない。 */
public final class InquiryMessage {
	public static final String RECIPIENT = "k-tanaka@kakuichikasei.co.jp";

	private InquiryMessage() {
	}

	/** 本文の改行や記号をURL符号化し、mailtoの別パラメータとして解釈されないようにする。 */
	public static String mailto(Inquiry inquiry) {
		return "mailto:" + RECIPIENT + "?subject=" + encode(subject(inquiry)) + "&body="
				+ encode(inquiry.mailBody().replace("\n", "\r\n"));
	}

	private static String encode(String value) {
		return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
	}

	private static String subject(Inquiry inquiry) {
		return "[WorkHub][" + inquiry.getType() + "] " + inquiry.getAppName() + "：" + inquiry.getSubject();
	}

	/** 長文をmailtoで渡せない端末向けのメール下書き。Fromは本人のメールソフトに設定させる。 */
	public static byte[] draft(Inquiry inquiry) {
		try (var output = new ByteArrayOutputStream()) {
			writeDraft(inquiry, List.of(), output);
			return output.toByteArray();
		} catch (IOException e) {
			throw new IllegalStateException("メール下書きを作成できませんでした。", e);
		}
	}

	/** 添付付き下書きを直接出力し、10MB分の添付をさらに巨大な文字列へ複製しない。 */
	public static void writeDraft(Inquiry inquiry, List<InquiryAttachment> attachments, OutputStream output)
			throws IOException {
		String boundary = "WorkHub_" + UUID.randomUUID().toString().replace("-", "");
		String headers = "X-Unsent: 1\r\n" + "To: " + RECIPIENT + "\r\n" + "Subject: "
				+ encodedSubject(subject(inquiry)) + "\r\n" + "MIME-Version: 1.0\r\n";
		write(output, headers);
		if (!attachments.isEmpty()) {
			write(output, "Content-Type: multipart/mixed; boundary=\"" + boundary + "\"\r\n\r\n--" + boundary + "\r\n");
		}
		// HTML表示に未対応のメールソフトにも同じ内容を届けるため、プレーン本文を併記する。
		String alternative = "Alternative_" + UUID.randomUUID().toString().replace("-", "");
		write(output, "Content-Type: multipart/alternative; boundary=\"" + alternative + "\"\r\n\r\n--" + alternative + "\r\n");
		write(output, "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n");
		writeBase64(output, inquiry.mailBody().replace("\n", "\r\n").getBytes(StandardCharsets.UTF_8));
		write(output, "--" + alternative + "\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n");
		writeBase64(output, html(inquiry).getBytes(StandardCharsets.UTF_8));
		write(output, "--" + alternative + "--\r\n");
		for (InquiryAttachment attachment : attachments) {
			write(output, "--" + boundary + "\r\nContent-Type: " + attachment.getContentType()
					+ "\r\nContent-Disposition: attachment");
			// RFC2231の分割パラメーターで日本語名を渡し、長いヘッダー行と文字化けを防ぐ。
			// filenameとfilename*を重複定義すると、メールソフトによって別名を優先するため一本化する。
			byte[] name = attachment.getName().getBytes(StandardCharsets.UTF_8);
			for (int offset = 0, part = 0; offset < name.length; offset += 12, part++) {
				write(output, ";\r\n filename*" + part + "*=" + (part == 0 ? "UTF-8''" : ""));
				for (int i = offset; i < Math.min(name.length, offset + 12); i++) {
					write(output, String.format(java.util.Locale.ROOT, "%%%02X", name[i] & 255));
				}
			}
			write(output, "\r\nContent-Transfer-Encoding: base64\r\n\r\n");
			writeBase64(output, attachment.getContent());
		}
		if (!attachments.isEmpty())
			write(output, "--" + boundary + "--\r\n");
	}

	/** MIME用Base64の終端だけを確定し、Servletのレスポンス出力自体は閉じない。 */
	private static void writeBase64(OutputStream output, byte[] data) throws IOException {
		OutputStream shield = new java.io.FilterOutputStream(output) {
			@Override
			public void write(byte[] bytes, int offset, int length) throws IOException {
				out.write(bytes, offset, length);
			}

			@Override
			public void close() throws IOException {
				flush();
			}
		};
		try (OutputStream encoded = Base64.getMimeEncoder(76, new byte[] { '\r', '\n' }).wrap(shield)) {
			encoded.write(data);
		}
		write(output, "\r\n");
	}

	private static void write(OutputStream output, String value) throws IOException {
		output.write(value.getBytes(StandardCharsets.US_ASCII));
	}

	/** メール本文は外部画像やスクリプトを使わず、全入力をエスケープして段落別に表示する。 */
	private static String html(Inquiry inquiry) {
		StringBuilder html = new StringBuilder("<!doctype html><html lang=\"ja\"><meta charset=\"UTF-8\"><body style=\"margin:0;background:#f3f6fa;color:#18314d;font-family:Arial,Meiryo,sans-serif\"><table role=\"presentation\" style=\"width:100%;max-width:720px;margin:20px auto;background:white;border:1px solid #dce4ee;border-collapse:collapse\"><tr><td style=\"padding:24px;background:#173653;color:white\"><h1 style=\"margin:0;font-size:24px\">WorkHub お問い合わせ</h1></td></tr>");
		for (String line : inquiry.mailBody().split("\n", -1)) {
			if (line.startsWith("WorkHub ") || line.startsWith("====") || line.startsWith("----")) continue;
			if (line.startsWith("【") && line.endsWith("】")) {
				html.append("<tr><th style=\"padding:14px 24px;background:#edf4fc;text-align:left;font-size:16px\">").append(util.View.h(line.substring(1, line.length()-1))).append("</th></tr>");
			} else if (!line.isBlank()) {
				html.append("<tr><td style=\"padding:8px 24px;line-height:1.8;word-break:break-word;white-space:pre-wrap\">").append(util.View.h(line)).append("</td></tr>");
			}
		}
		return html.append("</table></body></html>").toString();
	}

	/** UTF-8文字の途中で分割せず、メールの件名をRFC2047の符号化単語へ分ける。 */
	private static String encodedSubject(String subject) {
		StringBuilder header = new StringBuilder();
		StringBuilder part = new StringBuilder();
		for (int codePoint : subject.codePoints().toArray()) {
			String next = new String(Character.toChars(codePoint));
			if ((part.toString() + next).getBytes(StandardCharsets.UTF_8).length > 42) {
				appendWord(header, part.toString());
				part.setLength(0);
			}
			part.append(next);
		}
		if (part.length() > 0)
			appendWord(header, part.toString());
		return header.toString();
	}

	private static void appendWord(StringBuilder header, String value) {
		if (header.length() > 0)
			header.append("\r\n ");
		header.append("=?UTF-8?B?").append(Base64.getEncoder().encodeToString(value.getBytes(StandardCharsets.UTF_8)))
				.append("?=");
	}
}
