package at.htl.rezeptverwaltung.exchange;

import at.htl.rezeptverwaltung.exchange.ExportDtos.PdfExportInput;
import at.htl.rezeptverwaltung.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Export-Endpunkte (contracts/rest-api.md, Export). Die JSON-Variante folgt in Ausbaustufe 2 (US9). */
@RestController
@RequestMapping("/api/export")
@PreAuthorize("hasAnyRole('USER','TENANT_ADMIN')")
public class ExportController {

	private final PdfExportService pdfExport;

	public ExportController(PdfExportService pdfExport) {
		this.pdfExport = pdfExport;
	}

	/** PDF mit den gewählten Rezepten, optional mit zusammengefasster Einkaufsliste (FR-040). */
	@PostMapping("/pdf")
	public ResponseEntity<byte[]> pdf(@AuthenticationPrincipal CurrentUser actor,
									  @Valid @RequestBody PdfExportInput input) {
		byte[] document = pdfExport.export(actor, input);
		return ResponseEntity.ok()
				.header(HttpHeaders.CONTENT_DISPOSITION,
						ContentDisposition.attachment().filename("rezepte.pdf").build().toString())
				.contentType(MediaType.APPLICATION_PDF)
				.body(document);
	}
}
