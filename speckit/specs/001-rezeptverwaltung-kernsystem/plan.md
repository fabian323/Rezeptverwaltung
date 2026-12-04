# Implementation Plan: Rezeptverwaltung – Kernsystem (Ausbaustufen 1 und 2)

**Branch**: `001-rezeptverwaltung-kernsystem` | **Date**: 2026-12-04 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-rezeptverwaltung-kernsystem/spec.md`

## Summary

Mandantenfähige Rezeptverwaltung laut Pflichtenheft V3.1: Anmeldung mit Rollen (Administrator,
Mandantenadministrator, Benutzer) und Einladungscode-Registrierung, Rezept-CRUD mit Bildern und
Kategorien, Volltextsuche und Filter, Portionsrechner, Einkaufsliste, PDF-Export, Hell/Dunkel und
DE/EN (Ausbaustufe 1) sowie JSON-Austausch und Foto-/Scan-Import (Ausbaustufe 2).

Technischer Ansatz: ein Spring-Boot-Backend (REST/JSON, Spring Security mit JWT, JPA auf einer
H2-Dateidatenbank mit Flyway-Migrationen), ein Angular-Frontend als installierbare Web-App (PWA)
für Browser und Smartphone. Das gebaute Frontend wird vom Backend ausgeliefert, sodass eine einzige
`.jar` auf NAS/Laptop läuft. Mandantentrennung wird zentral im Backend erzwungen (jede Abfrage über
mandantengebundene Repository-Methoden, Mandant kommt nur aus dem Token).

## Technical Context

**Language/Version**: Java 21 LTS (läuft auch auf 25), TypeScript 5.x

**Primary Dependencies**: Spring Boot 4.0.x (Web, Security, Data JPA, Validation, Flyway),
Angular 22 (Standalone-Komponenten, Signals, Service Worker), OpenPDF (PDF-Erzeugung),
Anthropic Messages API (Ausbaustufe 2, Bild → Rezeptentwurf; optional per API-Key)

**Storage**: H2 2.x im Dateimodus (`DATA_DIR/rezepte`), Schema über Flyway; Rezeptbilder als
Dateien unter `DATA_DIR/images/`, in der DB referenziert (Pflichtenheft 3.6.2)

**Testing**: JUnit 5 + Spring Boot Test + MockMvc (Backend, inkl. Mandanten-/Rollentests),
Vitest (Angular-Unit-Tests), manuelle Abnahme laut [quickstart.md](./quickstart.md)

**Target Platform**: Server: Java-Laufzeit auf Linux-NAS oder Windows; Clients: aktuelle Browser
(Chrome, Firefox, Safari, Edge) und Android-/iPhone-Browser als installierte PWA

**Project Type**: Web-Anwendung (Backend + Frontend), ausgeliefert als eine ausführbare `.jar`

**Performance Goals**: Rezeptübersicht ≤ 1 s bei 500 Rezepten/Mandant (SC-003); Suche/Filter
≤ 0,5 s pro Eingabe (SC-004)

**Constraints**: Keine Pflicht-Cloud (KI optional); verschlüsselte Übertragung (TLS) möglich
(FR-053); tägliches Backup, Wiederherstellung ≤ 4 h (FR-051, SC-008); Bild-Upload max. 10 MB;
Smartphone ab 360 px Breite; Rezepte/Einkaufsliste offline lesbar (Constitution V)

**Scale/Scope**: bis 20 Mandanten, je bis 50 Benutzer und 500 Rezepte; ca. 15 Bildschirme

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Grundsatz | Prüfung | Status |
|---|---|---|
| I. Spec-First | Plan basiert auf spec.md (Status Draft); zwei offene Auftraggeber-Entscheidungen (Texterkennungsdienst, Recipe-Schema) sind in spec.md mit `[NEEDS CLARIFICATION]` markiert und betreffen nur US9/US10 (P3); jede Aufgabe in tasks.md wird einer User Story zugeordnet | ✅ |
| II. Mandantentrennung & Sicherheit | Mandant nur aus dem Token; alle Repository-Zugriffe mandantengebunden; Rollen per Method Security; BCrypt; Login-Sperre; Geheimnisse über Umgebungsvariablen/`DATA_DIR`; SSRF nicht relevant (kein URL-Import in dieser Spec) | ✅ |
| III. Testbar & nachweisbar | Integrationstests pro P1-Akzeptanzkriterium; eigene Testklasse `TenantIsolationTest` versucht Fremdzugriffe auf jeden Endpunkt; Abnahme per quickstart.md | ✅ |
| IV. Selbst gehostet & datensparsam | Eine `.jar`, H2-Datei, Flyway, Backup vor Migration + täglich; KI nur mit `ANTHROPIC_API_KEY` | ✅ |
| V. Handy-tauglich & einfach | PWA mit Service Worker (Offline-Lesen), responsive ab 360 px, DE/EN; keine zusätzlichen Schichten (kein Message-Broker, keine Microservices) | ✅ |
| Technische Rahmenbedingungen | Spring Boot, Angular, H2+Flyway, Maven Wrapper, eine `.jar`, Konfiguration über Umgebungsvariablen | ✅ |

**Abweichung Pflichtenheft ↔ Constitution**: Pflichtenheft 2.7/4.6 nennt einen
„SQL-Datenbankserver“. H2 im Dateimodus ist eine relationale SQL-Datenbank (erfüllt 2.6) und
vermeidet einen zusätzlichen Server auf dem NAS; über JPA/Flyway ist ein Wechsel auf
PostgreSQL/MariaDB nur eine Konfigurationsänderung (siehe research.md R-02).

**Weitere bewusste Abweichungen vom Pflichtenheft-Datenmodell (7.2)**:
- Rolle `MANDANT_ADMIN` heißt im Code `TENANT_ADMIN` (englische Bezeichner im gesamten Code);
  Oberfläche zeigt „Mandantenadministrator“.
- „Benutzername“ wird durch die E-Mail-Adresse ersetzt, weil Szenario S-6 die Anmeldung mit
  E-Mail vorsieht; zusätzlich gibt es einen Anzeigenamen (`display_name`).
- Neu gegenüber 7.2: Einladungscode am Mandanten (FR-007), Benutzer-Einstellungen Theme/Sprache
  (FR-034/035), Vorschaubild am Rezeptbild (SC-003), Versionsfeld am Rezept (gleichzeitiges
  Bearbeiten).

**Re-Check nach Phase 1**: Datenmodell und Schnittstellen eingehalten – alle Tabellen außer
`app_user` (Administrator) tragen `tenant_id`; alle Endpunkte außer Login/Registrierung/Health
verlangen ein Token; keine neuen Abhängigkeiten außerhalb des Tech-Stacks. ✅

## Project Structure

### Documentation (this feature)

```text
specs/001-rezeptverwaltung-kernsystem/
├── spec.md              # Spezifikation (/speckit-specify)
├── plan.md              # Dieser Plan (/speckit-plan)
├── research.md          # Phase 0: Entscheidungen
├── data-model.md        # Phase 1: Datenmodell
├── quickstart.md        # Phase 1: Start- und Abnahmeanleitung
├── contracts/
│   ├── rest-api.md      # REST-Endpunkte, Rollen, Fehlerformat
│   └── recipe-exchange.md  # JSON-Austauschformat (schema.org Recipe)
├── checklists/requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root = `speckit/`)

