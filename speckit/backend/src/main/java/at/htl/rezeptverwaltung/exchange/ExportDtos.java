package at.htl.rezeptverwaltung.exchange;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

/** Ein- und Ausgabe des Exports (contracts/rest-api.md, Export). */
public final class ExportDtos {

	private ExportDtos() {
	}

	/**
	 * PDF-Export: IDs der Rezepte, Einkaufsliste anhängen (Standard: ja, wenn nicht angegeben) und optional die
	 * gewünschte Portionszahl je Rezept-ID. Fehlt eine Angabe, gilt die gespeicherte Portionszahl.
	 */
	public record PdfExportInput(
			@NotEmpty @Size(max = 100) List<@NotNull Long> recipeIds,
			Boolean includeShoppingList,
			Map<Long, @Min(1) @Max(99) Integer> servings) {
	}
}
