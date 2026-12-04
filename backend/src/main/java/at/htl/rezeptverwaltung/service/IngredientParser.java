package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.web.Dto.IngredientDto;

import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Zerlegt eine Zutatenzeile („1 1/2 EL Zucker“, „½ cup flour“, „Salz“) in Menge, Einheit und Name. */
public final class IngredientParser {
    private IngredientParser() {}

    private static final Pattern AMOUNT = Pattern.compile("^\\s*(\\d+\\s+\\d+/\\d+|\\d+/\\d+|\\d+(?:[.,]\\d+)?)(?:\\s*[-–]\\s*\\d+(?:[.,]\\d+)?)?\\s*(.*)$");
    private static final Set<String> UNITS = Set.of("g", "kg", "mg", "dag", "ml", "l", "dl", "cl", "el", "tl", "prise", "prisen", "stk", "stk.", "stück",
            "bund", "dose", "dosen", "pkg", "pkg.", "päckchen", "packung", "tasse", "tassen", "becher", "zehe", "zehen", "scheibe", "scheiben",
            "cup", "cups", "tbsp", "tsp", "oz", "lb", "lbs", "pinch", "clove", "cloves", "slice", "slices", "can", "cans", "pkt", "msp", "msp.", "zweig", "zweige");

    static String normalizeFractions(String s) {
        return s.replace("½", " 1/2").replace("¼", " 1/4").replace("¾", " 3/4").replace("⅓", " 1/3").replace("⅔", " 2/3")
                .replace("⅛", " 1/8").replace(" ", " ");
    }

    static double toNumber(String a) {
        a = a.trim();
        if (a.contains("/")) {
            String[] sp = a.split("\\s+");
            double whole = sp.length == 2 ? Double.parseDouble(sp[0]) : 0;
            String[] f = sp[sp.length - 1].split("/");
            return whole + Double.parseDouble(f[0]) / Double.parseDouble(f[1]);
        }
        return Double.parseDouble(a.replace(',', '.'));
    }

    public static IngredientDto parse(String line) {
        String s = normalizeFractions(line == null ? "" : line).trim().replaceAll("\\s+", " ");
        Matcher m = AMOUNT.matcher(s);
        if (!m.matches()) return new IngredientDto(s, null, null);
        Double amount;
        try { amount = Math.round(toNumber(m.group(1)) * 100) / 100.0; } catch (Exception e) { return new IngredientDto(s, null, null); }
        String rest = m.group(2).trim();
        String unit = null;
        int sp = rest.indexOf(' ');
        String first = sp < 0 ? rest : rest.substring(0, sp);
        if (UNITS.contains(first.toLowerCase().replaceAll("[.,]$", "")) || UNITS.contains(first.toLowerCase())) {
            unit = first.replaceAll("[.,]$", "");
            rest = sp < 0 ? "" : rest.substring(sp + 1).trim();
        }
        if (rest.toLowerCase().startsWith("of ")) rest = rest.substring(3).trim();
        if (rest.isEmpty()) rest = unit != null ? unit : s;
        return new IngredientDto(rest, amount, unit);
    }
}
