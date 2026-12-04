# API-Dokumentation – Rezeptverwaltung

Maßgeblich ist der Vertrag [contracts/rest-api.md](../specs/001-rezeptverwaltung-kernsystem/contracts/rest-api.md).
Diese Seite zeigt, **was davon schon umgesetzt ist**, und ergänzt Details aus dem Code.
Schema-Übersicht: [schema.sql](schema.sql) (Kopie der Flyway-Migration `V1__schema.sql`).

> Stand: Ausbaustufe 1, Teil Fabian. Vollständige Aufgabe: T106 in `tasks.md`.

## Grundlagen
- Basis-Pfad `/api`, JSON in UTF-8.
- Alle Endpunkte außer `GET /api/health` (und später Login/Registrierung) verlangen
  `Authorization: Bearer <JWT>`. Der Mandant kommt **nur** aus dem Token.
- Fremde oder nicht vorhandene IDs liefern **404** (kein Hinweis, ob es die ID in einem anderen
  Mandanten gibt).
- Fehlerformat: `{ "status": 400, "message": "…", "fields": { "title": "Pflichtfeld" } }`.
  Meldungen auf Deutsch oder Englisch je nach `Accept-Language`.

## Umsetzungsstand

| Bereich | Endpunkte | Status |
|---|---|---|
| Betrieb | `GET /health` | ✅ |
| Rezepte | `GET/POST /recipes`, `GET/PUT/DELETE /recipes/{id}`, `POST /recipes/bulk-delete` | ✅ |
| Bilder | `POST /recipes/{id}/images`, `PUT /recipes/{id}/images/order`, `DELETE /recipes/{id}/images/{imageId}`, `GET /images/{id}?size=thumb\|full` | ✅ |
| Kategorien | `GET/POST /categories`, `PUT/DELETE /categories/{id}` | ✅ |
| PDF-Export | `POST /export/pdf` | ✅ |
| Anmeldung, Profil | `/auth/…` | ⏳ US1 / US8 |
| Mandanten, Benutzer, Einladung | `/admin/tenants…`, `/tenant/…` | ⏳ US1 / US7 |
| Einkaufsliste | `/shopping…` | ⏳ US5 |
| JSON-Austausch, Foto-Import | `/export/json`, `/import/…` | ⏳ Ausbaustufe 2 |
| Backup, Demo-Daten | `/admin/backups`, `/admin/demo-data` | ⏳ Polish |

## Rezepte

### `GET /api/recipes`
Query-Parameter (alle optional):

| Parameter | Bedeutung |
|---|---|
| `q` | Suchtext in Titel, Beschreibung, Zutatennamen und Schritten (Groß-/Kleinschreibung egal) |
| `categoryId` | mehrfach möglich; das Rezept muss **alle** Kategorien haben |
| `maxMinutes` | maximale Zubereitungszeit |
| `sort` | `title` (Standard), `newest` oder `time` |

Antwort: `[RecipeSummary]` mit `{id, title, prepMinutes, servings, categories, thumbUrl, creatorName, canEdit}`.
`thumbUrl` zeigt auf `/api/images/{id}?size=thumb` des Titelbilds oder ist `null`.

### `POST /api/recipes`, `PUT /api/recipes/{id}`
Body: `RecipeInput` wie im Vertrag. Regeln laut [data-model.md](../specs/001-rezeptverwaltung-kernsystem/data-model.md):
Titel 1–150 Zeichen, `prepMinutes` 1–1440, `servings` 1–99, mindestens eine Zutat und ein Schritt.
Beim `PUT` muss `version` mitgeschickt werden; ist sie veraltet → **409**.
Ändern und Löschen nur durch Ersteller oder Mandantenadministrator, sonst **403**.

### `POST /api/recipes/bulk-delete`
Body `{ "ids": [1, 2, 3] }` → `{ "deleted": [1, 3], "skipped": [2] }`. Übersprungen werden Rezepte
ohne Bearbeitungsrecht oder aus fremden Mandanten.

## Bilder
- Upload als `multipart/form-data`, Feld `file`.
- Erlaubt: JPEG und PNG (am Dateiinhalt erkannt, nicht an der Endung) → sonst **415**.
- Max. 10 MB → sonst **413**; max. 40 Megapixel; max. 8 Bilder je Rezept.
- Beim Upload wird ein Vorschaubild (JPEG, max. 400 px Kantenlänge) erzeugt.
- `GET /api/images/{id}?size=thumb|full` (Standard `full`) liefert die Datei nur für den eigenen
  Mandanten, mit `Cache-Control: private, max-age=604800`. Da ein Token nötig ist, lädt das Frontend
  Bilder per `fetch` als Blob (Komponente `ProtectedImage`).

## Kategorien
`GET` dürfen alle Benutzer (inkl. `recipeCount`), Anlegen/Ändern/Löschen nur Mandantenadministratoren.
Doppelter Name im selben Mandanten → **409**. Löschen entfernt nur die Zuordnungen.

## PDF-Export

### `POST /api/export/pdf`
```json
{ "recipeIds": [3, 7], "includeShoppingList": true, "servings": { "3": 6 } }
```
- `recipeIds`: 1–100 Rezepte des eigenen Mandanten (fremde IDs → 404).
- `includeShoppingList`: Standard `true`; hängt eine zusammengefasste Einkaufsliste an
  (gleicher Name und gleiche Einheit werden addiert).
- `servings`: optional, gewünschte Portionen je Rezept-ID (1–99); Mengen werden umgerechnet.

Antwort: `200 application/pdf`.
