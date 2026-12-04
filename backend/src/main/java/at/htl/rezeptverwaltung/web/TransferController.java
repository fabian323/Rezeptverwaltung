package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.model.RecipeTransfer.Status;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.service.AttemptLimiter;
import at.htl.rezeptverwaltung.service.AuditService;
import at.htl.rezeptverwaltung.service.RecipeImportService;
import at.htl.rezeptverwaltung.web.Dto.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Rezepte an andere Benutzer schicken: Der Absender erhält einen einmaligen Empfangscode, den er dem Empfänger
 * auf einem anderen Weg mitteilt. Erst mit diesem Code legt der Empfänger das Rezept (inkl. Bild, Zutaten, Schritten)
 * als eigenes Rezept in seinem Mandanten an.
 */
@RestController
@RequestMapping("/api/transfers")
public class TransferController {
    private static final int VALID_DAYS = 7, MAX_PENDING = 50;
    private final JsonMapper mapper = JsonMapper.builder().build();

    private final RecipeTransferRepository transfers;
    private final RecipeRepository recipes;
    private final AppUserRepository users;
    private final RecipeImportService importer;
    private final AuditService audit;
    private final AttemptLimiter limiter;

    public TransferController(RecipeTransferRepository transfers, RecipeRepository recipes, AppUserRepository users,
                              RecipeImportService importer, AuditService audit, AttemptLimiter limiter) {
        this.transfers = transfers; this.recipes = recipes; this.users = users; this.importer = importer; this.audit = audit; this.limiter = limiter;
    }

    public record SendRequest(@NotNull Long recipeId, @NotBlank String alias, @NotBlank String code) {}
    public record TransferView(Long id, String title, String summary, String sender, String senderTenant, String recipient, Status status,
                               LocalDateTime createdAt, LocalDateTime expiresAt) {}

    private TransferView view(RecipeTransfer t) {
        Status st = t.status == Status.PENDING && t.expiresAt.isBefore(LocalDateTime.now()) ? Status.REVOKED : t.status;
        return new TransferView(t.id, t.title, t.summary, t.senderName, t.senderTenant, t.recipientName, st, t.createdAt, t.expiresAt);
    }

    /** Fehlversuche (Alias/Code) je Absender und je Ziel-Alias begrenzen: Schutz gegen Durchprobieren der 1000 Codes. */
    private boolean blocked(String key, int max) { return limiter.blocked(key, max); }
    private void fail(String key) { limiter.fail(key); }

    @PostMapping
    @Transactional
    public Map<String, Object> send(@Valid @RequestBody SendRequest q) throws Exception {
        AppUser me = Current.user();
        if (me.tenant == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administratoren ohne Mandant haben keine Rezepte");
        Recipe r = recipes.findByIdAndTenantId(q.recipeId(), me.tenant.id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rezept nicht gefunden"));
        String alias = q.alias().trim().toLowerCase().replaceFirst("^@", "");
        String fromKey = "s" + me.id, toKey = "a" + alias;
        if (blocked(fromKey, 5) || blocked(toKey, 15))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Zu viele Fehlversuche – bitte in 15 Minuten erneut versuchen");
        AppUser to = users.findByAliasIgnoreCase(alias).filter(u -> u.active && u.tenant != null && u.role != Role.ADMIN
                && u.receiveCode != null && u.receiveCode.equals(q.code().trim())).orElse(null);
        if (to == null) { fail(fromKey); fail(toKey); throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Alias oder Empfangscode falsch"); }
        if (to.id.equals(me.id)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Sie können ein Rezept nicht an sich selbst senden");
        if (transfers.countBySenderIdAndStatus(me.id, Status.PENDING) >= MAX_PENDING)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Zu viele offene Sendungen – bitte zuerst einige zurückziehen");
        RecipeTransfer t = new RecipeTransfer();
        t.senderId = me.id; t.senderName = me.name != null && !me.name.isBlank() ? me.name : me.email; t.senderTenant = me.tenant.name;
        t.recipientId = to.id; t.recipientName = to.name != null && !to.name.isBlank() ? to.name : to.email;
        t.expiresAt = LocalDateTime.now().plusDays(VALID_DAYS);
        t.title = r.title;
        t.summary = r.ingredients.size() + " Zutaten · " + r.steps.size() + " Schritte · " + r.prepMinutes + " Min."
                + (r.images.isEmpty() ? "" : " · " + r.images.size() + " Bild(er)");
        t.payload = mapper.writeValueAsString(RecipeImportService.toExport(r));
        transfers.save(t);
        audit.log(me.tenant, me, "Rezept „" + r.title + "“ an " + t.recipientName + " gesendet");
        return Map.of("id", t.id, "recipient", t.recipientName, "expiresAt", t.expiresAt);
    }

    @GetMapping("/incoming")
    public List<TransferView> incoming() {
        return transfers.findByRecipientIdOrderByIdDesc(Current.user().id).stream()
                .filter(t -> t.status == Status.PENDING && t.expiresAt.isAfter(LocalDateTime.now())).map(this::view).toList();
    }

    @GetMapping("/outgoing")
    public List<TransferView> outgoing() {
        return transfers.findBySenderIdOrderByIdDesc(Current.user().id).stream().limit(50).map(this::view).toList();
    }

    private RecipeTransfer mine(Long id) {
        RecipeTransfer t = transfers.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sendung nicht gefunden"));
        if (!Current.user().id.equals(t.recipientId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Sendung nicht gefunden");
        return t;
    }

    @PostMapping("/{id}/accept")
    @Transactional
    public Map<String, Object> accept(@PathVariable Long id) throws Exception {
        AppUser me = users.findById(Current.user().id).orElseThrow();
        RecipeTransfer t = mine(id);
        if (t.status != Status.PENDING) throw new ResponseStatusException(HttpStatus.GONE, "Diese Sendung ist nicht mehr gültig");
        if (t.expiresAt.isBefore(LocalDateTime.now())) throw new ResponseStatusException(HttpStatus.GONE, "Die Sendung ist abgelaufen");
        Tenant tn = me.tenant;
        if (tn == null || !tn.active) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Kein aktiver Mandant");
        if (me.role == Role.USER && !me.canEdit && tn.guestRestriction)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Ihr Zugang ist auf Ansehen und Kochen beschränkt");
        if (recipes.countByTenantId(tn.id) >= tn.maxRecipes)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Rezeptspeicher des Lizenzpakets voll (" + tn.maxRecipes + " Rezepte)");
        Dto.ExportRecipe e = mapper.readValue(t.payload, Dto.ExportRecipe.class);
        Recipe r = importer.create(e, tn, me);
        t.status = Status.ACCEPTED;
        audit.log(tn, me, "Rezept „" + r.title + "“ von " + t.senderName + " erhalten");
        return Map.of("recipeId", r.id, "title", r.title);
    }

    @PostMapping("/{id}/decline")
    @Transactional
    public void decline(@PathVariable Long id) {
        RecipeTransfer t = mine(id);
        if (t.status == Status.PENDING) t.status = Status.DECLINED;
    }

    /** Absender zieht eine noch offene Sendung zurück. */
    @DeleteMapping("/{id}")
    @Transactional
    public void revoke(@PathVariable Long id) {
        RecipeTransfer t = transfers.findById(id).filter(x -> Current.user().id.equals(x.senderId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sendung nicht gefunden"));
        if (t.status == Status.PENDING) t.status = Status.REVOKED;
    }
}
