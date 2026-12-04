package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.web.Dto.IngredientDto;
import at.htl.rezeptverwaltung.web.Dto.RecipeRequest;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

class UrlImportTest {
    @Test
    void parsesIngredientLines() {
        IngredientDto a = IngredientParser.parse("200 g Mehl");
        assertEquals(200.0, a.amount()); assertEquals("g", a.unit()); assertEquals("Mehl", a.name());
        IngredientDto b = IngredientParser.parse("1 1/2 EL Zucker");
        assertEquals(1.5, b.amount()); assertEquals("EL", b.unit()); assertEquals("Zucker", b.name());
        IngredientDto c = IngredientParser.parse("½ cup flour");
        assertEquals(0.5, c.amount()); assertEquals("cup", c.unit());
        IngredientDto d = IngredientParser.parse("Salz");
        assertNull(d.amount()); assertEquals("Salz", d.name());
        IngredientDto e = IngredientParser.parse("2-3 Eier");
        assertEquals(2.0, e.amount()); assertEquals("Eier", e.name());
        assertEquals(2.5, IngredientParser.parse("2,5 kg Kartoffeln").amount());
    }

    @Test
    void blocksInternalAddresses() {
        for (String u : new String[]{"http://localhost/x", "http://127.0.0.1/", "http://10.1.2.3/", "http://192.168.0.5/", "http://169.254.169.254/",
                "http://[::1]/", "http://100.64.0.1/", "ftp://example.com/", "file:///etc/passwd"})
            assertThrows(ResponseStatusException.class, () -> UrlRecipeImporter.checkUrl(u), u);
    }

    @Test
    void readsJsonLdRecipeFromGraph() throws Exception {
        String html = "<html><head><script type=\"application/ld+json\">{\"@context\":\"https://schema.org\",\"@graph\":[{\"@type\":\"WebSite\"},"
                + "{\"@type\":[\"Recipe\"],\"name\":\"Pasta &amp; Pesto\",\"recipeYield\":\"4 Portionen\",\"totalTime\":\"PT1H15M\","
                + "\"keywords\":\"schnell, vegetarisch\",\"recipeIngredient\":[\"400 g Pasta\",\"2 EL Pesto\"],"
                + "\"recipeInstructions\":[{\"@type\":\"HowToStep\",\"text\":\"Kochen\"},{\"@type\":\"HowToSection\",\"itemListElement\":[{\"@type\":\"HowToStep\",\"text\":\"Mischen\"}]}]}]}"
                + "</script></head></html>";
        UrlRecipeImporter imp = new UrlRecipeImporter(new OcrService("", "m"));
        JsonNode rec = imp.findRecipe(html);
        assertNotNull(rec);
        RecipeRequest r = imp.fromJsonLd(rec, "https://example.org/rezept");
        assertEquals("Pasta & Pesto", r.title());
        assertEquals(75, r.prepMinutes());
        assertEquals(4, r.servings());
        assertEquals(2, r.ingredients().size());
        assertEquals(java.util.List.of("Kochen", "Mischen"), r.steps());
        assertTrue(r.tags().contains("schnell"));
        assertTrue(r.description().contains("Quelle: https://example.org/rezept"));
    }
}