```text
backend/
├── pom.xml, mvnw, mvnw.cmd
└── src/
    ├── main/java/at/htl/rezeptverwaltung/
    │   ├── config/          # Security, Flyway-Backup, Web (SPA-Routing), Properties
    │   ├── security/        # JwtService, TokenFilter, CurrentUser, LoginAttemptLimiter
    │   ├── tenant/          # Mandant: Entity, Repository, Service, Controller (Admin)
    │   ├── user/            # Benutzer, Rollen, Einladungscode, Einstellungen
    │   ├── recipe/          # Rezept, Zutat, Schritt, Kategorie, Bild, Suche, Portionsrechner
    │   ├── shopping/        # Einkaufsliste inkl. Zusammenfassung
    │   ├── exchange/        # PDF-Export, JSON-Import/-Export, OCR/KI-Entwurf
    │   ├── backup/          # tägliches Backup, Wiederherstellung
    │   └── common/          # Fehlerformat, Validierung
    ├── main/resources/
    │   ├── application.properties
    │   ├── db/migration/    # V1__schema.sql, V2__…
    │   └── static/          # gebautes Angular-Frontend (Build-Ausgabe)
    └── test/java/at/htl/rezeptverwaltung/
        ├── TenantIsolationTest.java
        ├── RoleAccessTest.java
        └── <je Modul>/…Test.java

frontend/
├── angular.json, package.json
├── public/              # manifest.webmanifest, Icons, sw.js
└── src/app/
    ├── core/            # api.service, auth, i18n, theme, guards, interceptor
    ├── pages/           # login, register, recipes, recipe-detail, recipe-editor,
    │                    # shopping, settings, admin-tenants, tenant-users, import
    └── shared/          # Komponenten (Kachel, Filterleiste, Portionsregler, Bestätigung)

docs/                    # Handbuch.md, API.md (aus contracts/), schema.sql
deploy/                  # start.sh (NAS), README zum Betrieb
```

**Structure Decision**: Web-Anwendung mit `backend/` und `frontend/` im Ordner `speckit/`.
Das Backend ist nach Fachmodulen (tenant, user, recipe, …) statt nach technischen Schichten
gegliedert; innerhalb jedes Moduls gelten die Schichten Controller → Service → Repository
(Pflichtenheft 3.6.7). Die Smartphone-Anwendung ist dieselbe Angular-App als PWA – kein eigenes
Projekt.

## Complexity Tracking

Keine Verstöße gegen die Constitution – Abschnitt nicht benötigt.
