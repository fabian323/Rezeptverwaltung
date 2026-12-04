package at.htl.rezeptverwaltung.web;

import at.htl.rezeptverwaltung.model.*;
import at.htl.rezeptverwaltung.repo.*;
import at.htl.rezeptverwaltung.security.Current;
import at.htl.rezeptverwaltung.service.*;
import at.htl.rezeptverwaltung.web.Dto.*;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/api/recipes")
public class RecipeController {
    public static final String SCHEMA = "gourmetdesk.recipe";

    private final RecipeRepository recipes;
    private final CategoryRepository categories;
    private final AppUserRepository users;
    private final PdfService pdf;
    private final OcrService ocr;
    private final ShoppingService shopping;
    private final AuditService audit;
    private final RecipeRatingRepository ratings;
    private final RecipeNoteRepository notes;
    private final UrlRecipeImporter urlImporter;
    private final tools.jackson.databind.json.JsonMapper json = tools.jackson.databind.json.JsonMapper.builder().build();

    public RecipeController(RecipeRepository recipes, CategoryRepository categories, AppUserRepository users,
                            PdfService pdf, OcrService ocr, ShoppingService shopping, AuditService audit,
                            RecipeRatingRepository ratings, RecipeNoteRepository notes, UrlRecipeImporter urlImporter) {
        this.recipes = recipes; this.categories = categories; this.users = users; this.pdf = pdf; this.ocr = ocr; this.shopping = shopping; this.audit = audit;
        this.ratings = ratings; this.notes = notes; this.urlImporter = urlImporter;
    }

    /** Rezept von einer Webseite (schema.org/Recipe) als Entwurf übernehmen; es wird nichts gespeichert. */
    @PostMapping("/import-url")
    public RecipeRequest importUrl(@Valid @RequestBody UrlRequest q) {
        requireImportExport();
        return urlImporter.fetch(q.url().trim());
    }

    private void dropRatingsAndNotes(Long recipeId) { ratings.deleteByRecipeId(recipeId); notes.deleteByRecipeId(recipeId); }

