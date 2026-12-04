package at.htl.rezeptverwaltung.exchange;

import at.htl.rezeptverwaltung.common.ApiException;
import at.htl.rezeptverwaltung.exchange.ExportDtos.PdfExportInput;
import at.htl.rezeptverwaltung.recipe.ImageStorageService;
import at.htl.rezeptverwaltung.recipe.Ingredient;
import at.htl.rezeptverwaltung.recipe.Recipe;
import at.htl.rezeptverwaltung.recipe.RecipeImage;
import at.htl.rezeptverwaltung.recipe.RecipeRepository;
import at.htl.rezeptverwaltung.recipe.RecipeStep;
import at.htl.rezeptverwaltung.security.CurrentUser;
import at.htl.rezeptverwaltung.shopping.ShoppingAggregator;
import at.htl.rezeptverwaltung.shopping.ShoppingAggregator.Entry;
import at.htl.rezeptverwaltung.shopping.ShoppingAggregator.Item;
import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfWriter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSource;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.Charset;
import java.nio.charset.CharsetEncoder;
import java.nio.file.Files;
import java.nio.file.Path;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Erzeugt das PDF für US6 (FR-040, research.md R-10). Je Rezept eine Seite: Titel, Titelbild (Vorschau),
 * Portionen, Dauer, Zutaten (skaliert), nummerierte Schritte. Danach optional die zusammengefasste
 * Einkaufsliste, die nur für dieses PDF berechnet und nicht gespeichert wird.
 * <p>
 * Schrift ist Helvetica mit WinAnsi (deckt Umlaute und ß ab). Zeichen außerhalb davon werden durch „?“ ersetzt.
 * Mandantenbindung: Rezepte werden nur im Mandanten des Benutzers gesucht; fremde IDs liefern 404.
 */
@Service
public class PdfExportService {

	private static final Logger log = LoggerFactory.getLogger(PdfExportService.class);
	private static final Charset ANSI = Charset.forName("windows-1252");
	private static final int PICTURE_WIDTH = 240;
	private static final int PICTURE_HEIGHT = 180;

	private final RecipeRepository recipes;
	private final ImageStorageService storage;
	private final MessageSource messages;

	public PdfExportService(RecipeRepository recipes, ImageStorageService storage, MessageSource messages) {
		this.recipes = recipes;
		this.storage = storage;
		this.messages = messages;
	}

	/** Rezept mit gewählter Portionszahl; die Zutaten sind bereits umgerechnet. */
	private record Section(Recipe recipe, int servings, List<Entry> ingredients) {
	}

	private record Fonts(Font title, Font heading, Font body, Font meta) {
	}

