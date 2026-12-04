package at.htl.rezeptverwaltung.config;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/**
 * Update-Sicherheit: Stehen beim Start Datenbank-Migrationen an und existiert bereits eine Datenbank, wird vorher automatisch
 * eine Sicherung (ZIP + jwt.secret) in DATA_DIR/backups/pre-update angelegt. Erst danach wird migriert.
 */
@Configuration
public class MigrationConfig {
    private static final Logger log = LoggerFactory.getLogger(MigrationConfig.class);

    @Bean
    FlywayMigrationStrategy backupThenMigrate(@Value("${app.data-dir:./data}") String dataDir) {
        return (Flyway flyway) -> {
            if (count(flyway, "'APP_USER'") > 0 && count(flyway, "'FLYWAY_SCHEMA_HISTORY'") == 0)
                throw new IllegalStateException("Die Datenbank in DATA_DIR stammt von einer alten Programmversion (ohne Flyway) und kann nicht automatisch "
                        + "übernommen werden. Bitte den Ordner DATA_DIR (Standard: ./data) umbenennen und neu starten – es wird eine frische Datenbank angelegt.");
            int pending = flyway.info().pending().length;
            if (pending > 0 && databaseHasData(flyway)) preUpdateBackup(flyway, Path.of(dataDir), pending);
            flyway.migrate();
        };
    }

    private int count(Flyway flyway, String quotedUpperTableName) {
        try {
            Integer n = new JdbcTemplate(flyway.getConfiguration().getDataSource())
                    .queryForObject("select count(*) from information_schema.tables where upper(table_name) = " + quotedUpperTableName, Integer.class);
            return n == null ? 0 : n;
        } catch (Exception e) { return 0; }
    }

    private boolean databaseHasData(Flyway flyway) { return count(flyway, "'APP_USER'") > 0; }

    private void preUpdateBackup(Flyway flyway, Path dataDir, int pending) {
        try {
            Path dir = dataDir.resolve("backups").resolve("pre-update");
            Files.createDirectories(dir);
            String ts = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss"));
            Path zip = dir.resolve("pre-update-" + ts + ".zip").toAbsolutePath();
            new JdbcTemplate(flyway.getConfiguration().getDataSource()).execute("BACKUP TO '" + zip.toString().replace("'", "''") + "'");
            Path secret = dataDir.resolve("jwt.secret");
            if (Files.exists(secret)) Files.copy(secret, dir.resolve("jwt-" + ts + ".secret"), StandardCopyOption.REPLACE_EXISTING);
            log.info("{} Datenbank-Migration(en) offen – Sicherung vor dem Update erstellt: {}", pending, zip);
            prune(dir, "pre-update-", 5);
            prune(dir, "jwt-", 5);
        } catch (Exception e) {
            // Ohne Sicherung wird nicht migriert: lieber nicht starten als Daten riskieren
            throw new IllegalStateException("Sicherung vor dem Update fehlgeschlagen – es wurde nichts geändert: " + e.getMessage(), e);
        }
    }

    private void prune(Path dir, String prefix, int keep) throws Exception {
        List<Path> all;
        try (Stream<Path> s = Files.list(dir)) {
            all = s.filter(p -> p.getFileName().toString().startsWith(prefix)).sorted(Comparator.comparing((Path p) -> p.getFileName().toString()).reversed()).toList();
        }
        for (int i = keep; i < all.size(); i++) Files.deleteIfExists(all.get(i));
    }
}
