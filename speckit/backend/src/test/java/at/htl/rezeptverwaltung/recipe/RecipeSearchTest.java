package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.TestSupport;
import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.Role;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Suche, Filter, Sortierung und Mehrfachlöschen (US3, FR-020–FR-022, FR-015, research.md R-07).
 * Jeder Test nutzt einen eigenen Mandanten, daher beeinflussen sich die Tests nicht.
 */
class RecipeSearchTest extends TestSupport {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private long category(AppUser admin, String name) throws Exception {
		MvcResult result = mvc.perform(post("/api/categories")
						.header(HttpHeaders.AUTHORIZATION, bearer(admin))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of("name", name))))
				.andExpect(status().isCreated())
				.andReturn();
		return JSON.readTree(result.getResponse().getContentAsString()).path("id").asLong();
	}

	private long recipe(AppUser user, String title, String description, int minutes, String ingredient,
						String step, List<Long> categoryIds) throws Exception {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("title", title);
		body.put("description", description);
		body.put("prepMinutes", minutes);
		body.put("servings", 4);
		body.put("language", "de");
		body.put("categoryIds", categoryIds);
		body.put("ingredients", List.of(Map.of("name", ingredient)));
		body.put("steps", List.of(step));
		body.put("version", 0);
		MvcResult result = mvc.perform(post("/api/recipes")
						.header(HttpHeaders.AUTHORIZATION, bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(body)))
				.andExpect(status().isCreated())
				.andReturn();
		return JSON.readTree(result.getResponse().getContentAsString()).path("id").asLong();
	}

	private JsonNode search(AppUser user, String query, List<Long> categoryIds, Integer maxMinutes, String sort)
			throws Exception {
		var request = get("/api/recipes").header(HttpHeaders.AUTHORIZATION, bearer(user));
		if (query != null) {
			request.param("q", query);
		}
		if (categoryIds != null && !categoryIds.isEmpty()) {
			request.param("categoryId", categoryIds.stream().map(String::valueOf).toArray(String[]::new));
		}
		if (maxMinutes != null) {
			request.param("maxMinutes", String.valueOf(maxMinutes));
		}
		if (sort != null) {
			request.param("sort", sort);
		}
		MvcResult result = mvc.perform(request).andExpect(status().isOk()).andReturn();
		return JSON.readTree(result.getResponse().getContentAsString());
	}

	private static List<String> titles(JsonNode list) {
		List<String> titles = new ArrayList<>();
		for (JsonNode node : list) {
			titles.add(node.path("title").asText());
		}
		return titles;
	}

	private static List<String> sorted(List<String> values) {
		List<String> copy = new ArrayList<>(values);
		Collections.sort(copy);
		return copy;
	}

	@Test
	void teilwortUndGrossKleinschreibungInTitelBeschreibungZutatUndSchritt() throws Exception {
		Tenant tenant = createTenant("Suche-Felder");
		AppUser user = createUser(tenant, Role.USER);
		recipe(user, "Pesto Genovese", null, 15, "Basilikum", "Mixen", List.of());
		recipe(user, "Kartoffelauflauf", "Mit Kräutern", 60, "Kartoffel", "Das Basilikum hacken", List.of());
		recipe(user, "Basilikumsuppe", null, 25, "Brühe", "Kochen", List.of());
		recipe(user, "Schnitzel", "Klassisch", 30, "Schweinsschnitzel", "Braten", List.of());

		assertThat(titles(search(user, "BASIL", null, null, null)))
				.containsExactlyInAnyOrder("Pesto Genovese", "Kartoffelauflauf", "Basilikumsuppe");
		assertThat(titles(search(user, "klassisch", null, null, null))).containsExactly("Schnitzel");
		assertThat(titles(search(user, "schweins", null, null, null))).containsExactly("Schnitzel");
		assertThat(titles(search(user, "kräuter", null, null, null))).containsExactly("Kartoffelauflauf");
	}

	@Test
	void keineTrefferLiefertLeereListeUndPlatzhalterSindWoertlich() throws Exception {
		Tenant tenant = createTenant("Suche-Leer");
		AppUser user = createUser(tenant, Role.USER);
		recipe(user, "Gulasch", "Deftig", 120, "Rindfleisch", "Schmoren", List.of());

		assertThat(titles(search(user, "gibtsnicht", null, null, null))).isEmpty();
		// % und _ sind in der Suche Text, keine Platzhalter
		assertThat(titles(search(user, "%", null, null, null))).isEmpty();
		assertThat(titles(search(user, "_", null, null, null))).isEmpty();
	}

	@Test
	void kategorienWerdenUndVerknuepft() throws Exception {
		Tenant tenant = createTenant("Suche-Kategorie");
		AppUser admin = createUser(tenant, Role.TENANT_ADMIN);
		AppUser user = createUser(tenant, Role.USER);
		long veg = category(admin, "Vegetarisch");
		long quick = category(admin, "Schnell");
		recipe(user, "Gemüsepfanne", null, 20, "Paprika", "Braten", List.of(veg, quick));
		recipe(user, "Linsensuppe", null, 90, "Linsen", "Kochen", List.of(veg));
		recipe(user, "Schnelle Pizza", null, 15, "Mehl", "Backen", List.of(quick));

		assertThat(titles(search(user, null, List.of(veg), null, null)))
				.containsExactlyInAnyOrder("Gemüsepfanne", "Linsensuppe");
		// UND: Rezept muss alle gewählten Kategorien haben; ohne Doppelzählung
		assertThat(titles(search(user, null, List.of(veg, quick), null, null)))
				.containsExactly("Gemüsepfanne");
	}

	@Test
	void kategorieDauerUndSucheWerdenUndVerknuepft() throws Exception {
		Tenant tenant = createTenant("Suche-Kombi");
		AppUser admin = createUser(tenant, Role.TENANT_ADMIN);
		AppUser user = createUser(tenant, Role.USER);
		long veg = category(admin, "Vegetarisch");
		recipe(user, "Tomatensalat", null, 20, "Tomate", "Schneiden", List.of(veg));
		recipe(user, "Tomatensauce", null, 45, "Tomate", "Köcheln", List.of(veg));
		recipe(user, "Tomatensuppe", null, 20, "Tomate", "Pürieren", List.of());
		recipe(user, "Pasta", null, 10, "Nudeln", "Kochen", List.of(veg));

		// Suchbegriff + Kategorie + maximale Dauer: nur Tomatensalat erfüllt alle drei Bedingungen
		assertThat(titles(search(user, "tomate", List.of(veg), 30, null)))
				.containsExactly("Tomatensalat");
		// ohne Kategorie: Tomatensalat und Tomatensuppe, Tomatensauce ist zu lang
		assertThat(titles(search(user, "tomate", null, 30, null)))
				.containsExactlyInAnyOrder("Tomatensalat", "Tomatensuppe");
	}

	@Test
	void sortierungNachTitelNeuestenUndZeit() throws Exception {
		Tenant tenant = createTenant("Suche-Sort");
		AppUser user = createUser(tenant, Role.USER);
		recipe(user, "Birne", null, 30, "Birne", "Schälen", List.of());
		recipe(user, "Apfel", null, 10, "Apfel", "Schneiden", List.of());
		recipe(user, "Chili", null, 20, "Bohnen", "Kochen", List.of());

		assertThat(titles(search(user, null, null, null, "title"))).containsExactly("Apfel", "Birne", "Chili");
		assertThat(titles(search(user, null, null, null, "newest"))).containsExactly("Chili", "Apfel", "Birne");
		assertThat(titles(search(user, null, null, null, "time"))).containsExactly("Apfel", "Chili", "Birne");
	}

	@Test
	void ergebnisseBleibenImMandantenUndUnbekannteSortierungIst400() throws Exception {
		Tenant mine = createTenant("Suche-Mandant");
		Tenant foreign = createTenant("Suche-Fremd");
		AppUser user = createUser(mine, Role.USER);
		AppUser stranger = createUser(foreign, Role.USER);
		recipe(user, "Eigenes Lieblingsrezept", null, 10, "Salz", "Würzen", List.of());
		recipe(stranger, "Fremdes Lieblingsrezept", null, 10, "Salz", "Würzen", List.of());

		assertThat(titles(search(user, "lieblings", null, null, null)))
				.containsExactly("Eigenes Lieblingsrezept");

		mvc.perform(get("/api/recipes").param("sort", "zufall").header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.sort").exists());
	}

	@Test
	void mehrfachloeschenLoeschtErlaubteUndMeldetUebersprungene() throws Exception {
		Tenant tenant = createTenant("Bulk");
		Tenant foreign = createTenant("Bulk-Fremd");
		AppUser creator = createUser(tenant, Role.USER);
		AppUser other = createUser(tenant, Role.USER);
		AppUser stranger = createUser(foreign, Role.USER);
		long own = recipe(creator, "Eigenes", null, 10, "Mehl", "Rühren", List.of());
		recipe(creator, "Eigenes Zwei", null, 10, "Mehl", "Rühren", List.of());
		long fremdesMitglied = recipe(other, "Fremd im Mandanten", null, 10, "Mehl", "Rühren", List.of());
		long fremderMandant = recipe(stranger, "Anderer Mandant", null, 10, "Mehl", "Rühren", List.of());
		long unbekannt = 999_999_999L;

		MvcResult result = mvc.perform(post("/api/recipes/bulk-delete")
						.header(HttpHeaders.AUTHORIZATION, bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of("ids",
								List.of(own, fremdesMitglied, fremderMandant, unbekannt)))))
				.andExpect(status().isOk())
				.andReturn();

		JsonNode body = JSON.readTree(result.getResponse().getContentAsString());
		assertThat(longs(body.path("deleted"))).containsExactly(own);
		assertThat(longs(body.path("skipped")))
				.containsExactlyInAnyOrder(fremdesMitglied, fremderMandant, unbekannt);

		// Das fremde Rezept im eigenen Mandanten bleibt bestehen, das eigene ist weg
		assertThat(titles(search(creator, null, null, null, null)))
				.containsExactlyInAnyOrder("Eigenes Zwei", "Fremd im Mandanten");
	}

	@Test
	void mandantenadministratorLoeschtAuchFremdeRezepteImMandanten() throws Exception {
		Tenant tenant = createTenant("Bulk-TA");
		AppUser creator = createUser(tenant, Role.USER);
		AppUser admin = createUser(tenant, Role.TENANT_ADMIN);
		long id = recipe(creator, "Vom Benutzer", null, 10, "Mehl", "Rühren", List.of());

		mvc.perform(post("/api/recipes/bulk-delete")
						.header(HttpHeaders.AUTHORIZATION, bearer(admin))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of("ids", List.of(id)))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.deleted[0]").value(id))
				.andExpect(jsonPath("$.skipped.length()").value(0));
	}

	@Test
	void leereAuswahlIstFehler() throws Exception {
		Tenant tenant = createTenant("Bulk-Leer");
		AppUser user = createUser(tenant, Role.USER);

		mvc.perform(post("/api/recipes/bulk-delete")
						.header(HttpHeaders.AUTHORIZATION, bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"ids\": []}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.ids").exists());
	}

	private static List<Long> longs(JsonNode array) {
		List<Long> result = new ArrayList<>();
		for (JsonNode node : array) {
			result.add(node.asLong());
		}
		return result;
	}
}
