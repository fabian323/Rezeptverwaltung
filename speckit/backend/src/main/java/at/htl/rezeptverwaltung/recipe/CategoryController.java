package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.recipe.RecipeDtos.CategoryDto;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.CategoryInput;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Kategorien (contracts/rest-api.md, Kategorien): Lesen für U, Ändern nur für TA. */
@RestController
@RequestMapping("/api/categories")
public class CategoryController {

	private final CategoryService categories;

	public CategoryController(CategoryService categories) {
		this.categories = categories;
	}

	@GetMapping
	@PreAuthorize("hasAnyRole('USER','TENANT_ADMIN')")
	public List<CategoryDto> list(@AuthenticationPrincipal CurrentUser actor) {
		return categories.list(actor);
	}

	@PostMapping
	@PreAuthorize("hasRole('TENANT_ADMIN')")
	public ResponseEntity<CategoryDto> create(@AuthenticationPrincipal CurrentUser actor,
											  @Valid @RequestBody CategoryInput input) {
		return ResponseEntity.status(HttpStatus.CREATED).body(categories.create(actor, input));
	}

	@PutMapping("/{id}")
	@PreAuthorize("hasRole('TENANT_ADMIN')")
	public CategoryDto rename(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id,
							  @Valid @RequestBody CategoryInput input) {
		return categories.rename(actor, id, input);
	}

	@DeleteMapping("/{id}")
	@PreAuthorize("hasRole('TENANT_ADMIN')")
	public ResponseEntity<Void> delete(@AuthenticationPrincipal CurrentUser actor, @PathVariable long id) {
		categories.delete(actor, id);
		return ResponseEntity.noContent().build();
	}
}
