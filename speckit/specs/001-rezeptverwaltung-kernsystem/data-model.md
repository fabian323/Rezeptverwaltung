# Data Model: Rezeptverwaltung – Kernsystem

Relationales Modell nach Pflichtenheft 7.2, ergänzt um Felder aus der Spezifikation.
Alle IDs `BIGINT` (Identity). Zeitstempel als `TIMESTAMP` (UTC). Schema per Flyway `V1__schema.sql`.

## Übersicht

```text
tenant 1───* app_user
tenant 1───* recipe *───* category (recipe_category)
tenant 1───* category
recipe 1───* ingredient
recipe 1───* recipe_step
recipe 1───* recipe_image
app_user 1───* shopping_item
app_user 1───* recipe (creator)
```

## tenant (Mandant)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| name | VARCHAR(100) | Pflicht, eindeutig (ohne Groß-/Kleinschreibung) |
| status | VARCHAR(20) | `ACTIVE` \| `DISABLED`, Standard `ACTIVE` |
| invite_code | VARCHAR(12) | eindeutig, 8 Zeichen ohne 0/O/1/I, nullable = Registrierung aus |
| created_at | TIMESTAMP | Pflicht |

**Zustände**: `ACTIVE` ⇄ `DISABLED` (nur Administrator). `DISABLED` → keine Anmeldung/Registrierung
für Benutzer des Mandanten; Daten bleiben.

## app_user (Benutzer)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| tenant_id | BIGINT FK → tenant | Pflicht außer Rolle `ADMIN` (dann NULL) |
| email | VARCHAR(160) | Pflicht, gültige E-Mail, systemweit eindeutig (klein gespeichert) |
| display_name | VARCHAR(100) | Pflicht |
| password_hash | VARCHAR(100) | BCrypt; Passwort min. 8 Zeichen |
| role | VARCHAR(20) | `ADMIN` \| `TENANT_ADMIN` \| `USER` |
| status | VARCHAR(20) | `ACTIVE` \| `LOCKED` |
| theme | VARCHAR(10) | `LIGHT` \| `DARK` \| `SYSTEM`, Standard `SYSTEM` |
| language | VARCHAR(2) | `de` \| `en`, Standard `de` |
| password_changed_at | BIGINT | ms seit Epoch; Tokens mit älterem `iatMs` ungültig |
| created_at | TIMESTAMP | |

**Regeln**: Der letzte aktive `TENANT_ADMIN` eines Mandanten kann nicht gelöscht, gesperrt oder
herabgestuft werden. Mandantenadministratoren verwalten nur `USER`/`TENANT_ADMIN` ihres Mandanten.

## recipe (Rezept)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| tenant_id | BIGINT FK → tenant | Pflicht, aus Token des Erstellers |
| creator_id | BIGINT FK → app_user | Pflicht; bei Benutzerlöschung auf Mandantenadmin übertragen |
| title | VARCHAR(150) | Pflicht, 1–150 Zeichen |
| description | VARCHAR(2000) | optional |
| prep_minutes | INT | Pflicht, 1–1440 |
| servings | INT | Pflicht, 1–99 |
| language | VARCHAR(2) | `de` \| `en`, optional |
| version | INT | optimistische Sperre (gleichzeitiges Bearbeiten → 409) |
| created_at, updated_at | TIMESTAMP | |

**Validierung**: mindestens 1 Zutat und 1 Schritt (FR-010).

## ingredient (Zutat)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| recipe_id | BIGINT FK → recipe (ON DELETE CASCADE) | |
| position | INT | Reihenfolge ab 0 |
| name | VARCHAR(120) | Pflicht |
| amount | DECIMAL(10,3) | optional (> 0) – leer = „nach Geschmack“ |
| amount_max | DECIMAL(10,3) | optional, ≥ amount (Bereich „2–3“) |
| unit | VARCHAR(20) | optional (z. B. g, kg, ml, l, EL, TL, Stk, Prise) |

## recipe_step (Zubereitungsschritt)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| recipe_id | BIGINT FK → recipe (ON DELETE CASCADE) | |
| step_no | INT | 1..n, lückenlos |
| text | VARCHAR(2000) | Pflicht |

## category (Kategorie) und recipe_category

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| tenant_id | BIGINT FK → tenant | Pflicht |
| name | VARCHAR(60) | Pflicht, je Mandant eindeutig |

`recipe_category(recipe_id, category_id)` – PK aus beiden; Löschen einer Kategorie entfernt nur
Zuordnungen.

## recipe_image (Rezeptbild)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| recipe_id | BIGINT FK → recipe (ON DELETE CASCADE, Datei wird mitgelöscht) | |
| file_ref | VARCHAR(200) | relativer Pfad `images/<tenantId>/<uuid>.<ext>` |
| content_type | VARCHAR(40) | `image/jpeg` \| `image/png` \| `image/webp` |
| position | INT | 0 = Titelbild; max. 8 Bilder je Rezept |

## shopping_item (Einkaufslisteneintrag)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| tenant_id | BIGINT FK → tenant | Pflicht |
| user_id | BIGINT FK → app_user (ON DELETE CASCADE) | Pflicht – Liste gehört genau einem Benutzer |
| name | VARCHAR(120) | Pflicht |
| name_key | VARCHAR(120) | normalisiert (klein, getrimmt) für Zusammenfassung |
| amount | DECIMAL(10,3) | optional |
| unit | VARCHAR(20) | optional |
| checked | BOOLEAN | Standard false |
| created_at | TIMESTAMP | |

**Zusammenfassung**: Beim Hinzufügen wird ein offener Eintrag mit gleichem `name_key` + `unit`
gesucht und `amount` addiert; sonst neuer Eintrag. Bezug zum Rezept wird nicht gespeichert
(gelöschte Rezepte lassen die Liste unberührt).

## audit_entry (Protokoll, optional für Administratoren)

| Feld | Typ | Regeln |
|---|---|---|
| id | BIGINT PK | |
| tenant_id | BIGINT | nullable (Systemereignisse) |
| user_id | BIGINT | nullable |
| action | VARCHAR(60) | z. B. `LOGIN_FAILED`, `TENANT_DISABLED`, `RECIPE_DELETED` |
| detail | VARCHAR(500) | |
| created_at | TIMESTAMP | |

## Indizes

- `app_user(email)` unique; `tenant(invite_code)` unique; `category(tenant_id, name)` unique
- `recipe(tenant_id, title)`; `recipe(tenant_id, prep_minutes)`
- `ingredient(recipe_id)`, `recipe_step(recipe_id)`, `shopping_item(user_id, checked)`
