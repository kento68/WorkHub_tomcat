package service;

import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Iterator;

import javax.imageio.*;
import javax.imageio.stream.ImageInputStream;
import javax.servlet.http.Part;

/**
 * アップロード画像を検証してPNGへ再エンコードし、埋め込みスクリプトやメタ情報を除去する。
 */
public final class Images {
	private Images() {
	}

	/**
	 * 未選択ならnull、検証成功なら保存用PNGを返す。
	 * 
	 * @param part multipartフォームの画像1件。Servlet側の容量制限に加えて内容も検証する
	 * @throws IllegalArgumentException 種別・寸法・容量が制限外、または画像が破損している場合
	 */
	public static byte[] read(Part part) throws IOException {
		if (part == null || part.getSize() == 0)
			return null;
		if (part.getSize() > 5 * 1024 * 1024)
			throw new IllegalArgumentException("画像は1枚5MB以内にしてください。");
		try (InputStream in = part.getInputStream(); ImageInputStream stream = ImageIO.createImageInputStream(in)) {
			Iterator<ImageReader> readers = ImageIO.getImageReaders(stream);
			if (!readers.hasNext())
				throw new IllegalArgumentException("PNGまたはJPEG画像を選択してください。");
			ImageReader reader = readers.next();
			try {
				String format = reader.getFormatName();
				if (!format.equalsIgnoreCase("png") && !format.equalsIgnoreCase("jpeg"))
					throw new IllegalArgumentException("PNGまたはJPEG画像を選択してください。");
				reader.setInput(stream, true, true);
				// 本体を展開する前に寸法を検査し、極端に大きい画像によるメモリ消費を防ぐ。
				int w = reader.getWidth(0), h = reader.getHeight(0);
				if (w < 1 || h < 1 || w > 4096 || h > 4096 || (long) w * h > 10000000)
					throw new IllegalArgumentException("画像は4096px以内・1000万画素以内にしてください。");
				BufferedImage image = reader.read(0);
				ByteArrayOutputStream out = new ByteArrayOutputStream();
				ImageIO.write(image, "png", out);
				if (out.size() > 8 * 1024 * 1024)
					throw new IllegalArgumentException("変換後の画像が大きすぎます。画像を縮小してください。");
				return out.toByteArray();
			} finally {
				reader.dispose();
			}
		} catch (javax.imageio.IIOException e) {
			// 画像ヘッダーだけが正しく本文が破損したファイルも、入力エラーとして再選択を促す。
			throw new IllegalArgumentException("画像を読み込めません。破損していないPNGまたはJPEGを選択してください。", e);
		}
	}
}
