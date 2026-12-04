package at.htl.rezeptverwaltung;

import at.htl.rezeptverwaltung.recipe.TestRecipes;
import at.htl.rezeptverwaltung.recipe.TestImages;
import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.Role;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Constitution II / SC-001: Mandant B versucht auf jeden mandantenbezogenen Endpunkt mit IDs von Mandant A
 * zuzugreifen (Lesen, Ändern, Löschen). Erwartet: 404 (kein Hinweis auf Existenz).
 * Wird pro User Story um neue Endpunkte ergänzt (US1 Benutzer, US5 Einkaufsliste, ...).
 */
class TenantIsolationTest extends TestSupport {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	/** Daten von Mandant A, die Mandant B nicht sehen oder ändern darf. */
	private record OwnerData(AppUser creator, long recipeId, long imageId, long categoryId) {
	}

	private OwnerData createOwnerData(Tenant tenantA) throws Exception {
		AppUser creator = createUser(tenantA, Role.USER);
		AppUser admin = createUser(tenantA, Role.TENANT_ADMIN);

		MvcResult category = mvc.perform(post("/api/categories")
						.header(HttpHeaders.AUTHORIZATION, bearer(admin))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of("name", "Geheim-" + creator.getId()))))
				.andExpect(status().isCreated())
				.andReturn();
		long categoryId = node(category).path("id").asLong();

		Map<String, Object> body = TestRecipes.recipeBody("Geheimrezept", 0);
		Map<String, Object> withCategory = new java.util.HashMap<>(body);
		withCategory.put("categoryIds", List.of(categoryId));
		MvcResult recipe = mvc.perform(post("/api/recipes")
						.header(HttpHeaders.AUTHORIZATION, bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(withCategory)))
				.andExpect(status().isCreated())
				.andReturn();
		long recipeId = node(recipe).path("id").asLong();

		MvcResult image = mvc.perform(multipart("/api/recipes/" + recipeId + "/images")
						.file(new MockMultipartFile("file", "geheim.jpg", "image/jpeg", TestImages.jpeg(120, 80)))
						.header(HttpHeaders.AUTHORIZATION, bearer(creator)))
				.andExpect(status().isCreated())
				.andReturn();
		long imageId = node(image).path("id").asLong();

		return new OwnerData(creator, recipeId, imageId, categoryId);
	}

	@Test
	void fremderMandantSiehtKeineRezepteUndKeineEinzelnenRezepte() throws Exception {
		Tenant tenantA = createTenant("Iso-A");
		Tenant tenantB = createTenant("Iso-B");
		AppUser intruder = createUser(tenantB, Role.USER);
		OwnerData a = createOwnerData(tenantA);

		mvc.perform(get("/api/recipes").header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.title == 'Geheimrezept')]").isEmpty());
		mvc.perform(get("/api/recipes/" + a.recipeId()).header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
	}

	@Test
	void fremderMandantKannRezeptNichtAendernOderLoeschen() throws Exception {
		Tenant tenantA = createTenant("Iso-Rezept-A");
		Tenant tenantB = createTenant("Iso-Rezept-B");
		AppUser intruder = createUser(tenantB, Role.TENANT_ADMIN);
		OwnerData a = createOwnerData(tenantA);

		mvc.perform(put("/api/recipes/" + a.recipeId())
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(TestRecipes.recipeBody("Manipuliert", 0))))
				.andExpect(status().isNotFound());
		mvc.perform(delete("/api/recipes/" + a.recipeId()).header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
	}

	@Test
	void fremderMandantKannBildNichtLesenHochladenOderLoeschen() throws Exception {
		Tenant tenantA = createTenant("Iso-Bild-A");
		Tenant tenantB = createTenant("Iso-Bild-B");
		AppUser intruder = createUser(tenantB, Role.TENANT_ADMIN);
		OwnerData a = createOwnerData(tenantA);

		mvc.perform(get("/api/images/" + a.imageId() + "?size=thumb")
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
		mvc.perform(get("/api/images/" + a.imageId() + "?size=full")
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
		mvc.perform(multipart("/api/recipes/" + a.recipeId() + "/images")
						.file(new MockMultipartFile("file", "fremd.jpg", "image/jpeg", TestImages.jpeg(50, 50)))
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
		mvc.perform(put("/api/recipes/" + a.recipeId() + "/images/order")
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of("imageIds", List.of(a.imageId())))))
				.andExpect(status().isNotFound());
		mvc.perform(delete("/api/recipes/" + a.recipeId() + "/images/" + a.imageId())
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
	}

	@Test
	void fremderMandantSiehtUndAendertKeineKategorien() throws Exception {
		Tenant tenantA = createTenant("Iso-Kat-A");
		Tenant tenantB = createTenant("Iso-Kat-B");
		AppUser intruder = createUser(tenantB, Role.TENANT_ADMIN);
		OwnerData a = createOwnerData(tenantA);

		mvc.perform(get("/api/categories").header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + a.categoryId() + ")]").isEmpty());
		mvc.perform(put("/api/categories/" + a.categoryId())
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of("name", "Umbenannt"))))
				.andExpect(status().isNotFound());
		mvc.perform(delete("/api/categories/" + a.categoryId()).header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
	}

	@Test
	void fremdeKategorieIstBeimRezeptAnlegenUngueltig() throws Exception {
		Tenant tenantA = createTenant("Iso-Zuord-A");
		Tenant tenantB = createTenant("Iso-Zuord-B");
		AppUser intruder = createUser(tenantB, Role.USER);
		OwnerData a = createOwnerData(tenantA);

		Map<String, Object> body = new java.util.HashMap<>(TestRecipes.recipeBody("Fremde Kategorie", 0));
		body.put("categoryIds", List.of(a.categoryId()));
		mvc.perform(post("/api/recipes")
						.header(HttpHeaders.AUTHORIZATION, bearer(intruder))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(body)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.categoryIds").exists());
	}

	private JsonNode node(MvcResult result) throws Exception {
		return JSON.readTree(result.getResponse().getContentAsString());
	}
}