	@Transactional(readOnly = true)
	public byte[] export(CurrentUser actor, PdfExportInput input) {
		if (actor.tenantId() == null) {
			throw new ApiException(HttpStatus.FORBIDDEN, "error.forbidden");
		}
		long tenantId = actor.tenantId();
		Map<Long, Integer> requestedServings = input.servings() == null ? Map.of() : input.servings();
		boolean withShoppingList = input.includeShoppingList() == null || input.includeShoppingList();
		Locale locale = LocaleContextHolder.getLocale();

		List<Section> sections = new ArrayList<>();
		for (Long id : new LinkedHashSet<>(input.recipeIds())) {
			Recipe recipe = recipes.findByIdAndTenantId(id, tenantId)
					.orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "error.notFound"));
			Integer requested = requestedServings.get(id);
			int target = requested == null ? recipe.getServings() : requested;
			List<Entry> ingredients = recipe.getIngredients().stream()
					.map(ingredient -> scaled(ingredient, recipe.getServings(), target))
					.toList();
			sections.add(new Section(recipe, target, ingredients));
		}

		ByteArrayOutputStream out = new ByteArrayOutputStream();
		Document document = new Document(PageSize.A4, 50, 50, 50, 50);
		try {
			PdfWriter.getInstance(document, out);
			document.open();
			Fonts fonts = fonts();
			NumberFormat numbers = numbers(locale);
			boolean first = true;
			for (Section section : sections) {
				if (!first) {
					document.newPage();
				}
				first = false;
				writeRecipe(document, fonts, numbers, locale, section);
			}
			if (withShoppingList) {
				if (!first) {
					document.newPage();
				}
				List<Entry> all = sections.stream().flatMap(section -> section.ingredients().stream()).toList();
				writeShoppingList(document, fonts, numbers, locale, ShoppingAggregator.aggregate(all));
			}
			document.close();
		} catch (IOException | DocumentException e) {
			throw new IllegalStateException("PDF konnte nicht erzeugt werden", e);
		}
		return out.toByteArray();
	}

	/** Menge × gewünscht / gespeichert, auf zwei Nachkommastellen gerundet (research.md R-08). */
	private static Entry scaled(Ingredient ingredient, int original, int target) {
		return new Entry(ingredient.getName(),
				scale(ingredient.getAmount(), original, target),
				scale(ingredient.getAmountMax(), original, target),
				ingredient.getUnit());
	}

	private static BigDecimal scale(BigDecimal value, int original, int target) {
		if (value == null || original <= 0) {
			return value;
		}
		return value.multiply(BigDecimal.valueOf(target))
				.divide(BigDecimal.valueOf(original), 2, RoundingMode.HALF_UP);
	}

	private void writeRecipe(Document document, Fonts fonts, NumberFormat numbers, Locale locale, Section section)
			throws DocumentException {
		Recipe recipe = section.recipe();
		document.add(paragraph(recipe.getTitle(), fonts.title(), 0, 8));

		Image picture = titleImage(recipe);
		if (picture != null) {
			picture.setAlignment(Element.ALIGN_CENTER);
			picture.setSpacingAfter(10);
			document.add(picture);
		}

		document.add(paragraph(message("pdf.meta", locale,
						String.valueOf(section.servings()), String.valueOf(recipe.getPrepMinutes())),
				fonts.meta(), 0, 8));
		if (recipe.getDescription() != null && !recipe.getDescription().isBlank()) {
			document.add(paragraph(recipe.getDescription(), fonts.body(), 0, 10));
		}

		document.add(paragraph(message("pdf.ingredients", locale), fonts.heading(), 6, 4));
		for (Entry ingredient : section.ingredients()) {
			document.add(paragraph("• " + ingredientText(ingredient.name(), ingredient.amount(),
					ingredient.amountMax(), ingredient.unit(), numbers), fonts.body(), 0, 2));
		}

		document.add(paragraph(message("pdf.steps", locale), fonts.heading(), 10, 4));
		int number = 1;
		for (RecipeStep step : recipe.getSteps()) {
			document.add(paragraph(number++ + ". " + step.getText(), fonts.body(), 0, 4));
		}
	}

	private void writeShoppingList(Document document, Fonts fonts, NumberFormat numbers, Locale locale,
								   List<Item> items) throws DocumentException {
		document.add(paragraph(message("pdf.shoppingList", locale), fonts.title(), 0, 10));
		for (Item item : items) {
			document.add(paragraph("• " + ingredientText(item.name(), item.amount(), item.amountMax(),
					item.unit(), numbers), fonts.body(), 0, 3));
		}
	}

	/** Vorschaubild des ersten Bildes (Position 0); fehlt es oder ist es nicht lesbar, entfällt es. */
	private Image titleImage(Recipe recipe) {
		RecipeImage first = recipe.getImages().stream().findFirst().orElse(null);
		if (first == null) {
			return null;
		}
		Path path = storage.resolve(first.getThumbRef());
		if (!Files.isRegularFile(path)) {
			return null;
		}
		try {
			Image picture = Image.getInstance(Files.readAllBytes(path));
			picture.scaleToFit(PICTURE_WIDTH, PICTURE_HEIGHT);
			return picture;
		} catch (IOException | DocumentException e) {
			log.warn("Titelbild {} konnte nicht ins PDF übernommen werden: {}", first.getId(), e.getMessage());
			return null;
		}
	}

	/** Zeile wie „200 g Mehl“, „2–3 Stk Zwiebel“ oder „Salz“ (ohne Menge). */
	private static String ingredientText(String name, BigDecimal amount, BigDecimal amountMax, String unit,
										 NumberFormat numbers) {
		StringBuilder text = new StringBuilder();
		if (amount != null) {
			text.append(numbers.format(amount));
			if (amountMax != null) {
				text.append('–').append(numbers.format(amountMax));
			}
			text.append(' ');
		}
		if (unit != null && !unit.isBlank()) {
			text.append(unit.trim()).append(' ');
		}
		text.append(name);
		return text.toString();
	}

	private static NumberFormat numbers(Locale locale) {
		NumberFormat format = NumberFormat.getNumberInstance(locale);
		format.setMaximumFractionDigits(2);
		format.setGroupingUsed(false);
		return format;
	}

	private static Fonts fonts() throws IOException, DocumentException {
		BaseFont regular = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.WINANSI, BaseFont.NOT_EMBEDDED);
		BaseFont bold = BaseFont.createFont(BaseFont.HELVETICA_BOLD, BaseFont.WINANSI, BaseFont.NOT_EMBEDDED);
		return new Fonts(
				new Font(bold, 20),
				new Font(bold, 13),
				new Font(regular, 11),
				new Font(regular, 10, Font.NORMAL, Color.GRAY));
	}

	private static Paragraph paragraph(String text, Font font, float spaceBefore, float spaceAfter) {
		Paragraph paragraph = new Paragraph(toWinAnsi(text), font);
		paragraph.setSpacingBefore(spaceBefore);
		paragraph.setSpacingAfter(spaceAfter);
		return paragraph;
	}

	/** Ersetzt Zeichen, die Helvetica (WinAnsi) nicht darstellen kann, durch „?“. */
	static String toWinAnsi(String text) {
		CharsetEncoder encoder = ANSI.newEncoder();
		StringBuilder safe = new StringBuilder(text.length());
		for (int i = 0; i < text.length(); i++) {
			char c = text.charAt(i);
			safe.append(encoder.canEncode(c) ? c : '?');
		}
		return safe.toString();
	}

	private String message(String key, Locale locale, String... args) {
		return messages.getMessage(key, args.length == 0 ? null : args, locale);
	}
}
