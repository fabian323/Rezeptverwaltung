package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.model.Tenant;

/** Lizenzpakete: Benutzerplätze, Rezeptspeicher, Bildspeicher. */
public final class PlanCatalog {
    private PlanCatalog() {}
    public static void apply(Tenant t, String plan) {
        t.plan = switch (plan == null ? "FREE" : plan) {
            case "GASTRO_STARTER" -> { t.maxUsers = 15; t.maxRecipes = 300; t.maxStorageMb = 250; yield "GASTRO_STARTER"; }
            case "GASTRO_PRO" -> { t.maxUsers = 50; t.maxRecipes = 1000; t.maxStorageMb = 500; yield "GASTRO_PRO"; }
            default -> { t.maxUsers = 10; t.maxRecipes = 100; t.maxStorageMb = 100; yield "FREE"; }
        };
    }
}
