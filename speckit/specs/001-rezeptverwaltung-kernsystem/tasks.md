---

description: "Aufgabenliste für die Umsetzung der Rezeptverwaltung (Kernsystem)"
---

# Tasks: Rezeptverwaltung – Kernsystem (Ausbaustufen 1 und 2)

**Input**: Design documents from `specs/001-rezeptverwaltung-kernsystem/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/rest-api.md,
contracts/recipe-exchange.md, quickstart.md

**Tests**: Enthalten – Constitution III verlangt automatisierte Tests je User Story (mindestens
ein Test pro P1-Akzeptanzkriterium) sowie eigene Tests für Mandantentrennung und Rollen.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

Alle Pfade relativ zu `speckit/`. Abkürzungen in den Aufgaben:

- `BE/` = `backend/src/main/java/at/htl/rezeptverwaltung/`
- `BT/` = `backend/src/test/java/at/htl/rezeptverwaltung/`
- `RES/` = `backend/src/main/resources/`
- `FE/` = `frontend/src/app/`

Feldregeln stehen kanonisch in `data-model.md` und werden als `data-model.md Entity.field` zitiert.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Projektgerüst für Backend und Frontend

- [ ] T001 Spring-Boot-4.0.x-Projekt (Java 21, Maven Wrapper) mit Web, Security, Data JPA, Validation, Flyway, H2, OpenPDF anlegen in backend/pom.xml (groupId `at.htl`, artifactId `rezeptverwaltung`, finalName `rezeptverwaltung`)
- [ ] T002 [P] Angular-22-Projekt (Standalone, Routing, Vitest) anlegen in frontend/ mit Proxy `/api` → `localhost:8080` in frontend/proxy.conf.json
- [ ] T003 [P] Basis-Konfiguration (PORT, DATA_DIR, JWT_SECRET, ANTHROPIC_API_KEY, Multipart-Limit 20 MB für JSON-Import (Bilder werden fachlich auf 10 MB geprüft, siehe T043/T097), `ddl-auto=validate`, H2-Datei `${DATA_DIR}/rezepte`) in RES/application.properties
- [ ] T004 [P] Root-.gitignore (data/, target/, node_modules/, dist/, *.log) und .editorconfig in .gitignore
- [ ] T005 [P] Build-Skript, das das Angular-Build nach RES/static kopiert und die Jar baut, in build.ps1

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Datenbank, Sicherheit, Fehlerformat und Frontend-Kern, die alle Stories brauchen

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T006 Flyway-Migration mit allen Tabellen, Fremdschlüsseln und Indizes in RES/db/migration/V1__schema.sql gemäß data-model.md: tenant.name, tenant.status, tenant.invite_code, tenant.created_at; app_user.tenant_id, app_user.email, app_user.display_name, app_user.password_hash, app_user.role, app_user.status, app_user.theme, app_user.language, app_user.password_changed_at; recipe.tenant_id, recipe.creator_id, recipe.title, recipe.description, recipe.prep_minutes, recipe.servings, recipe.language, recipe.version; ingredient.position, ingredient.name, ingredient.amount, ingredient.amount_max, ingredient.unit; recipe_step.step_no, recipe_step.text; category.tenant_id, category.name; recipe_image.file_ref, recipe_image.thumb_ref, recipe_image.content_type, recipe_image.position; shopping_item.tenant_id, shopping_item.user_id, shopping_item.name, shopping_item.name_key, shopping_item.amount, shopping_item.unit, shopping_item.checked, shopping_item.created_at; Zeitstempel und Fremdschlüssel app_user.created_at, recipe.created_at, recipe.updated_at, ingredient.recipe_id, recipe_step.recipe_id, recipe_image.recipe_id (ON DELETE CASCADE)
- [ ] T007 [P] Backup vor ausstehenden Migrationen (FlywayMigrationStrategy, Kopie nach `DATA_DIR/backups/pre-update/`) in BE/config/MigrationConfig.java
- [ ] T008 [P] Entity `Tenant` + `TenantStatus` mit Feldern aus data-model.md tenant.name, tenant.status, tenant.invite_code, tenant.created_at in BE/tenant/Tenant.java und BE/tenant/TenantRepository.java
- [ ] T009 [P] Entity `AppUser` + Enums `Role`, `UserStatus`, `Theme` gemäß data-model.md app_user.tenant_id, app_user.email (klein gespeichert), app_user.role, app_user.status, app_user.theme, app_user.language, app_user.password_changed_at in BE/user/AppUser.java und BE/user/AppUserRepository.java
- [ ] T010 [P] Einheitliches Fehlerformat `{status,message,fields}` mit Mapping 400/401/403/404/409/413/415/429/503 laut contracts/rest-api.md in BE/common/ApiError.java und BE/common/GlobalExceptionHandler.java
- [ ] T011 [P] Zweisprachige Fehlermeldungen (de/en über `Accept-Language`) in RES/messages.properties und RES/messages_en.properties
- [ ] T012 JWT-Dienst (HS256, 30 Tage, Claims userId/tenantId/role/iatMs, Schlüssel aus JWT_SECRET oder `DATA_DIR/jwt.secret`) laut research.md R-03 in BE/security/JwtService.java
- [ ] T013 Token-Filter, der Tokens mit `iatMs` < data-model.md app_user.password_changed_at sowie gesperrte Benutzer/deaktivierte Mandanten ablehnt, in BE/security/TokenFilter.java
- [ ] T014 `CurrentUser` (userId, tenantId, role aus dem Token – einzige Quelle für den Mandanten, research.md R-05) in BE/security/CurrentUser.java
- [ ] T015 SecurityConfig (stateless, BCrypt Stärke 10, Method Security, offene Pfade `/api/auth/login`, `/api/auth/register`, `/api/health`, statische Dateien) in BE/config/SecurityConfig.java
- [ ] T016 [P] SPA-Weiterleitung (unbekannte Nicht-API-Pfade → index.html) und Health-Endpunkt in BE/config/WebConfig.java und BE/common/HealthController.java
- [ ] T017 Startdaten: Administrator und zwei Demo-Mandanten mit je einem Mandantenadministrator und Benutzer, Zugangsdaten in der Konsole; nur über TenantRepository/AppUserRepository (T008, T009) und BCrypt (T015), keine Service-Logik aus US7 (T076/T078), in BE/config/DataInitializer.java
- [ ] T018 [P] Test-Basis (`@SpringBootTest` mit H2 in-memory, MockMvc, Helfer zum Anlegen von Mandanten und Benutzern über Repositories) in BT/TestSupport.java; der Login-Helfer wird erst mit T027 (US1) ergänzt
- [ ] T019 [P] API-Service mit Token-Interceptor und zentraler Fehlertext-Funktion (inkl. „Server nicht erreichbar“) in FE/core/api.service.ts und FE/core/auth.interceptor.ts
- [ ] T020 [P] Übersetzungs-Service mit DE/EN-Wörterbüchern und Laufzeit-Umschaltung (research.md R-12) in FE/core/i18n.service.ts, FE/core/i18n/de.ts und FE/core/i18n/en.ts
- [ ] T021 [P] Theme-Service (Hell/Dunkel/System über CSS-Variablen, `prefers-color-scheme`) in FE/core/theme.service.ts und frontend/src/styles.css
- [ ] T022 App-Gerüst mit Kopfzeile (Mandant/Benutzer, Sprachwähler, Theme-Schalter), Navigation (Desktop-Seitenleiste, Handy-Leiste unten) und Routen in FE/app.ts und FE/app.routes.ts

**Checkpoint**: Foundation ready – user story implementation can now begin

---

## Phase 3: User Story 1 – Anmelden und nur Daten des eigenen Mandanten sehen (Priority: P1) 🎯 MVP

**Goal**: Anmeldung mit E-Mail/Passwort, Weiterleitung zur Übersicht, strikte Mandantentrennung

**Independent Test**: Zwei Mandanten mit je einem Benutzer anmelden; jeder sieht nur eigene Daten; Fremdzugriff liefert 404 (quickstart.md A1)

### Tests for User Story 1 ⚠️

> Zuerst schreiben, müssen vor der Umsetzung fehlschlagen

- [ ] T023 [P] [US1] Login-Tests: Erfolg, falsches Passwort (neutrale Meldung), gesperrter Benutzer, deaktivierter Mandant, Sperre nach 5 Fehlversuchen (429) in BT/auth/AuthControllerTest.java
- [ ] T024 [P] [US1] Mandantentrennungs-Test, der für jeden mandantenbezogenen Endpunkt Lesen/Ändern/Löschen mit IDs des fremden Mandanten versucht (erwartet 404) – wird pro Story erweitert – in BT/TenantIsolationTest.java
- [ ] T025 [P] [US1] Komponententest Login-Seite: gültige Anmeldung navigiert zur Rezeptübersicht, Fehler zeigt Meldung ohne Navigation (US1 AC1/AC2) in FE/pages/login.page.spec.ts

### Implementation for User Story 1

- [ ] T026 [P] [US1] Login-Begrenzer (5 je E-Mail, 20 je IP, 15 min gleitend) laut research.md R-04 in BE/security/LoginAttemptLimiter.java
- [ ] T027 [US1] `POST /api/auth/login` und `GET /api/auth/me` laut contracts/rest-api.md in BE/auth/AuthController.java und BE/auth/AuthService.java
- [ ] T028 [P] [US1] Login-Seite mit Fehleranzeige und Weiterleitung zur Rezeptübersicht in FE/pages/login.page.ts
- [ ] T029 [US1] Auth-Zustand (Token speichern, Abmelden, Guard für geschützte Routen, 401 → Login) in FE/core/auth.service.ts und FE/core/auth.guard.ts

**Checkpoint**: Anmeldung funktioniert, Mandantentrennung durch Test abgesichert

---

## Phase 4: User Story 2 – Rezept anlegen, ansehen, bearbeiten, löschen (Priority: P1)

**Goal**: Rezept-CRUD mit Pflichtfeldvalidierung, Kategorien, Bildern; Berechtigung Ersteller/TA

**Independent Test**: quickstart.md A5, A6, A7

### Tests for User Story 2 ⚠️

- [ ] T030 [P] [US2] Rezept-CRUD-Tests: Pflichtfelder fehlen → 400 mit `fields`; Anlegen; Lesen; Bearbeiten durch Ersteller und TA; Bearbeiten fremdes Rezept durch U → 403; veraltete Version → 409; Löschen in BT/recipe/RecipeControllerTest.java
- [ ] T031 [P] [US2] Bild-Upload-Tests (JPEG/PNG ok, Vorschaubild mit längster Kante ≤ 400 px erzeugt, `?size=thumb` liefert Vorschau, 11 MB → 413, WebP/PDF → 415, Bild fremden Mandanten → 404, 9. Bild → 400) in BT/recipe/RecipeImageTest.java
- [ ] T032 [P] [US2] Zutaten-Parser-Tests („1/2 TL Salz“, „2-3 Stk Zwiebel“, „Salz“, „200g Mehl“) in BT/recipe/IngredientParserTest.java
- [ ] T033 [US2] Rezept-, Kategorie- und Bild-Endpunkte in BT/TenantIsolationTest.java ergänzen
- [ ] T034 [P] [US2] Persistenztest mit Datei-Datenbank in einem Temp-Ordner: Rezept mit Bild speichern, Spring-Kontext schließen und neu starten, Rezept und Bilddatei unverändert (US2 AC3, SC-005) in BT/recipe/RecipePersistenceTest.java
- [ ] T035 [P] [US2] Komponententests: Editor markiert fehlende Pflichtfelder und sendet nichts (US2 AC1); Detailseite löscht erst nach Bestätigung im Dialog (US2 AC4); ohne `canEdit` keine Bearbeiten/Löschen-Knöpfe (US2 AC5) in FE/pages/recipe-editor.page.spec.ts und FE/pages/recipe-detail.page.spec.ts

### Implementation for User Story 2

- [ ] T036 [P] [US2] Entities `Recipe`, `Ingredient`, `RecipeStep` mit optimistischer Sperre gemäß data-model.md recipe.title, recipe.description, recipe.prep_minutes, recipe.servings, recipe.language, recipe.version, recipe.creator_id, ingredient.position, ingredient.name, ingredient.amount, ingredient.amount_max, ingredient.unit, recipe_step.step_no, recipe_step.text in BE/recipe/Recipe.java, BE/recipe/Ingredient.java und BE/recipe/RecipeStep.java
- [ ] T037 [P] [US2] Entity `Category` + Repository (nur mandantengebundene Methoden) gemäß data-model.md category.tenant_id, category.name in BE/recipe/Category.java und BE/recipe/CategoryRepository.java
- [ ] T038 [P] [US2] Entity `RecipeImage` gemäß data-model.md recipe_image.file_ref, recipe_image.thumb_ref, recipe_image.content_type, recipe_image.position (zusätzlich: höchstens 8 je Rezept) in BE/recipe/RecipeImage.java
- [ ] T039 [US2] `RecipeRepository` nur mit `...AndTenantId`-Methoden (research.md R-05) in BE/recipe/RecipeRepository.java
- [ ] T040 [P] [US2] Zutaten-Parser (Bruch, Bereich, Einheit, Name) laut research.md R-08 in BE/recipe/IngredientParser.java
- [ ] T041 [US2] DTOs `RecipeInput`, `RecipeSummary`, `RecipeDetail` mit Bean Validation (mind. 1 Zutat, 1 Schritt; Grenzen aus data-model.md recipe.title, recipe.prep_minutes, recipe.servings, ingredient.amount_max ≥ ingredient.amount) in BE/recipe/RecipeDtos.java
- [ ] T042 [US2] `RecipeService` (Anlegen mit tenant/creator aus CurrentUser, Ändern/Löschen nur Ersteller oder TA, Versionsprüfung, Kategorien zuordnen) in BE/recipe/RecipeService.java
- [ ] T043 [US2] Bildspeicher unter `DATA_DIR/images/<tenantId>/` mit Typ-/Größenprüfung, Erzeugung des Vorschaubilds (data-model.md recipe_image.thumb_ref) und Löschen beider Dateien mit dem Rezept (research.md R-11) in BE/recipe/ImageStorageService.java
- [ ] T044 [US2] Endpunkte `GET/POST/PUT/DELETE /api/recipes…`, Bilder und `GET /api/images/{id}?size=thumb|full` (mit Cache-Header) laut contracts/rest-api.md in BE/recipe/RecipeController.java und BE/recipe/ImageController.java
- [ ] T045 [US2] Kategorien-Endpunkte (`GET` für U, Ändern nur TA) in BE/recipe/CategoryController.java
- [ ] T046 [P] [US2] Rezept-Detailseite (alle Angaben, Bildergalerie, Bearbeiten/Löschen nur bei `canEdit`, Löschbestätigung) in FE/pages/recipe-detail.page.ts
- [ ] T047 [P] [US2] Rezept-Editor (Pflichtfelder markiert, dynamische Zutaten-/Schrittzeilen, Kategorien, Bilder hochladen/sortieren, 409-Hinweis) in FE/pages/recipe-editor.page.ts
- [ ] T048 [P] [US2] Bestätigungsdialog als gemeinsame Komponente in FE/shared/confirm-dialog.ts
- [ ] T049 [US2] Kategorienverwaltung für TA in den Einstellungen in FE/pages/categories.page.ts

**Checkpoint**: Rezepte können vollständig verwaltet werden und überstehen einen Neustart

---

## Phase 5: User Story 3 – Rezepte überblicken, suchen und filtern (Priority: P1)

**Goal**: Kachel-/Listenansicht, Volltextsuche während der Eingabe, UND-Filter, Mehrfachauswahl

**Independent Test**: quickstart.md A8 (Testbestand mit 50 Rezepten)

### Tests for User Story 3 ⚠️

- [ ] T050 [P] [US3] Suchtests: Teilwort in Titel/Beschreibung/Zutat/Schritt, Groß-/Kleinschreibung, Kategorie UND maxMinutes UND q, keine Treffer, Mehrfachlöschen mit `skipped` in BT/recipe/RecipeSearchTest.java
- [ ] T051 [P] [US3] Komponententest Übersicht: Umschalten Kachel/Liste zeigt dieselben Rezepte (US3 AC1); Eingabe löst Suche ohne Taste aus (US3 AC2); keine Treffer → Hinweis „Keine Rezepte gefunden“ und Filter-Zurücksetzen (US3 AC4) in FE/pages/recipes.page.spec.ts

### Implementation for User Story 3

- [ ] T052 [US3] Such-/Filterabfrage (JPQL `LOWER LIKE`, DISTINCT, Kategorien UND, `maxMinutes`, Sortierung) laut research.md R-07 in BE/recipe/RecipeSearchRepository.java
- [ ] T053 [US3] `GET /api/recipes?q&categoryId&maxMinutes&sort` und `POST /api/recipes/bulk-delete` in BE/recipe/RecipeController.java
- [ ] T054 [P] [US3] Rezeptkachel und Listenzeile mit Auswahl-Checkbox, Vorschaubild über `thumbUrl` mit `loading="lazy"` in FE/shared/recipe-card.ts und FE/shared/recipe-row.ts
- [ ] T055 [P] [US3] Filterleiste (Suchfeld mit 250 ms Debounce, Kategorie-Chips, max. Dauer, Zurücksetzen) in FE/shared/filter-bar.ts
- [ ] T056 [US3] Übersichtsseite (Kachel/Liste umschaltbar, „Keine Rezepte gefunden“, Mehrfachauswahl-Leiste: Löschen, PDF, Einkaufsliste) in FE/pages/recipes.page.ts

**Checkpoint**: Rezepte lassen sich schnell finden; Mehrfachauswahl steht für US5/US6 bereit

---

## Phase 6: User Story 4 – Portionen anpassen und kochen (Priority: P1)

**Goal**: Portionsrechner 1–99 ohne Änderung des gespeicherten Rezepts

**Independent Test**: quickstart.md A9 (4 → 6 Portionen, 200 g → 300 g)

### Tests for User Story 4 ⚠️

- [ ] T057 [P] [US4] Unit-Tests für Skalierung und Anzeige (200 g ×1,5; Bereich 2–3 ×2; mengenlos unverändert; Rundung 2 Stellen; ½/¼/⅓) in FE/core/scaling.spec.ts
- [ ] T058 [P] [US4] Komponententest Portionsregler: 4 → 6 Portionen ändert angezeigte Mengen und löst keinen Speicheraufruf aus (US4 AC1/AC3) in FE/shared/servings-control.spec.ts
- [ ] T059 [P] [US4] Komponententest Kochansicht: übernimmt gewählte Portionszahl, zeigt skalierte Zutaten, dann je einen Schritt mit Weiter/Zurück; fordert Wake-Lock an und läuft ohne Wake-Lock-Unterstützung fehlerfrei (US4 AC4) in FE/pages/cook.page.spec.ts

### Implementation for User Story 4

- [ ] T060 [P] [US4] Skalierungs- und Formatierungsfunktionen (research.md R-08, Eingabe innerhalb data-model.md recipe.servings) in FE/core/scaling.ts
- [ ] T061 [US4] Portionsregler (−/+ und Eingabe) in der Detailansicht, Mengen live umrechnen in FE/shared/servings-control.ts und FE/pages/recipe-detail.page.ts
- [ ] T062 [US4] Kochansicht (US4 AC4): skalierte Zutaten, dann ein Schritt pro Bildschirm in großer Schrift mit Weiter/Zurück, Bildschirm bleibt an per Wake-Lock (falls unterstützt, bei Rückkehr in die App neu anfordern) in FE/pages/cook.page.ts

**Checkpoint**: Portionsrechner korrekt in Detail- und Kochansicht

---

## Phase 7: User Story 5 – Einkaufsliste aus mehreren Rezepten (Priority: P1)

**Goal**: Zusammengefasste persönliche Einkaufsliste, abhaken, ergänzen, leeren

**Independent Test**: quickstart.md A10

### Tests for User Story 5 ⚠️

- [ ] T063 [P] [US5] Tests: 2× 200 g Mehl → 400 g; unterschiedliche Einheiten getrennt; Portionen berücksichtigt; abhaken bleibt; Liste anderer Benutzer unsichtbar; nach Rezeptlöschung bleibt Liste; Rezepte zu einer bestehenden Liste hinzufügen rechnet die Mengen ein (US5 AC4) in BT/shopping/ShoppingControllerTest.java
- [ ] T064 [US5] Einkaufslisten-Endpunkte in BT/TenantIsolationTest.java ergänzen (auch fremder Benutzer im selben Mandanten → 404)

### Implementation for User Story 5

- [ ] T065 [P] [US5] Entity `ShoppingItem` + Repository (nur `...ByUserId`) gemäß data-model.md shopping_item.tenant_id, shopping_item.user_id, shopping_item.name, shopping_item.name_key, shopping_item.amount, shopping_item.unit, shopping_item.checked in BE/shopping/ShoppingItem.java und BE/shopping/ShoppingItemRepository.java
- [ ] T066 [US5] Zusammenfassungslogik (Schlüssel data-model.md shopping_item.name_key + shopping_item.unit, nur offene Einträge addieren) laut research.md R-09 in BE/shopping/ShoppingService.java
- [ ] T067 [US5] Endpunkte `/api/shopping…` inkl. `from-recipes` laut contracts/rest-api.md in BE/shopping/ShoppingController.java
- [ ] T068 [US5] Einkaufslisten-Seite (abhaken, manuell ergänzen, löschen, erledigte/alle leeren; handyoptimiert) und Aktion „Einkaufsliste generieren“ aus der Mehrfachauswahl in FE/pages/shopping.page.ts und FE/pages/recipes.page.ts

**Checkpoint**: Einkaufsliste funktioniert am Handy und im Browser

---

## Phase 8: User Story 6 – Rezepte als PDF teilen (Priority: P1)

**Goal**: PDF mit einem oder mehreren Rezepten, Einkaufsliste standardmäßig angehängt

**Independent Test**: quickstart.md A11

### Tests for User Story 6 ⚠️

- [ ] T069 [P] [US6] PDF-Tests: Content-Type, Seitenzahl > 0, Text enthält Titel/Zutaten/Schritte, mit/ohne Einkaufsliste, fremde Rezept-ID → 404 in BT/exchange/PdfExportTest.java

### Implementation for User Story 6

- [ ] T070 [US6] PDF-Erzeugung mit OpenPDF (Titelbild, Portionen, Dauer, Zutaten skaliert, Schritte, optionale zusammengefasste Einkaufsliste über ShoppingService-Logik ohne Speichern) laut research.md R-10 in BE/exchange/PdfExportService.java
- [ ] T071 [US6] `POST /api/export/pdf` in BE/exchange/ExportController.java
- [ ] T072 [US6] PDF-Export aus Detailansicht und Mehrfachauswahl mit Option „Einkaufsliste mitdrucken“ (Standard an, gespeichert pro Gerät) in FE/shared/pdf-export-dialog.ts

**Checkpoint**: Abnahmefunktion PDF erfüllt

---

## Phase 9: User Story 7 – Mandanten und Benutzer verwalten (Priority: P1)

**Goal**: Administrator verwaltet Mandanten; TA verwaltet Benutzer und Einladungscode; Selbst-Registrierung per Code

**Independent Test**: quickstart.md A2, A3, A4

### Tests for User Story 7 ⚠️

- [ ] T073 [P] [US7] Rollentests: U → 403 auf `/api/admin/**` und `/api/tenant/**`; TA → 403 auf `/api/admin/**`; TA legt Benutzer an → Benutzer gehört zum Mandanten des TA (US7 AC2); letzter TA löschen/herabstufen → 409; TA von Mandant A erhält 404 bei GET/PUT/DELETE `/api/tenant/users/{id}` und Passwort-Reset für Benutzer von Mandant B (US7 AC3) in BT/RoleAccessTest.java
- [ ] T074 [P] [US7] Mandanten-Tests: anlegen mit TA, umbenennen (Name doppelt → 409), deaktivieren → Login abgelehnt, Daten bleiben; neuer TA sieht leeren Mandanten (US7 AC1) in BT/tenant/TenantAdminControllerTest.java
- [ ] T075 [P] [US7] Registrierungs-Tests: gültiger Code → Konto im richtigen Mandanten; ungültiger/erneuerter Code → neutrale 400; abgeschaltet → 400; E-Mail doppelt → 409; Code-Raten → 429 in BT/auth/RegistrationTest.java

### Implementation for User Story 7

- [ ] T076 [US7] Mandantendienst (anlegen inkl. TA, umbenennen, Status ändern) gemäß data-model.md tenant.name, tenant.status in BE/tenant/TenantService.java
- [ ] T077 [US7] `/api/admin/tenants…` laut contracts/rest-api.md in BE/tenant/TenantAdminController.java
- [ ] T078 [US7] Benutzerverwaltung des TA (anlegen, ändern, sperren, Passwort setzen, löschen mit Rezeptübertragung, Schutz letzter TA) gemäß data-model.md app_user.email, app_user.display_name, app_user.password_hash (Passwort min. 8 Zeichen), app_user.role, app_user.status in BE/user/TenantUserService.java und BE/user/TenantUserController.java
- [ ] T079 [US7] Einladungscode erzeugen/erneuern/abschalten (Alphabet ohne 0/O/1/I) laut research.md R-06 und data-model.md tenant.invite_code in BE/tenant/InviteCodeService.java und BE/user/TenantUserController.java
- [ ] T080 [US7] `POST /api/auth/register` mit Code-Prüfung und IP-Begrenzung in BE/auth/AuthController.java und BE/auth/AuthService.java
- [ ] T081 [P] [US7] Administrator-Seite Mandanten (Liste mit Zählern, anlegen, umbenennen, aktivieren/deaktivieren) in FE/pages/admin-tenants.page.ts
- [ ] T082 [P] [US7] TA-Seite Team (Benutzerliste, anlegen, Rolle/Status ändern, Passwort zurücksetzen, löschen mit Bestätigung, Einladungscode anzeigen/erneuern/abschalten) in FE/pages/tenant-users.page.ts
- [ ] T083 [P] [US7] Registrierungsseite (Einladungscode, Name, E-Mail, Passwort) in FE/pages/register.page.ts
- [ ] T084 [US7] Rollenabhängige Navigation und Guards (Admin, TA) in FE/core/role.guard.ts und FE/app.ts

**Checkpoint**: System kann ohne Startdaten in Betrieb genommen werden

---

## Phase 10: User Story 8 – Darstellung und Sprache einstellen (Priority: P2)

**Goal**: Hell/Dunkel/System und DE/EN sofort wirksam und im Profil gespeichert

**Independent Test**: quickstart.md A12

### Tests for User Story 8 ⚠️

- [ ] T085 [P] [US8] Tests `PUT /api/auth/me/settings` (gültige/ungültige Werte, Persistenz) und `PUT /api/auth/me/password` (altes Token danach 401) in BT/auth/SettingsTest.java
- [ ] T086 [P] [US8] Test, dass de.ts und en.ts dieselben Schlüssel haben, in FE/core/i18n/i18n.spec.ts

### Implementation for User Story 8

- [ ] T087 [US8] Einstellungen und Passwortänderung gemäß data-model.md app_user.theme, app_user.language, app_user.password_changed_at in BE/auth/AuthController.java und BE/auth/AuthService.java
- [ ] T088 [US8] Einstellungsseite (Bereich „Darstellung“: Hell/Dunkel/System; Sprache DE/EN; Passwort ändern) mit Übernahme beim Login in FE/pages/settings.page.ts und FE/core/auth.service.ts
- [ ] T089 [US8] Alle Oberflächentexte aus vorherigen Stories in FE/core/i18n/de.ts und FE/core/i18n/en.ts vervollständigen

**Checkpoint**: Alle Abnahmefunktionen der Ausbaustufe 1 vorhanden

---

## Phase 11: User Story 9 – Rezepte als JSON austauschen (Priority: P3, Ausbaustufe 2)

**Goal**: Export/Import im schema.org-Recipe-Format, Import atomar

**Independent Test**: quickstart.md A15

### Tests for User Story 9 ⚠️

- [ ] T090 [P] [US9] Round-Trip-Test (Export → Import in anderem Mandanten → Felder identisch), ungültige Datei → 400 und nichts gespeichert, > 500 Rezepte → 400, Rezept ohne `totalTime`/`recipeYield` → importiert mit 30 min/4 Portionen und `warnings` in BT/exchange/JsonExchangeTest.java

### Implementation for User Story 9

- [ ] T091 [US9] Abbildung Rezept ⇄ schema.org Recipe laut contracts/recipe-exchange.md (ISO-8601-Dauer, Zutaten über IngredientParser, Ersatzwerte + `warnings` für fehlende Dauer/Portionen) in BE/exchange/SchemaOrgMapper.java
- [ ] T092 [US9] `POST /api/export/json` und `POST /api/import/json` (eine Transaktion, Kategorien bei Bedarf anlegen) in BE/exchange/ExportController.java und BE/exchange/ImportController.java
- [ ] T093 [US9] JSON-Export in Mehrfachauswahl und Importseite mit Fehlerliste in FE/pages/import.page.ts und FE/pages/recipes.page.ts

**Checkpoint**: Datenaustausch mit Fremdsystemen möglich

---

## Phase 12: User Story 10 – Rezept aus Foto oder Scan erfassen (Priority: P3, Ausbaustufe 2)

**Goal**: Bild → bearbeitbarer Entwurf; ohne API-Key ausgeblendet

**Independent Test**: quickstart.md A16

### Tests for User Story 10 ⚠️

- [ ] T094 [P] [US10] Tests mit gemocktem Extractor: Entwurf wird nicht gespeichert; 11 MB → 413; GIF → 415; Dienstfehler → 503; ohne Key `available=false` in BT/exchange/ImageImportTest.java

### Implementation for User Story 10

- [ ] T095 [P] [US10] Interface `RecipeDraftExtractor` (austauschbar, research.md R-16) in BE/exchange/RecipeDraftExtractor.java
- [ ] T096 [US10] Implementierung über die Anthropic Messages API (Modell konfigurierbar, JSON-Antwort → RecipeInput) in BE/exchange/ClaudeRecipeDraftExtractor.java
- [ ] T097 [US10] `POST /api/import/image` und `GET /api/import/image/available` in BE/exchange/ImportController.java
- [ ] T098 [US10] Reiter „Foto/Scan“ im Editor: Kamera/Datei, Fortschritt, Entwurf ins Formular übernehmen, verständliche Fehler mit „Erneut versuchen“ in FE/pages/recipe-editor.page.ts

**Checkpoint**: Alle User Stories umgesetzt

---

## Phase 13: Polish & Cross-Cutting Concerns

**Purpose**: Smartphone-App, Betrieb, Doku, Abnahme

- [ ] T099 [P] PWA: Manifest, Icons (any + maskable, Apple-Touch), Installationshinweis in den Einstellungen in frontend/public/manifest.webmanifest und FE/pages/settings.page.ts
- [ ] T100 Service Worker (App-Hülle network-first, GET-Cache für Rezepte/Einkaufsliste, Offline-Hinweis, Cache beim Abmelden leeren) in frontend/public/sw.js und FE/core/api.service.ts
- [ ] T101 [P] Responsives Feinschliff ab 360 px (Touch-Ziele ≥ 44 px, Safe-Area, untere Navigation) in frontend/src/styles.css
- [ ] T102 [P] Tägliches Backup 03:00 (DB + Bilder als ZIP, 14 behalten) und `/api/admin/backups` laut research.md R-14 in BE/backup/BackupService.java und BE/backup/BackupController.java
- [ ] T103 [P] Demo-Generator `POST /api/admin/demo-data` laut contracts/rest-api.md (nur Profil `dev`, inkl. Testbildern) für die Performance-Prüfung in BE/config/DemoDataController.java
- [ ] T104 [P] HTTPS-Betrieb laut research.md R-13: `server.forward-headers-strategy=native` für den NAS-Reverse-Proxy, optional `server.ssl.*` über Umgebungsvariablen, NAS-Startskript; Handbuch-Abschnitt Let's Encrypt + DDNS in RES/application.properties und deploy/start.sh
- [ ] T105 [P] Benutzer- und Administrationshandbuch (Installation, Rollen, Registrierung, Backup/Wiederherstellung, HTTPS, App installieren) in docs/Handbuch.md
- [ ] T106 [P] API-Dokumentation aus contracts/rest-api.md und SQL-Schema-Übersicht in docs/API.md und docs/schema.sql
- [ ] T107 README mit Start, Demo-Zugängen und Spec-Kit-Ablauf in README.md
- [ ] T108 Performance-Prüfung SC-003/SC-004 mit 500 Rezepten, Ergebnisse notieren in specs/001-rezeptverwaltung-kernsystem/quickstart.md
- [ ] T109 Gesamte Abnahme A1–A16 laut quickstart.md durchführen (inkl. Messung SC-010: Anteil richtig erkannter Zutatenzeilen bei 10 Fotos, Ziel ≥ 80 %) und Protokoll anlegen in specs/001-rezeptverwaltung-kernsystem/abnahme.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: keine Abhängigkeiten
- **Foundational (Phase 2)**: nach Setup – blockiert alle User Stories
- **User Stories (Phase 3–12)**: nach Foundational
- **Polish (Phase 13)**: nach den gewünschten Stories; T099–T101 können ab US3 parallel laufen

### User Story Dependencies

- **US1 (P1)**: nur Foundational
- **US2 (P1)**: Foundational; nutzt Login aus US1 für die Oberfläche (Backend-Tests unabhängig über TestSupport)
- **US3 (P1)**: braucht Rezepte aus US2
- **US4 (P1)**: braucht Detailansicht aus US2
- **US5 (P1)**: braucht Rezepte aus US2; Mehrfachauswahl-Aktion aus US3 (Seite auch ohne nutzbar)
- **US6 (P1)**: braucht US2; Einkaufsliste-im-PDF nutzt Zusammenfassung aus US5 (T066)
- **US7 (P1)**: nur Foundational + US1 (Login) – unabhängig von Rezepten
- **US8 (P2)**: nur Foundational + US1
- **US9 (P3)**: braucht US2 (IngredientParser, Rezepte)
- **US10 (P3)**: braucht Editor aus US2

### Within Each User Story

- Tests zuerst (müssen fehlschlagen), dann Entities → Services → Controller → Oberfläche
- `TenantIsolationTest` wird in jeder Story mit neuen Endpunkten erweitert (T024, T033, T064)

### Parallel Opportunities

- Setup: T002–T005 parallel nach T001
- Foundational: T007–T011, T018–T021 parallel; T012 → T013 → T014 → T015 nacheinander
- Nach Foundational können **US1 + US7 + US8** (Benutzer/Konto) und **US2 → US3/US4** (Rezepte) parallel von zwei Personen bearbeitet werden
- Innerhalb jeder Story sind alle mit [P] markierten Tests und Entities parallel

---

## Parallel Example: User Story 2

```text
# Tests gleichzeitig schreiben:
Task: "T030 Rezept-CRUD-Tests in BT/recipe/RecipeControllerTest.java"
Task: "T031 Bild-Upload-Tests in BT/recipe/RecipeImageTest.java"
Task: "T032 Zutaten-Parser-Tests in BT/recipe/IngredientParserTest.java"

# Entities gleichzeitig anlegen:
Task: "T036 Recipe/Ingredient/RecipeStep in BE/recipe/"
Task: "T037 Category in BE/recipe/Category.java"
Task: "T038 RecipeImage in BE/recipe/RecipeImage.java"
Task: "T040 IngredientParser in BE/recipe/IngredientParser.java"

# Oberfläche gleichzeitig:
Task: "T046 Detailseite", "T047 Editor", "T048 Bestätigungsdialog"
```

## Parallel Example: Teamaufteilung nach Foundational

```text
Fabian:  US2 (Rezepte) → US3 (Übersicht/Suche) → US4 (Portionen) → US6 (PDF)
Michael: US1 (Login) → US7 (Verwaltung/Registrierung) → US8 (Einstellungen) → US5 (Einkaufsliste)
```

---

## Implementation Strategy

### MVP First

1. Phase 1 + 2 (Setup, Foundational)
2. US1 (Anmelden, Mandantentrennung) + US2 (Rezepte verwalten)
3. **STOP and VALIDATE**: quickstart.md A1, A5–A7 – erstes vorführbares Produkt
4. Danach US3, US4 → Kochalltag nutzbar

### Umfang und Zeitbedarf (realistisch für 2 Personen)

- **Pflicht für die Abnahme (Pflichtenheft 4.4)**: Phase 1–10 (Setup bis US8) und aus Phase 13
  PWA, Backup, HTTPS, Handbuch, Abnahme – rund 90 Aufgaben.
- **Nur bei verbleibender Zeit**: Phase 11–12 (US9 JSON, US10 Foto-Import, Ausbaustufe 2).
- Grobe Schätzung: Setup + Foundational ≈ 1–2 Wochen gemeinsam, danach je Story 2–5 Tage pro
  Person. Zeitplan vor Beginn mit der Lehrkraft abgleichen und nach dem MVP neu bewerten; wenn es
  knapp wird, zuerst Ausbaustufe 2 streichen, nie Tests oder Mandantentrennung.

### Incremental Delivery

1. MVP (US1 + US2)
2. \+ US3, US4 → Suchen und Kochen
3. \+ US5, US6 → Einkaufen und Teilen
4. \+ US7, US8 → vollständige Ausbaustufe 1 (Abnahme laut Pflichtenheft 4.4)
5. \+ Phase 13 (PWA, Backup, Doku) → NAS-Betrieb
6. \+ US9, US10 → Ausbaustufe 2, falls Zeit bleibt

---

## Notes

- [P] = andere Dateien, keine offenen Abhängigkeiten
- Jede Aufgabe auf Feature-Branch, Pull Request mit Review durch die andere Person (Constitution)
- Nach jeder Story: `mvnw test`, `ng test`, betroffene quickstart-Szenarien durchspielen
- Feldregeln nur in data-model.md ändern, nicht in Aufgaben duplizieren
