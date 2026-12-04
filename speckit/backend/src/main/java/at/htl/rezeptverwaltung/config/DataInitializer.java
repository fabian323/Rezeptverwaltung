package at.htl.rezeptverwaltung.config;

import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.tenant.TenantRepository;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.AppUserRepository;
import at.htl.rezeptverwaltung.user.Role;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Legt beim allerersten Start (leere Datenbank) einen Administrator und zwei Demo-Mandanten an.
 * Die Zugangsdaten stehen in der Konsole und in speckit/README.md (Abschnitt "Demo-Zugänge").
 */
@Component
public class DataInitializer implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

	private final TenantRepository tenants;
	private final AppUserRepository users;
	private final PasswordEncoder encoder;

	public DataInitializer(TenantRepository tenants, AppUserRepository users, PasswordEncoder encoder) {
		this.tenants = tenants;
		this.users = users;
		this.encoder = encoder;
	}

	@Override
	public void run(ApplicationArguments args) {
		if (users.count() > 0) {
			return;
		}
		users.save(new AppUser(null, "admin@rezept.local", "Administrator", encoder.encode("admin123"), Role.ADMIN));

		Tenant kueche = tenants.save(new Tenant("Demo-Küche"));
		users.save(new AppUser(kueche, "chef@demo.local", "Chef Demo", encoder.encode("chef123"), Role.TENANT_ADMIN));
		users.save(new AppUser(kueche, "koch@demo.local", "Koch Demo", encoder.encode("koch123"), Role.USER));

		Tenant familie = tenants.save(new Tenant("Familie Schneider"));
		users.save(new AppUser(familie, "maria@familie.local", "Maria Schneider", encoder.encode("familie123"), Role.TENANT_ADMIN));
		users.save(new AppUser(familie, "tom@familie.local", "Tom Schneider", encoder.encode("familie123"), Role.USER));

		log.info("==================== DEMO-ZUGÄNGE (nur beim ersten Start angelegt) ====================");
		log.info("Administrator:          admin@rezept.local / admin123");
		log.info("Mandant Demo-Küche:     chef@demo.local / chef123 (Mandantenadministrator)");
		log.info("                        koch@demo.local / koch123 (Benutzer)");
		log.info("Mandant Familie Schneider: maria@familie.local / familie123 (Mandantenadministrator)");
		log.info("                        tom@familie.local / familie123 (Benutzer)");
		log.info("=======================================================================================");
	}
}
