package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.common.ApiException;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.BulkDeleteResult;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.IngredientDto;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.ImageDto;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.NamedRef;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeDetail;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeInput;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeSummary;
import at.htl.rezeptverwaltung.recipe.ImageStorageService.StoredImage;
import at.htl.rezeptverwaltung.security.CurrentUser;
import at.htl.rezeptverwaltung.tenant.TenantRepository;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.AppUserRepository;
import org.springframework.context.MessageSource;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.context.i18n.LocaleContextHolder;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Fachlogik für Rezepte (US2). Regeln:
 * <ul>
 *   <li>Der Mandant kommt ausschließlich aus dem Token ({@link CurrentUser}).</li>
 *   <li>Fremde oder unbekannte IDs liefern 404 (Existenz wird nicht verraten).</li>
 *   <li>Ändern und Löschen: Ersteller oder Mandantenadministrator, sonst 403.</li>
 *   <li>Ändern mit veralteter Version: 409.</li>
 *   <li>Bilder: höchstens {@value #MAX_IMAGES} je Rezept; Dateien werden mit dem Rezept gelöscht.</li>
 * </ul>
 */
@Service
public class RecipeService {

	public static final int MAX_IMAGES = 8;

	/** Bilddatei zur Auslieferung. */
	public record ImageFile(Path path, String contentType) {
	}

	private final RecipeRepository recipes;
	private final RecipeSearchRepository recipeSearch;
	private final CategoryRepository categories;
	private final RecipeImageRepository recipeImages;
	private final AppUserRepository users;
	private final TenantRepository tenants;
	private final ImageStorageService storage;
	private final MessageSource messages;

	public RecipeService(RecipeRepository recipes, RecipeSearchRepository recipeSearch, CategoryRepository categories,
						 RecipeImageRepository recipeImages, AppUserRepository users, TenantRepository tenants,
						 ImageStorageService storage, MessageSource messages) {
		this.recipes = recipes;
		this.recipeSearch = recipeSearch;
		this.categories = categories;
		this.recipeImages = recipeImages;
		this.users = users;
		this.tenants = tenants;
		this.storage = storage;
		this.messages = messages;
	}

	@Transactional(readOnly = true)
	public List<RecipeSummary> list(CurrentUser actor) {
		return search(actor, null, null, null, null);
	}

	/**
	 * Suche und Filter (US3, FR-020–FR-022). Suchbegriff: Teilwort ohne Groß-/Kleinschreibung in Titel,
	 * Beschreibung, Zutaten und Schritten. Kategorien: UND-verknüpft. Dauer: höchstens {@code maxMinutes}.
	 * Sortierung: {@code title} (Standard), {@code newest} (zuletzt angelegt zuerst) oder {@code time} (kürzeste zuerst).
	 */
	@Transactional(readOnly = true)
	public List<RecipeSummary> search(CurrentUser actor, String q, List<Long> categoryIds, Integer maxMinutes,
									  String sort) {
		long tenantId = tenantOf(actor);
		if (maxMinutes != null && maxMinutes < 1) {
			throw validationError("maxMinutes", "validation.maxMinutes");
		}
		String text = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
		List<Long> distinctCategories = categoryIds == null ? List.of() : categoryIds.stream().distinct().toList();
		// Ein Platzhalter-Wert, falls kein Kategoriefilter gesetzt ist (categoryCount = 0 schaltet ihn ab)
		List<Long> categoryParams = distinctCategories.isEmpty() ? List.of(-1L) : distinctCategories;

		return recipeSearch.search(tenantId, RecipeSearchRepository.likePattern(text),
						maxMinutes == null ? Integer.MAX_VALUE : maxMinutes,
						categoryParams, distinctCategories.size(), sortOrder(sort))
				.stream()
				.map(recipe -> summary(recipe, actor))
				.toList();
	}

	private Sort sortOrder(String sort) {
		return switch (sort == null ? "title" : sort) {
			case "title" -> Sort.by("title", "id");
			case "newest" -> Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
			case "time" -> Sort.by("prepMinutes", "title");
			default -> throw validationError("sort", "validation.sort");
		};
	}

	/**
	 * Löscht alle Rezepte der Liste, die der Benutzer ändern darf (Ersteller oder Mandantenadministrator).
	 * Alle anderen IDs – fremde, nicht vorhandene und fremde Mandanten – landen in „skipped“, ohne dass
	 * ihre Existenz verraten wird.
	 */
	@Transactional
	public BulkDeleteResult bulkDelete(CurrentUser actor, List<Long> ids) {
		long tenantId = tenantOf(actor);
		List<Long> deleted = new ArrayList<>();
		List<Long> skipped = new ArrayList<>();
		List<String> files = new ArrayList<>();
		for (Long id : new LinkedHashSet<>(ids)) {
			Optional<Recipe> found = recipes.findByIdAndTenantId(id, tenantId);
			if (found.isEmpty() || !canEdit(actor, found.get())) {
				skipped.add(id);
				continue;
			}
			Recipe recipe = found.get();
			recipe.getImages().forEach(image -> {
				files.add(image.getFileRef());
				files.add(image.getThumbRef());
			});
			recipes.delete(recipe);
			deleted.add(id);
		}
		recipes.flush();
		storage.deleteAfterCommit(files);
		return new BulkDeleteResult(deleted, skipped);
	}

	@Transactional(readOnly = true)
	public RecipeDetail get(CurrentUser actor, long id) {
		return detail(find(actor, id), actor);
	}

	@Transactional
	public RecipeDetail create(CurrentUser actor, RecipeInput input) {
		long tenantId = tenantOf(actor);
		validateRanges(input);
		Recipe recipe = new Recipe(tenants.getReferenceById(tenantId), users.getReferenceById(actor.userId()));
		apply(recipe, input, tenantId);
		recipes.saveAndFlush(recipe);
		return detail(recipe, actor);
	}

	@Transactional
	public RecipeDetail update(CurrentUser actor, long id, RecipeInput input) {
		Recipe recipe = find(actor, id);
		requireEditor(actor, recipe);
		if (input.version() == null) {
			throw validationError("version", "validation.NotNull");
		}
		if (recipe.getVersion() != input.version()) {
			throw new ApiException(HttpStatus.CONFLICT, "error.conflict");
		}
		validateRanges(input);
		apply(recipe, input, tenantOf(actor));
		recipes.flush();
		return detail(recipe, actor);
	}

	@Transactional
	public void delete(CurrentUser actor, long id) {
		Recipe recipe = find(actor, id);
		requireEditor(actor, recipe);
		List<String> files = recipe.getImages().stream()
				.flatMap(image -> Stream.of(image.getFileRef(), image.getThumbRef()))
				.toList();
		recipes.delete(recipe);
		recipes.flush();
		storage.deleteAfterCommit(files);
	}

	/** Speichert ein Bild am Ende der Reihenfolge. Die Rezeptversion bleibt unverändert. */
	@Transactional
	public ImageDto addImage(CurrentUser actor, long recipeId, byte[] content) {
		long tenantId = tenantOf(actor);
		Recipe recipe = find(actor, recipeId);
		requireEditor(actor, recipe);
		if (recipe.getImages().size() >= MAX_IMAGES) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "error.imageLimit");
		}
		StoredImage stored = storage.store(tenantId, content);
		RecipeImage image = new RecipeImage(recipe, recipe.getImages().size(),
				stored.fileRef(), stored.thumbRef(), stored.contentType());
		recipe.getImages().add(image);
		// direkt persistieren: ein Merge über die Rezept-Kaskade würde eine Kopie ohne ID speichern
		recipeImages.saveAndFlush(image);
		return new ImageDto(image.getId(), imageUrl(image.getId(), "full"), image.getPosition());
	}

	@Transactional
	public void deleteImage(CurrentUser actor, long recipeId, long imageId) {
		Recipe recipe = find(actor, recipeId);
		requireEditor(actor, recipe);
		RecipeImage image = recipe.getImages().stream()
				.filter(candidate -> candidate.getId().equals(imageId))
				.findFirst()
				.orElseThrow(RecipeService::notFound);
		recipe.getImages().remove(image);
		int position = 0;
		for (RecipeImage remaining : recipe.getImages()) {
			remaining.setPosition(position++);
		}
		recipes.flush();
		storage.deleteAfterCommit(List.of(image.getFileRef(), image.getThumbRef()));
	}

	/** Setzt die Reihenfolge; die Liste muss genau die Bilder des Rezepts enthalten. */
	@Transactional
	public void reorderImages(CurrentUser actor, long recipeId, List<Long> imageIds) {
		Recipe recipe = find(actor, recipeId);
		requireEditor(actor, recipe);
		Map<Long, RecipeImage> byId = new LinkedHashMap<>();
		recipe.getImages().forEach(image -> byId.put(image.getId(), image));
		if (imageIds.size() != byId.size() || !new HashSet<>(imageIds).equals(byId.keySet())) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "error.validation",
					Map.of("imageIds", message("validation.imageOrder")));
		}
		int position = 0;
		for (Long id : imageIds) {
			byId.get(id).setPosition(position++);
		}
	}

	/** Bilddatei für die Auslieferung; nur für Rezepte des eigenen Mandanten. */
	@Transactional(readOnly = true)
	public ImageFile image(CurrentUser actor, long imageId, boolean thumb) {
		long tenantId = tenantOf(actor);
		RecipeImage image = recipeImages.findByIdAndTenantId(imageId, tenantId)
				.orElseThrow(RecipeService::notFound);
		Path path = storage.resolve(thumb ? image.getThumbRef() : image.getFileRef());
		if (!Files.isRegularFile(path)) {
			throw notFound();
		}
		return new ImageFile(path, thumb ? "image/jpeg" : image.getContentType());
	}

	/** Relative Bild-URL (nur für angemeldete Benutzer; Abruf über den API-Service mit Token). */
	public static String imageUrl(long imageId, String size) {
		return "/api/images/" + imageId + "?size=" + size;
	}

	private Recipe find(CurrentUser actor, long id) {
		return recipes.findByIdAndTenantId(id, tenantOf(actor)).orElseThrow(RecipeService::notFound);
	}

	private static long tenantOf(CurrentUser actor) {
		if (actor.tenantId() == null) {
			throw new ApiException(HttpStatus.FORBIDDEN, "error.forbidden");
		}
		return actor.tenantId();
	}

	private static boolean canEdit(CurrentUser actor, Recipe recipe) {
		return actor.isTenantAdmin()
				|| (recipe.getCreator() != null && recipe.getCreator().getId().equals(actor.userId()));
	}

	private static void requireEditor(CurrentUser actor, Recipe recipe) {
		if (!canEdit(actor, recipe)) {
			throw new ApiException(HttpStatus.FORBIDDEN, "error.forbidden");
		}
	}

	private static ApiException notFound() {
		return new ApiException(HttpStatus.NOT_FOUND, "error.notFound");
	}

	private ApiException validationError(String field, String messageKey) {
		return new ApiException(HttpStatus.BAD_REQUEST, "error.validation", Map.of(field, message(messageKey)));
	}

	private String message(String key) {
		return messages.getMessage(key, null, LocaleContextHolder.getLocale());
	}

	/** Grenzen, die Bean Validation nicht prüft: Höchstwert eines Bereichs darf nicht kleiner als der Wert sein. */
	private void validateRanges(RecipeInput input) {
		if (input.ingredients() == null) {
			return;
		}
		Map<String, String> fields = new LinkedHashMap<>();
		for (int i = 0; i < input.ingredients().size(); i++) {
			IngredientDto ingredient = input.ingredients().get(i);
			if (ingredient.amount() != null && ingredient.amountMax() != null
					&& ingredient.amountMax().compareTo(ingredient.amount()) < 0) {
				fields.put("ingredients[" + i + "].amountMax", message("validation.amountRange"));
			}
		}
		if (!fields.isEmpty()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, "error.validation", fields);
		}
	}

	private void apply(Recipe recipe, RecipeInput input, long tenantId) {
		recipe.setTitle(input.title().trim());
		recipe.setDescription(blankToNull(input.description()));
		recipe.setPrepMinutes(input.prepMinutes());
		recipe.setServings(input.servings());
		recipe.setLanguage(blankToNull(input.language()));

		recipe.getIngredients().clear();
		int position = 0;
		for (IngredientDto ingredient : input.ingredients()) {
			recipe.getIngredients().add(new Ingredient(recipe, position++, ingredient.name().trim(),
					ingredient.amount(), ingredient.amountMax(), blankToNull(ingredient.unit())));
		}

		recipe.getSteps().clear();
		int stepNo = 1;
		for (String text : input.steps()) {
			recipe.getSteps().add(new RecipeStep(recipe, stepNo++, text.trim()));
		}

		recipe.getCategories().clear();
		recipe.getCategories().addAll(resolveCategories(input.categoryIds(), tenantId));
		recipe.touch();
	}

	private Set<Category> resolveCategories(List<Long> ids, long tenantId) {
		if (ids == null || ids.isEmpty()) {
			return new LinkedHashSet<>();
		}
		Set<Long> distinct = new LinkedHashSet<>(ids);
		List<Category> found = categories.findByIdInAndTenantId(distinct, tenantId);
		if (found.size() != distinct.size()) {
			throw validationError("categoryIds", "validation.categoryUnknown");
		}
		return new LinkedHashSet<>(found);
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

	private static BigDecimal plain(BigDecimal value) {
		if (value == null) {
			return null;
		}
		BigDecimal stripped = value.stripTrailingZeros();
		return stripped.scale() < 0 ? stripped.setScale(0) : stripped;
	}

	private static List<NamedRef> categoriesOf(Recipe recipe) {
		return recipe.getCategories().stream()
				.sorted(Comparator.comparing(Category::getName, String.CASE_INSENSITIVE_ORDER))
				.map(category -> new NamedRef(category.getId(), category.getName()))
				.toList();
	}

	private RecipeSummary summary(Recipe recipe, CurrentUser actor) {
		String thumbUrl = recipe.getImages().isEmpty()
				? null
				: imageUrl(recipe.getImages().get(0).getId(), "thumb");
		return new RecipeSummary(recipe.getId(), recipe.getTitle(), recipe.getPrepMinutes(), recipe.getServings(),
				categoriesOf(recipe), thumbUrl, recipe.getCreator().getDisplayName(), canEdit(actor, recipe));
	}

	private RecipeDetail detail(Recipe recipe, CurrentUser actor) {
		List<NamedRef> categoryRefs = categoriesOf(recipe);
		List<IngredientDto> ingredients = recipe.getIngredients().stream()
				.map(i -> new IngredientDto(i.getName(), plain(i.getAmount()), plain(i.getAmountMax()), i.getUnit()))
				.toList();
		List<String> steps = recipe.getSteps().stream().map(RecipeStep::getText).toList();
		List<ImageDto> images = recipe.getImages().stream()
				.map(image -> new ImageDto(image.getId(), imageUrl(image.getId(), "full"), image.getPosition()))
				.toList();
		AppUser creator = recipe.getCreator();
		return new RecipeDetail(recipe.getId(), recipe.getTitle(), recipe.getDescription(),
				recipe.getPrepMinutes(), recipe.getServings(), recipe.getLanguage(),
				categoryRefs.stream().map(NamedRef::id).toList(), categoryRefs,
				ingredients, steps, recipe.getVersion(),
				new NamedRef(creator.getId(), creator.getDisplayName()),
				images, canEdit(actor, recipe), recipe.getCreatedAt(), recipe.getUpdatedAt());
	}
}
