package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.common.ApiException;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.CategoryDto;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.CategoryInput;
import at.htl.rezeptverwaltung.security.CurrentUser;
import at.htl.rezeptverwaltung.tenant.TenantRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Kategorien je Mandant (FR-016). Lesen für alle Benutzer; Ändern nur für Mandantenadministratoren
 * (die Rollenprüfung steht im Controller). Löschen entfernt nur die Zuordnungen, nicht die Rezepte.
 */
@Service
public class CategoryService {

	private final CategoryRepository categories;
	private final RecipeRepository recipes;
	private final TenantRepository tenants;

	public CategoryService(CategoryRepository categories, RecipeRepository recipes, TenantRepository tenants) {
		this.categories = categories;
		this.recipes = recipes;
		this.tenants = tenants;
	}

	@Transactional(readOnly = true)
	public List<CategoryDto> list(CurrentUser actor) {
		long tenantId = tenantOf(actor);
		return categories.findAllByTenantId(tenantId, Sort.by("name")).stream()
				.map(category -> dto(category, tenantId))
				.toList();
	}

	@Transactional
	public CategoryDto create(CurrentUser actor, CategoryInput input) {
		long tenantId = tenantOf(actor);
		String name = input.name().trim();
		if (categories.existsByNameIgnoreCaseAndTenantId(name, tenantId)) {
			throw new ApiException(HttpStatus.CONFLICT, "error.categoryExists");
		}
		Category category = categories.saveAndFlush(new Category(tenants.getReferenceById(tenantId), name));
		return dto(category, tenantId);
	}

	@Transactional
	public CategoryDto rename(CurrentUser actor, long id, CategoryInput input) {
		long tenantId = tenantOf(actor);
		Category category = find(id, tenantId);
		String name = input.name().trim();
		if (categories.existsByNameIgnoreCaseAndTenantIdAndIdNot(name, tenantId, id)) {
			throw new ApiException(HttpStatus.CONFLICT, "error.categoryExists");
		}
		category.setName(name);
		categories.saveAndFlush(category);
		return dto(category, tenantId);
	}

	@Transactional
	public void delete(CurrentUser actor, long id) {
		long tenantId = tenantOf(actor);
		Category category = find(id, tenantId);
		categories.delete(category);
		categories.flush();
	}

	private Category find(long id, long tenantId) {
		return categories.findByIdAndTenantId(id, tenantId)
				.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "error.notFound"));
	}

	private CategoryDto dto(Category category, long tenantId) {
		return new CategoryDto(category.getId(), category.getName(),
				recipes.countByCategoryIdAndTenantId(category.getId(), tenantId));
	}

	private static long tenantOf(CurrentUser actor) {
		if (actor.tenantId() == null) {
			throw new ApiException(HttpStatus.FORBIDDEN, "error.forbidden");
		}
		return actor.tenantId();
	}
}
