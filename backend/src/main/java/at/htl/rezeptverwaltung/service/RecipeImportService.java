package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.web.Dto.*;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/** Wandelt Rezepte in das Austauschformat um und legt Austausch-Rezepte in einem Mandanten an. */
@Service
public class RecipeImportService {
    private final RecipeRepository recipes;
    private final CategoryRepository categories;

    public RecipeImportService(RecipeRepository recipes, CategoryRepository categories) { this.recipes = recipes; this.categories = categories; }

    public static ExportRecipe toExport(Recipe r) {
        return new ExportRecipe(r.title, r.description, r.categories.stream().map(c -> c.name).toList(), r.prepMinutes, r.servings,
                r.language, new ArrayList<>(r.images), r.ingredients.stream().map(i -> new IngredientDto(i.name, i.amount, i.unit)).toList(),
                new ArrayList<>(r.steps), new ArrayList<>(r.tags));
    }

    /** Schlagwörter bereinigen: trimmen, max. 40 Zeichen, ohne Duplikate, höchstens 15. */
    public static List<String> cleanTags(List<String> in) {
        if (in == null) return new ArrayList<>();
        LinkedHashSet<String> out = new LinkedHashSet<>();
        for (String t : in) {
            if (t == null) continue;
            String raw = t.trim().replaceFirst("^#", "").trim();
            if (raw.isEmpty()) continue;
            final String s = raw.length() > 40 ? raw.substring(0, 40) : raw;
            if (out.stream().noneMatch(x -> x.equalsIgnoreCase(s))) out.add(s);
            if (out.size() >= 15) break;
        }
        return new ArrayList<>(out);
    }

    public static boolean valid(ExportRecipe e) {
        return e != null && e.title() != null && !e.title().isBlank() && e.ingredients() != null && !e.ingredients().isEmpty()
                && e.steps() != null && !e.steps().isEmpty() && e.prepMinutes() >= 1
                && e.ingredients().stream().noneMatch(i -> i.name() == null || i.name().isBlank());
    }

    /** Legt das Rezept als neues, eigenes Rezept von {@code owner} im Mandanten {@code t} an. */
    public Recipe create(ExportRecipe e, Tenant t, AppUser owner) {
        Recipe r = new Recipe();
        r.tenant = t; r.owner = owner;
        r.teamEditable = t.defaultShare && (owner == null || owner.defaultShare);
        r.title = e.title().trim();
        r.description = e.description();
        r.prepMinutes = e.prepMinutes();
        r.servings = e.servings() < 1 ? 4 : e.servings();
        r.language = e.language();
        if (e.images() != null) r.images.addAll(e.images());
        r.tags.addAll(cleanTags(e.tags()));
        if (e.categories() != null)
            for (String name : e.categories()) {
                if (name == null || name.isBlank()) continue;
                r.categories.add(categories.findByTenantIdAndNameIgnoreCase(t.id, name.trim()).orElseGet(() -> {
                    Category c = new Category(); c.tenant = t; c.name = name.trim(); return categories.save(c);
                }));
            }
        for (IngredientDto i : e.ingredients()) r.ingredients.add(new Ingredient(i.name().trim(), i.amount(), i.unit()));
        for (String s : e.steps()) r.steps.add(s.trim());
        return recipes.save(r);
    }
}
