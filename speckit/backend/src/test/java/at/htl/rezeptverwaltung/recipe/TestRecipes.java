package at.htl.rezeptverwaltung.recipe;

import java.util.List;
import java.util.Map;

/** Gültiger Rezept-Körper (RecipeInput) für Tests. */
public final class TestRecipes {

	private TestRecipes() {
	}

	public static Map<String, Object> recipeBody(String title, long version) {
		return Map.of(
				"title", title,
				"description", "Ein Testrezept",
				"prepMinutes", 30,
				"servings", 4,
				"language", "de",
				"categoryIds", List.of(),
				"ingredients", List.of(
						Map.of("name", "Mehl", "amount", 200, "unit", "g"),
						Map.of("name", "Salz")),
				"steps", List.of("Alles mischen", "Backen"),
				"version", version);
	}
}
