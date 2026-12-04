package at.htl.rezeptverwaltung.security;

import at.htl.rezeptverwaltung.user.Role;

/**
 * Der angemeldete Benutzer. Einzige Quelle für Mandant und Rolle in Controllern und Services:
 * Der Mandant kommt aus dem Token, nie aus Request-Parametern oder Pfaden.
 * tenantId ist null beim Administrator.
 */
public record CurrentUser(long userId, Long tenantId, Role role) {

	public boolean isAdmin() {
		return role == Role.ADMIN;
	}

	public boolean isTenantAdmin() {
		return role == Role.TENANT_ADMIN;
	}

	/** Mandanten-Id für mandantengebundene Abfragen. Wirft eine Ausnahme, wenn kein Mandant vorhanden ist. */
	public long requireTenantId() {
		if (tenantId == null) {
			throw new IllegalStateException("Benutzer ohne Mandant (Administrator) darf keine mandantenbezogene Abfrage stellen");
		}
		return tenantId;
	}
}
