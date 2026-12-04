package at.htl.rezeptverwaltung.common;

import org.springframework.http.HttpStatus;

import java.util.Map;

/**
 * Fachlicher Fehler mit HTTP-Status. Die Meldung ist ein Schlüssel aus messages.properties
 * (de/en), damit die Sprache aus Accept-Language gewählt werden kann.
 */
public class ApiException extends RuntimeException {

	private final HttpStatus status;
	private final String messageKey;
	private final Map<String, String> fields;

	public ApiException(HttpStatus status, String messageKey) {
		this(status, messageKey, Map.of());
	}

	public ApiException(HttpStatus status, String messageKey, Map<String, String> fields) {
		super(messageKey);
		this.status = status;
		this.messageKey = messageKey;
		this.fields = fields == null ? Map.of() : Map.copyOf(fields);
	}

	public HttpStatus getStatus() {
		return status;
	}

	public String getMessageKey() {
		return messageKey;
	}

	public Map<String, String> getFields() {
		return fields;
	}
}
