package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.AuditEntryRepository;
import org.springframework.stereotype.Service;

@Service
public class AuditService {
    private final AuditEntryRepository repo;
    public AuditService(AuditEntryRepository repo) { this.repo = repo; }

    public void log(Tenant tenant, AppUser actor, String action) {
        AuditEntry e = new AuditEntry();
        e.tenantId = tenant == null ? null : tenant.id;
        e.tenantName = tenant == null ? null : tenant.name;
        e.actor = actor == null ? "System" : (actor.name != null && !actor.name.isBlank() ? actor.name : actor.email);
        e.action = action;
        repo.save(e);
    }
}
