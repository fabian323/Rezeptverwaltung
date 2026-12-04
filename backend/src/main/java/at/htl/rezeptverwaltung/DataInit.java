package at.htl.rezeptverwaltung;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.service.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
import java.util.List;

/** Legt beim ersten Start Administrator, zwei Demo-Mandanten und Beispielrezepte an. */
@Configuration
public class DataInit {

    /** Bestehende Datenbanken: fehlende Aliase und Empfangscodes nachtragen. */
    @Bean
    @org.springframework.core.annotation.Order(100)
    CommandLineRunner migrateAliases(AppUserRepository users) {
        return args -> {
            for (AppUser u : users.findAll()) {
                boolean ch = false;
                if (u.receiveCode == null) { u.receiveCode = AppUser.newCode(); ch = true; }
                if (u.alias == null) {
                    String base = AppUser.sanitizeAlias(u.email.split("@")[0]);
                    if (base.length() < 3) base = "user" + u.id;
                    String a = base; int n = 2;
                    while (users.findByAliasIgnoreCase(a).isPresent()) a = base + n++;
                    u.alias = a; ch = true;
                }
                if (ch) users.save(u);
            }
        };
    }

    @Bean
    @org.springframework.core.annotation.Order(1)
    CommandLineRunner init(AppUserRepository users, TenantRepository tenants, PasswordEncoder enc, SeedService seed, AuditService audit) {
        return args -> {
            if (users.count() > 0) return;
            AppUser admin = new AppUser();
            admin.email = "admin@rezept.local"; admin.alias = "admin"; admin.name = "Administrator"; admin.roleTitle = "SysAdmin";
            admin.passwordHash = enc.encode("admin123"); admin.role = Role.ADMIN;
            users.save(admin);

            Tenant t = tenant(tenants, "Demo-Küche", "GASTRO", "GASTRO_PRO", "Hauptstraße 1", "5400", "Hallein");
            AppUser chef = user(users, enc, t, "chef@demo.local", "Chef Demo", "chef123", Role.TENANT_ADMIN, "Küchenleitung", true);
            user(users, enc, t, "koch@demo.local", "Koch Demo", "koch123", Role.USER, "Chef de Partie", true);
            user(users, enc, t, "gast@demo.local", "Aushilfe Service", "gast123", Role.USER, "Gast / Nur-Lesen", false);
            seed.starterRecipes(t, chef);

            Tenant f = tenant(tenants, "Familie Schneider (Zuhause)", "PRIVATE", "FREE", "Gartenweg 4", "5020", "Salzburg");
            AppUser mama = user(users, enc, f, "maria@familie.local", "Maria Schneider", "familie123", Role.TENANT_ADMIN, "Haushalts-Admin", true);
            user(users, enc, f, "tom@familie.local", "Tom Schneider", "familie123", Role.USER, "Familienmitglied", true);
            seed.categories(f);

            audit.log(t, chef, "Mandant „Demo-Küche“ eingerichtet");
            audit.log(f, mama, "Mandant „Familie Schneider (Zuhause)“ eingerichtet");
        };
    }

    private static Tenant tenant(TenantRepository repo, String name, String type, String plan, String street, String zip, String city) {
        Tenant t = new Tenant();
        t.name = name; t.type = type; t.street = street; t.zip = zip; t.city = city;
        PlanCatalog.apply(t, plan);
        t.licenseUntil = LocalDate.now().plusYears(1);
        return repo.save(t);
    }

    private static AppUser user(AppUserRepository repo, PasswordEncoder enc, Tenant t, String email, String name, String pw, Role role, String title, boolean canEdit) {
        AppUser u = new AppUser();
        u.email = email; u.alias = email.split("@")[0]; u.name = name; u.passwordHash = enc.encode(pw); u.role = role; u.tenant = t; u.roleTitle = title; u.canEdit = canEdit;
        return repo.save(u);
    }
}
