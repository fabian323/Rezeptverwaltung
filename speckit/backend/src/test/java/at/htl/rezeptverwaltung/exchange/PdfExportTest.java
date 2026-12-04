package at.htl.rezeptverwaltung.exchange;

import at.htl.rezeptverwaltung.TestSupport;
import at.htl.rezeptverwaltung.recipe.TestImages;
import at.htl.rezeptverwaltung.tenant.Tenant;
import at.htl.rezeptverwaltung.user.AppUser;
import at.htl.rezeptverwaltung.user.Role;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * PDF-Export (US6, FR-040, research.md R-10): Inhalt, Einkaufsliste mit/ohne, Skalierung, Mandantenbindung.
 * Die Oberflächensprache ist Deutsch (Accept-Language), daher lauten die Überschriften deutsch.
 */
class PdfExportTest extends TestSupport {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	/** Rezept mit Käse 200 g (Skalierung und Einkaufsliste), Öl mit Einheit, Salz ohne Menge. */
	private long createRecipe(AppUser creator, String title) throws Exception {
		Map<String, Object> body = Map.of(
				"title", title,
				"description", "Ein Rezept für den PDF-Test",
				"prepMinutes", 35,
				"servings", 4,
				"language", "de",
				"categoryIds", List.of(),
				"ingredients", List.of(
						Map.of("name", "Käse", "amount", 200, "unit", "g"),
						Map.of("name", "Öl", "amount", 2, "unit", "EL"),
						Map.of("name", "Salz")),
				"steps", List.of("Käse reiben", "Süß abschmecken"),
				"version", 0);
		MvcResult result = mvc.perform(post("/api/recipes")
						.header("Authorization", bearer(creator))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(body)))
				.andExpect(status().isCreated())
				.andReturn();
		return JSON.readTree(result.getResponse().getContentAsString()).path("id").asLong();
	}

	private byte[] exportPdf(AppUser user, List<Long> recipeIds, boolean shoppingList,
							 Map<Long, Integer> servings) throws Exception {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("recipeIds", recipeIds);
		body.put("includeShoppingList", shoppingList);
		if (servings != null) {
			body.put("servings", servings);
		}
		MvcResult result = mvc.perform(post("/api/export/pdf")
						.header("Authorization", bearer(user))
						.header("Accept-Language", "de")
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(body)))
				.andExpect(status().isOk())
				.andExpect(header().string("Content-Type", MediaType.APPLICATION_PDF_VALUE))
				.andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
				.andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("rezepte.pdf")))
				.andReturn();
		return result.getResponse().getContentAsByteArray();
	}

	/** Gesamter Text aller Seiten, Leerraum vereinheitlicht. */
	private static String text(byte[] pdf) throws IOException {
		PdfReader reader = new PdfReader(pdf);
		try {
			PdfTextExtractor extractor = new PdfTextExtractor(reader);
			StringBuilder out = new StringBuilder();
			for (int page = 1; page <= reader.getNumberOfPages(); page++) {
				out.append(extractor.getTextFromPage(page)).append('\n');
			}
			return out.toString().replaceAll("\\s+", " ");
		} finally {
			reader.close();
		}
	}

	private static int pages(byte[] pdf) throws IOException {
		PdfReader reader = new PdfReader(pdf);
		try {
			return reader.getNumberOfPages();
		} finally {
			reader.close();
		}
	}

	@Test
	void einRezeptMitEinkaufslisteLiefertPdfMitInhalt() throws Exception {
		Tenant tenant = createTenant("PdfInhalt");
		AppUser user = createUser(tenant, Role.USER);
		long id = createRecipe(user, "Käsesuppe");

		byte[] pdf = exportPdf(user, List.of(id), true, null);

		assertThat(pages(pdf)).isPositive();
		String text = text(pdf);
		assertThat(text).contains("Käsesuppe", "Käse", "Öl", "Salz", "Süß abschmecken", "Käse reiben");
		assertThat(text).contains("Einkaufsliste");
	}

	@Test
	void ohneEinkaufslisteEnthaeltKeineListe() throws Exception {
		Tenant tenant = createTenant("PdfOhneListe");
		AppUser user = createUser(tenant, Role.USER);
		long id = createRecipe(user, "Ohne Liste");

		byte[] pdf = exportPdf(user, List.of(id), false, null);

		String text = text(pdf);
		assertThat(text).contains("Ohne Liste", "Käse reiben");
		assertThat(text).doesNotContain("Einkaufsliste");
	}

	@Test
	void mehrereRezepteMitSkalierterEinkaufsliste() throws Exception {
		Tenant tenant = createTenant("PdfMehrere");
		AppUser user = createUser(tenant, Role.USER);
		long first = createRecipe(user, "Erstes Rezept");
		long second = createRecipe(user, "Zweites Rezept");

		// Zweites Rezept auf 2 Portionen (Original 4): Käse 200 g wird zu 100 g; Liste: 200 + 100 = 300 g
		byte[] pdf = exportPdf(user, List.of(first, second), true, Map.of(second, 2));

		String text = text(pdf);
		assertThat(text).contains("Erstes Rezept", "Zweites Rezept", "Einkaufsliste");
		assertThat(text).contains("100 g Käse");
		assertThat(text).contains("300 g Käse");
	}

	@Test
	void titelbildWirdMitgedrucktWennVorhanden() throws Exception {
		Tenant tenant = createTenant("PdfBild");
		AppUser user = createUser(tenant, Role.USER);
		long withoutImage = createRecipe(user, "Ohne Bild");
		long withImage = createRecipe(user, "Mit Bild");
		mvc.perform(multipart("/api/recipes/" + withImage + "/images")
						.file(new org.springframework.mock.web.MockMultipartFile(
								"file", "foto.jpg", "image/jpeg", TestImages.jpeg(800, 600)))
						.header("Authorization", bearer(user)))
				.andExpect(status().isCreated());

		byte[] plain = exportPdf(user, List.of(withoutImage), false, null);
		byte[] pictured = exportPdf(user, List.of(withImage), false, null);

		assertThat(pictured.length).isGreaterThan(plain.length);
	}

	@Test
	void fremdeRezeptIdLiefert404() throws Exception {
		Tenant mine = createTenant("PdfEigen");
		Tenant foreign = createTenant("PdfFremd");
		AppUser user = createUser(mine, Role.USER);
		AppUser stranger = createUser(foreign, Role.USER);
		long foreignId = createRecipe(stranger, "Geheim");

		mvc.perform(post("/api/export/pdf")
						.header("Authorization", bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of(
								"recipeIds", List.of(foreignId), "includeShoppingList", true))))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.status").value(404));
	}

	@Test
	void leereRezeptlisteLiefert400() throws Exception {
		Tenant tenant = createTenant("PdfLeer");
		AppUser user = createUser(tenant, Role.USER);

		mvc.perform(post("/api/export/pdf")
						.header("Authorization", bearer(user))
						.contentType(MediaType.APPLICATION_JSON)
						.content(JSON.writeValueAsString(Map.of(
								"recipeIds", List.of(), "includeShoppingList", true))))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.recipeIds").exists());
	}

	@Test
	void exportOhneAnmeldungIstNichtMoeglich() throws Exception {
		mvc.perform(get("/api/export/pdf")).andExpect(status().is4xxClientError());
	}
}
