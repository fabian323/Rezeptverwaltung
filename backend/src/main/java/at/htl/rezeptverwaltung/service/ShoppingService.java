package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.web.Dto.ShoppingItem;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class ShoppingService {
    private static class Acc { String name, unit; Double amount; List<String> parts = new ArrayList<>(); LinkedHashSet<String> titles = new LinkedHashSet<>(); }

    /** Fasst gleiche Zutaten (Name + Einheit) mehrerer Rezepte zu einer Einkaufsliste zusammen. */
    public List<ShoppingItem> aggregate(Collection<Recipe> recipes) {
        Map<String, Acc> agg = new LinkedHashMap<>();
        for (Recipe r : recipes) {
            for (Ingredient i : r.ingredients) {
                String unit = i.unit == null ? "" : i.unit.trim();
                String key = i.name.trim().toLowerCase() + "|" + unit.toLowerCase();
                Acc a = agg.computeIfAbsent(key, k -> { Acc n = new Acc(); n.name = i.name.trim(); n.unit = unit; return n; });
                a.amount = a.amount == null ? i.amount : (i.amount == null ? a.amount : a.amount + i.amount);
                a.titles.add(r.title);
                a.parts.add((i.amount == null ? "" : PdfService.fmt(i.amount) + " ") + (unit.isEmpty() ? "" : unit + " ") + "(" + r.title + ")");
            }
        }
        List<ShoppingItem> out = new ArrayList<>();
        for (Acc a : agg.values())
            out.add(new ShoppingItem(null, a.name, a.amount, a.unit, false, a.titles.size() > 1 ? String.join(" + ", a.parts) : null, String.join("|", a.titles)));
        return out;
    }
}
