package at.htl.rezeptverwaltung.user;

import at.htl.rezeptverwaltung.tenant.Tenant;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Locale;

/** Benutzer. Der Administrator hat keinen Mandanten (tenant = null), alle anderen gehören genau einem Mandanten. */
@Entity
@Table(name = "app_user")
public class AppUser {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne
	@JoinColumn(name = "tenant_id")
	private Tenant tenant;

	/** Kleingeschrieben gespeichert; systemweit eindeutig. */
	@Column(name = "email", nullable = false, unique = true, length = 160)
	private String email;

	@Column(name = "display_name", nullable = false, length = 100)
	private String displayName;

	/** BCrypt-Hash, niemals das Klartext-Passwort. */
	@Column(name = "password_hash", nullable = false, length = 100)
	private String passwordHash;

	@Enumerated(EnumType.STRING)
	@Column(name = "role", nullable = false, length = 20)
	private Role role;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", nullable = false, length = 20)
	private UserStatus status = UserStatus.ACTIVE;

	@Enumerated(EnumType.STRING)
	@Column(name = "theme", nullable = false, length = 10)
	private Theme theme = Theme.SYSTEM;

	@Column(name = "language", nullable = false, length = 2)
	private String language = "de";

	/** Zeitpunkt der letzten Passwortänderung (ms seit Epoch). Ältere Tokens sind ungültig. */
	@Column(name = "password_changed_at")
	private Long passwordChangedAt;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now(ZoneOffset.UTC);

	protected AppUser() {
		// für JPA
	}

	public AppUser(Tenant tenant, String email, String displayName, String passwordHash, Role role) {
		this.tenant = tenant;
		setEmail(email);
		this.displayName = displayName;
		this.passwordHash = passwordHash;
		this.role = role;
	}

	public Long getId() {
		return id;
	}

	public Tenant getTenant() {
		return tenant;
	}

	/** Mandanten-Id oder null für den Administrator. Funktioniert auch bei lazy geladenem Mandanten. */
	public Long getTenantId() {
		return tenant == null ? null : tenant.getId();
	}

	public String getEmail() {
		return email;
	}

	public void setEmail(String email) {
		this.email = email == null ? null : email.trim().toLowerCase(Locale.ROOT);
	}

	public String getDisplayName() {
		return displayName;
	}

	public void setDisplayName(String displayName) {
		this.displayName = displayName;
	}

	public String getPasswordHash() {
		return passwordHash;
	}

	public void setPasswordHash(String passwordHash) {
		this.passwordHash = passwordHash;
	}

	public Role getRole() {
		return role;
	}

	public void setRole(Role role) {
		this.role = role;
	}

	public UserStatus getStatus() {
		return status;
	}

	public void setStatus(UserStatus status) {
		this.status = status;
	}

	public Theme getTheme() {
		return theme;
	}

	public void setTheme(Theme theme) {
		this.theme = theme;
	}

	public String getLanguage() {
		return language;
	}

	public void setLanguage(String language) {
		this.language = language;
	}

	public Long getPasswordChangedAt() {
		return passwordChangedAt;
	}

	public void setPasswordChangedAt(Long passwordChangedAt) {
		this.passwordChangedAt = passwordChangedAt;
	}

	public LocalDateTime getCreatedAt() {
		return createdAt;
	}
}
