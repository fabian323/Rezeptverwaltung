package at.htl.rezeptverwaltung.recipe;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

/** Zutatenzeilen aus Freitext (research.md R-08): bitte Bruch, Bereich, Einheit und Name trennen. */
class IngredientParserTest {

	@Test
	void bruchMitEinheitUndName() {
		IngredientParser.ParsedIngredient parsed = IngredientParser.parse("1/2 TL Salz");

		assertThat(parsed.amount()).isEqualByComparingTo(new BigDecimal("0.5"));
		assertThat(parsed.amountMax()).isNull();
		assertThat(parsed.unit()).isEqualTo("TL");
		assertThat(parsed.name()).isEqualTo("Salz");
	}

	@Test
	void bereichMitEinheitUndName() {
		IngredientParser.ParsedIngredient parsed = IngredientParser.parse("2-3 Stk Zwiebel");

		assertThat(parsed.amount()).isEqualByComparingTo(new BigDecimal("2"));
		assertThat(parsed.amountMax()).isEqualByComparingTo(new BigDecimal("3"));
		assertThat(parsed.unit()).isEqualTo("Stk");
		assertThat(parsed.name()).isEqualTo("Zwiebel");
	}

	@Test
	void ohneMengeNurNameNachGeschmack() {
		IngredientParser.ParsedIngredient parsed = IngredientParser.parse("Salz");

		assertThat(parsed.amount()).isNull();
		assertThat(parsed.amountMax()).isNull();
		assertThat(parsed.unit()).isNull();
		assertThat(parsed.name()).isEqualTo("Salz");
	}

	@Test
	void mengeOhneLeerzeichenZurEinheit() {
		IngredientParser.ParsedIngredient parsed = IngredientParser.parse("200g Mehl");

		assertThat(parsed.amount()).isEqualByComparingTo(new BigDecimal("200"));
		assertThat(parsed.unit()).isEqualTo("g");
		assertThat(parsed.name()).isEqualTo("Mehl");
	}

	@Test
	void unbekanntesWortNachZahlGehoertZumNamen() {
		IngredientParser.ParsedIngredient parsed = IngredientParser.parse("2 Eier");

		assertThat(parsed.amount()).isEqualByComparingTo(new BigDecimal("2"));
		assertThat(parsed.unit()).isNull();
		assertThat(parsed.name()).isEqualTo("Eier");
	}

	@Test
	void gemischteZahlUndDezimalkomma() {
		assertThat(IngredientParser.parse("1 1/2 EL Öl").amount()).isEqualByComparingTo(new BigDecimal("1.5"));
		assertThat(IngredientParser.parse("0,75 l Milch").amount()).isEqualByComparingTo(new BigDecimal("0.75"));
		assertThat(IngredientParser.parse("½ Tasse Zucker").amount()).isEqualByComparingTo(new BigDecimal("0.5"));
	}
}
