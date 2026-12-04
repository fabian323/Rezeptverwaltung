package at.htl.rezeptverwaltung.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.Locale;
import java.util.Map;

/**
 * Baut Fehlerantworten im einheitlichen Format und übersetzt die Meldungen
 * (de als Standard, en über Accept-Language).
 */
@Component
public class ApiErrors {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	private final MessageSource messages;

	public ApiErrors(MessageSource messages) {
		this.messages = messages;
	}

	public ApiError build(HttpStatus status, String messageKey, Map<String, String> fields, Locale locale) {
		String text = messages.getMessage(messageKey, null, messageKey, locale);
		return new ApiError(status.value(), text, fields);
	}

	/** Schreibt die Fehlerantwort direkt (z. B. in Security-Filtern, die vor dem Controller greifen). */
	public void write(HttpServletRequest request, HttpServletResponse response, HttpStatus status, String messageKey)
			throws IOException {
		ApiError body = build(status, messageKey, Map.of(), request.getLocale());
		response.setStatus(status.value());
		response.setContentType("application/json;charset=UTF-8");
		response.getOutputStream().write(MAPPER.writeValueAsBytes(body));
	}
}
