package at.htl.rezeptverwaltung.shopping;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Fasst Zutaten zu einer Einkaufsliste zusammen (research.md R-09, FR-031). Zustandslos: keine Speicherung,
 * keine Entity. Schlüssel ist die Bezeichnung (klein, getrimmt) zusammen mit der Einheit (klein, getrimmt);
 * gleiche Schlüssel werden addiert, verschiedene Einheiten bleiben getrennt, Zutaten ohne Menge erscheinen
 * einmal. Bereiche („2–3“) werden an beiden Grenzen addiert. Mengen müssen vorher skaliert sein.
 * <p>
 * Wird von ShoppingService (US5) wiederverwendet.
 */
public final class ShoppingAggregator {

	/** Eine Zutat als Eingabe. Menge optional; amountMax nur bei Bereichen. */
	public record Entry(String name, BigDecimal amount, BigDecimal amountMax, String unit) {
	}

	/** Zusammengefasster Eintrag; amountMax nur, wenn mindestens eine Zutat ein Bereich war. */
	public record Item(String name, BigDecimal amount, BigDecimal amountMax, String unit) {
	}

	private record Key(String name, String unit) {
	}

	private ShoppingAggregator() {
	}

	/** Ergebnis alphabetisch nach Bezeichnung sortiert. */
	public static List<Item> aggregate(List<Entry> entries) {
		Map<Key, Group> groups = new LinkedHashMap<>();
		for (Entry entry : entries) {
			String name = entry.name().trim();
			String unit = blankToNull(entry.unit());
			Key key = new Key(name.toLowerCase(Locale.ROOT),
					unit == null ? "" : unit.toLowerCase(Locale.ROOT));
			groups.computeIfAbsent(key, k -> new Group(name, unit)).add(entry);
		}
		return groups.values().stream()
				.sorted(Comparator.comparing((Group group) -> group.name.toLowerCase(Locale.ROOT)))
				.map(Group::toItem)
				.toList();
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

	/** Sammelt die Zutaten eines Schlüssels. */
	private static final class Group {

		private final String name;
		private final String unit;
		private BigDecimal amount;
		private BigDecimal amountMax;
		private boolean ranged;

		Group(String name, String unit) {
			this.name = name;
			this.unit = unit;
		}

		void add(Entry entry) {
			if (entry.amount() == null && entry.amountMax() == null) {
				return; // mengenlos: der Eintrag existiert, trägt aber nichts bei
			}
			BigDecimal low = entry.amount() != null ? entry.amount() : entry.amountMax();
			BigDecimal high = entry.amountMax() != null ? entry.amountMax() : low;
			amount = amount == null ? low : amount.add(low);
			amountMax = amountMax == null ? high : amountMax.add(high);
			ranged |= entry.amountMax() != null;
		}

		Item toItem() {
			return new Item(name, plain(amount), ranged ? plain(amountMax) : null, unit);
		}
	}
}
