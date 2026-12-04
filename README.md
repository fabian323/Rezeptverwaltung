# GourmetDesk – Rezeptverwaltung

SWP1 - Projekt von Fabian und Michael

Mandantenfähige Web-Anwendung (Spring Boot 4 + Angular 22, SQL-Datenbank H2 im Dateimodus).
Umsetzung nach `AllgemeineAnforderungen.docx`, `Rezeptverwaltung_Arbeitsstand.docx` und der Stitch-Spezifikation (Szenarien S-1 bis S-9).

## Starten

```powershell
cd backend
.\mvnw.cmd -DskipTests package
java -jar target\rezeptverwaltung-0.0.1-SNAPSHOT.jar
```

Dann http://localhost:8080 öffnen. Das gebaute Frontend liegt bereits in `backend/src/main/resources/static`.
Daten liegen in `backend/data/` und bleiben nach Neustart erhalten.

### Frontend neu bauen (nach Änderungen)

```powershell
cd frontend
npm install
npx ng build
Copy-Item dist\frontend\browser\* ..\backend\src\main\resources\static -Recurse -Force
```
Für die Entwicklung: `npx ng serve --proxy-config proxy.conf.json` (Backend läuft parallel auf 8080).

## Demo-Zugänge (werden beim ersten Start angelegt)

| Rolle | E-Mail | Passwort |
|---|---|---|
| Administrator | admin@rezept.local | admin123 |
| Mandantenadministrator (Demo-Küche) | chef@demo.local | chef123 |
| Benutzer (Demo-Küche) | koch@demo.local | koch123 |

## Dokumentation (Lieferumfang laut Pflichtenheft)

- `docs/Handbuch.md` – Benutzer- und Administrationshandbuch inkl. Backup/Wiederherstellung
- `docs/API.md` – REST-API und JSON Recipe Schema
- `docs/schema.sql` – relationales Datenmodell

## Umfang

- **Administrator**: Mandanten anlegen/ändern/löschen (inkl. Mandantenadministrator, Lizenz, Rezeptrichtlinien)
- **Mandantenadministrator**: Benutzer und Kategorien des eigenen Mandanten verwalten
- **Benutzer**: Rezepte anlegen/bearbeiten/löschen (Validierung mit Hervorhebung), Suche (live), Filter (Kategorie + Dauer),
  Portionsrechner, Mehrfachauswahl, Einkaufsliste (aggregiert), PDF-Export (mehrere Rezepte in einem Dokument),
  JSON-Import/-Export, Dark/Light-Mode, Deutsch/Englisch (im Benutzerprofil gespeichert)
- **OCR + KI**: Foto einer Kochbuchseite → editierbarer Entwurf. Benötigt die Umgebungsvariable `ANTHROPIC_API_KEY`
  (Claude-Vision-API, Internetverbindung nötig). Ohne Key erscheint eine klare Fehlermeldung.

- **Bewertungen, Notizen, Schlagwörter:** Sterne (Durchschnitt im Mandanten), private Notiz je Benutzer, Tags mit Filter (`★ 4+`, `#tag`).
- **Fotos:** bis 8 je Rezept, Hauptbild wählbar, wischbare Galerie mit Vollbild.
- **Einkaufsliste:** „Meine Liste“ und „Gemeinsam“ (für alle Mitglieder des Mandanten, wird alle 15 s aktualisiert), Artikel von Hand hinzufügen.
- **Rezept von Webseite:** Editor → „Von Webseite“ (schema.org/Recipe, optional KI als Fallback); geschützt gegen Zugriffe auf lokale Adressen.
- **Login-Schutz:** nach 5 Fehlversuchen (pro E-Mail) 15 Minuten Sperre; Passwort ändern unter Einstellungen (macht andere Geräte-Tokens ungültig).
- **Postfach** mit Zähler in der Kopfzeile.

## Betrieb auf dem NAS (Synchronisation Laptop + Handy)

Es gibt genau **einen Server** (auf dem NAS) mit der Datenbank. Laptop und Handy greifen beide darauf zu – dadurch sind
alle Geräte automatisch synchron (Rezeptdaten werden nie lokal zwischengespeichert).

Java läuft direkt auf dem NAS (Java 21+ nötig), nur im Heimnetz:

1. Nach Änderungen neu bauen: `cd backend; .\mvnw.cmd -DskipTests package` und das Jar nach
   `nas-deploy\rezeptverwaltung.jar` kopieren.
