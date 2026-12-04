package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.security.CurrentUser;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.nio.file.Files;
import java.time.Duration;

/**
 * Bildauslieferung mit Mandantenprüfung. size=thumb liefert das Vorschaubild (max. 400 px),
 * size=full das Original. Der Browser darf die Datei privat für eine Woche zwischenspeichern.
 */
@RestController
@RequestMapping("/api/images")
@PreAuthorize("hasAnyRole('USER','TENANT_ADMIN')")
public class ImageController {

	private final RecipeService recipes;

	public ImageController(RecipeService recipes) {
		this.recipes = recipes;
	}

	@GetMapping("/{imageId}")
	public ResponseEntity<byte[]> image(@AuthenticationPrincipal CurrentUser actor,
										@PathVariable long imageId,
										@RequestParam(value = "size", defaultValue = "full") String size) throws IOException {
		boolean thumb = "thumb".equals(size);
		RecipeService.ImageFile file = recipes.image(actor, imageId, thumb);
		return ResponseEntity.ok()
				.cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePrivate())
				.contentType(MediaType.parseMediaType(file.contentType()))
				.body(Files.readAllBytes(file.path()));
	}
}
