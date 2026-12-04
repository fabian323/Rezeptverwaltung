package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.service.*;
import at.htl.rezeptverwaltung.web.Dto.*;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.File;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Systemadministrator: Mandantenverwaltung (S-1), Richtlinien, Audit, Systemstatus, Datensicherung. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final TenantRepository tenants;
    private final AppUserRepository users;
    private final RecipeRepository recipes;
    private final CategoryRepository categories;
    private final ShoppingEntryRepository shopping;
    private final AuditEntryRepository auditRepo;
    private final PasswordEncoder encoder;
    private final TenantMapper mapper;
    private final AuditService audit;
    private final SeedService seed;
    private final BackupService backup;
    private final String dataDir;

    public AdminController(TenantRepository tenants, AppUserRepository users, RecipeRepository recipes, CategoryRepository categories,
                           ShoppingEntryRepository shopping, AuditEntryRepository auditRepo, PasswordEncoder encoder, TenantMapper mapper,
                           AuditService audit, SeedService seed, BackupService backup, @Value("${app.data-dir:./data}") String dataDir) {
        this.tenants = tenants; this.users = users; this.recipes = recipes; this.categories = categories; this.shopping = shopping;
        this.auditRepo = auditRepo; this.encoder = encoder; this.mapper = mapper; this.audit = audit; this.seed = seed; this.backup = backup;
        this.dataDir = dataDir;
    }

    private Tenant find(Long id) {
        return tenants.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mandant nicht gefunden"));
    }

    @GetMapping("/tenants")
    public List<TenantInfo> list() { return tenants.findAll().stream().map(mapper::info).toList(); }

    @GetMapping("/tenants/{id}")
    public TenantInfo one(@PathVariable Long id) { return mapper.info(find(id)); }

    @PostMapping("/tenants")
    @Transactional
    public TenantInfo create(@Valid @RequestBody TenantRequest r) {
        if (tenants.findByNameIgnoreCase(r.name().trim()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mandant existiert bereits");
        if (r.adminEmail() == null || r.adminEmail().isBlank() || r.adminPassword() == null || r.adminPassword().length() < 6)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mandantenadministrator (E-Mail, Passwort mind. 6 Zeichen) erforderlich");
        if (users.findByEmailIgnoreCase(r.adminEmail().trim()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "E-Mail wird bereits verwendet");
        Tenant t = new Tenant();
        apply(t, r);
        PlanCatalog.apply(t, r.plan());
        tenants.save(t);
        AppUser a = new AppUser();
        a.email = r.adminEmail().trim();
        a.name = r.adminName() == null || r.adminName().isBlank() ? "Administrator " + t.name : r.adminName();
        a.passwordHash = encoder.encode(r.adminPassword());
        a.role = Role.TENANT_ADMIN; a.roleTitle = "Mandanten-Admin"; a.tenant = t;
        users.save(a);
        seed.categories(t);
        if (Boolean.TRUE.equals(r.seedStarter())) seed.starterRecipes(t, a);
        audit.log(t, Current.user(), "Mandant „" + t.name + "“ angelegt (Paket " + t.plan + ")");
        return mapper.info(t);
    }

    @PutMapping("/tenants/{id}")
    @Transactional
    public TenantInfo update(@PathVariable Long id, @Valid @RequestBody TenantRequest r) {
        Tenant t = find(id);
        String oldPlan = t.plan;
        apply(t, r);
        if (r.plan() != null && !r.plan().equals(oldPlan)) PlanCatalog.apply(t, r.plan());
        audit.log(t, Current.user(), "Mandant „" + t.name + "“ geändert" + (t.active ? "" : " (deaktiviert)"));
        return mapper.info(tenants.save(t));
    }

    @PutMapping("/tenants/{id}/policies")
    @Transactional
    public TenantInfo policies(@PathVariable Long id, @RequestBody PolicyDto p) {
        Tenant t = find(id);
        TenantController.applyPolicies(t, p);
        audit.log(t, Current.user(), "Richtlinien für „" + t.name + "“ aktualisiert");
        return mapper.info(tenants.save(t));
    }

    @DeleteMapping("/tenants/{id}")
    @Transactional
    public void delete(@PathVariable Long id) {
        Tenant t = find(id);
        shopping.deleteByTenantId(id);
        recipes.deleteByTenantId(id);
        categories.deleteAll(categories.findByTenantIdOrderByName(id));
        users.deleteAll(users.findByTenantId(id));
        auditRepo.deleteByTenantId(id);
        tenants.delete(t);
        audit.log(null, Current.user(), "Mandant „" + t.name + "“ gelöscht");
    }

    private void apply(Tenant t, TenantRequest r) {
        t.name = r.name().trim();
        if (r.type() != null) t.type = "GASTRO".equals(r.type()) ? "GASTRO" : "PRIVATE";
        if (r.active() != null) t.active = r.active();
        t.licenseUntil = r.licenseUntil();
        t.street = r.street(); t.zip = r.zip(); t.city = r.city(); t.contactEmail = r.contactEmail();
    }

    // ---------------- Audit & System ----------------

    @GetMapping("/audit")
    public List<AuditDto> audit(@RequestParam(required = false) Long tenantId, @RequestParam(defaultValue = "100") int limit) {
        var page = PageRequest.of(0, Math.min(limit, 500));
        var list = tenantId == null ? auditRepo.findAllByOrderByIdDesc(page) : auditRepo.findByTenantIdOrderByIdDesc(tenantId, page);
        return list.stream().map(e -> new AuditDto(e.id, e.createdAt, e.tenantName, e.actor, e.action)).toList();
    }

    @GetMapping("/system")
    public Map<String, Object> system() throws IOException {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("version", "1.0.0");
        m.put("java", System.getProperty("java.version"));
        m.put("database", "H2 (SQL, Dateimodus)");
        File db = new File(dataDir, "rezepte.mv.db");
        m.put("dbSizeMb", Math.round(db.length() / 1024.0 / 1024.0 * 10) / 10.0);
        m.put("tenants", tenants.count());
        m.put("users", users.count());
        m.put("recipes", recipes.count());
        m.put("backups", backup.list());
        return m;
    }

    /** Manuelle Datensicherung auslösen (zusätzlich zur täglichen automatischen). */
    @PostMapping("/backup")
    public Map<String, Object> backupNow() throws IOException {
        String f = backup.backup();
        audit.log(null, Current.user(), "Datensicherung erstellt: " + f);
        return Map.of("created", f, "backups", backup.list());
    }
}