2. Den Ordner `nas-deploy` aufs NAS kopieren (z. B. nach `\\nas\rezepte`) und dort `./start.sh` ausführen
   (per SSH, oder als Autostart-/Aufgabenplaner-Eintrag des NAS beim Hochfahren).
3. Erreichbar unter **http://nas:8085/index.html**. Die Datenbank liegt im Ordner `data/` neben dem Jar.

Umgebungsvariablen: `PORT` (Standard 8085), `DATA_DIR`, `ANTHROPIC_API_KEY` (optional, für OCR/KI), `JWT_SECRET` (optional).

### Neue Version einspielen (Update)

1. Auf dem NAS `./start.sh` stoppen (Prozess beenden) – die `.jar` ist solange gesperrt.
2. Nur `rezeptverwaltung.jar` durch die neue Datei ersetzen. **Der Ordner `data/` bleibt unverändert** (Datenbank, Backups, `jwt.secret`).
3. `./start.sh` starten. Stehen Datenbank-Änderungen an (Flyway-Migrationen `db/migration/V*.sql` im Jar), legt das Programm **vorher
   automatisch** eine Sicherung in `data/backups/pre-update/` an (ZIP + Kopie von `jwt.secret`, die letzten 5 bleiben erhalten) und
   migriert dann. Schlägt die Sicherung fehl, wird nichts verändert und das Programm startet nicht.
4. Zurück zur alten Version: Server stoppen, alte `.jar` einspielen, aus `data/backups/pre-update/` das ZIP wiederherstellen
   (Anleitung siehe `docs/Handbuch.md`, Kapitel 10).

**Anmeldungen bleiben beim Update gültig:** Das Signaturgeheimnis der Logins liegt in `data/jwt.secret` (wird beim ersten Start erzeugt) bzw.
in `JWT_SECRET`. Solange diese Datei/Variable bleibt, müssen sich Benutzer nach Neustarts und Updates nicht neu anmelden. Die Datei gehört
zu den Dateien, die man mitsichert; wer sie löscht, meldet alle Benutzer ab.

**Hinweis (Version mit Flyway):** Datenbanken einer älteren Programmversion (ohne Flyway) werden nicht übernommen. Beim ersten Start mit
einer solchen DB erscheint eine klare Fehlermeldung – den Ordner `data/` umbenennen, dann entsteht eine frische Datenbank.

**Handy-App (PWA):** Im Handy-Browser `http://nas:8085/index.html` öffnen → Menü → „Zum Startbildschirm hinzufügen“.
Die App startet danach im Vollbild. Die Anmeldung bleibt 90 Tage gültig.
Komfortabler: *Einstellungen → „App auf dem Handy installieren“* (Installationsbutton bzw. Anleitung für Android/iPhone).

**Offline:** Rezepte, Kochmodus und Einkaufsliste bleiben ohne Netz lesbar (Service Worker cached GET-Antworten der API,
`gd-api`; beim Logout geleert). Abhaken in der Einkaufsliste wird offline in einer Warteschlange gespeichert und beim
Wiederverbinden gesendet. Alle anderen Schreibaktionen benötigen Verbindung.

## Getroffene Entscheidungen zu den „offenen Entscheidungen“

- Synchronisation: zentraler Server auf dem NAS, Clients = Browser (Laptop) und PWA (Handy)
- OCR/KI: Claude Vision API (ein Schritt: Texterkennung + Strukturierung)
- Bilder: als Data-URL in der Datenbank (auf max. 1000 px verkleinert)
- PDF: ein oder mehrere ausgewählte Rezepte in einem Dokument
- Smartphone: installierbare Web-App (PWA) statt nativer App

## Pflichtenheft V3.1 – Abgleich

JWT (stateless) + BCrypt, Registrierung, Mandantentrennung, Rollen (Benutzer ändern nur eigene Rezepte), mehrere Kategorien/Bilder je Rezept,
Volltextsuche inkl. Schritte, Kachel-/Listenansicht, persistente synchrone Einkaufsliste, PDF mit optionaler Einkaufsliste,
JSON-Recipe-Schema, Hell/Dunkel/System + DE/EN (Kopfzeile + Einstellungen), tägliches Backup (03:00, 14 Stück).

**TLS/HTTPS** (Pflichtenheft 4.6): im Heimnetz läuft der Server über HTTP. Für HTTPS einen Keystore ablegen und mit
`SERVER_SSL_KEY_STORE`, `SERVER_SSL_KEY_STORE_PASSWORD` (optional `SERVER_SSL_KEY_STORE_TYPE=PKCS12`) starten.
