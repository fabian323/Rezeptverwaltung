package at.htl.rezeptverwaltung.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;

/** Stateless JSON Web Tokens (HS256). Das Signaturgeheimnis stammt aus JWT_SECRET oder wird einmalig in DATA_DIR/jwt.secret erzeugt. */
@Service
public class JwtService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(JwtService.class);
    private static final Base64.Encoder ENC = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DEC = Base64.getUrlDecoder();
    private final byte[] key;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private final long validDays;

    public JwtService(@Value("${jwt.secret:}") String secret, @Value("${app.data-dir:./data}") String dataDir,
                      @Value("${jwt.valid-days:90}") long validDays) throws IOException {
        this.validDays = validDays;
        if (secret != null && !secret.isBlank()) {
            key = secret.getBytes(StandardCharsets.UTF_8);
            log.info("JWT-Geheimnis aus Umgebungsvariable JWT_SECRET – Anmeldungen bleiben nach Neustarts gültig.");
        } else {
            Path f = Path.of(dataDir, "jwt.secret");
            if (Files.exists(f)) {
                key = Files.readString(f).trim().getBytes(StandardCharsets.UTF_8);
                log.info("JWT-Geheimnis aus {} geladen – Anmeldungen bleiben nach Neustarts gültig.", f.toAbsolutePath());
            } else {
                log.info("Neues JWT-Geheimnis in {} erzeugt (diese Datei bei Backups mitsichern).", f.toAbsolutePath());
                byte[] r = new byte[48]; new SecureRandom().nextBytes(r);
                String s = ENC.encodeToString(r);
                Files.createDirectories(f.getParent());
                Files.writeString(f, s);
                key = s.getBytes(StandardCharsets.UTF_8);
            }
        }
    }

    public String issue(Long userId) {
        try {
            String h = ENC.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
            String p = ENC.encodeToString(mapper.writeValueAsBytes(Map.of("sub", String.valueOf(userId),
                    "iat", Instant.now().getEpochSecond(), "iatMs", System.currentTimeMillis(), "exp", Instant.now().plusSeconds(validDays * 86400).getEpochSecond())));
            return h + "." + p + "." + sign(h + "." + p);
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    public record Claims(Long userId, long issuedAt) {}

    /** @return Benutzer-Id und Ausstellzeit oder null, wenn das Token ungültig oder abgelaufen ist */
    public Claims verify(String token) {
        try {
            String[] parts = token.split("\\.");
            if (parts.length != 3) return null;
            byte[] expected = DEC.decode(sign(parts[0] + "." + parts[1]));
            if (!MessageDigest.isEqual(expected, DEC.decode(parts[2]))) return null;
            JsonNode n = mapper.readTree(DEC.decode(parts[1]));
            if (n.path("exp").asLong(0) < Instant.now().getEpochSecond()) return null;
            return new Claims(Long.valueOf(n.path("sub").asString("")), n.path("iatMs").asLong(0));
        } catch (Exception e) { return null; }
    }

    private String sign(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key, "HmacSHA256"));
        return ENC.encodeToString(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }
}

