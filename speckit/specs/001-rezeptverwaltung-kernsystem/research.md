# Research: Rezeptverwaltung – Kernsystem

Alle Punkte aus „Technical Context“ sind entschieden; es bleiben keine offenen Klärungen.
Erfahrungswerte stammen auch aus dem Vorgängerprototyp im Repository (`../backend`, `../frontend`).

## R-01 Backend-Framework und Version
- **Decision**: Spring Boot 4.0.x mit Java 21 (Mindestversion), Maven Wrapper.
- **Rationale**: Pflichtenheft 2.6 schreibt Spring Boot verbindlich vor; 4.0.x ist aktuell und im
  Prototyp erprobt (Jackson 3, Flyway-Starter, Security 7). Java 21 ist LTS und auf NAS verfügbar.
- **Alternatives considered**: Spring Boot 3.5 (älter, kürzerer Support); Quarkus (nicht erlaubt).

## R-02 Datenbank
- **Decision**: H2 2.x im Dateimodus, Schema ausschließlich über Flyway (`ddl-auto=validate`).
- **Rationale**: Relationale SQL-Datenbank (Pflichtenheft 2.6) ohne eigenen DB-Server – passt zur
  Constitution IV (eine `.jar`, NAS). Transaktionen und Neustartfestigkeit gegeben (FR-017).
  Backup = Kopie per `BACKUP TO` als ZIP. Wechsel auf PostgreSQL/MariaDB nur über
  `spring.datasource.*` und ggf. dialektneutrale Migrationen.
- **Alternatives considered**: PostgreSQL (zusätzlicher Dienst auf dem NAS, mehr Betriebsaufwand);
  SQLite (schwächere JPA-Unterstützung).

## R-03 Authentifizierung und Sitzung
- **Decision**: Stateless JWT (HS256), Gültigkeit 30 Tage, Claims: userId, tenantId, role,
  `iatMs`. Schlüssel aus `JWT_SECRET` oder beim ersten Start erzeugt in `DATA_DIR/jwt.secret`.
  Passwortänderung setzt `passwordChangedAt` und macht ältere Tokens ungültig.
- **Rationale**: Pflichtenheft F-12 und 3.5.2 verlangen JWT; persistenter Schlüssel verhindert
  Abmeldung aller Geräte bei Neustart. Millisekunden-Zeitstempel vermeiden den im Prototyp
  gefundenen Fehler (Sekunden-Gleichstand).
- **Alternatives considered**: Server-Sessions (widerspricht „stateless“); Refresh-Tokens
  (zusätzliche Komplexität ohne User Story).

## R-04 Passwort-Hashing und Login-Schutz
- **Decision**: BCrypt (Stärke 10) über Spring Security `PasswordEncoder`; Sperre nach 5
  Fehlversuchen je E-Mail bzw. 20 je IP innerhalb 15 Minuten (HTTP 429).
- **Rationale**: F-12/3.6.3 fordern BCrypt mit Salt; FR-008 verlangt Sperre.
- **Alternatives considered**: Argon2 (nicht gefordert, zusätzliche Abhängigkeit).

## R-05 Mandantentrennung
- **Decision**: Jede mandantenbezogene Tabelle hat `tenant_id NOT NULL`; Repositories bieten nur
  Methoden mit `tenantId`-Parameter (z. B. `findByIdAndTenantId`); der Mandant kommt ausschließlich
  aus dem Token (`CurrentUser`), nie aus Request-Parametern. Fremde IDs liefern 404 (nicht 403),
  damit keine Existenz verraten wird.
- **Rationale**: Einfach prüfbar und in Tests (`TenantIsolationTest`) systematisch abdeckbar;
  erfüllt SC-001.
- **Alternatives considered**: Hibernate-Filter/`@TenantId` (magisch, schwer zu testen); eigene
  DB je Mandant (zu aufwendig für H2/NAS).

## R-06 Einladungscode (FR-007)
- **Decision**: Pro Mandant ein zufälliger 8-stelliger Code aus Großbuchstaben/Ziffern ohne
  verwechselbare Zeichen (z. B. `K7QF-M2XP`), erneuerbar und abschaltbar. Registrierung mit
  falschem Code → neutrale Meldung, zählt für die IP-Sperre aus R-04.
- **Rationale**: Klärung vom 2026-12-04; ~10^12 Möglichkeiten + Sperre verhindern Raten.
- **Alternatives considered**: E-Mail-Einladungslinks (benötigt Mailversand, nicht gefordert).

