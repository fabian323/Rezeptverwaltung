package at.htl.rezeptverwaltung.recipe;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Erzeugt Testdateien (Bilder in verschiedenen Formaten) für Upload-Tests. */
public final class TestImages {

	private TestImages() {
	}

	public static byte[] jpeg(int width, int height) {
		return encode(width, height, "jpg", BufferedImage.TYPE_INT_RGB);
	}

	public static byte[] png(int width, int height) {
		return encode(width, height, "png", BufferedImage.TYPE_INT_ARGB);
	}

	/** RIFF-Container mit WEBP-Kennung: vom Server nicht unterstützt. */
	public static byte[] webp() {
		byte[] head = "RIFF\0\0\0\0WEBPVP8 ".getBytes(StandardCharsets.US_ASCII);
		byte[] data = new byte[64];
		System.arraycopy(head, 0, data, 0, head.length);
		return data;
	}

	public static byte[] pdf() {
		return "%PDF-1.4\n%test\n".getBytes(StandardCharsets.US_ASCII);
	}

	/** Beginnt mit JPEG-Kennung, ist aber so groß, dass die Größenprüfung greifen muss. */
	public static byte[] oversizedJpeg(int megabytes) {
		byte[] data = new byte[megabytes * 1024 * 1024];
		data[0] = (byte) 0xFF;
		data[1] = (byte) 0xD8;
		data[2] = (byte) 0xFF;
		return data;
	}

	private static byte[] encode(int width, int height, String format, int type) {
		try {
			BufferedImage image = new BufferedImage(width, height, type);
			Graphics2D graphics = image.createGraphics();
			graphics.setColor(new Color(200, 120, 60));
			graphics.fillRect(0, 0, width, height);
			graphics.dispose();
			ByteArrayOutputStream out = new ByteArrayOutputStream();
			if (!ImageIO.write(image, format, out)) {
				throw new IllegalStateException("Kein Schreiber für " + format);
			}
			return out.toByteArray();
		} catch (IOException e) {
			throw new IllegalStateException(e);
		}
	}
}
