package at.htl.rezeptverwaltung.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/** Tägliche automatische Datensicherung (ZIP der gesamten Datenbank) nach DATA_DIR/backups, die letzten 14 bleiben erhalten. */
@Service
public class BackupService {
    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    private final JdbcTemplate jdbc;
    private final Path dir;
    private final int keep;

    public BackupService(JdbcTemplate jdbc, @Value("${app.data-dir:./data}") String dataDir, @Value("${backup.keep:14}") int keep) {
        this.jdbc = jdbc; this.dir = Path.of(dataDir, "backups"); this.keep = keep;
    }

    @Scheduled(cron = "${backup.cron:0 0 3 * * *}")
    public String backup() {
        try {
            Files.createDirectories(dir);
            Path f = dir.resolve("backup-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss")) + ".zip").toAbsolutePath();
            jdbc.execute("BACKUP TO '" + f.toString().replace("'", "''") + "'");
            prune();
            log.info("Datensicherung erstellt: {}", f);
            return f.getFileName().toString();
        } catch (Exception e) {
            log.error("Datensicherung fehlgeschlagen", e);
            throw new IllegalStateException("Datensicherung fehlgeschlagen: " + e.getMessage());
        }
    }

    public List<String> list() throws IOException {
        if (!Files.exists(dir)) return List.of();
        try (Stream<Path> s = Files.list(dir)) {
            return s.filter(Files::isRegularFile).map(p -> p.getFileName().toString()).sorted(Comparator.reverseOrder()).toList();
        }
    }

    private void prune() throws IOException {
        List<String> all = list();
        for (int i = keep; i < all.size(); i++) Files.deleteIfExists(dir.resolve(all.get(i)));
    }
}
