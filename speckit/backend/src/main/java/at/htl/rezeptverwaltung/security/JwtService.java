package at.htl.rezeptverwaltung.security;

import at.htl.rezeptverwaltung.user.Role;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Signierte Anmeldetokens (JWT, HS256), gültig laut app.jwt.valid-days (Standard 30 Tage).
 * Claims: sub (Benutzer-Id), tid (Mandant, fehlt beim Administrator), role, iat (Sekunden), iatMs (Millisekunden), exp.
 * Das Geheimnis kommt aus JWT_SECRET; ohne Umgebungsvariable wird es einmalig in DATA_DIR/jwt.secret erzeugt.
 */
@Service
public class JwtService {

	private static final Logger log = LoggerFactory.getLogger(JwtService.class);
	private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
	private static final Base64.Decoder DECODER = Base64.getUrlDecoder();
	private static final JsonMapper MAPPER = JsonMapper.builder().build();
	private static final String HEADER = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";

	/** Inhalt eines gültigen Tokens. tenantId ist null beim Administrator. */
	public record TokenClaims(long userId, Long tenantId, Role role, long iatMs) {
	}

	private final byte[] key;
	private final long validDays;

	public JwtService(@Value("${app.jwt.secret:}") String secret,
					  @Value("${app.data-dir}") String dataDir,
					  @Value("${app.jwt.valid-days:30}") long validDays) throws IOException {
		this.validDays = validDays;
		if (secret != null && !secret.isBlank()) {
			this.key = secret.getBytes(StandardCharsets.UTF_8);
			log.info("JWT-Geheimnis aus JWT_SECRET geladen.");
		} else {
			this.key = loadOrCreateSecret(Path.of(dataDir, "jwt.secret"));
		}
	}

	private static byte[] loadOrCreateSecret(Path file) throws IOException {
		if (Files.exists(file)) {
			log.info("JWT-Geheimnis aus {} geladen.", file.toAbsolutePath());
			return Files.readString(file, StandardCharsets.UTF_8).trim().getBytes(StandardCharsets.UTF_8);
		}
		byte[] random = new byte[48];
		new SecureRandom().nextBytes(random);
		String secret = ENCODER.encodeToString(random);
		Files.createDirectories(file.toAbsolutePath().getParent());
		Files.writeString(file, secret, StandardCharsets.UTF_8);
		log.info("Neues JWT-Geheimnis in {} erzeugt (bei Backups mitsichern).", file.toAbsolutePath());
		return secret.getBytes(StandardCharsets.UTF_8);
	}

	/** Stellt ein Token für den Benutzer aus. */
	public String issue(long userId, Long tenantId, Role role) {
		long nowMs = System.currentTimeMillis();
		long nowSec = nowMs / 1000;
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("sub", String.valueOf(userId));
		if (tenantId != null) {
			payload.put("tid", tenantId);
		}
		payload.put("role", role.name());
		payload.put("iat", nowSec);
		payload.put("iatMs", nowMs);
		payload.put("exp", nowSec + validDays * 86_400L);
		try {
			String header = ENCODER.encodeToString(HEADER.getBytes(StandardCharsets.UTF_8));
			String body = ENCODER.encodeToString(MAPPER.writeValueAsBytes(payload));
			String signingInput = header + "." + body;
			return signingInput + "." + ENCODER.encodeToString(sign(signingInput));
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("Token konnte nicht signiert werden", e);
		}
	}

	/** @return die Inhalte, wenn Signatur und Ablaufdatum stimmen; leer sonst (nie eine Ausnahme nach außen). */
	public Optional<TokenClaims> verify(String token) {
		if (token == null) {
			return Optional.empty();
		}
		try {
			String[] parts = token.split("\\.");
			if (parts.length != 3) {
				return Optional.empty();
			}
			byte[] expected = sign(parts[0] + "." + parts[1]);
			if (!MessageDigest.isEqual(expected, DECODER.decode(parts[2]))) {
				return Optional.empty();
			}
			JsonNode node = MAPPER.readTree(DECODER.decode(parts[1]));
			long exp = node.path("exp").asLong(0);
			if (exp < Instant.now().getEpochSecond()) {
				return Optional.empty();
			}
			long userId = Long.parseLong(node.path("sub").asString(""));
			JsonNode tid = node.path("tid");
			Long tenantId = tid.isMissingNode() || tid.isNull() ? null : tid.asLong();
			Role role = Role.valueOf(node.path("role").asString(""));
			long iatMs = node.path("iatMs").asLong(0);
			return Optional.of(new TokenClaims(userId, tenantId, role, iatMs));
		} catch (GeneralSecurityException | RuntimeException e) {
			return Optional.empty();
		}
	}

	private byte[] sign(String data) throws GeneralSecurityException {
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec(key, "HmacSHA256"));
		return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
	}
}
