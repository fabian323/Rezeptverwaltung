package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.web.Dto.IngredientDto;
import at.htl.rezeptverwaltung.web.Dto.RecipeRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Rezept von einer Webseite übernehmen: liest schema.org/Recipe (JSON-LD) aus; ohne strukturierte Daten hilft – falls konfiguriert – die KI.
 * Das Ergebnis ist nur ein Entwurf. Abrufe sind gegen SSRF geschützt (keine lokalen/privaten Adressen, max. 3 Weiterleitungen, 2 MB).
 */
@Service
public class UrlRecipeImporter {
    static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final Pattern LD = Pattern.compile("<script[^>]*type\\s*=\\s*[\"']application/ld\\+json[\"'][^>]*>(.*?)</script>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);

    private final OcrService ocr;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).followRedirects(HttpClient.Redirect.NEVER).build();

    public UrlRecipeImporter(OcrService ocr) { this.ocr = ocr; }

    // ---------- Netzwerk ----------

    /** Wirft 400, wenn die URL nicht öffentlich erreichbar sein darf (Loopback, privat, Link-Local, Multicast …). */
    static URI checkUrl(String url) {
        URI u;
        try { u = URI.create(url.trim()); } catch (Exception e) { throw bad("Ungültige Adresse"); }
        String sch = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
        if (!sch.equals("http") && !sch.equals("https") || u.getHost() == null) throw bad("Nur http(s)-Adressen sind erlaubt");
        try {
            for (InetAddress a : InetAddress.getAllByName(u.getHost()))
                if (isInternal(a)) throw bad("Diese Adresse ist nicht erlaubt (lokales oder privates Netzwerk)");
        } catch (ResponseStatusException e) { throw e; }
        catch (Exception e) { throw bad("Die Adresse konnte nicht aufgelöst werden"); }
        return u;
    }

    static boolean isInternal(InetAddress a) {
        if (a.isAnyLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress() || a.isMulticastAddress()) return true;
        byte[] b = a.getAddress();
        if (b.length == 4) return (b[0] & 0xFF) == 100 && (b[1] & 0xC0) == 64 || (b[0] & 0xFF) == 0;   // CGNAT 100.64/10, 0.0.0.0/8
        return b.length == 16 && (b[0] & 0xFE) == 0xFC;                                                  // IPv6 unique local fc00::/7
    }

