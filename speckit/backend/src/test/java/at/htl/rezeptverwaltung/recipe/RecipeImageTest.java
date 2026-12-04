package at.htl.rezeptverwaltung.recipe;

import at.htl.rezeptverwaltung.TestSupport;
import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.Role;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.json.JsonMapper;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Bilder je Rezept (US2, research.md R-11): Formate, Größen, Vorschaubild, Mandantentrennung. */
class RecipeImageTest extends TestSupport {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private long createRecipe(AppUser creator) throws Exception {
		Map<String, Object> body = TestRecipes.recipeBody("Bildrezept", 0);
		MvcResult result = mvc.perform(post("/api/recipes")
						.header(HttpHeaders.AUTHORIZATION, bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(body)))
				.andExpect(status().isCreated())
				.andReturn();
		return JSON.readTree(result.getResponse().getContentAsString()).path("id").asLong();
	}

	private MvcResult upload(AppUser user, long recipeId, String name, String type, byte[] content) throws Exception {
		return mvc.perform(multipart("/api/recipes/" + recipeId + "/images")
						.file(new MockMultipartFile("file", name, type, content))
						.header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andReturn();
	}

	@Test
	void jpegUploadWirdAngenommenUndInRezeptEingetragen() throws Exception {
		Tenant tenant = createTenant("Bild-JPEG");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);

		MvcResult result = upload(user, recipeId, "essen.jpg", "image/jpeg", TestImages.jpeg(800, 600));

		assertThat(result.getResponse().getStatus()).isEqualTo(201);
		assertThat(JSON.readTree(result.getResponse().getContentAsString()).path("position").asInt()).isZero();
		mvc.perform(get("/api/recipes/" + recipeId).header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andExpect(jsonPath("$.images.length()").value(1));
	}

	@Test
	void pngUploadWirdAngenommen() throws Exception {
		Tenant tenant = createTenant("Bild-PNG");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);

		MvcResult result = upload(user, recipeId, "essen.png", "image/png", TestImages.png(300, 200));

		assertThat(result.getResponse().getStatus()).isEqualTo(201);
	}

	@Test
	void vorschaubildHatHoechstens400PixelUndWirdAlsJpegGeliefert() throws Exception {
		Tenant tenant = createTenant("Bild-Thumb");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);
		long imageId = JSON.readTree(upload(user, recipeId, "gross.jpg", "image/jpeg",
				TestImages.jpeg(1200, 600)).getResponse().getContentAsString()).path("id").asLong();

