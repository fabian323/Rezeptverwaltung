package at.htl.rezeptverwaltung.shopping;

import at.htl.rezeptverwaltung.shopping.ShoppingAggregator.Entry;
import at.htl.rezeptverwaltung.shopping.ShoppingAggregator.Item;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Zusammenfassung von Zutaten (research.md R-09): gleiche Schlüssel addieren, Einheiten getrennt, ohne Menge einmal. */
class ShoppingAggregatorTest {

	private static Entry entry(String name, String amount, String unit) {
		return new Entry(name, amount == null ? null : new BigDecimal(amount), null, unit);
	}

	@Test
	void gleicheZutatMitGleicherEinheitWirdAddiert() {
		List<Item> items = ShoppingAggregator.aggregate(List.of(
				entry("Mehl", "200", "g"),
				entry("Mehl", "200", "g")));

		assertThat(items).hasSize(1);
		assertThat(items.get(0).amount()).isEqualByComparingTo("400");
		assertThat(items.get(0).unit()).isEqualTo("g");
	}

	@Test
	void verschiedeneEinheitenBleibenGetrennt() {
		List<Item> items = ShoppingAggregator.aggregate(List.of(
				entry("Mehl", "200", "g"),
				entry("Mehl", "2", "EL")));

		assertThat(items).hasSize(2);
		assertThat(items).extracting(Item::unit).containsExactlyInAnyOrder("g", "EL");
	}

	@Test
	void schluesselIgnoriertGrossKleinschreibungUndLeerzeichen() {
		List<Item> items = ShoppingAggregator.aggregate(List.of(
				entry("  Mehl ", "100", "g"),
				entry("MEHL", "50", "g")));

		assertThat(items).hasSize(1);
		assertThat(items.get(0).amount()).isEqualByComparingTo("150");
	}

	@Test
	void mengenloseZutatWirdEinmalGefuehrt() {
		List<Item> items = ShoppingAggregator.aggregate(List.of(
				entry("Salz", null, null),
				entry("Salz", null, null),
				entry("Salz", null, null)));

		assertThat(items).hasSize(1);
		assertThat(items.get(0).amount()).isNull();
		assertThat(items.get(0).name()).isEqualTo("Salz");
	}

	@Test
	void bereicheWerdenAnBeidenGrenzenAddiert() {
		List<Item> items = ShoppingAggregator.aggregate(List.of(
				new Entry("Zwiebel", new BigDecimal("2"), new BigDecimal("3"), "Stk"),
				new Entry("Zwiebel", new BigDecimal("1"), null, "Stk")));

		assertThat(items).hasSize(1);
		assertThat(items.get(0).amount()).isEqualByComparingTo("3");
		assertThat(items.get(0).amountMax()).isEqualByComparingTo("4");
	}

	@Test
	void ergebnisIstNachBezeichnungSortiert() {
		List<Item> items = ShoppingAggregator.aggregate(List.of(
				entry("Zucker", "10", "g"),
				entry("Butter", "20", "g")));

		assertThat(items).extracting(Item::name).containsExactly("Butter", "Zucker");
	}

	@Test
	void leereEingabeLiefertLeeresErgebnis() {
		assertThat(ShoppingAggregator.aggregate(List.of())).isEmpty();
	}
}
