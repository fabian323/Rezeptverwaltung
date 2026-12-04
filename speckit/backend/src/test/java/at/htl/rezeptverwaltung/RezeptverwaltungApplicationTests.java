package at.htl.rezeptverwaltung;

import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.Role;
import at.htl.rezeptverwaltung.user.UserStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kontexttest: Der Spring-Kontext startet, Flyway migriert das Schema und Hibernate validiert
 * die Entities dagegen (ddl-auto=validate). Außerdem Grundregeln der Sicherheit.
 */
class RezeptverwaltungApplicationTests extends TestSupport {

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void contextLoadsAndFlywayMigrationWasApplied() {
		Integer applied = jdbc.queryForObject("select count(*) from \"flyway_schema_history\"", Integer.class);
		assertThat(applied).isNotNull().isPositive();
	}

	@Test
	void healthEndpointIsPublicAndUp() throws Exception {
		mvc.perform(get("/api/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"));
	}

	@Test
	void apiWithoutTokenIsRejectedWith401JsonError() throws Exception {
		mvc.perform(get("/api/unbekannt"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.status").value(401));
	}

	@Test
	void validTokenPassesTheFilterAndUnknownPathIs404() throws Exception {
		AppUser user = users.findByEmail("admin@rezept.local").orElseThrow();
		mvc.perform(get("/api/unbekannt").header("Authorization", bearer(user)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404));
	}

	@Test
	void tokenIssuedBeforePasswordChangeIsRejected() throws Exception {
		Tenant tenant = createTenant("Pwd");
		AppUser user = createUser(tenant, Role.USER);
		String oldToken = bearer(user);
		user.setPasswordChangedAt(System.currentTimeMillis() + 60_000);
		users.save(user);

		mvc.perform(get("/api/unbekannt").header("Authorization", oldToken))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void lockedUserTokenIsRejected() throws Exception {
		Tenant tenant = createTenant("Lock");
		AppUser user = createUser(tenant, Role.USER);
		String token = bearer(user);
		user.setStatus(UserStatus.LOCKED);
		users.save(user);

		mvc.perform(get("/api/unbekannt").header("Authorization", token))
				.andExpect(status().isUnauthorized());
	}
}
