package at.htl.rezeptverwaltung.config;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/**
 * Update-Sicherheit: Stehen beim Start Migrationen an und ist die Datenbank bereits in Betrieb,
 * wird vorher per H2-BACKUP eine ZIP-Sicherung in DATA_DIR/backups/pre-update/ angelegt (zusammen mit jwt.secret).
 * Gelingt die Sicherung nicht, startet die Anwendung nicht und ändert nichts.
 */
@Configuration
public class MigrationConfig {

	private static final Logger log = LoggerFactory.getLogger(MigrationConfig.class);
	private static final int KEEP_BACKUPS = 5;

	@Bean
	FlywayMigrationStrategy backupThenMigrate(@Value("${app.data-dir}") String dataDir) {
		return (Flyway flyway) -> {
			int pending = flyway.info().pending().length;
			boolean inUse = flyway.info().applied().length > 0;
			if (pending > 0 && inUse) {
				preUpdateBackup(flyway, Path.of(dataDir), pending);
			}
			flyway.migrate();
		};
	}

	private void preUpdateBackup(Flyway flyway, Path dataDir, int pending) {
		try {
			Path dir = dataDir.resolve("backups").resolve("pre-update");
			Files.createDirectories(dir);
			String timestamp = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
			Path zip = dir.resolve("pre-update-" + timestamp + ".zip").toAbsolutePath();
			new JdbcTemplate(flyway.getConfiguration().getDataSource())
					.execute("BACKUP TO '" + zip.toString().replace("'", "''") + "'");
			Path secret = dataDir.resolve("jwt.secret");
			if (Files.exists(secret)) {
				Files.copy(secret, dir.resolve("jwt-" + timestamp + ".secret"), StandardCopyOption.REPLACE_EXISTING);
			}
			log.info("{} Datenbank-Migration(en) offen - Sicherung vor dem Update: {}", pending, zip);
			prune(dir, "pre-update-");
			prune(dir, "jwt-");
		} catch (IOException | RuntimeException e) {
			throw new IllegalStateException("Sicherung vor dem Update fehlgeschlagen - es wurde nichts geändert: "
					+ e.getMessage(), e);
		}
	}

	private void prune(Path dir, String prefix) throws IOException {
		List<Path> all;
		try (Stream<Path> files = Files.list(dir)) {
			all = files
					.filter(p -> p.getFileName().toString().startsWith(prefix))
					.sorted(Comparator.comparing((Path p) -> p.getFileName().toString()).reversed())
					.toList();
		}
		for (int i = KEEP_BACKUPS; i < all.size(); i++) {
			Files.deleteIfExists(all.get(i));
		}
	}
}