		MvcResult thumb = mvc.perform(get("/api/images/" + imageId + "?size=thumb")
						.header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.CACHE_CONTROL, org.hamcrest.Matchers.containsString("max-age=604800")))
				.andExpect(header().string(HttpHeaders.CACHE_CONTROL, org.hamcrest.Matchers.containsString("private")))
				.andReturn();

		assertThat(thumb.getResponse().getContentType()).startsWith("image/jpeg");
		BufferedImage image = ImageIO.read(new ByteArrayInputStream(thumb.getResponse().getContentAsByteArray()));
		assertThat(image).isNotNull();
		assertThat(Math.max(image.getWidth(), image.getHeight())).isLessThanOrEqualTo(400);
		assertThat(image.getWidth()).isEqualTo(400);
	}

	@Test
	void originalWirdUnveraendertGeliefert() throws Exception {
		Tenant tenant = createTenant("Bild-Full");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);
		byte[] original = TestImages.png(320, 240);
		long imageId = JSON.readTree(upload(user, recipeId, "original.png", "image/png", original)
				.getResponse().getContentAsString()).path("id").asLong();

		MvcResult full = mvc.perform(get("/api/images/" + imageId + "?size=full")
						.header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andExpect(status().isOk())
				.andReturn();

		assertThat(full.getResponse().getContentType()).startsWith("image/png");
		assertThat(full.getResponse().getContentAsByteArray()).isEqualTo(original);
	}

	@Test
	void zuGrosseDateiLiefert413() throws Exception {
		Tenant tenant = createTenant("Bild-Gross");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);

		MvcResult result = upload(user, recipeId, "riesig.jpg", "image/jpeg", TestImages.oversizedJpeg(11));

		assertThat(result.getResponse().getStatus()).isEqualTo(413);
	}

	@Test
	void bildMitMehrAls40MegapixelnWirdVorDemDekodierenMit400Abgelehnt() throws Exception {
		Tenant tenant = createTenant("Bild-Pixel");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);

		// 8000 x 6000 = 48 Megapixel; die Datei selbst ist winzig, der Speicher beim Dekodieren nicht
		MvcResult result = upload(user, recipeId, "riesig.png", "image/png", TestImages.pngHeader(8000, 6000));

		assertThat(result.getResponse().getStatus()).isEqualTo(400);
		assertThat(JSON.readTree(result.getResponse().getContentAsString()).path("message").asText()).contains("40");
	}

	@Test
	void bildMitGenau40MegapixelnWirdNichtAbgelehnt() throws Exception {
		Tenant tenant = createTenant("Bild-Pixel-Grenze");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);

		// 8000 x 5000 = 40 Megapixel: genau die Grenze ist noch erlaubt (Dekodierung scheitert hier an
		// den fehlenden Bilddaten, nicht an der Größe, daher wird 415 erwartet, nicht 400)
		MvcResult result = upload(user, recipeId, "grenze.png", "image/png", TestImages.pngHeader(8000, 5000));

		assertThat(result.getResponse().getStatus()).isEqualTo(415);
	}

	@Test
	void webpLiefert415() throws Exception {
		Tenant tenant = createTenant("Bild-WebP");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);

		MvcResult result = upload(user, recipeId, "essen.webp", "image/webp", TestImages.webp());

		assertThat(result.getResponse().getStatus()).isEqualTo(415);
	}

	@Test
	void pdfAlsBildLiefert415() throws Exception {
		Tenant tenant = createTenant("Bild-PDF");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);

		MvcResult result = upload(user, recipeId, "rezept.pdf", "application/pdf", TestImages.pdf());

		assertThat(result.getResponse().getStatus()).isEqualTo(415);
	}

	@Test
	void fremderMandantBekommtBildUndUploadNur404() throws Exception {
		Tenant owner = createTenant("Bild-Owner");
		AppUser creator = createUser(owner, Role.USER);
		Tenant stranger = createTenant("Bild-Fremd");
		AppUser intruder = createUser(stranger, Role.TENANT_ADMIN);
		long recipeId = createRecipe(creator);
		long imageId = JSON.readTree(upload(creator, recipeId, "eigen.jpg", "image/jpeg", TestImages.jpeg(200, 200))
				.getResponse().getContentAsString()).path("id").asLong();

		mvc.perform(get("/api/images/" + imageId + "?size=thumb").header(HttpHeaders.AUTHORIZATION, bearer(intruder)))
				.andExpect(status().isNotFound());
		assertThat(upload(intruder, recipeId, "fremd.jpg", "image/jpeg", TestImages.jpeg(200, 200))
				.getResponse().getStatus()).isEqualTo(404);
	}

	@Test
	void neuntesBildLiefert400() throws Exception {
		Tenant tenant = createTenant("Bild-Limit");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);
		byte[] image = TestImages.jpeg(64, 64);

		for (int i = 0; i < 8; i++) {
			assertThat(upload(user, recipeId, "bild" + i + ".jpg", "image/jpeg", image).getResponse().getStatus())
					.isEqualTo(201);
		}
		MvcResult ninth = upload(user, recipeId, "bild8.jpg", "image/jpeg", image);

		assertThat(ninth.getResponse().getStatus()).isEqualTo(400);
		assertThat(List.of(JSON.readTree(ninth.getResponse().getContentAsString()).path("status").asInt()))
				.containsExactly(400);
	}

	@Test
	void reihenfolgeUndLoeschenAktualisierenDiePositionen() throws Exception {
		Tenant tenant = createTenant("Bild-Reihe");
		AppUser user = createUser(tenant, Role.USER);
		long recipeId = createRecipe(user);
		long first = JSON.readTree(upload(user, recipeId, "a.jpg", "image/jpeg", TestImages.jpeg(50, 50))
				.getResponse().getContentAsString()).path("id").asLong();
		long second = JSON.readTree(upload(user, recipeId, "b.jpg", "image/jpeg", TestImages.jpeg(50, 50))
				.getResponse().getContentAsString()).path("id").asLong();

		mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
						.put("/api/recipes/" + recipeId + "/images/order")
						.header(HttpHeaders.AUTHORIZATION, bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of("imageIds", List.of(second, first)))))
				.andExpect(status().isOk());

		mvc.perform(get("/api/recipes/" + recipeId).header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andExpect(jsonPath("$.images[0].id").value(second))
				.andExpect(jsonPath("$.images[0].position").value(0))
				.andExpect(jsonPath("$.images[1].id").value(first));

		mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
						.delete("/api/recipes/" + recipeId + "/images/" + second)
						.header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andExpect(status().isNoContent());

		mvc.perform(get("/api/recipes/" + recipeId).header(HttpHeaders.AUTHORIZATION, bearer(user)))
				.andExpect(jsonPath("$.images.length()").value(1))
				.andExpect(jsonPath("$.images[0].id").value(first))
				.andExpect(jsonPath("$.images[0].position").value(0));
	}
}
