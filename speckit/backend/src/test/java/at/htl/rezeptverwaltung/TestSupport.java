package at.htl.rezeptverwaltung;

import at.htl.rezeptverwaltung.security.JwtService;
import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.tenant.TenantRepository;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.AppUserRepository;
import at.htl.rezeptverwaltung.user.Role;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

/**
 * Gemeinsame Basis für Integrationstests: Spring-Kontext mit H2 im Speicher (Flyway-Schema, echte Entities),
 * MockMvc und Helfer zum Anlegen von Mandanten/Benutzern und zum Erzeugen von Anmeldetokens.
 * Die Startdaten (DataInitializer) laufen ebenfalls; Tests verwenden daher eindeutige E-Mail-Adressen.
 */
@SpringBootTest(properties = {
		"spring.datasource.url=jdbc:h2:mem:testdb;DB_CLOSE_DELAY=-1",
		"app.data-dir=target/test-data"
})
@AutoConfigureMockMvc
public abstract class TestSupport {

	protected static final String TEST_PASSWORD = "geheim123";

	@Autowired
	protected MockMvc mvc;

	@Autowired
	protected TenantRepository tenants;

	@Autowired
	protected AppUserRepository users;

	@Autowired
	protected PasswordEncoder encoder;

	@Autowired
	protected JwtService jwt;

	protected Tenant createTenant(String name) {
		return tenants.save(new Tenant(name + " " + UUID.randomUUID()));
	}

	protected AppUser createUser(Tenant tenant, Role role) {
		String email = role.name().toLowerCase() + "-" + UUID.randomUUID() + "@test.local";
		return users.save(new AppUser(tenant, email, "Test " + role.name(), encoder.encode(TEST_PASSWORD), role));
	}

	/** Liefert den Header-Wert "Bearer ..." so, wie ihn ein angemeldeter Client sendet. */
	protected String bearer(AppUser user) {
		return "Bearer " + jwt.issue(user.getId(), user.getTenantId(), user.getRole());
	}
}
