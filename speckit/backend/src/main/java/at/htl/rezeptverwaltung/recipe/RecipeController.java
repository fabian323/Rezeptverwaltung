package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.recipe.RecipeDtos.BulkDeleteInput;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.BulkDeleteResult;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.ImageDto;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.ImageOrderInput;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeDetail;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeInput;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeSummary;
import at.htl.rezeptverwaltung.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

/**
 * Rezept-Endpunkte (contracts/rest-api.md, Rezepte). Benutzer und Mandantenadministratoren dürfen lesen
 * und anlegen; Ändern und Löschen prüft der Service (Ersteller oder Mandantenadministrator).
 */
@RestController
@RequestMapping("/api/recipes")
@PreAuthorize("hasAnyRole('USER','TENANT_ADMIN')")
public class RecipeController {

	private final RecipeService recipes;

	public RecipeController(RecipeService recipes) {
		this.recipes = recipes;
	}

	/** Übersicht mit optionaler Suche und Filtern (contracts/rest-api.md, GET /recipes). */
	@GetMapping
	public List<RecipeSummary> list(@AuthenticationPrincipal CurrentUser actor,
									@RequestParam(name = "q", required = false) String q,
									@RequestParam(name = "categoryId", required = false) List<Long> categoryIds,
									@RequestParam(name = "maxMinutes", required = false) Integer maxMinutes,
									@RequestParam(name = "sort", required = false) String sort) {
		return recipes.search(actor, q, categoryIds, maxMinutes, sort);
	}

	@GetMapping("/{id}")
	public RecipeDetail get(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id) {
		return recipes.get(actor, id);
	}

	@PostMapping
	public ResponseEntity<RecipeDetail> create(@AuthenticationPrincipal CurrentUser actor,
											   @Valid @RequestBody RecipeInput input) {
		return ResponseEntity.status(HttpStatus.CREATED).body(recipes.create(actor, input));
	}

	@PutMapping("/{id}")
	public RecipeDetail update(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id,
							   @Valid @RequestBody RecipeInput input) {
		return recipes.update(actor, id, input);
	}

	@DeleteMapping("/{id}")
	public ResponseEntity<Void> delete(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id) {
		recipes.delete(actor, id);
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/bulk-delete")
	public BulkDeleteResult bulkDelete(@AuthenticationPrincipal CurrentUser actor,
									   @Valid @RequestBody BulkDeleteInput input) {
		return recipes.bulkDelete(actor, input.ids());
	}

	@PostMapping("/{id}/images")
	public ResponseEntity<ImageDto> addImage(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id,
											 @RequestParam("file") MultipartFile file) throws IOException {
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(recipes.addImage(actor, id, file.getBytes()));
	}

	@PutMapping("/{id}/images/order")
	public ResponseEntity<Void> reorderImages(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id,
											  @Valid @RequestBody ImageOrderInput input) {
		recipes.reorderImages(actor, id, input.imageIds());
		return ResponseEntity.ok().build();
	}

	@DeleteMapping("/{id}/images/{imageId}")
	public ResponseEntity<Void> deleteImage(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id,
											@PathVariable long imageId) {
		recipes.deleteImage(actor, id, imageId);
		return ResponseEntity.noContent().build();
	}
}
