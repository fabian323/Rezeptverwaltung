package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.web.Dto.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * OCR + KI-Strukturierung (S-3): Ein Bild einer Kochbuchseite wird an ein Vision-Modell (Claude API) geschickt,
 * das Text erkennt und direkt als strukturiertes Rezept (JSON) zurückliefert. Ergebnis ist nur ein Entwurf.
 */
@Service
public class OcrService {
    private final String apiKey;
    private final String model;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build();

    public OcrService(@Value("${ocr.api-key:}") String apiKey, @Value("${ocr.model}") String model) {
        this.apiKey = apiKey; this.model = model;
    }

    public boolean available() { return apiKey != null && !apiKey.isBlank(); }

    /** Strukturiert den Text eines PDFs (ohne eingebettete Rezeptdaten) zu einem Rezept-Entwurf. */
    public RecipeRequest extractFromText(String text) {
        return run(List.<Object>of(Map.of("type", "text", "text", "Dies ist der Text eines Rezepts (aus einem PDF):\n\n" + text + "\n\n" + PROMPT)));
    }

    public RecipeRequest extract(byte[] image, String mediaType) {
        return run(List.<Object>of(
                Map.of("type", "image", "source", Map.of("type", "base64", "media_type", mediaType, "data", Base64.getEncoder().encodeToString(image))),
                Map.of("type", "text", "text", "Lies das Rezept auf dem Bild (OCR). " + PROMPT)));
    }

    private static final String PROMPT = "Gib NUR ein JSON-Objekt zurück, ohne Erklärung, mit den Feldern: "
            + "title (string), description (string), prepMinutes (integer, Gesamtdauer in Minuten, geschätzt falls nicht angegeben), "
            + "servings (integer), language (\"de\" oder \"en\"), "
            + "ingredients (Array aus {name: string, amount: number oder null, unit: string oder null}), "
            + "steps (Array von Strings, ein Zubereitungsschritt pro Eintrag). Behalte die Sprache des Rezepts bei.";

    private RecipeRequest run(List<Object> content) {
        if (!available())
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "OCR/KI ist nicht konfiguriert (Umgebungsvariable ANTHROPIC_API_KEY setzen und Server neu starten).");
        try {
            Map<String, Object> body = Map.of("model", model, "max_tokens", 4096,
                    "messages", List.of(Map.of("role", "user", "content", content)));
            HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.anthropic.com/v1/messages"))
                    .timeout(Duration.ofSeconds(90))
                    .header("x-api-key", apiKey)
                    .header("anthropic-version", "2023-06-01")
                    .header("content-type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
                    .build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() >= 300)
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Texterkennung fehlgeschlagen (HTTP " + res.statusCode() + "). Bitte erneut versuchen.");
            String text = mapper.readTree(res.body()).path("content").path(0).path("text").asString("");
            int a = text.indexOf('{'), b = text.lastIndexOf('}');
            if (a < 0 || b < a) throw new IllegalStateException("kein JSON");
            JsonNode n = mapper.readTree(text.substring(a, b + 1));
            List<IngredientDto> ing = new ArrayList<>();
            for (JsonNode i : n.path("ingredients"))
                ing.add(new IngredientDto(i.path("name").asString(""),
                        i.path("amount").isNumber() ? i.path("amount").asDouble() : null,
                        i.path("unit").isString() ? i.path("unit").asString() : null));
            List<String> steps = new ArrayList<>();
            for (JsonNode s : n.path("steps")) steps.add(s.asString(""));
            return new RecipeRequest(n.path("title").asString(""), n.path("description").asString(""), null,
                    Math.max(1, n.path("prepMinutes").asInt(30)), Math.max(1, n.path("servings").asInt(4)),
                    n.path("language").asString("de"), null, ing, steps, null, null);
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Der Text konnte nicht erkannt werden. Bitte erneut versuchen.");
        }
    }
}
