package at.htl.rezeptverwaltung.recipe;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Ein- und Ausgabeformate der Rezept-API (contracts/rest-api.md, Rezepte und Kategorien). */
public final class RecipeDtos {

	private RecipeDtos() {
	}

	/** Zutat. Menge optional (leer = nach Geschmack); amountMax nur bei Bereichen wie „2–3“. */
	public record IngredientDto(
			@NotBlank @Size(max = 120) String name,
			@DecimalMin(value = "0", inclusive = false) @Digits(integer = 7, fraction = 3) BigDecimal amount,
			@DecimalMin(value = "0", inclusive = false) @Digits(integer = 7, fraction = 3) BigDecimal amountMax,
			@Size(max = 20) String unit) {
	}

	/** Eingabe für Anlegen und Ändern. version ist beim Ändern Pflicht (optimistische Sperre). */
	public record RecipeInput(
			@NotBlank @Size(max = 150) String title,
			@Size(max = 2000) String description,
			@NotNull @Min(1) @Max(1440) Integer prepMinutes,
			@NotNull @Min(1) @Max(99) Integer servings,
			@Pattern(regexp = "de|en") String language,
			List<Long> categoryIds,
			@NotEmpty @Valid List<@Valid IngredientDto> ingredients,
			@NotEmpty List<@NotBlank @Size(max = 2000) String> steps,
			@Min(0) Integer version) {
	}

	/** Kurzform für die Übersicht. */
	public record RecipeSummary(
			long id,
			String title,
			int prepMinutes,
			int servings,
			List<NamedRef> categories,
			String thumbUrl,
			String creatorName,
			boolean canEdit) {
	}

	/** Vollansicht eines Rezepts. */
	public record RecipeDetail(
			long id,
			String title,
			String description,
			int prepMinutes,
			int servings,
			String language,
			List<Long> categoryIds,
			List<NamedRef> categories,
			List<IngredientDto> ingredients,
			List<String> steps,
			int version,
			NamedRef creator,
			List<ImageDto> images,
			boolean canEdit,
			LocalDateTime createdAt,
			LocalDateTime updatedAt) {
	}

	public record NamedRef(long id, String name) {
	}

	public record ImageDto(long id, String url, int position) {
	}

	public record ImageOrderInput(@NotEmpty List<Long> imageIds) {
	}

	/** Mehrfachlöschen (FR-015): IDs der gewünschten Rezepte. */
	public record BulkDeleteInput(@NotEmpty @Size(max = 500) List<@NotNull Long> ids) {
	}

	/** Ergebnis: gelöschte und übersprungene IDs (fremde, nicht vorhandene oder ohne Berechtigung). */
	public record BulkDeleteResult(List<Long> deleted, List<Long> skipped) {
	}

	public record CategoryInput(@NotBlank @Size(max = 60) String name) {
	}

	public record CategoryDto(long id, String name, long recipeCount) {
	}
}