## R-07 Volltextsuche und Filter
- **Decision**: Suche serverseitig mit JPQL `LOWER(...) LIKE %q%` über Titel, Beschreibung,
  Zutatenbezeichnung und Schritttext (DISTINCT), kombiniert mit Kategorie- und Dauerfilter (UND).
  Frontend sendet mit 250 ms Debounce.
- **Rationale**: Bei ≤ 500 Rezepten je Mandant in H2 deutlich unter 0,5 s (SC-004); keine
  zusätzliche Suchmaschine nötig (Constitution V).
- **Alternatives considered**: H2-Lucene-Volltext / Elasticsearch (Overkill); reine Client-Suche
  (lädt alle Details, schlechter am Handy).

## R-08 Portionsrechner und Mengen
- **Decision**: Menge wird als Dezimalzahl (`DECIMAL(10,3)`, optional) plus Einheit gespeichert;
  Brüche („1/2“) und Bereiche („2–3“) werden beim Eingeben geparst (Bereich: `amount` + `amountMax`).
  Skalierung im Frontend: `menge × neu / original`, Anzeige gerundet auf max. 2 Nachkommastellen,
  bei kleinen Werten als Bruch (½, ¼, ⅓).
- **Rationale**: Sofortige Anzeige ohne Serveraufruf; gespeichertes Rezept bleibt unverändert
  (FR-030).
- **Alternatives considered**: Menge als Freitext (nicht skalierbar).

## R-09 Einkaufsliste – Zusammenfassung
- **Decision**: Zusammenfassung serverseitig: Schlüssel = normalisierte Bezeichnung
  (klein, getrimmt) + Einheit; gleiche Schlüssel werden addiert, ungleiche Einheiten bleiben
  getrennt. Mengenlose Zutaten werden einmal geführt. Jeder Benutzer hat genau eine Liste.
- **Rationale**: Spec US 5 und SC-007; keine Einheitenumrechnung, um Fehler zu vermeiden.
- **Alternatives considered**: Einheitenumrechnung g↔kg (später möglich, keine User Story).

## R-10 PDF-Export
- **Decision**: OpenPDF (LGPL/MPL) im Backend; ein Dokument mit allen gewählten Rezepten (Titel,
  Bild, Portionen, Dauer, Zutaten, Schritte) und optional angehängter zusammengefasster
  Einkaufsliste (Standard: an).
- **Rationale**: Einheitliches Layout auf allen Geräten, auch am Handy (Pflichtenheft 4.2 erlaubt
  PDF-Bibliotheken).
- **Alternatives considered**: Browser-Druck (uneinheitlich, am Handy schlecht); Apache PDFBox
  (mehr Low-Level-Code für Layout).

## R-11 Bilder
- **Decision**: Upload JPEG/PNG bis 10 MB, max. 8 Bilder je Rezept; gespeichert als Datei
  `DATA_DIR/images/<tenantId>/<uuid>.<ext>`, Auslieferung nur über authentifizierten Endpunkt mit
  Mandantenprüfung; Reihenfolge über `position`. Beim Upload wird mit Java ImageIO ein
  Vorschaubild (längste Kante 400 px, JPEG ~85 %) erzeugt; die Übersicht lädt nur Vorschaubilder
  mit `loading="lazy"`, das Original erst in der Detailansicht.
- **Rationale**: Pflichtenheft 3.6.2 (Bilder referenziert in DB, geringer Datenbedarf am Handy),
  hält die DB klein und das Backup einfach (Ordner + DB). Ohne Vorschaubilder würden 500 Kacheln
  mit Originalen (bis 10 MB) SC-003 (≤ 1 s) sicher verfehlen. ImageIO kann JPEG/PNG ohne
  Zusatzbibliothek lesen; WebP bräuchte eine Zusatzbibliothek und entfällt deshalb.
- **Alternatives considered**: BLOB in der DB (große Backups, langsame Übersicht); Vorschaubilder
  im Browser verkleinern (Original wird trotzdem übertragen); WebP mit TwelveMonkeys
  (zusätzliche Abhängigkeit ohne User Story).

## R-12 Frontend, Smartphone-App, i18n, Theme
- **Decision**: Angular 22 Standalone + Signals, eigenes kleines Übersetzungs-Service mit
  DE/EN-Wörterbüchern (Laufzeit-Umschaltung ohne Neuladen), Theme über CSS-Variablen und
  `prefers-color-scheme` für „System“. Smartphone = dieselbe App als PWA (Manifest, Icons,
  Service Worker mit Network-First und API-Cache für GET-Rezepte/Einkaufsliste).
  Einstellungen (Theme, Sprache) werden im Benutzerprofil gespeichert (FR-034/035).
