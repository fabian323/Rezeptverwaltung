package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.service.*;
import at.htl.rezeptverwaltung.web.Dto.*;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Der eigene Mandant: Dashboard, Profil, Richtlinien, Archivieren, Admin-Rechte übertragen, Aktivitäten. */
@RestController
@RequestMapping("/api/tenant")
public class TenantController {
    private final TenantRepository tenants;
    private final AppUserRepository users;
    private final AuditEntryRepository auditRepo;
    private final TenantMapper mapper;
    private final AuditService audit;

    public TenantController(TenantRepository tenants, AppUserRepository users, AuditEntryRepository auditRepo, TenantMapper mapper, AuditService audit) {
        this.tenants = tenants; this.users = users; this.auditRepo = auditRepo; this.mapper = mapper; this.audit = audit;
    }

    static void applyPolicies(Tenant t, PolicyDto p) {
        t.collaborativeEditing = p.collaborativeEditing(); t.defaultShare = p.defaultShare(); t.deleteProtection = p.deleteProtection();
        t.guestRestriction = p.guestRestriction(); t.versioning = p.versioning(); t.allowImportExport = p.allowImportExport(); t.allowOcr = p.allowOcr();
    }

    private Tenant mine() {
        AppUser me = Current.user();
        if (me.tenant == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Kein Mandant zugeordnet");
        return tenants.findById(me.tenant.id).orElseThrow();
    }

    private void requireTenantAdmin() {
        if (Current.user().role != Role.TENANT_ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nur für Mandantenadministratoren");
    }

    @GetMapping
    public TenantInfo get() { return mapper.info(mine()); }

    @PutMapping("/profile")
    @Transactional
    public TenantInfo profile(@RequestBody TenantProfileRequest r) {
        requireTenantAdmin();
        Tenant t = mine();
        if (r.type() != null) t.type = "GASTRO".equals(r.type()) ? "GASTRO" : "PRIVATE";
        t.street = r.street(); t.zip = r.zip(); t.city = r.city(); t.contactEmail = r.contactEmail();
        audit.log(t, Current.user(), "Stammdaten des Mandanten aktualisiert");
        return mapper.info(tenants.save(t));
    }

    @PutMapping("/policies")
    @Transactional
    public TenantInfo policies(@RequestBody PolicyDto p) {
        requireTenantAdmin();
        Tenant t = mine();
        applyPolicies(t, p);
        audit.log(t, Current.user(), "Richtlinien aktualisiert (kollaboratives Bearbeiten: " + (p.collaborativeEditing() ? "an" : "aus")
                + ", Löschschutz: " + (p.deleteProtection() ? "an" : "aus") + ")");
        return mapper.info(tenants.save(t));
    }

    /** Überträgt die Mandantenadministration auf ein anderes Mitglied; der bisherige Admin wird zum Standard-Benutzer. */
    @PostMapping("/transfer-admin")
    @Transactional
    public TenantInfo transfer(@Valid @RequestBody TransferRequest r) {
        requireTenantAdmin();
        Tenant t = mine();
        AppUser target = users.findById(r.userId()).filter(u -> u.tenant != null && u.tenant.id.equals(t.id) && u.role == Role.USER)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ungültiges Mitglied"));
        AppUser me = users.findById(Current.user().id).orElseThrow();
        target.role = Role.TENANT_ADMIN; target.canEdit = true;
        me.role = Role.USER;
        audit.log(t, me, "Admin-Rechte an " + target.name + " übertragen");
        return mapper.info(t);
    }

    /** Kochraum archivieren: Zugriff für alle Mitglieder wird gesperrt (Reaktivierung nur durch den Administrator). */
    @PostMapping("/archive")
    @Transactional
    public void archive() {
        requireTenantAdmin();
        Tenant t = mine();
        t.active = false;
        audit.log(t, Current.user(), "Mandant archiviert");
    }

    @GetMapping("/audit")
    public List<AuditDto> audit(@RequestParam(defaultValue = "50") int limit) {
        requireTenantAdmin();
        return auditRepo.findByTenantIdOrderByIdDesc(mine().id, PageRequest.of(0, Math.min(limit, 200))).stream()
                .map(e -> new AuditDto(e.id, e.createdAt, e.tenantName, e.actor, e.action)).toList();
    }
}
