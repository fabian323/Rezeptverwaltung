package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.common.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.List;
import java.util.UUID;

/**
 * Speichert Rezeptbilder unter DATA_DIR/images/&lt;tenantId&gt;/ (research.md R-11). Angenommen werden nur
 * JPEG und PNG bis 10 MB; das Format wird an den Dateikennungen erkannt, nicht am Dateinamen.
 * Zu jedem Bild entsteht ein Vorschaubild mit höchstens 400 px Kantenlänge als JPEG.
 */
@Service
public class ImageStorageService {

	private static final Logger log = LoggerFactory.getLogger(ImageStorageService.class);

	public static final long MAX_BYTES = 10L * 1024 * 1024;
	public static final int THUMB_EDGE = 400;
	/** Obergrenze für Bildpunkte: größere Bilder würden beim Dekodieren zu viel Speicher belegen. */
	public static final long MAX_PIXELS = 40L * 1_000_000;
	private static final float THUMB_QUALITY = 0.85f;

	/** Ergebnis eines Uploads: relative Pfade (unter DATA_DIR) und Typ des Originals. */
	public record StoredImage(String fileRef, String thumbRef, String contentType) {
	}

	private final Path dataDir;

	public ImageStorageService(@Value("${app.data-dir}") String dataDir) {
		this.dataDir = Path.of(dataDir).toAbsolutePath().normalize();
	}

	public StoredImage store(long tenantId, byte[] content) {
		if (content.length > MAX_BYTES) {
			throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "error.payloadTooLarge");
		}
		String extension = extensionOf(content);
		if (extension == null) {
			throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "error.unsupportedMediaType");
		}
		requireMaxPixels(content);
		BufferedImage original = decode(content);
		if (original == null) {
			throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "error.unsupportedMediaType");
		}

		String contentType = extension.equals("png") ? "image/png" : "image/jpeg";
		String base = UUID.randomUUID().toString();
		String fileRef = "images/" + tenantId + "/" + base + "." + extension;
		String thumbRef = "images/" + tenantId + "/" + base + "_thumb.jpg";
		try {
			Path directory = dataDir.resolve("images").resolve(String.valueOf(tenantId));
			Files.createDirectories(directory);
			Files.write(dataDir.resolve(fileRef), content);
			writeJpeg(thumbnail(original), dataDir.resolve(thumbRef));
		} catch (IOException e) {
			throw new IllegalStateException("Bild konnte nicht gespeichert werden", e);
		}
		return new StoredImage(fileRef, thumbRef, contentType);
	}

	/** Absoluter Pfad einer gespeicherten Datei; Eingaben stammen nur aus der Datenbank. */
	public Path resolve(String relativeRef) {
		return dataDir.resolve(relativeRef).normalize();
	}

	/** Löscht Dateien erst nach erfolgreichem Commit der Datenbank-Transaktion (sonst sofort). */
	public void deleteAfterCommit(List<String> relativeRefs) {
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					deleteNow(relativeRefs);
				}
			});
		} else {
			deleteNow(relativeRefs);
		}
	}

	private void deleteNow(List<String> relativeRefs) {
		for (String ref : relativeRefs) {
			try {
				Files.deleteIfExists(resolve(ref));
			} catch (IOException e) {
				log.warn("Bilddatei {} konnte nicht gelöscht werden: {}", ref, e.getMessage());
			}
		}
	}

	/** JPEG oder PNG anhand der Dateikennung; null bei allen anderen Formaten. */
	static String extensionOf(byte[] data) {
		if (data.length >= 3 && (data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) {
			return "jpg";
		}
		if (data.length >= 4 && (data[0] & 0xFF) == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G') {
			return "png";
		}
		return null;
	}

	/**
	 * Liest nur die Bildmaße aus dem Dateikopf und lehnt Bilder über {@link #MAX_PIXELS} ab, bevor sie
	 * dekodiert werden. Ein unlesbarer Kopf wird hier nicht gemeldet; die Dekodierung liefert dann 415.
	 */
	static void requireMaxPixels(byte[] content) {
		try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(content))) {
			if (input == null) {
				return;
			}
			Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
			if (!readers.hasNext()) {
				return;
			}
			ImageReader reader = readers.next();
			try {
				reader.setInput(input);
				long pixels = (long) reader.getWidth(0) * reader.getHeight(0);
				if (pixels > MAX_PIXELS) {
					throw new ApiException(HttpStatus.BAD_REQUEST, "error.imageTooManyPixels");
				}
			} catch (IOException e) {
				// unlesbarer Kopf: die Dekodierung meldet 415
			} finally {
				reader.dispose();
			}
		} catch (IOException e) {
			// Stream nicht lesbar: die Dekodierung meldet 415
		}
	}

	private static BufferedImage decode(byte[] content) {
		try {
			return ImageIO.read(new ByteArrayInputStream(content));
		} catch (IOException e) {
			return null;
		}
	}

	static BufferedImage thumbnail(BufferedImage original) {
		int width = original.getWidth();
		int height = original.getHeight();
		double scale = Math.min(1.0, (double) THUMB_EDGE / Math.max(width, height));
		int targetWidth = Math.max(1, (int) Math.round(width * scale));
		int targetHeight = Math.max(1, (int) Math.round(height * scale));

		// JPEG kennt keine Transparenz: auf weißen Grund zeichnen
		BufferedImage thumb = new BufferedImage(targetWidth, targetHeight, BufferedImage.TYPE_INT_RGB);
		Graphics2D graphics = thumb.createGraphics();
		graphics.setColor(Color.WHITE);
		graphics.fillRect(0, 0, targetWidth, targetHeight);
		graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
		graphics.drawImage(original, 0, 0, targetWidth, targetHeight, null);
		graphics.dispose();
		return thumb;
	}

	private static void writeJpeg(BufferedImage image, Path target) throws IOException {
		ImageWriter writer = ImageIO.getImageWritersByFormatName("jpg").next();
		ImageWriteParam params = writer.getDefaultWriteParam();
		params.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
		params.setCompressionQuality(THUMB_QUALITY);
		try (ImageOutputStream out = ImageIO.createImageOutputStream(target.toFile())) {
			writer.setOutput(out);
			writer.write(null, new IIOImage(image, null, null), params);
		} finally {
			writer.dispose();
		}
	}
}