- **Rationale**: Pflichtenheft verlangt Angular; eine Codebasis für Browser und Handy;
  Laufzeit-Sprachwechsel geht mit `@angular/localize` nur über getrennte Builds.
- **Alternatives considered**: Native Android-App (zweite Codebasis, keine Zeit);
  `@angular/localize` (Neuladen pro Sprache); ngx-translate (zusätzliche Abhängigkeit, für
  zwei Sprachen unnötig).

## R-13 Verschlüsselte Übertragung (FR-053, Pflichtenheft 4.6)
- **Decision**: Standardbetrieb über den Reverse-Proxy des NAS (z. B. Synology/QNAP) mit einem
  Let's-Encrypt-Zertifikat für eine DDNS-Domain; die Anwendung selbst lauscht dann nur lokal per
  HTTP. Alternative ohne Proxy: TLS direkt in Spring Boot (`server.ssl.*` mit PKCS12-Zertifikat
  über Umgebungsvariablen). Hinter dem Proxy werden `X-Forwarded-*`-Header ausgewertet
  (`server.forward-headers-strategy=native`). HTTP nur für die lokale Entwicklung (`localhost`).
- **Rationale**: Pflichtenheft 4.6 verlangt TLS; Browser installieren PWAs und Service Worker nur
  über HTTPS (Ausnahme `localhost`). Selbstsignierte Zertifikate werden von Handys nicht
  akzeptiert, Let's Encrypt über den NAS-Proxy ist kostenlos und erneuert sich automatisch.
- **Alternatives considered**: Selbstsigniertes Zertifikat (Warnungen, PWA-Installation am Handy
  scheitert); Tunnel-Dienste wie Tailscale-Funnel/Cloudflare (externer Dienst, Constitution IV);
  eigenes Zertifikatsmanagement in der App (zu aufwendig).

## R-14 Backup und Wiederherstellung (FR-051, SC-008)
- **Decision**: Täglich 03:00 Uhr ZIP aus DB-Backup + Bilderordner nach `DATA_DIR/backups/`,
  14 Stück aufbewahrt; zusätzlich automatisches Backup vor ausstehenden Flyway-Migrationen.
  Wiederherstellung: Server stoppen, ZIP entpacken, starten (Handbuch, < 30 min).
- **Rationale**: Erfüllt RTO ≤ 4 h deutlich; im Prototyp erprobt.
- **Alternatives considered**: Externe Backup-Tools des NAS (zusätzlich empfohlen, nicht Pflicht).

## R-15 JSON-Austausch (Ausbaustufe 2, FR-041)
- **Decision**: schema.org `Recipe` als JSON-LD (siehe contracts/recipe-exchange.md); Export als
  Array, Import validiert vollständig vor dem Speichern (alles oder nichts), Bilder als Data-URL
  optional.
- **Rationale**: Offener Standard, von vielen Rezeptseiten genutzt (Pflichtenheft 3.6.8);
  vorläufig bis zur Freigabe durch den Auftraggeber.
- **Alternatives considered**: Eigenes Format (keine Interoperabilität); RecipeML (veraltet).

## R-16 Foto-/Scan-Import (Ausbaustufe 2, FR-042/043)
- **Decision**: Bild wird an ein multimodales KI-Modell (Anthropic Messages API, aktuelles
  Claude-Modell, konfigurierbar) gesendet, das OCR und Strukturierung in einem Schritt erledigt und
  JSON im Rezeptentwurfs-Format zurückgibt. Ohne `ANTHROPIC_API_KEY` ist die Funktion
  ausgeblendet; Fehler → verständliche Meldung, manuelle Erfassung bleibt möglich.
- **Rationale**: Ein Aufruf statt OCR-Engine + KI; hohe Erkennungsqualität (SC-010); Betriebsform
  entscheidet laut Pflichtenheft Kap. 5 der Auftraggeber – Schnittstelle ist austauschbar
  (`RecipeDraftExtractor`-Interface), z. B. Tesseract + lokales Modell.
- **Alternatives considered**: Tesseract allein (keine Strukturierung, schwach bei Fotos);
  lokales LLM (hohe Hardware-Anforderung am NAS).
