# Contract: JSON-Austauschformat (Ausbaustufe 2, FR-041)

Vorläufiger Standard bis zur Freigabe durch den Auftraggeber (Pflichtenheft Kap. 5):
[schema.org/Recipe](https://schema.org/Recipe) als JSON-LD. Datei = Array von Rezepten.

```json
[
  {
    "@context": "https://schema.org",
    "@type": "Recipe",
    "name": "Spinatlasagne",
    "description": "Vegetarische Lasagne",
    "recipeYield": "4",
    "totalTime": "PT45M",
    "inLanguage": "de",
    "recipeCategory": ["Vegetarisch", "Hauptgericht"],
    "recipeIngredient": ["200 g Mehl", "2-3 Stk Zwiebel", "Salz"],
    "recipeInstructions": [
      { "@type": "HowToStep", "text": "Ofen auf 180 °C vorheizen." },
      { "@type": "HowToStep", "text": "…" }
    ],
    "image": ["data:image/jpeg;base64,…"]
  }
]
```

## Abbildung

| schema.org | Rezeptverwaltung | Hinweise |
|---|---|---|
| `name` | title | Pflicht |
| `description` | description | optional |
| `recipeYield` | servings | erste Zahl; fehlt → 4 |
| `totalTime` (oder `prepTime`+`cookTime`) | prepMinutes | ISO-8601-Dauer; fehlt oder ungültig → 30 Minuten und Hinweis in `warnings` |
| `inLanguage` | language | `de`/`en`, sonst leer |
| `recipeCategory` | Kategorien | fehlende Kategorien werden im Mandanten angelegt |
| `recipeIngredient[]` | ingredients | Text → Menge/Bereich, Einheit, Name per Zutaten-Parser |
| `recipeInstructions[]` | steps | `HowToStep.text` oder String |
| `image` | Bilder | Data-URL (Export) oder URL (Import: wird ignoriert) |

## Regeln

- Import ist atomar: ist ein Rezept ungültig, wird nichts gespeichert; die Antwort listet
  Rezeptindex und Grund. Ungültig sind nur Rezepte ohne `name`, ohne Zutaten oder ohne Schritte.
- Fehlende optionale Werte werden ersetzt (Portionen → 4, Dauer → 30 min) und als `warnings`
  (Rezeptindex + Hinweis) gemeldet, damit der Benutzer sie nachträglich korrigieren kann.
- Max. Dateigröße 20 MB, max. 500 Rezepte je Datei.
- Importierte Rezepte gehören dem importierenden Benutzer und seinem Mandanten.
- Export → Import ergibt identische Titel, Zutaten, Schritte, Dauer und Portionen (Spec US 9).