    private Tenant tenant() {
        Tenant t = Current.user().tenant;
        if (t == null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administratoren ohne Mandant haben keine Rezepte");
        return t;
    }

    /** Mandantentrennung: Rezepte werden immer nur innerhalb des eigenen Mandanten gefunden. */
    private Recipe get(Long id) {
        return recipes.findByIdAndTenantId(id, tenant().id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rezept nicht gefunden"));
    }

    /** Gäste/Aushilfen (Benutzer ohne Bearbeitungsrecht) dürfen bei aktiver Gästebeschränkung nur ansehen, rechnen und kochen. */
    private boolean restricted() {
        AppUser me = Current.user();
        return me.role == Role.USER && !me.canEdit && tenant().guestRestriction;
    }

    private void requireCreate() {
        if (restricted()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Ihr Zugang ist auf Ansehen und Kochen beschränkt");
    }

    /** F-11: Mandantenadministratoren bearbeiten alle Rezepte, Mitglieder eigene sowie freigegebene (bei kollaborativem Bearbeiten). */
    private boolean canEdit(Recipe r) {
        AppUser me = Current.user();
        if (me.role == Role.TENANT_ADMIN) return true;
        if (restricted()) return false;
        if (r.owner != null && r.owner.id.equals(me.id)) return true;
        return tenant().collaborativeEditing && r.teamEditable;
    }

    /** Löschen: Mandantenadmin immer, sonst nur eigene Rezepte und nur ohne Löschschutz. */
    private boolean canDelete(Recipe r) {
        AppUser me = Current.user();
        if (me.role == Role.TENANT_ADMIN) return true;
        if (restricted() || tenant().deleteProtection) return false;
        return r.owner != null && r.owner.id.equals(me.id);
    }

    private void requireEdit(Recipe r) {
        if (!canEdit(r)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Sie dürfen dieses Rezept nicht bearbeiten");
    }

    private void requireDelete(Recipe r) {
        if (!canDelete(r)) throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                tenant().deleteProtection ? "Löschschutz aktiv: nur Mandantenadministratoren dürfen Rezepte löschen" : "Sie dürfen dieses Rezept nicht löschen");
    }

    private void log(String action) {
        if (tenant().versioning) audit.log(tenant(), Current.user(), action);
    }

    private RecipeDto dto(Recipe r, boolean allImages) {
        return dto(r, allImages, ratings.findByRecipeIdIn(List.of(r.id)), true);
    }

    private RecipeDto dto(Recipe r, boolean allImages, List<RecipeRating> rs, boolean withNote) {
        List<String> imgs = r.images.isEmpty() ? List.of() : (allImages ? new ArrayList<>(r.images) : List.of(r.images.get(0)));
        Long me = Current.user().id;
        var mine = rs.stream().filter(x -> x.recipeId.equals(r.id)).toList();
        double avg = mine.isEmpty() ? 0 : Math.round(mine.stream().mapToInt(x -> x.stars).average().orElse(0) * 10) / 10.0;
        int my = mine.stream().filter(x -> x.userId.equals(me)).mapToInt(x -> x.stars).findFirst().orElse(0);
        String note = withNote ? notes.findByRecipeIdAndUserId(r.id, me).map(n -> n.text).orElse("") : null;
        return new RecipeDto(r.id, r.title, r.description, r.categories.stream().map(c -> c.id).toList(),
                r.categories.stream().map(c -> c.name).toList(), r.prepMinutes, r.servings, r.language, imgs,
                r.ingredients.stream().map(i -> new IngredientDto(i.name, i.amount, i.unit)).toList(), new ArrayList<>(r.steps),
                r.owner == null ? null : (r.owner.name != null ? r.owner.name : r.owner.email),
                r.owner == null ? null : r.owner.id, r.owner == null ? null : r.owner.roleTitle,
                r.teamEditable, r.createdAt, r.updatedAt, r.tenant.name, canEdit(r), canDelete(r),
                new ArrayList<>(r.tags), avg, mine.size(), my, note);
    }

    public static final int MAX_IMAGES = 8;

    private void apply(Recipe r, RecipeRequest q) {
        if (q.images() != null && q.images().stream().filter(s -> s != null && !s.isBlank()).count() > MAX_IMAGES)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Höchstens " + MAX_IMAGES + " Bilder pro Rezept");
        r.tags.clear();
        r.tags.addAll(RecipeImportService.cleanTags(q.tags()));
        r.title = q.title().trim();
        r.description = q.description();
        r.prepMinutes = q.prepMinutes();
        r.servings = q.servings();
        r.language = q.language();
        r.updatedAt = java.time.LocalDateTime.now();
        if (q.teamEditable() != null) r.teamEditable = q.teamEditable();
        r.categories.clear();
        if (q.categoryIds() != null)
            for (Long cid : q.categoryIds())
                categories.findById(cid).filter(c -> c.tenant.id.equals(tenant().id)).ifPresent(r.categories::add);
        r.images.clear();
        if (q.images() != null) q.images().stream().filter(s -> s != null && !s.isBlank()).forEach(r.images::add);
        r.ingredients.clear();
        for (IngredientDto i : q.ingredients()) r.ingredients.add(new Ingredient(i.name().trim(), i.amount(), i.unit()));
        r.steps.clear();
        for (String s : q.steps()) r.steps.add(s.trim());
    }

    /** F-30/F-31: Volltextsuche (Titel, Beschreibung, Zutaten, Schritte) UND-verknüpft mit Kategorie- und Dauerfilter. */
    @GetMapping
    @Transactional(readOnly = true)
    public List<RecipeDto> list(@RequestParam(required = false) String q, @RequestParam(required = false) Long categoryId,
                                @RequestParam(required = false) Integer maxMinutes, @RequestParam(required = false) String tag,
                                @RequestParam(required = false) Integer minRating) {
        String needle = q == null ? "" : q.trim().toLowerCase();
        List<Recipe> all = recipes.findByTenantIdOrderByTitle(tenant().id);
        List<RecipeRating> rs = all.isEmpty() ? List.of() : ratings.findByRecipeIdIn(all.stream().map(r -> r.id).toList());
        return all.stream()
                .filter(r -> categoryId == null || r.categories.stream().anyMatch(c -> c.id.equals(categoryId)))
                .filter(r -> maxMinutes == null || r.prepMinutes <= maxMinutes)
                .filter(r -> tag == null || tag.isBlank() || r.tags.stream().anyMatch(t -> t.equalsIgnoreCase(tag.trim())))
                .filter(r -> needle.isEmpty() || r.title.toLowerCase().contains(needle)
                        || (r.description != null && r.description.toLowerCase().contains(needle))
                        || r.tags.stream().anyMatch(t -> t.toLowerCase().contains(needle))
                        || r.ingredients.stream().anyMatch(i -> i.name != null && i.name.toLowerCase().contains(needle))
                        || r.steps.stream().anyMatch(s -> s.toLowerCase().contains(needle)))
                .map(r -> dto(r, false, rs, false))
                .filter(d -> minRating == null || d.avgRating() >= minRating)
                .toList();
    }

    /** Eigene Bewertung (1–5 Sterne; 0 entfernt sie). Bewertungen sind für den ganzen Mandanten sichtbar (Durchschnitt). */
    @PutMapping("/{id}/rating")
    @Transactional
    public RecipeDto rate(@PathVariable Long id, @RequestBody RatingRequest q) {
        Recipe r = get(id);
        if (q.stars() < 0 || q.stars() > 5) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bewertung muss 0–5 Sterne sein");
        Long me = Current.user().id;
        var cur = ratings.findByRecipeIdAndUserId(r.id, me);
        if (q.stars() == 0) cur.ifPresent(ratings::delete);
        else {
            RecipeRating x = cur.orElseGet(() -> { RecipeRating n = new RecipeRating(); n.recipeId = r.id; n.userId = me; return n; });
            x.stars = q.stars(); ratings.save(x);
        }
        ratings.flush();
        return dto(r, false);
    }

    /** Private Notiz des angemeldeten Benutzers zu einem Rezept. */
    @PutMapping("/{id}/note")
    @Transactional
    public Map<String, String> note(@PathVariable Long id, @RequestBody NoteRequest q) {
        Recipe r = get(id);
        Long me = Current.user().id;
        String text = q.text() == null ? "" : q.text().strip();
        if (text.length() > 2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Notiz ist zu lang (max. 2000 Zeichen)");
        var cur = notes.findByRecipeIdAndUserId(r.id, me);
        if (text.isEmpty()) cur.ifPresent(notes::delete);
        else {
            RecipeNote n = cur.orElseGet(() -> { RecipeNote x = new RecipeNote(); x.recipeId = r.id; x.userId = me; return x; });
            n.text = text; notes.save(n);
        }
        return Map.of("text", text);
    }

    /** Alle im Mandanten verwendeten Schlagwörter (für Filter und Vorschläge). */
    @GetMapping("/tags")
    @Transactional(readOnly = true)
    public List<String> allTags() {
        return recipes.findByTenantIdOrderByTitle(tenant().id).stream().flatMap(r -> r.tags.stream())
                .collect(java.util.stream.Collectors.toMap(String::toLowerCase, t -> t, (a, b) -> a, TreeMap::new)).values().stream().toList();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public RecipeDto one(@PathVariable Long id) { return dto(get(id), true); }

    @PostMapping
    @Transactional
    public RecipeDto create(@Valid @RequestBody RecipeRequest q) {
        requireCreate();
        if (recipes.countByTenantId(tenant().id) >= tenant().maxRecipes)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Rezeptspeicher des Lizenzpakets voll (" + tenant().maxRecipes + " Rezepte)");
        Recipe r = new Recipe();
        r.tenant = tenant();
        r.owner = users.findById(Current.user().id).orElse(null);
        r.teamEditable = tenant().defaultShare && (r.owner == null || r.owner.defaultShare);
        apply(r, q);
        recipes.save(r);
        log("Rezept angelegt: " + r.title);
        return dto(r, true);
    }

    @PutMapping("/{id}")
    @Transactional
    public RecipeDto update(@PathVariable Long id, @Valid @RequestBody RecipeRequest q) {
        Recipe r = get(id);
        requireEdit(r);
        apply(r, q);
        recipes.save(r);
        log("Rezeptur aktualisiert: " + r.title);
        return dto(r, true);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void delete(@PathVariable Long id) {
        Recipe r = get(id);
        requireDelete(r);
        dropRatingsAndNotes(r.id);
        recipes.delete(r);
        log("Rezept gelöscht: " + r.title);
    }

    @PostMapping("/bulk-delete")
    @Transactional
    public Map<String, Integer> bulkDelete(@RequestBody IdList l) {
        int n = 0;
        for (Long id : l.ids()) {
            Recipe r = recipes.findByIdAndTenantId(id, tenant().id).orElse(null);
            if (r != null && canDelete(r)) { log("Rezept gelöscht: " + r.title); dropRatingsAndNotes(r.id); recipes.delete(r); n++; }
        }
        return Map.of("deleted", n, "requested", l.ids().size());
    }

    private List<Recipe> many(List<Long> ids) {
        List<Recipe> out = new ArrayList<>();
        for (Long id : ids) recipes.findByIdAndTenantId(id, tenant().id).ifPresent(out::add);
        return out;
    }

    /** F-51: PDF-Export; die Einkaufsliste wird standardmäßig mitgedruckt (abschaltbar über includeShopping=false). */
    @PostMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> pdf(@RequestBody PdfRequest r) {
        List<Recipe> rs = many(r.ids());
        if (rs.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kein Rezept ausgewählt");
        boolean withList = r.includeShopping() == null || r.includeShopping();
        byte[] data;
        try {
            ExportFile ef = new ExportFile(SCHEMA, 1, rs.stream().map(RecipeImportService::toExport).toList());
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
            try (java.util.zip.GZIPOutputStream gz = new java.util.zip.GZIPOutputStream(bo)) { gz.write(json.writeValueAsBytes(ef)); }
            data = pdf.render(rs, withList ? shopping.aggregate(rs) : null, !"en".equals(Current.user().language), Base64.getEncoder().encodeToString(bo.toByteArray()));
        } catch (java.io.IOException e) { throw new IllegalStateException(e); }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"rezepte.pdf\"")
                .contentType(MediaType.APPLICATION_PDF).body(data);
    }

    private void requireImportExport() {
        requireCreate();
        if (!tenant().allowImportExport && Current.user().role == Role.USER)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Import/Export ist für diesen Mandanten deaktiviert");
    }

    /** F-50: JSON-Export im standardisierten Recipe Schema. */
    @PostMapping("/export")
    @Transactional(readOnly = true)
    public ExportFile export(@RequestBody IdList l) {
        requireImportExport();
        return new ExportFile(SCHEMA, 1, many(l.ids()).stream().map(RecipeImportService::toExport).toList());
    }

    /** F-50: JSON-Import: jedes Rezept wird validiert, gültige werden übernommen, Fehler gemeldet. */
    @PostMapping("/import")
    @Transactional
    public Map<String, Object> importJson(@RequestBody ExportFile file) {
        requireImportExport();
        return doImport(file);
    }

    private Map<String, Object> doImport(ExportFile file) {
        if (file.recipes() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ungültiges Format: Feld 'recipes' fehlt");
        int ok = 0, idx = 0;
        List<String> errors = new ArrayList<>();
        for (ExportRecipe e : file.recipes()) {
            idx++;
            String label = e.title() == null || e.title().isBlank() ? "#" + idx : e.title();
            if (e.title() == null || e.title().isBlank() || e.ingredients() == null || e.ingredients().isEmpty()
                    || e.steps() == null || e.steps().isEmpty() || e.prepMinutes() < 1
                    || e.ingredients().stream().anyMatch(i -> i.name() == null || i.name().isBlank())) {
                errors.add(label + ": Pflichtfelder fehlen (Titel, Zutaten, Schritte, Dauer)");
                continue;
            }
            Recipe r = new Recipe();
            r.tenant = tenant();
            r.owner = users.findById(Current.user().id).orElse(null);
            r.title = e.title().trim();
            r.description = e.description();
            r.prepMinutes = e.prepMinutes();
            r.servings = e.servings() < 1 ? 4 : e.servings();
            r.language = e.language();
            if (e.images() != null) r.images.addAll(e.images());
            r.tags.addAll(RecipeImportService.cleanTags(e.tags()));
            if (e.categories() != null)
                for (String name : e.categories()) {
                    if (name == null || name.isBlank()) continue;
                    Long tid = tenant().id;
                    r.categories.add(categories.findByTenantIdAndNameIgnoreCase(tid, name.trim()).orElseGet(() -> {
                        Category c = new Category(); c.tenant = tenant(); c.name = name.trim(); return categories.save(c);
                    }));
                }
            for (IngredientDto i : e.ingredients()) r.ingredients.add(new Ingredient(i.name().trim(), i.amount(), i.unit()));
            r.steps.addAll(e.steps());
            recipes.save(r);
            ok++;
        }
        log(ok + " Rezepte importiert");
        return Map.of("imported", ok, "errors", errors);
    }

    /** F-21: OCR + KI liefert einen editierbaren Entwurf, es wird nichts gespeichert. */
    @PostMapping(value = "/ocr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public RecipeRequest ocr(@RequestParam("file") MultipartFile file) throws Exception {
        requireCreate();
        if (!tenant().allowOcr && Current.user().role == Role.USER)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "OCR/KI-Import ist für diesen Mandanten deaktiviert");
        if (file.getSize() > 10L * 1024 * 1024)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Das Bild ist größer als 10 MB");
        String type = file.getContentType();
        if (type == null || !List.of("image/jpeg", "image/png", "image/webp").contains(type))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nur Bilder (JPEG, PNG, WebP) werden unterstützt");
        return ocr.extract(file.getBytes(), type);
    }

    /** PDF-Import: PDFs aus diesem Programm enthalten die Rezeptdaten und werden verlustfrei übernommen; andere PDFs werden per KI zu einem Entwurf. */
    @PostMapping(value = "/import-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public Map<String, Object> importPdf(@RequestParam("file") MultipartFile file) throws Exception {
        requireImportExport();
        if (file.getSize() > 25L * 1024 * 1024) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Die PDF-Datei ist größer als 25 MB");
        com.lowagie.text.pdf.PdfReader reader;
        try { reader = new com.lowagie.text.pdf.PdfReader(file.getBytes()); }
        catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Keine gültige PDF-Datei"); }
        try {
            String emb = reader.getInfo().get(PdfService.EMBED_KEY);
            if (emb != null && !emb.isBlank()) {
                try (java.util.zip.GZIPInputStream gz = new java.util.zip.GZIPInputStream(new java.io.ByteArrayInputStream(Base64.getDecoder().decode(emb)))) {
                    ExportFile ef = json.readValue(gz.readAllBytes(), ExportFile.class);
                    Map<String, Object> res = new LinkedHashMap<>(doImport(ef));
                    res.put("draft", null);
                    return res;
                } catch (ResponseStatusException e) { throw e; }
                catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Die eingebetteten Rezeptdaten sind beschädigt"); }
            }
            if (!ocr.available() || (!tenant().allowOcr && Current.user().role == Role.USER))
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "Dieses PDF enthält keine Rezeptdaten aus GourmetDesk. Für fremde PDFs wird die KI-Texterkennung benötigt (ANTHROPIC_API_KEY, Import durch OCR erlaubt).");
            var ex = new com.lowagie.text.pdf.parser.PdfTextExtractor(reader);
            StringBuilder sb = new StringBuilder();
            for (int p = 1; p <= Math.min(reader.getNumberOfPages(), 10); p++) sb.append(ex.getTextFromPage(p)).append('\n');
            if (sb.toString().isBlank())
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Im PDF wurde kein Text gefunden (gescanntes PDF? Bitte als Foto über OCR importieren).");
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("imported", 0); res.put("errors", List.of()); res.put("draft", ocr.extractFromText(sb.substring(0, Math.min(sb.length(), 30000))));
            return res;
        } finally { reader.close(); }
    }
}
