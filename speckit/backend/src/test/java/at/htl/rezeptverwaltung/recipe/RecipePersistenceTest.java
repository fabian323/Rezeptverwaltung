package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.RezeptverwaltungApplication;
import at.htl.rezeptverwaltung.security.CurrentUser;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeDetail;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.RecipeInput;
import at.htl.rezeptverwaltung.recipe.RecipeDtos.IngredientDto;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.AppUserRepository;
import at.htl.rezeptverwaltung.user.Role;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * US2 AC3 / SC-005: Rezept mit Bild in einer Datei-Datenbank speichern, Anwendung beenden,
 * neu starten – Rezept und Bilddatei sind unverändert vorhanden.
 */
class RecipePersistenceTest {

	@TempDir
	Path tempDir;

	@Test
	void rezeptMitBildUeberlebtNeustart() throws Exception {
		Path dataDir = tempDir.resolve("data");
		Files.createDirectories(dataDir);
		String dbUrl = "jdbc:h2:file:" + dataDir.toAbsolutePath().toString().replace('\\', '/') + "/rezepte";
		byte[] original = TestImages.jpeg(640, 480);

		long recipeId;
		long tenantId;
		long creatorId;
		try (ConfigurableApplicationContext first = start(dataDir, dbUrl)) {
			AppUser chef = first.getBean(AppUserRepository.class).findByEmail("chef@demo.local").orElseThrow();
			tenantId = chef.getTenantId();
			creatorId = chef.getId();
			CurrentUser actor = new CurrentUser(creatorId, tenantId, Role.TENANT_ADMIN);
			RecipeService service = first.getBean(RecipeService.class);

			RecipeDetail created = service.create(actor, new RecipeInput(
					"Persistenz-Rezept", "Bleibt erhalten", 25, 2, "de", List.of(),
					List.of(new IngredientDto("Mehl", new BigDecimal("200"), null, "g")),
					List.of("Backen"), 0));
			recipeId = created.id();
			service.addImage(actor, recipeId, original);
		}

		try (ConfigurableApplicationContext second = start(dataDir, dbUrl)) {
			CurrentUser actor = new CurrentUser(creatorId, tenantId, Role.TENANT_ADMIN);
			RecipeDetail loaded = second.getBean(RecipeService.class).get(actor, recipeId);

			assertThat(loaded.title()).isEqualTo("Persistenz-Rezept");
			assertThat(loaded.description()).isEqualTo("Bleibt erhalten");
			assertThat(loaded.ingredients()).hasSize(1);
			assertThat(loaded.steps()).containsExactly("Backen");
			assertThat(loaded.images()).hasSize(1);

			String fileRef = second.getBean(JdbcTemplate.class)
					.queryForObject("select file_ref from recipe_image where recipe_id = ?", String.class, recipeId);
			Path stored = dataDir.resolve(fileRef);
			assertThat(stored).exists();
			assertThat(Files.readAllBytes(stored)).isEqualTo(original);
		}
	}

	/**
	 * Kommandozeilen-Argumente haben Vorrang vor application.properties (dort stehen Standardwerte mit
	 * DATA_DIR); echte Properties über SpringApplicationBuilder.properties würden überschrieben.
	 */
	private ConfigurableApplicationContext start(Path dataDir, String dbUrl) {
		return new SpringApplicationBuilder(RezeptverwaltungApplication.class)
				.web(WebApplicationType.SERVLET)
				.run(
						"--spring.datasource.url=" + dbUrl,
						"--app.data-dir=" + dataDir.toAbsolutePath().toString().replace('\\', '/'),
						"--app.jwt.secret=persistenz-test-geheimnis-mindestens-32-zeichen",
						"--server.port=0",
						"--spring.main.banner-mode=off");
	}
}
