# Contract: REST-API

Basis-Pfad `/api`, JSON (UTF-8). Authentifizierung: `Authorization: Bearer <JWT>` für alle Endpunkte
außer den mit „–“ markierten. Rollen: **A** = Administrator, **TA** = Mandantenadministrator,
**U** = Benutzer (TA hat alle Rechte von U). Der Mandant ergibt sich immer aus dem Token.

## Fehlerformat

```json
{ "status": 400, "message": "Bitte Pflichtfelder ausfüllen", "fields": { "title": "Pflichtfeld" } }
```

| Status | Bedeutung |
|---|---|
| 400 | Validierungsfehler (`fields` enthält Feld → Meldung) |
| 401 | nicht angemeldet / Token ungültig oder abgelaufen |
| 403 | Rolle reicht nicht (z. B. U ruft Verwaltungsfunktion auf) |
| 404 | nicht gefunden **oder fremder Mandant** (kein Hinweis auf Existenz) |
| 409 | Konflikt (gleichzeitige Bearbeitung, doppelter Name, letzter TA) |
| 413 | Datei zu groß (> 10 MB) |
| 415 | Dateiformat nicht unterstützt |
| 429 | zu viele Fehlversuche (Login/Registrierung) |
| 503 | externer Dienst (Texterkennung) nicht verfügbar |

Meldungen werden in der Sprache aus `Accept-Language` (de/en) geliefert.

## Anmeldung und Profil

| Methode & Pfad | Rolle | Body / Query | Antwort |
|---|---|---|---|
| `POST /auth/login` | – | `{email, password}` | `200 {token, user}`; 401 neutral; 403 `{message}` bei gesperrt/Mandant deaktiviert; 429 |
| `POST /auth/register` | – | `{inviteCode, displayName, email, password}` | `201 {token, user}`; 400 „Code ungültig“ (neutral); 409 E-Mail vergeben; 429 |
| `GET /auth/me` | U/TA/A | – | `{id, email, displayName, role, tenant:{id,name}, theme, language}` |
| `PUT /auth/me/settings` | U/TA/A | `{theme, language}` | `200 user` |
| `PUT /auth/me/password` | U/TA/A | `{currentPassword, newPassword}` | `200 {token}` (alte Tokens ungültig) |

## Administrator: Mandanten (F-10)

| Methode & Pfad | Rolle | Body | Antwort |
|---|---|---|---|
| `GET /admin/tenants` | A | – | `[{id, name, status, userCount, recipeCount, createdAt}]` |
| `POST /admin/tenants` | A | `{name, adminEmail, adminName, adminPassword}` | `201 tenant` (legt TA mit an) |
| `PUT /admin/tenants/{id}` | A | `{name}` | `200 tenant` |
| `PUT /admin/tenants/{id}/status` | A | `{status: ACTIVE\|DISABLED}` | `200 tenant` |
| `POST /admin/backups` | A | – | `201 {file}` Sicherung sofort erstellen |
| `GET /admin/backups` | A | – | `[{file, size, createdAt}]` |

## Mandantenadministrator: Benutzer und Einladung (F-11, FR-007)

| Methode & Pfad | Rolle | Body | Antwort |
|---|---|---|---|
| `GET /tenant/users` | TA | – | `[user]` nur eigener Mandant |
| `POST /tenant/users` | TA | `{email, displayName, password, role: USER\|TENANT_ADMIN}` | `201 user` |
| `PUT /tenant/users/{id}` | TA | `{displayName, role, status}` | `200 user`; 409 letzter TA |
| `PUT /tenant/users/{id}/password` | TA | `{newPassword}` | `204` |
| `DELETE /tenant/users/{id}` | TA | – | `204`; Rezepte gehen an den ausführenden TA über; 409 letzter TA |
| `GET /tenant/invite` | TA | – | `{inviteCode \| null}` |
| `POST /tenant/invite` | TA | – | `200 {inviteCode}` neuer Code, alter ungültig |
| `DELETE /tenant/invite` | TA | – | `204` Registrierung abgeschaltet |

## Kategorien

| Methode & Pfad | Rolle | Body | Antwort |
|---|---|---|---|
| `GET /categories` | U | – | `[{id, name, recipeCount}]` |
| `POST /categories` | TA | `{name}` | `201`; 409 doppelt |
| `PUT /categories/{id}` | TA | `{name}` | `200` |
| `DELETE /categories/{id}` | TA | – | `204` (nur Zuordnungen entfernt) |

