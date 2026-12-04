package at.htl.rezeptverwaltung.tenant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

/** Mandant (Kochraum/Haushalt). Daten eines Mandanten sind für andere Mandanten unsichtbar. */
@Entity
@Table(name = "tenant")
public class Tenant {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "name", nullable = false, length = 100)
	private String name;

	@Enumerated(EnumType.STRING)
	@Column(name = "status", nullable = false, length = 20)
	private TenantStatus status = TenantStatus.ACTIVE;

	/** 8 Zeichen ohne Bindestrich, Großbuchstaben. Null = Registrierung abgeschaltet. */
	@Column(name = "invite_code", length = 8, unique = true)
	private String inviteCode;

	@Column(name = "created_at", nullable = false)
	private LocalDateTime createdAt = LocalDateTime.now(ZoneOffset.UTC);

	protected Tenant() {
		// für JPA
	}

	public Tenant(String name) {
		this.name = name;
	}

	public Long getId() {
		return id;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public TenantStatus getStatus() {
		return status;
	}

	public void setStatus(TenantStatus status) {
		this.status = status;
	}

	public String getInviteCode() {
		return inviteCode;
	}

	public void setInviteCode(String inviteCode) {
		this.inviteCode = inviteCode;
	}

	public LocalDateTime getCreatedAt() {
		return createdAt;
	}
}
