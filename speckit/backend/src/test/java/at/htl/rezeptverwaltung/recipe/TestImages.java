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

	/**
	 * Nur der PNG-Kopf (Signatur und IHDR mit den Maßen), ohne Bilddaten: Die Größe steht im Kopf, das Bild
	 * wäre beim Dekodieren riesig. Dient dem Test der Pixelgrenze.
	 */
	public static byte[] pngHeader(int width, int height) {
		java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
		out.writeBytes(new byte[] {(byte) 0x89, 'P', 'N', 'G', (byte) 13, (byte) 10, (byte) 0x1A, (byte) 10});
		java.nio.ByteBuffer ihdr = java.nio.ByteBuffer.allocate(13);
		ihdr.putInt(width).putInt(height).put((byte) 8).put((byte) 2).put((byte) 0).put((byte) 0).put((byte) 0);
		writeChunk(out, "IHDR", ihdr.array());
		writeChunk(out, "IEND", new byte[0]);
		return out.toByteArray();
	}

	private static void writeChunk(java.io.ByteArrayOutputStream out, String type, byte[] data) {
		byte[] typeBytes = type.getBytes(StandardCharsets.US_ASCII);
		out.writeBytes(java.nio.ByteBuffer.allocate(4).putInt(data.length).array());
		out.writeBytes(typeBytes);
		out.writeBytes(data);
		java.util.zip.CRC32 crc = new java.util.zip.CRC32();
		crc.update(typeBytes);
		crc.update(data);
		out.writeBytes(java.nio.ByteBuffer.allocate(4).putInt((int) crc.getValue()).array());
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