## Rezepte (F-20, F-22, F-23, F-30, F-31)

| Methode & Pfad | Rolle | Body / Query | Antwort |
|---|---|---|---|
| `GET /recipes` | U | `q`, `categoryId` (mehrfach, UND), `maxMinutes`, `sort=title\|newest\|time` | `[RecipeSummary]` |
| `GET /recipes/{id}` | U | – | `RecipeDetail` |
| `POST /recipes` | U | `RecipeInput` | `201 RecipeDetail`; 400 mit `fields` |
| `PUT /recipes/{id}` | Ersteller oder TA | `RecipeInput` + `version` | `200`; 403 fremdes Rezept; 409 veraltete Version |
| `DELETE /recipes/{id}` | Ersteller oder TA | – | `204` |
| `POST /recipes/bulk-delete` | U | `{ids:[…]}` | `200 {deleted:[…], skipped:[…]}` |
| `POST /recipes/{id}/images` | Ersteller oder TA | multipart `file` | `201 {id, url, position}`; 413/415 |
| `PUT /recipes/{id}/images/order` | Ersteller oder TA | `{imageIds:[…]}` | `200` |
| `DELETE /recipes/{id}/images/{imageId}` | Ersteller oder TA | – | `204` |
| `GET /images/{imageId}?size=thumb\|full` | U | – | Bilddatei (nur eigener Mandant); `thumb` = Vorschaubild ≤ 400 px (Standard in Übersicht), `full` = Original; `Cache-Control: private, max-age=604800` |

**RecipeInput**

```json
{
  "title": "Spinatlasagne", "description": "…", "prepMinutes": 45, "servings": 4,
  "language": "de", "categoryIds": [3],
  "ingredients": [ { "name": "Mehl", "amount": 200, "amountMax": null, "unit": "g" },
                   { "name": "Salz", "amount": null, "unit": null } ],
  "steps": [ "Ofen vorheizen", "…" ],
  "version": 0
}
```

**RecipeSummary**: `{id, title, prepMinutes, servings, categories:[{id,name}], thumbUrl, creatorName, canEdit}` – `thumbUrl` zeigt auf das Vorschaubild (`?size=thumb`)
**RecipeDetail**: RecipeInput + `{id, creator:{id,name}, images:[{id,url,position}], canEdit, createdAt, updatedAt}`

## Einkaufsliste (F-41)

| Methode & Pfad | Rolle | Body | Antwort |
|---|---|---|---|
| `GET /shopping` | U | – | `[{id, name, amount, unit, checked}]` eigene Liste |
| `POST /shopping/from-recipes` | U | `{items:[{recipeId, servings?}]}` | `200 [ShoppingItem]` zusammengefasst |
| `POST /shopping` | U | `{name, amount?, unit?}` | `201` (wird ggf. zusammengefasst) |
| `PATCH /shopping/{id}` | U | `{checked}` | `200` |
| `DELETE /shopping/{id}` | U | – | `204` |
| `DELETE /shopping?onlyChecked=true\|false` | U | – | `204` |

## Export und Import (F-50, F-51, F-21)

| Methode & Pfad | Rolle | Body | Antwort |
|---|---|---|---|
| `POST /export/pdf` | U | `{recipeIds:[…], includeShoppingList: true, servings?: {id: n}}` | `200 application/pdf` |
| `POST /export/json` *(Stufe 2)* | U | `{recipeIds:[…]}` | `200 application/ld+json` (siehe recipe-exchange.md) |
| `POST /import/json` *(Stufe 2)* | U | multipart `file` | `200 {imported: n, warnings:[{index, message}]}`; 400 mit Fehlerliste, nichts gespeichert |
| `POST /import/image` *(Stufe 2)* | U | multipart `file` (JPEG/PNG ≤ 10 MB) | `200 RecipeInput` (Entwurf, nicht gespeichert); 413/415/503 |
| `GET /import/image/available` *(Stufe 2)* | U | – | `{available: bool}` |

## Betrieb

| Methode & Pfad | Rolle | Antwort |
|---|---|---|
| `GET /health` | – | `{status:"UP"}` |
| `POST /admin/demo-data?tenantId=&recipes=500` | A, **nur Profil `dev`** | `201 {created: n}` – erzeugt Testrezepte für die Performance-Prüfung (SC-003/SC-004); im Normalbetrieb nicht vorhanden (404) |
