package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.security.JwtService;
import at.htl.rezeptverwaltung.service.AttemptLimiter;
import at.htl.rezeptverwaltung.service.AuditService;
import at.htl.rezeptverwaltung.web.Dto.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
public class AuthController {
    private final AppUserRepository users;
    private final TenantRepository tenants;
    private final JwtService jwt;
    private final PasswordEncoder encoder;

    private final AttemptLimiter limiter;
    private final AuditService audit;

    public AuthController(AppUserRepository users, TenantRepository tenants, JwtService jwt, PasswordEncoder encoder,
                          AttemptLimiter limiter, AuditService audit) {
        this.users = users; this.tenants = tenants; this.jwt = jwt; this.encoder = encoder; this.limiter = limiter; this.audit = audit;
    }

    public record PasswordRequest(String currentPassword, String newPassword) {}

    /** Eigenes Passwort ändern; alle bisher ausgestellten Tokens werden dadurch ungültig, ein neues wird zurückgegeben. */
    @PutMapping("/auth/me/password")
    @org.springframework.transaction.annotation.Transactional
    public LoginResponse changePassword(@RequestBody PasswordRequest r) {
        AppUser u = users.findById(Current.user().id).orElseThrow();
        String key = "pw:" + u.id;
        if (limiter.blocked(key, 5))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Zu viele Fehlversuche – bitte in 15 Minuten erneut versuchen");
        if (r.currentPassword() == null || !encoder.matches(r.currentPassword(), u.passwordHash)) {
            limiter.fail(key);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Aktuelles Passwort ist falsch");
        }
        if (r.newPassword() == null || r.newPassword().length() < 6)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Das neue Passwort muss mindestens 6 Zeichen haben");
        limiter.reset(key);
        u.passwordHash = encoder.encode(r.newPassword());
        u.passwordChangedAt = System.currentTimeMillis();
        audit.log(u.tenant, u, "Passwort geändert");
        return new LoginResponse(jwt.issue(u.id), UserInfo.of(u));
    }

    @GetMapping("/tenants/public")
    public List<TenantPublic> publicTenants() {
        return tenants.findAll().stream().filter(t -> t.active).map(t -> new TenantPublic(t.id, t.name, t.type, users.countByTenantId(t.id))).toList();
    }

    /** F-12: Authentifizierung mit stateless JWT; Passwörter sind BCrypt-gehasht (individueller Salt). */
    @PostMapping("/auth/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest r, jakarta.servlet.http.HttpServletRequest req) {
        String mailKey = "login:" + r.email().trim().toLowerCase(), ipKey = "ip:" + req.getRemoteAddr();
        if (limiter.blocked(mailKey, 5) || limiter.blocked(ipKey, 20))
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Zu viele Fehlversuche – bitte in 15 Minuten erneut versuchen");
        AppUser u = users.findByEmailIgnoreCase(r.email().trim()).orElse(null);
        if (u == null || !encoder.matches(r.password(), u.passwordHash)) {
            limiter.fail(mailKey); limiter.fail(ipKey);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-Mail oder Passwort falsch");
        }
        limiter.reset(mailKey);
        // Erst nach korrektem Passwort verraten, dass das Konto gesperrt ist (kein Hinweis für Fremde)
        if (!u.active) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Benutzer gesperrt");
        if (u.role != Role.ADMIN) {
            if (u.tenant == null || !u.tenant.active)
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Mandant ist deaktiviert");
            if (r.tenantId() != null && !r.tenantId().equals(u.tenant.id))
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Benutzer gehört nicht zu diesem Mandanten");
        }
        return new LoginResponse(jwt.issue(u.id), UserInfo.of(u));
    }

    /** F-12: Registrierung eines neuen Kontos (Rolle USER) in einem bestehenden, aktiven Mandanten. */
    @PostMapping("/auth/register")
    public LoginResponse register(@Valid @RequestBody RegisterRequest r) {
        Tenant t = tenants.findById(r.tenantId()).filter(x -> x.active)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mandant nicht gefunden"));
        if (t.licenseUntil != null && t.licenseUntil.isBefore(LocalDate.now()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Lizenz des Mandanten ist abgelaufen");
        if (users.findByEmailIgnoreCase(r.email().trim()).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "E-Mail wird bereits verwendet");
        if (users.countByTenantId(t.id) >= t.maxUsers)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Maximale Benutzerzahl des Mandanten erreicht");
        AppUser u = new AppUser();
        u.email = r.email().trim(); u.name = r.name().trim(); u.passwordHash = encoder.encode(r.password());
        u.role = Role.USER; u.roleTitle = "Familienmitglied"; u.tenant = t;
        users.save(u);
        return new LoginResponse(jwt.issue(u.id), UserInfo.of(u));
    }

    @GetMapping("/auth/me")
    public UserInfo me() { return UserInfo.of(users.findById(Current.user().id).orElseThrow()); }

    @PutMapping("/auth/me/settings")
    public UserInfo settings(@RequestBody SettingsRequest r) {
        AppUser u = users.findById(Current.user().id).orElseThrow();
        if (r.language() != null && List.of("de", "en").contains(r.language())) u.language = r.language();
        if (r.theme() != null && List.of("light", "dark", "system").contains(r.theme())) u.theme = r.theme();
        if (r.units() != null && List.of("metric", "imperial").contains(r.units())) u.units = r.units();
        if (r.accent() != null && List.of("green", "terracotta", "blue").contains(r.accent())) u.accent = r.accent();
        if (r.fontSize() != null && List.of("normal", "large").contains(r.fontSize())) u.fontSize = r.fontSize();
        if (r.defaultShare() != null) u.defaultShare = r.defaultShare();
        return UserInfo.of(users.save(u));
    }

    public record AliasRequest(String alias) {}

    /** Eigener Alias und Empfangscode (der Code wird nur dem Besitzer angezeigt). */
    @GetMapping("/auth/me/share")
    public java.util.Map<String, String> share() {
        AppUser u = users.findById(Current.user().id).orElseThrow();
        return java.util.Map.of("alias", u.alias == null ? "" : u.alias, "code", u.receiveCode == null ? "" : u.receiveCode);
    }

    @PutMapping("/auth/me/alias")
    public java.util.Map<String, String> setAlias(@RequestBody AliasRequest r) {
        AppUser u = users.findById(Current.user().id).orElseThrow();
        String a = r.alias() == null ? "" : r.alias().trim().toLowerCase().replaceFirst("^@", "");
        if (!a.matches("[a-z0-9._-]{3,24}"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Alias: 3–24 Zeichen, nur Kleinbuchstaben, Ziffern, Punkt, Unter- und Bindestrich");
        users.findByAliasIgnoreCase(a).filter(x -> !x.id.equals(u.id)).ifPresent(x -> { throw new ResponseStatusException(HttpStatus.CONFLICT, "Alias ist bereits vergeben"); });
        u.alias = a; users.save(u);
        return share();
    }

    @PostMapping("/auth/me/share/regenerate")
    public java.util.Map<String, String> regenerate() {
        AppUser u = users.findById(Current.user().id).orElseThrow();
        u.receiveCode = AppUser.newCode(); users.save(u);
        return share();
    }

    /** JWTs sind stateless: Abmelden geschieht clientseitig durch Verwerfen des Tokens. */
    @PostMapping("/auth/logout")
    public void logout() { }
}

