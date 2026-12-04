package at.htl.rezeptverwaltung.common;

import java.util.Map;

/**
 * Einheitliches Fehlerformat aller API-Antworten (contracts/rest-api.md).
 * fields: Feldname → Meldung, leer wenn kein Feld betroffen ist.
 */
public record ApiError(int status, String message, Map<String, String> fields) {

	public ApiError {
		fields = fields == null ? Map.of() : Map.copyOf(fields);
	}
}
