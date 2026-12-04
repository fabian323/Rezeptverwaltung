package at.htl.rezeptverwaltung.security;

import at.htl.rezeptverwaltung.user.Role;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

	@TempDir
	Path tempDir;

	@Test
	void issuedTokenCarriesUserTenantRoleAndMillisecondTimestamp() throws Exception {
		JwtService jwt = new JwtService("", tempDir.toString(), 30);
		long before = System.currentTimeMillis();

		String token = jwt.issue(42L, 7L, Role.TENANT_ADMIN);
		Optional<JwtService.TokenClaims> claims = jwt.verify(token);

		assertThat(claims).isPresent();
		assertThat(claims.get().userId()).isEqualTo(42L);
		assertThat(claims.get().tenantId()).isEqualTo(7L);
		assertThat(claims.get().role()).isEqualTo(Role.TENANT_ADMIN);
		assertThat(claims.get().iatMs()).isGreaterThanOrEqualTo(before);
	}

	@Test
	void administratorTokenHasNoTenant() throws Exception {
		JwtService jwt = new JwtService("", tempDir.toString(), 30);

		Optional<JwtService.TokenClaims> claims = jwt.verify(jwt.issue(1L, null, Role.ADMIN));

		assertThat(claims).isPresent();
		assertThat(claims.get().tenantId()).isNull();
	}

	@Test
	void tamperedTokenIsRejected() throws Exception {
		JwtService jwt = new JwtService("", tempDir.toString(), 30);
		String token = jwt.issue(1L, 1L, Role.USER);
		String[] parts = token.split("\\.");
		String forgedPayload = java.util.Base64.getUrlEncoder().withoutPadding()
				.encodeToString("{\"sub\":\"1\",\"role\":\"ADMIN\",\"iat\":1,\"iatMs\":1,\"exp\":99999999999}"
						.getBytes(java.nio.charset.StandardCharsets.UTF_8));

		assertThat(jwt.verify(parts[0] + "." + forgedPayload + "." + parts[2])).isEmpty();
		assertThat(jwt.verify("kein.gueltiges.token")).isEmpty();
	}

	@Test
	void tokenFromOtherSecretIsRejected() throws Exception {
		JwtService first = new JwtService("", tempDir.resolve("a").toString(), 30);
		JwtService second = new JwtService("", tempDir.resolve("b").toString(), 30);

		assertThat(second.verify(first.issue(1L, 1L, Role.USER))).isEmpty();
	}
}
