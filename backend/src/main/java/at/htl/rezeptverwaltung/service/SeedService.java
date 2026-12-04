package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import org.springframework.stereotype.Service;

import java.util.List;

/** Legt Standard-Kategorien und optional Familien-Klassiker (Starter-Rezepte) für einen Mandanten an. */
@Service
public class SeedService {
    private final CategoryRepository cats;
    private final RecipeRepository recipes;

    public SeedService(CategoryRepository cats, RecipeRepository recipes) { this.cats = cats; this.recipes = recipes; }

    public void categories(Tenant t) {
        for (String n : List.of("Hauptgericht", "Vorspeise", "Dessert", "Backen", "Suppe", "Salat")) category(t, n);
    }

    private Category category(Tenant t, String name) {
        return cats.findByTenantIdAndNameIgnoreCase(t.id, name).orElseGet(() -> {
            Category c = new Category(); c.tenant = t; c.name = name; return cats.save(c);
        });
    }

    public void starterRecipes(Tenant t, AppUser owner) {
        categories(t);
        save(t, owner, "Spaghetti Carbonara", "Der römische Klassiker – ohne Sahne.", category(t, "Hauptgericht"), 25, 4,
                List.of(new Ingredient("Spaghetti", 400d, "g"), new Ingredient("Guanciale oder Pancetta", 150d, "g"),
                        new Ingredient("Eigelb", 4d, "Stk"), new Ingredient("Pecorino", 80d, "g"), new Ingredient("Schwarzer Pfeffer", null, "")),
                List.of("Nudeln in Salzwasser al dente kochen.", "Guanciale knusprig braten.",
                        "Eigelb mit Pecorino und Pfeffer verrühren.", "Nudeln mit Speck und Eiermasse abseits der Hitze vermengen, etwas Nudelwasser zugeben."));
        save(t, owner, "Kürbissuppe", "Cremig, mild-süß und schnell gemacht.", category(t, "Suppe"), 40, 4,
                List.of(new Ingredient("Hokkaido-Kürbis", 800d, "g"), new Ingredient("Zwiebel", 1d, "Stk"),
                        new Ingredient("Gemüsebrühe", 750d, "ml"), new Ingredient("Kokosmilch", 200d, "ml")),
                List.of("Zwiebel und Kürbis würfeln und anrösten.", "Mit Brühe ablöschen und 20 Minuten köcheln.", "Pürieren, Kokosmilch einrühren und abschmecken."));
        save(t, owner, "Kaiserschmarrn", "Fluffig, karamellisiert, mit Zwetschkenröster.", category(t, "Dessert"), 30, 2,
                List.of(new Ingredient("Mehl", 150d, "g"), new Ingredient("Milch", 250d, "ml"), new Ingredient("Eier", 4d, "Stk"),
                        new Ingredient("Zucker", 40d, "g"), new Ingredient("Butter", 30d, "g")),
                List.of("Eigelb mit Milch, Mehl und Zucker verrühren, Eiweiß steif schlagen und unterheben.",
                        "In Butter goldgelb backen, wenden und zerreißen.", "Mit Staubzucker servieren."));
    }

    private void save(Tenant t, AppUser owner, String title, String desc, Category c, int min, int serv, List<Ingredient> ing, List<String> steps) {
        Recipe r = new Recipe();
        r.tenant = t; r.owner = owner; r.title = title; r.description = desc; r.prepMinutes = min; r.servings = serv; r.language = "de";
        r.categories.add(c); r.ingredients.addAll(ing); r.steps.addAll(steps);
        recipes.save(r);
    }
}
