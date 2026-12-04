# REST-API (JSON über HTTP, Authentifizierung per JWT)

Header für alle geschützten Aufrufe: `Authorization: Bearer <JWT>`. Fehler: `{ "message": "...", "fields": { feld: meldung } }`.

**Offline-Cache (Service Worker):** GET auf `/api/recipes`, `/api/recipes/{id}`, `/api/recipes/tags`, `/api/categories`, `/api/shopping`, `/api/shopping/count`, `/api/auth/me`, `/api/transfers/incoming` wird network-first beantwortet; ohne Netz kommt die letzte Kopie mit Header `X-From-Cache: 1`, ohne Kopie `503 {"message":"offline"}`. Schreibende Aufrufe, Admin, Export/Import und OCR werden nie gecacht.

| Methode & Pfad | Rolle | Beschreibung |
|---|---|---|
| `POST /api/auth/login` `{email,password,tenantId?}` | – | liefert `{token,user}`; nach 5 Fehlversuchen je E-Mail (20 je IP) 15 min HTTP 429 |
| `POST /api/auth/register` `{name,email,password,tenantId}` | – | neues Konto (Rolle USER), liefert `{token,user}` |
| `GET /api/tenants/public` | – | aktive Mandanten (id, name, type, Mitgliederzahl) |
| `GET /api/auth/me`, `PUT /api/auth/me/settings` `{language,theme,units,accent,fontSize,defaultShare}` | alle | Profil; theme = light/dark/system, units = metric/imperial, accent = green/terracotta/blue |
| `GET/POST/PUT/DELETE /api/admin/tenants[/{id}]` | ADMIN | Mandantenverwaltung (inkl. Statistik, Adresse, Lizenzpaket, Admin-Anlage beim POST) |
| `PUT /api/admin/tenants/{id}/policies` | ADMIN | Richtlinien eines Mandanten (kollaboratives Bearbeiten, Standard-Freigabe, Löschschutz, Gast-Beschränkung, Versionierung, Import/Export, OCR) |
| `GET /api/admin/audit?tenantId=&limit=`, `GET /api/admin/system`, `POST /api/admin/backup` | ADMIN | Audit-Log, Systemstatus, Datensicherung sofort |
| `GET /api/tenant`, `PUT /api/tenant/profile`, `PUT /api/tenant/policies` | MANDANT_ADMIN | eigener Mandant: Profil, Lizenz-Kontingente, Richtlinien |
| `POST /api/tenant/transfer-admin` `{userId}`, `POST /api/tenant/archive`, `GET /api/tenant/audit` | MANDANT_ADMIN | Admin-Rechte übertragen, Mandant archivieren, Aktivitäten |
| `GET/POST/PUT/DELETE /api/users[/{id}]` (Admin: `?tenantId=`) | ADMIN, MANDANT_ADMIN | Benutzerverwaltung; `canEdit` = Rezepte bearbeiten erlaubt (Gast = false) |
| `GET/POST /api/categories`, `DELETE /api/categories/{id}` | alle (Löschen: Admins) | Kategorien des Mandanten |
| `GET /api/recipes?q=&categoryId=&maxMinutes=` | USER+ | Volltextsuche + Filter (UND) |
| `GET/POST/PUT/DELETE /api/recipes[/{id}]` | USER+ | CRUD; `teamEditable` pro Rezept; ändern: Autor, Mandantenadmin oder (kollaboratives Bearbeiten an + teamEditable); löschen: Autor (wenn kein Löschschutz) bzw. Mandantenadmin |
| `POST /api/recipes/bulk-delete` `{ids}` | USER+ | Mehrfach löschen |
| `POST /api/recipes/pdf` `{ids,includeShopping}` | USER+ | PDF (Einkaufsliste standardmäßig enthalten) |
| `POST /api/recipes/ocr` (multipart `file`, ≤ 10 MB) | USER+ | OCR+KI-Entwurf (speichert nichts) |
| `POST /api/recipes/export` `{ids}` / `POST /api/recipes/import` | USER+ | JSON Recipe Schema |
| `GET /api/shopping?scope=`, `POST /api/shopping/generate?scope=` `{ids}`, `POST /api/shopping/add?scope=` `{name,amount,unit}`, `PUT /api/shopping/{id}` `{checked}`, `DELETE /api/shopping/{id}`, `DELETE /api/shopping?scope=`, `GET /api/shopping/count` | USER+ | persistente Einkaufsliste; `scope=personal` (Standard, ersetzt beim Erzeugen) oder `shared` (Liste des Mandanten, ergänzt/addiert) |
| `PUT /api/recipes/{id}/rating` `{stars}`, `PUT /api/recipes/{id}/note` `{text}`, `GET /api/recipes/tags` | USER+ | Bewertung 0–5 (0 entfernt), private Notiz (≤ 2000 Zeichen), Schlagwörter des Mandanten; Liste/Detail liefern `tags, avgRating, ratingCount, myRating` (Detail zusätzlich `myNote`) |
| `GET /api/recipes?tag=&minRating=` | USER+ | Filter nach Schlagwort bzw. Mindest-Durchschnittsbewertung |
| `POST /api/recipes/import-url` `{url}` | USER+ (Import erlaubt) | Rezeptentwurf von einer Webseite (JSON-LD schema.org/Recipe, sonst KI); SSRF-geschützt, max. 2 MB, 3 Weiterleitungen |
| `PUT /api/auth/me/password` `{currentPassword,newPassword}` | alle | Passwort ändern; liefert neues `{token,user}`, ältere Tokens werden ungültig |
| `GET /api/auth/me/share`, `PUT /api/auth/me/alias` `{alias}`, `POST /api/auth/me/share/regenerate` | USER+ | eigener Alias und 3-stelliger Empfangscode |
| `POST /api/recipes/import-pdf` (multipart `file`, ≤ 25 MB) | USER+ | PDF-Import: GourmetDesk-PDFs verlustfrei, fremde PDFs per KI als Entwurf |
| `POST /api/transfers` `{recipeId,alias,code}` | USER+ | Rezept an Benutzer (auch anderer Mandant) senden; Alias + Empfangscode des Empfängers nötig (5 Fehlversuche/15 min je Absender) |
| `GET /api/transfers/incoming`, `GET /api/transfers/outgoing`, `POST /api/transfers/{id}/accept`, `POST /api/transfers/{id}/decline`, `DELETE /api/transfers/{id}` | USER+ | Postfach: annehmen (legt eigenes Rezept an), ablehnen, zurückziehen |

## Recipe Schema (Import/Export)
```json
{
  "schema": "gourmetdesk.recipe", "version": 1,
  "recipes": [{
    "title": "Spaghetti Carbonara", "description": "…", "categories": ["Hauptgericht"],
    "prepMinutes": 25, "servings": 4, "language": "de", "images": ["data:image/jpeg;base64,…"],
    "ingredients": [{ "name": "Spaghetti", "amount": 400, "unit": "g" }],
    "steps": ["Nudeln kochen.", "…"]
  }]
}
```
Pflicht pro Rezept: title, prepMinutes ≥ 1, mindestens eine Zutat (mit Namen) und ein Schritt.
