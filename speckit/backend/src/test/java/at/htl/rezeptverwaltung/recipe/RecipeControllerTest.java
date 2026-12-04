package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.TestSupport;
import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.Role;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Rezept-CRUD (US2, FR-010–FR-014, FR-017): Pflichtfelder, Berechtigungen, Versionsprüfung, Löschen. */
class RecipeControllerTest extends TestSupport {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private long createRecipe(AppUser creator, String title) throws Exception {
		MvcResult result = mvc.perform(post("/api/recipes")
						.header("Authorization", bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(TestRecipes.recipeBody(title, 0))))
				.andExpect(status().isCreated())
				.andReturn();
		return JSON.readTree(result.getResponse().getContentAsString()).path("id").asLong();
	}

	@Test
	void fehlendePflichtfelderLiefern400MitFeldern() throws Exception {
		Tenant tenant = createTenant("Pflicht");
		AppUser user = createUser(tenant, Role.USER);

		mvc.perform(post("/api/recipes")
						.header("Authorization", bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content("{}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.status").value(400))
				.andExpect(jsonPath("$.fields.title").exists())
				.andExpect(jsonPath("$.fields.prepMinutes").exists())
				.andExpect(jsonPath("$.fields.servings").exists())
				.andExpect(jsonPath("$.fields.ingredients").exists())
				.andExpect(jsonPath("$.fields.steps").exists());
	}

	@Test
	void mindestensEineZutatUndEinSchrittSindPflicht() throws Exception {
		Tenant tenant = createTenant("Minimum");
		AppUser user = createUser(tenant, Role.USER);
		Map<String, Object> body = Map.of(
				"title", "Leer", "prepMinutes", 5, "servings", 1,
				"ingredients", List.of(), "steps", List.of("Nur ein Schritt"), "version", 0);

		mvc.perform(post("/api/recipes")
						.header("Authorization", bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(body)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.ingredients").exists());
	}

	@Test
	void anlegenUndLesenZeigtAlleAngaben() throws Exception {
		Tenant tenant = createTenant("Anlegen");
		AppUser user = createUser(tenant, Role.USER);

		long id = createRecipe(user, "Spinatlasagne");

		mvc.perform(get("/api/recipes/" + id).header("Authorization", bearer(user)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(id))
				.andExpect(jsonPath("$.title").value("Spinatlasagne"))
				.andExpect(jsonPath("$.prepMinutes").value(30))
				.andExpect(jsonPath("$.servings").value(4))
				.andExpect(jsonPath("$.ingredients.length()").value(2))
				.andExpect(jsonPath("$.ingredients[0].name").value("Mehl"))
				.andExpect(jsonPath("$.ingredients[0].amount").value(200))
				.andExpect(jsonPath("$.ingredients[0].unit").value("g"))
				.andExpect(jsonPath("$.ingredients[1].amount").doesNotExist())
				.andExpect(jsonPath("$.steps[1]").value("Backen"))
				.andExpect(jsonPath("$.creator.id").value(user.getId()))
				.andExpect(jsonPath("$.canEdit").value(true))
				.andExpect(jsonPath("$.version").value(0));
	}

	@Test
	void mitgliedDesselbenMandantenSiehtFremdesRezeptNurLesend() throws Exception {
		Tenant tenant = createTenant("Lesen");
		AppUser creator = createUser(tenant, Role.USER);
		AppUser other = createUser(tenant, Role.USER);
		long id = createRecipe(creator, "Gemeinsam");

		mvc.perform(get("/api/recipes/" + id).header("Authorization", bearer(other)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Gemeinsam"))
				.andExpect(jsonPath("$.canEdit").value(false));

		mvc.perform(get("/api/recipes").header("Authorization", bearer(other)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.title == 'Gemeinsam' && @.canEdit == false)]").isNotEmpty());
	}

	@Test
	void erstellerKannBearbeitenUndVersionSteigt() throws Exception {
		Tenant tenant = createTenant("Bearbeiten");
		AppUser creator = createUser(tenant, Role.USER);
		long id = createRecipe(creator, "Alt");

		mvc.perform(put("/api/recipes/" + id)
						.header("Authorization", bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(TestRecipes.recipeBody("Neu", 0))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Neu"))
				.andExpect(jsonPath("$.version").value(1));
	}

	@Test
	void mandantenadministratorDarfFremdesRezeptBearbeiten() throws Exception {
		Tenant tenant = createTenant("TA-Edit");
		AppUser creator = createUser(tenant, Role.USER);
		AppUser admin = createUser(tenant, Role.TENANT_ADMIN);
		long id = createRecipe(creator, "Vom Benutzer");

		mvc.perform(put("/api/recipes/" + id)
						.header("Authorization", bearer(admin))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(TestRecipes.recipeBody("Von TA geändert", 0))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.title").value("Von TA geändert"));
	}

	@Test
	void benutzerDarfFremdesRezeptNichtBearbeiten() throws Exception {
		Tenant tenant = createTenant("Fremd");
		AppUser creator = createUser(tenant, Role.USER);
		AppUser other = createUser(tenant, Role.USER);
		long id = createRecipe(creator, "Geschützt");

		mvc.perform(put("/api/recipes/" + id)
						.header("Authorization", bearer(other))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(TestRecipes.recipeBody("Gehackt", 0))))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.status").value(403));
	}

	@Test
	void veraltaeVersionLiefert409() throws Exception {
		Tenant tenant = createTenant("Version");
		AppUser creator = createUser(tenant, Role.USER);
		long id = createRecipe(creator, "Konflikt");

		mvc.perform(put("/api/recipes/" + id)
						.header("Authorization", bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(TestRecipes.recipeBody("Erste Änderung", 0))))
				.andExpect(status().isOk());

		mvc.perform(put("/api/recipes/" + id)
						.header("Authorization", bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(TestRecipes.recipeBody("Veraltete Änderung", 0))))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.status").value(409));
	}

	@Test
	void mengeBereichMitMaximumKleinerAlsMinimumIstFehler() throws Exception {
		Tenant tenant = createTenant("Bereich");
		AppUser user = createUser(tenant, Role.USER);
		Map<String, Object> body = Map.of(
				"title", "Bereich", "prepMinutes", 5, "servings", 2,
				"ingredients", List.of(Map.of("name", "Zwiebel", "amount", 3, "amountMax", 2, "unit", "Stk")),
				"steps", List.of("Schneiden"), "version", 0);

		mvc.perform(post("/api/recipes")
						.header("Authorization", bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(body)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields['ingredients[0].amountMax']").exists());
	}

	@Test
	void fremderBenutzerKannNichtLoeschenErstellerSchon() throws Exception {
		Tenant tenant = createTenant("Loeschen");
		AppUser creator = createUser(tenant, Role.USER);
		AppUser other = createUser(tenant, Role.USER);
		long id = createRecipe(creator, "Wird gelöscht");

		mvc.perform(delete("/api/recipes/" + id).header("Authorization", bearer(other)))
				.andExpect(status().isForbidden());

		mvc.perform(delete("/api/recipes/" + id).header("Authorization", bearer(creator)))
				.andExpect(status().isNoContent());

		mvc.perform(get("/api/recipes/" + id).header("Authorization", bearer(creator)))
				.andExpect(status().isNotFound());
	}

	@Test
	void mandantenadministratorDarfRezeptLoeschen() throws Exception {
		Tenant tenant = createTenant("Loeschen-TA");
		AppUser creator = createUser(tenant, Role.USER);
		AppUser admin = createUser(tenant, Role.TENANT_ADMIN);
		long id = createRecipe(creator, "Durch TA gelöscht");

		mvc.perform(delete("/api/recipes/" + id).header("Authorization", bearer(admin)))
				.andExpect(status().isNoContent());
	}

	@Test
	void systemAdministratorOhneMandantHatKeinenZugriffAufRezepte() throws Exception {
		AppUser admin = users.findByEmail("admin@rezept.local").orElseThrow();

		mvc.perform(get("/api/recipes").header("Authorization", bearer(admin)))
				.andExpect(status().isForbidden());
	}
}
