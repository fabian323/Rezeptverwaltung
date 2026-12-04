package at.htl.rezeptverwaltung.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** Übersetzt Ausnahmen in das einheitliche Fehlerformat (contracts/rest-api.md, Fehlerformat). */
@RestControllerAdvice
public class GlobalExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

	private final ApiErrors errors;
	private final MessageSource messages;

	public GlobalExceptionHandler(ApiErrors errors, MessageSource messages) {
		this.errors = errors;
		this.messages = messages;
	}

	@ExceptionHandler(ApiException.class)
	public ResponseEntity<ApiError> handleApi(ApiException ex, HttpServletRequest request) {
		return respond(ex.getStatus(), ex.getMessageKey(), ex.getFields(), request);
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex, HttpServletRequest request) {
		Locale locale = request.getLocale();
		Map<String, String> fields = new LinkedHashMap<>();
		ex.getBindingResult().getFieldErrors().forEach(fe ->
				fields.putIfAbsent(fe.getField(), messages.getMessage(
						"validation." + fe.getCode(), fe.getArguments(), fe.getDefaultMessage(), locale)));
		return respond(HttpStatus.BAD_REQUEST, "error.validation", fields, request);
	}

	@ExceptionHandler(ConstraintViolationException.class)
	public ResponseEntity<ApiError> handleConstraint(ConstraintViolationException ex, HttpServletRequest request) {
		Map<String, String> fields = new LinkedHashMap<>();
		for (ConstraintViolation<?> v : ex.getConstraintViolations()) {
			fields.putIfAbsent(v.getPropertyPath().toString(), v.getMessage());
		}
		return respond(HttpStatus.BAD_REQUEST, "error.validation", fields, request);
	}

	@ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
	public ResponseEntity<ApiError> handleBadRequest(Exception ex, HttpServletRequest request) {
		return respond(HttpStatus.BAD_REQUEST, "error.badRequest", Map.of(), request);
	}

	@ExceptionHandler(AuthenticationException.class)
	public ResponseEntity<ApiError> handleAuthentication(AuthenticationException ex, HttpServletRequest request) {
		return respond(HttpStatus.UNAUTHORIZED, "error.unauthorized", Map.of(), request);
	}

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<ApiError> handleForbidden(AccessDeniedException ex, HttpServletRequest request) {
		return respond(HttpStatus.FORBIDDEN, "error.forbidden", Map.of(), request);
	}

	@ExceptionHandler(MaxUploadSizeExceededException.class)
	public ResponseEntity<ApiError> handleTooLarge(MaxUploadSizeExceededException ex, HttpServletRequest request) {
		return respond(HttpStatus.PAYLOAD_TOO_LARGE, "error.payloadTooLarge", Map.of(), request);
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	public ResponseEntity<ApiError> handleMediaType(HttpMediaTypeNotSupportedException ex, HttpServletRequest request) {
		return respond(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "error.unsupportedMediaType", Map.of(), request);
	}

	@ExceptionHandler({ObjectOptimisticLockingFailureException.class, DataIntegrityViolationException.class})
	public ResponseEntity<ApiError> handleConflict(RuntimeException ex, HttpServletRequest request) {
		return respond(HttpStatus.CONFLICT, "error.conflict", Map.of(), request);
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<ApiError> handleUnexpected(Exception ex, HttpServletRequest request) {
		// Spring-eigene Fehler mit Status (404 unbekannter Pfad, 405 falsche Methode, ...) behalten ihren Status
		if (ex instanceof ErrorResponse errorResponse) {
			HttpStatus status = HttpStatus.valueOf(errorResponse.getStatusCode().value());
			String key = status == HttpStatus.NOT_FOUND ? "error.notFound" : "error.badRequest";
			return respond(status, key, Map.of(), request);
		}
		log.error("Unerwarteter Fehler bei {} {}", request.getMethod(), request.getRequestURI(), ex);
		return respond(HttpStatus.INTERNAL_SERVER_ERROR, "error.internal", Map.of(), request);
	}

	private ResponseEntity<ApiError> respond(HttpStatus status, String key, Map<String, String> fields,
											 HttpServletRequest request) {
		return ResponseEntity.status(status).body(errors.build(status, key, fields, request.getLocale()));
	}
}