    private static ResponseStatusException bad(String m) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, m); }

    /** Holt max. 2 MB, folgt höchstens 3 Weiterleitungen und prüft jedes Ziel erneut. */
    byte[] download(String url, String mustContain) throws Exception {
        URI u = checkUrl(url);
        for (int hop = 0; hop <= 3; hop++) {
            HttpRequest req = HttpRequest.newBuilder(u).timeout(Duration.ofSeconds(10))
                    .header("User-Agent", "Mozilla/5.0 (compatible; GourmetDesk recipe import)")
                    .header("Accept", "text/html,application/xhtml+xml,image/*;q=0.8").GET().build();
            HttpResponse<InputStream> res = http.send(req, HttpResponse.BodyHandlers.ofInputStream());
            int sc = res.statusCode();
            if (sc >= 300 && sc < 400) {
                res.body().close();
                String loc = res.headers().firstValue("location").orElse(null);
                if (loc == null) throw bad("Ungültige Weiterleitung");
                u = checkUrl(u.resolve(loc).toString());
                continue;
            }
            try (InputStream in = res.body()) {
                if (sc >= 400) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Die Seite antwortet mit Fehler " + sc);
                String ct = res.headers().firstValue("content-type").orElse("").toLowerCase();
                if (!ct.contains(mustContain)) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Die Adresse liefert keine passende Datei (" + (ct.isEmpty() ? "unbekannt" : ct) + ")");
                byte[] data = in.readNBytes(MAX_BYTES + 1);
                if (data.length > MAX_BYTES) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Die Seite ist größer als 2 MB");
                return data;
            }
        }
        throw bad("Zu viele Weiterleitungen");
    }

    // ---------- Import ----------

    public RecipeRequest fetch(String url) {
        String html;
        try { html = new String(download(url, "html"), StandardCharsets.UTF_8); }
        catch (ResponseStatusException e) { throw e; }
        catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Die Seite konnte nicht geladen werden"); }

        RecipeRequest draft = null;
        JsonNode rec = findRecipe(html);
        if (rec != null) draft = fromJsonLd(rec, url);
        if (draft == null) {
            if (!ocr.available())
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "Auf dieser Seite wurden keine Rezeptdaten gefunden. Mit KI-Schlüssel (ANTHROPIC_API_KEY) könnte der Text trotzdem gelesen werden.");
            String text = decode(html.replaceAll("(?is)<(script|style|noscript|svg|nav|footer|header)[^>]*>.*?</\\1>", " ").replaceAll("<[^>]+>", " ")).replaceAll("\\s+", " ").trim();
            if (text.length() < 80) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Auf der Seite wurde kein Rezepttext gefunden");
            RecipeRequest r = ocr.extractFromText(text.substring(0, Math.min(text.length(), 30000)));
            draft = withDesc(r, addSource(r.description(), url), null);
        }
        return draft;
    }

    private static String addSource(String d, String url) { return (d == null || d.isBlank() ? "" : d.trim() + "\n\n") + "Quelle: " + url; }

    private static RecipeRequest withDesc(RecipeRequest r, String desc, List<String> images) {
        return new RecipeRequest(r.title(), desc, r.categoryIds(), r.prepMinutes(), r.servings(), r.language(), images != null ? images : r.images(),
                r.ingredients(), r.steps(), r.teamEditable(), r.tags());
    }

    /** Sucht in allen JSON-LD-Blöcken (auch @graph und Arrays) den ersten Knoten vom Typ Recipe. */
    JsonNode findRecipe(String html) {
        Matcher m = LD.matcher(html);
        while (m.find()) {
            try {
                JsonNode hit = search(mapper.readTree(m.group(1).trim()));
                if (hit != null) return hit;
            } catch (Exception ignored) { }
        }
        return null;
    }

    private JsonNode search(JsonNode n) {
        if (n == null) return null;
        if (n.isArray()) { for (JsonNode c : n) { JsonNode h = search(c); if (h != null) return h; } return null; }
        if (!n.isObject()) return null;
        JsonNode t = n.path("@type");
        boolean isRecipe = t.isString() ? t.asString("").equalsIgnoreCase("Recipe")
                : t.isArray() && streamOf(t).anyMatch(x -> x.asString("").equalsIgnoreCase("Recipe"));
        if (isRecipe) return n;
        JsonNode g = n.path("@graph");
        return g.isMissingNode() ? null : search(g);
    }

    private static java.util.stream.Stream<JsonNode> streamOf(JsonNode arr) {
        List<JsonNode> l = new ArrayList<>(); for (JsonNode x : arr) l.add(x); return l.stream();
    }

    RecipeRequest fromJsonLd(JsonNode n, String url) {
        String title = decode(text(n.path("name")));
        if (title.isBlank()) return null;
        List<IngredientDto> ing = new ArrayList<>();
        for (JsonNode i : asList(n.path("recipeIngredient"))) {
            String line = decode(text(i)); if (!line.isBlank()) ing.add(IngredientParser.parse(line));
        }
        List<String> steps = new ArrayList<>();
        collectSteps(n.path("recipeInstructions"), steps);
        if (ing.isEmpty() && steps.isEmpty()) return null;
        int minutes = minutes(n.path("totalTime"));
        if (minutes <= 0) minutes = minutes(n.path("prepTime")) + minutes(n.path("cookTime"));
        if (minutes <= 0) minutes = 30;
        List<String> tags = new ArrayList<>();
        for (JsonNode k : asList(n.path("keywords"))) for (String p : text(k).split(",")) if (!p.isBlank()) tags.add(decode(p.trim()));
        for (JsonNode k : asList(n.path("recipeCategory"))) { String c = decode(text(k)); if (!c.isBlank()) tags.add(c); }
        List<String> tagList = RecipeImportService.cleanTags(tags);
        if (tagList.size() > 5) tagList = new ArrayList<>(tagList.subList(0, 5));
        List<String> images = new ArrayList<>();
        String img = imageUrl(n.path("image"));
        if (img != null) {
            try {
                String abs = URI.create(url).resolve(img).toString();
                byte[] data = download(abs, "image/");
                String type = sniff(data);
                if (type != null) images.add("data:" + type + ";base64," + Base64.getEncoder().encodeToString(data));
            } catch (Exception ignored) { /* Bild ist optional */ }
        }
        return new RecipeRequest(title, addSource(decode(text(n.path("description"))), url), null, minutes, servings(n.path("recipeYield")), "de",
                images, ing, steps, null, tagList);
    }

    private static String sniff(byte[] d) {
        if (d.length > 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8) return "image/jpeg";
        if (d.length > 8 && d[0] == (byte) 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') return "image/png";
        if (d.length > 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F' && d[8] == 'W' && d[9] == 'E') return "image/webp";
        return null;
    }

    private static List<JsonNode> asList(JsonNode n) {
        List<JsonNode> out = new ArrayList<>();
        if (n.isArray()) for (JsonNode c : n) out.add(c); else if (!n.isMissingNode() && !n.isNull()) out.add(n);
        return out;
    }

    private static String text(JsonNode n) {
        if (n.isString()) return n.asString("");
        if (n.isNumber()) return n.asString("");
        if (n.isObject()) return n.path("text").isString() ? n.path("text").asString("") : n.path("name").asString("");
        return "";
    }

    private static String imageUrl(JsonNode n) {
        if (n.isString()) return n.asString();
        if (n.isArray() && n.size() > 0) return imageUrl(n.get(0));
        if (n.isObject()) return n.path("url").isString() ? n.path("url").asString() : null;
        return null;
    }

    private void collectSteps(JsonNode n, List<String> out) {
        if (n.isString()) {
            for (String line : decode(n.asString("")).split("\\r?\\n")) if (!line.isBlank()) out.add(line.trim());
        } else if (n.isArray()) {
            for (JsonNode c : n) collectSteps(c, out);
        } else if (n.isObject()) {
            if (n.has("itemListElement")) collectSteps(n.path("itemListElement"), out);
            else { String t = decode(text(n)); if (!t.isBlank()) out.add(t.trim()); }
        }
    }

    static int minutes(JsonNode n) {
        try { return (int) (Duration.parse(text(n).trim().toUpperCase()).toMinutes()); } catch (Exception e) { return 0; }
    }

    static int servings(JsonNode n) {
        for (JsonNode c : asList(n)) {
            Matcher m = Pattern.compile("\\d+").matcher(text(c));
            if (m.find()) { int v = Integer.parseInt(m.group()); if (v >= 1 && v <= 500) return v; }
        }
        return 4;
    }

    /** Entfernt HTML-Tags und löst die häufigsten Entities auf. */
    static String decode(String s) {
        if (s == null) return "";
        String t = s.replaceAll("(?i)<br\\s*/?>", "\n").replaceAll("<[^>]+>", "");
        t = t.replace("&nbsp;", " ").replace("&quot;", "\"").replace("&apos;", "'").replace("&#39;", "'").replace("&lt;", "<").replace("&gt;", ">").replace("&amp;", "&");
        Matcher m = Pattern.compile("&#(x?)([0-9a-fA-F]+);").matcher(t);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            try { m.appendReplacement(sb, Matcher.quoteReplacement(new String(Character.toChars(Integer.parseInt(m.group(2), m.group(1).isEmpty() ? 10 : 16))))); }
            catch (Exception e) { m.appendReplacement(sb, ""); }
        }
        m.appendTail(sb);
        return sb.toString().trim();
    }
}
