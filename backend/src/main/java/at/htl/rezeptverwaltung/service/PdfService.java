package at.htl.rezeptverwaltung.service;

import at.htl.rezeptverwaltung.model.*;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.List;

@Service
public class PdfService {

    public static final String EMBED_KEY = "GDRecipes";

    /** Rendert das PDF; {@code embedded} (komprimiertes Rezept-JSON) wird unsichtbar eingebettet, damit das PDF wieder importiert werden kann. */
    public byte[] render(List<Recipe> recipes, List<at.htl.rezeptverwaltung.web.Dto.ShoppingItem> shopping, boolean german, String embedded) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document doc = new Document(PageSize.A4, 54, 54, 54, 54);
        PdfWriter writer = PdfWriter.getInstance(doc, out);
        if (embedded != null) writer.getInfo().put(new com.lowagie.text.pdf.PdfName(EMBED_KEY), new com.lowagie.text.pdf.PdfString(embedded));
        doc.open();
        Font h1 = new Font(Font.TIMES_ROMAN, 26, Font.BOLD, new Color(0x26, 0x4E, 0x36));
        Font h2 = new Font(Font.HELVETICA, 13, Font.BOLD, new Color(0x26, 0x4E, 0x36));
        Font body = new Font(Font.HELVETICA, 11, Font.NORMAL, new Color(0x1F, 0x29, 0x37));
        Font meta = new Font(Font.HELVETICA, 10, Font.NORMAL, new Color(0x5B, 0x67, 0x76));
        boolean first = true;
        for (Recipe r : recipes) {
            if (!first) doc.newPage();
            first = false;
            doc.add(new Paragraph(r.title, h1));
            StringBuilder m = new StringBuilder();
            if (!r.categories.isEmpty()) m.append(r.categories.stream().map(c -> c.name).collect(java.util.stream.Collectors.joining(", "))).append("  ·  ");
            m.append(r.prepMinutes).append(german ? " Min.  ·  " : " min  ·  ")
             .append(r.servings).append(german ? " Portionen" : " servings");
            Paragraph mp = new Paragraph(m.toString(), meta);
            mp.setSpacingAfter(10);
            doc.add(mp);
            if (!r.images.isEmpty() && r.images.get(0).contains(",")) {
                try {
                    String data = r.images.get(0);
                    Image img = Image.getInstance(Base64.getDecoder().decode(data.substring(data.indexOf(',') + 1)));
                    img.scaleToFit(300, 200);
                    img.setSpacingAfter(10);
                    doc.add(img);
                } catch (Exception ignored) { }
            }
            if (r.description != null && !r.description.isBlank()) {
                Paragraph d = new Paragraph(r.description, body);
                d.setSpacingAfter(10);
                doc.add(d);
            }
            doc.add(new Paragraph(german ? "Zutaten" : "Ingredients", h2));
            com.lowagie.text.List ul = new com.lowagie.text.List(false, 14);
            for (Ingredient i : r.ingredients) {
                ul.add(new ListItem(amount(i) + i.name, body));
            }
            doc.add(ul);
            Paragraph sp = new Paragraph(german ? "Zubereitung" : "Preparation", h2);
            sp.setSpacingBefore(12);
            doc.add(sp);
            com.lowagie.text.List ol = new com.lowagie.text.List(true, 18);
            for (String s : r.steps) ol.add(new ListItem(s, body));
            doc.add(ol);
        }
        if (shopping != null && !shopping.isEmpty()) {
            doc.newPage();
            doc.add(new Paragraph(german ? "Einkaufsliste" : "Shopping list", h1));
            com.lowagie.text.List ul = new com.lowagie.text.List(false, 14);
            ul.setListSymbol("[  ] ");
            for (var i : shopping) {
                ul.add(new ListItem((i.amount() == null ? "" : fmt(i.amount()) + " ") + (i.unit() == null || i.unit().isBlank() ? "" : i.unit() + " ") + i.name(), body));
            }
            doc.add(ul);
        }
        doc.close();
        return out.toByteArray();
    }

    public static String amount(Ingredient i) {
        StringBuilder sb = new StringBuilder();
        if (i.amount != null) sb.append(fmt(i.amount)).append(' ');
        if (i.unit != null && !i.unit.isBlank()) sb.append(i.unit).append(' ');
        return sb.toString();
    }

    public static String fmt(double d) {
        return d == Math.floor(d) ? String.valueOf((long) d) : String.format(java.util.Locale.ROOT, "%.2f", d).replaceAll("0+$", "").replaceAll("\\.$", "");
    }
}
