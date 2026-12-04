package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.service.AuditService;
import at.htl.rezeptverwaltung.web.Dto.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/** Benutzer & Zugänge: Mandantenadministrator (eigener Mandant) bzw. Administrator (mit tenantId). */
@RestController
@RequestMapping("/api/users")
public class UserController {
    private final AppUserRepository users;
    private final ShoppingEntryRepository shopping;
    private final TenantRepository tenants;
    private final PasswordEncoder encoder;
    private final RecipeRepository recipes;
    private final AuditService audit;

    private final RecipeRatingRepository ratings;
    private final RecipeNoteRepository notes;

    public UserController(RecipeRepository recipes, AppUserRepository users, ShoppingEntryRepository shopping, TenantRepository tenants,
                          PasswordEncoder encoder, AuditService audit, RecipeRatingRepository ratings, RecipeNoteRepository notes) {
        this.ratings = ratings; this.notes = notes;
        this.recipes = recipes; this.users = users; this.shopping = shopping; this.tenants = tenants; this.encoder = encoder; this.audit = audit;
    }

    private Tenant tenant(Long tenantId) {
        AppUser me = Current.user();
        if (me.role == Role.ADMIN) {
            if (tenantId == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "tenantId fehlt");
            return tenants.findById(tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mandant nicht gefunden"));
        }
        return me.tenant;
    }

    private AppUser own(Long id, Tenant t) {
        AppUser u = users.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Benutzer nicht gefunden"));
        if (u.tenant == null || !u.tenant.id.equals(t.id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Benutzer nicht gefunden");
        return u;
    }

    private UserInfo info(AppUser u) { return UserInfo.of(u, recipes.countByOwnerId(u.id)); }

    @GetMapping
    public List<UserInfo> list(@RequestParam(required = false) Long tenantId) {
        return users.findByTenantId(tenant(tenantId).id).stream().map(this::info).toList();
    }

    @PostMapping
    @Transactional
    public UserInfo create(@RequestParam(required = false) Long tenantId, @Valid @RequestBody UserRequest r) {
        Tenant t = tenant(tenantId);
        if (r.password() == null || r.password().length() < 6)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Passwort muss mindestens 6 Zeichen haben");
        if (users.findByEmailIgnoreCase(r.email().trim()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "E-Mail wird bereits verwendet");
        if (users.countByTenantId(t.id) >= t.maxUsers)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Maximale Benutzerzahl der Lizenz erreicht (" + t.maxUsers + ")");
        AppUser u = new AppUser();
        u.email = r.email().trim();
        u.name = r.name();
        u.roleTitle = r.roleTitle();
        u.passwordHash = encoder.encode(r.password());
        u.role = r.role() == Role.TENANT_ADMIN ? Role.TENANT_ADMIN : Role.USER;
        if (r.canEdit() != null) u.canEdit = r.canEdit();
        u.tenant = t;
        users.save(u);
        audit.log(t, Current.user(), "Mitglied " + u.name + " hinzugefügt");
        return info(u);
    }

    @PutMapping("/{id}")
    @Transactional
    public UserInfo update(@PathVariable Long id, @RequestParam(required = false) Long tenantId, @Valid @RequestBody UserRequest r) {
        Tenant t = tenant(tenantId);
        AppUser u = own(id, t);
        u.name = r.name();
        u.roleTitle = r.roleTitle();
        if (r.role() != null && r.role() != Role.ADMIN) {
            if (u.role == Role.TENANT_ADMIN && r.role() == Role.USER && users.findByTenantId(t.id).stream().filter(x -> x.role == Role.TENANT_ADMIN).count() <= 1)
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Der letzte Mandantenadministrator kann nicht herabgestuft werden");
            u.role = r.role();
        }
        if (r.active() != null) u.active = r.active();
        if (r.canEdit() != null) u.canEdit = r.canEdit();
        if (r.password() != null && !r.password().isBlank()) {
            if (r.password().length() < 6) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Passwort muss mindestens 6 Zeichen haben");
            u.passwordHash = encoder.encode(r.password());
            u.passwordChangedAt = System.currentTimeMillis();
        }
        audit.log(t, Current.user(), "Zugriffsrechte von " + u.name + " geändert");
        return info(u);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void delete(@PathVariable Long id, @RequestParam(required = false) Long tenantId) {
        Tenant t = tenant(tenantId);
        AppUser u = own(id, t);
        if (u.id.equals(Current.user().id)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Eigenes Konto kann nicht gelöscht werden");
        shopping.deletePersonal(u.id);
        shopping.detachUser(u.id);
        ratings.deleteByUserId(u.id);
        notes.deleteByUserId(u.id);
        recipes.clearOwner(u.id);
        users.delete(u);
        audit.log(t, Current.user(), "Mitglied " + u.name + " entfernt");
    }
}

