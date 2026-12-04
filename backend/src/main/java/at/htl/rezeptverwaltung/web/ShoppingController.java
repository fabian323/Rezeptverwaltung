package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.service.ShoppingService;
import at.htl.rezeptverwaltung.web.Dto.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * F-41: Persistente Einkaufsliste – auf Laptop und Handy synchron.
 * scope=personal: eigene Liste des Benutzers; scope=shared: gemeinsame Liste des Mandanten (alle Mitglieder sehen und haken ab).
 */
@RestController
@RequestMapping("/api/shopping")
public class ShoppingController {
    private final ShoppingEntryRepository entries;
    private final RecipeRepository recipes;
    private final AppUserRepository users;
    private final ShoppingService service;

    public ShoppingController(ShoppingEntryRepository entries, RecipeRepository recipes, AppUserRepository users, ShoppingService service) {
        this.entries = entries; this.recipes = recipes; this.users = users; this.service = service;
    }

    public record AddRequest(String name, Double amount, String unit) {}

    private static ShoppingItem dto(ShoppingEntry e) { return new ShoppingItem(e.id, e.name, e.amount, e.unit, e.checked, e.note, e.sources); }

    private static boolean isShared(String scope) { return "shared".equalsIgnoreCase(scope); }

    private Tenant tenant() {
        Tenant t = Current.user().tenant;
        if (t == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Kein Mandant zugeordnet");
        return t;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<ShoppingItem> list(@RequestParam(defaultValue = "personal") String scope) {
        List<ShoppingEntry> es = isShared(scope) ? entries.findByTenantIdAndSharedTrueOrderById(tenant().id)
                : entries.findByUserIdAndSharedFalseOrderById(Current.user().id);
        return es.stream().map(ShoppingController::dto).toList();
    }

    /** Anzahl offener Einträge beider Listen (für das Zähler-Symbol in der Navigation). */
    @GetMapping("/count")
    public Map<String, Long> count() {
        Tenant t = Current.user().tenant;
        return Map.of("personal", entries.countByUserIdAndSharedFalseAndCheckedFalse(Current.user().id),
                "shared", t == null ? 0L : entries.countByTenantIdAndSharedTrueAndCheckedFalse(t.id));
    }

    /** Persönlich: ersetzt die bisherige Liste. Gemeinsam: fügt hinzu und addiert Mengen gleicher offener Zutaten. */
    @PostMapping("/generate")
    @Transactional
    public List<ShoppingItem> generate(@RequestBody IdList l, @RequestParam(defaultValue = "personal") String scope) {
        Tenant t = tenant();
        AppUser me = users.findById(Current.user().id).orElseThrow();
        boolean shared = isShared(scope);
        List<Recipe> rs = new ArrayList<>();
        for (Long id : l.ids()) recipes.findByIdAndTenantId(id, t.id).ifPresent(rs::add);
        if (!shared) { entries.deletePersonal(me.id); entries.flush(); }
        List<ShoppingEntry> existing = shared ? new ArrayList<>(entries.findByTenantIdAndSharedTrueOrderById(t.id)) : List.of();
        for (ShoppingItem i : service.aggregate(rs)) {
            ShoppingEntry same = shared ? existing.stream().filter(x -> !x.checked && x.name.equalsIgnoreCase(i.name())
                    && (x.unit == null ? "" : x.unit).equalsIgnoreCase(i.unit() == null ? "" : i.unit())).findFirst().orElse(null) : null;
            if (same != null) {
                same.amount = same.amount == null ? i.amount() : (i.amount() == null ? same.amount : same.amount + i.amount());
                same.note = null;
                same.sources = merge(same.sources, i.sources());
                continue;
            }
            ShoppingEntry e = new ShoppingEntry();
            e.tenant = t; e.user = me; e.shared = shared; e.name = i.name(); e.amount = i.amount(); e.unit = i.unit(); e.note = i.note(); e.sources = i.sources();
            existing = new ArrayList<>(existing); existing.add(entries.save(e));
        }
        return list(scope);
    }

    private static String merge(String a, String b) {
        java.util.LinkedHashSet<String> s = new java.util.LinkedHashSet<>();
        for (String x : new String[]{a, b}) if (x != null) for (String p : x.split("\\|")) if (!p.isBlank()) s.add(p);
        String out = String.join("|", s);
        return out.length() > 1000 ? out.substring(0, 1000) : out;
    }

    /** Einzelnen Artikel von Hand hinzufügen. */
    @PostMapping("/add")
    @Transactional
    public ShoppingItem add(@RequestBody AddRequest r, @RequestParam(defaultValue = "personal") String scope) {
        Tenant t = tenant();
        if (r.name() == null || r.name().isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name fehlt");
        ShoppingEntry e = new ShoppingEntry();
        e.tenant = t; e.user = users.findById(Current.user().id).orElseThrow(); e.shared = isShared(scope);
        e.name = r.name().trim().length() > 120 ? r.name().trim().substring(0, 120) : r.name().trim();
        e.amount = r.amount(); e.unit = r.unit() == null || r.unit().isBlank() ? "" : r.unit().trim();
        return dto(entries.save(e));
    }

    private ShoppingEntry accessible(Long id) {
        Tenant t = Current.user().tenant;
        return entries.findById(id).filter(x -> x.shared ? (t != null && x.tenant.id.equals(t.id)) : (x.user != null && x.user.id.equals(Current.user().id)))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Eintrag nicht gefunden"));
    }

    @PutMapping("/{id}")
    @Transactional
    public ShoppingItem check(@PathVariable Long id, @RequestBody CheckRequest r) {
        ShoppingEntry e = accessible(id);
        e.checked = r.checked();
        return dto(e);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void remove(@PathVariable Long id) { entries.delete(accessible(id)); }

    @DeleteMapping
    @Transactional
    public void clear(@RequestParam(defaultValue = "personal") String scope) {
        if (isShared(scope)) entries.deleteSharedByTenant(tenant().id); else entries.deletePersonal(Current.user().id);
    }
}
