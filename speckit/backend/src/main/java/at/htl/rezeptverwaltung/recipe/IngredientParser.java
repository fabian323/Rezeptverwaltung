package at.htl.rezeptverwaltung.recipe;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Zerlegt eine Zutatenzeile in Menge, Bereichsende, Einheit und Bezeichnung (research.md R-08):
 * „1/2 TL Salz“, „2-3 Stk Zwiebel“, „200g Mehl“, „Salz“. Unbekannte Wörter nach der Zahl bleiben Teil
 * der Bezeichnung („2 Eier“ → Name „Eier“). Brüche und Dezimalkommas werden unterstützt.
 */
public final class IngredientParser {

	/** Ergebnis der Zerlegung; amount und amountMax sind null, wenn keine Menge erkannt wurde. */
	public record ParsedIngredient(BigDecimal amount, BigDecimal amountMax, String unit, String name) {
	}

	private static final String NUMBER =
			"(?:\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔])";

	private static final Pattern LINE = Pattern.compile(
			"^\\s*(?<a1>" + NUMBER + ")(?:\\s*[-–]\\s*(?<a2>" + NUMBER + "))?\\s*(?<unit>\\p{L}[\\p{L}.]*)?");

	private static final Pattern MIXED = Pattern.compile("^(\\d+)\\s+(\\d+)/(\\d+)$");
	private static final Pattern FRACTION = Pattern.compile("^(\\d+)/(\\d+)$");

	/** Bekannte Einheiten: Schlüssel in Kleinbuchstaben, Wert die kanonische Schreibweise. */
	private static final Map<String, String> UNITS = Map.ofEntries(
			Map.entry("g", "g"), Map.entry("kg", "kg"), Map.entry("mg", "mg"),
			Map.entry("ml", "ml"), Map.entry("cl", "cl"), Map.entry("dl", "dl"), Map.entry("l", "l"),
			Map.entry("el", "EL"), Map.entry("tl", "TL"),
			Map.entry("stk", "Stk"), Map.entry("stück", "Stk"),
			Map.entry("prise", "Prise"), Map.entry("prisen", "Prise"),
			Map.entry("bund", "Bund"), Map.entry("dose", "Dose"), Map.entry("dosen", "Dose"),
			Map.entry("pck", "Pck"), Map.entry("becher", "Becher"), Map.entry("zehe", "Zehe"),
			Map.entry("zehen", "Zehe"), Map.entry("scheibe", "Scheibe"), Map.entry("scheiben", "Scheibe"),
			Map.entry("tasse", "Tasse"), Map.entry("msp", "Msp"));

	private IngredientParser() {
	}

	public static ParsedIngredient parse(String line) {
		String text = line == null ? "" : line.trim();
		Matcher matcher = LINE.matcher(text);
		if (!matcher.find()) {
			return new ParsedIngredient(null, null, null, text);
		}
		try {
			BigDecimal amount = toDecimal(matcher.group("a1"));
			String second = matcher.group("a2");
			BigDecimal amountMax = second == null ? null : toDecimal(second);

			String unitWord = matcher.group("unit");
			String rest = text.substring(matcher.end()).trim();
			String canonical = unitWord == null ? null : UNITS.get(unitWord.toLowerCase(Locale.ROOT));
			if (canonical != null) {
				return new ParsedIngredient(amount, amountMax, canonical, nonEmpty(rest, text));
			}
			// Kein Einheitenwort: alles nach der Menge ist die Bezeichnung
			String name = text.substring(matcher.start("unit") >= 0 && unitWord != null
					? matcher.start("unit") : matcher.end()).trim();
			return new ParsedIngredient(amount, amountMax, null, nonEmpty(name, text));
		} catch (ArithmeticException | NumberFormatException e) {
			return new ParsedIngredient(null, null, null, text);
		}
	}

	private static String nonEmpty(String value, String fallback) {
		return value.isEmpty() ? fallback : value;
	}

	private static BigDecimal toDecimal(String token) {
		String value = switch (token) {
			case "½" -> "1/2";
			case "¼" -> "1/4";
			case "¾" -> "3/4";
			case "⅓" -> "1/3";
			case "⅔" -> "2/3";
			default -> token;
		};
		Matcher mixed = MIXED.matcher(value.replaceAll("\\s+", " ").trim());
		if (mixed.matches()) {
			BigDecimal whole = new BigDecimal(mixed.group(1));
			return whole.add(fraction(mixed.group(2), mixed.group(3)));
		}
		Matcher fraction = FRACTION.matcher(value);
		if (fraction.matches()) {
			return fraction(fraction.group(1), fraction.group(2));
		}
		return new BigDecimal(value.replace(',', '.')).setScale(3, RoundingMode.HALF_UP);
	}

	private static BigDecimal fraction(String numerator, String denominator) {
		return new BigDecimal(numerator).divide(new BigDecimal(denominator), 3, RoundingMode.HALF_UP);
	}
}
