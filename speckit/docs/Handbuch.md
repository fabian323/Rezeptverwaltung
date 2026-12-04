# Handbuch – Rezeptverwaltung

> **Stand:** Ausbaustufe 1, Teil Fabian (Rezepte, Suche/Filter, Portionsrechner, PDF-Export).
> Abschnitte mit *(folgt)* werden mit den noch offenen User Stories ergänzt
> (Anmeldung/Rollen US1, Einkaufsliste US5, Mandanten US7, Einstellungen US8, Backup, HTTPS).
> Vollständige Aufgabe: T105 in `specs/001-rezeptverwaltung-kernsystem/tasks.md`.

## 1. Installation und Start

Voraussetzungen: Java 21 oder neuer, für den Build zusätzlich Node.js 24 und npm.

```powershell
cd speckit
powershell -ExecutionPolicy Bypass -File .\build.ps1   # Frontend bauen, ins Backend kopieren, JAR erzeugen
$env:DATA_DIR = "$PWD\data"; $env:PORT = "8080"
java -jar backend\target\rezeptverwaltung.jar
```

Danach im Browser `http://localhost:8080` öffnen.

### Konfiguration (Umgebungsvariablen)

| Variable | Bedeutung | Standard |
|---|---|---|
| `PORT` | HTTP-Port | `8080` |
| `DATA_DIR` | Ordner für Datenbank (`rezepte.mv.db`), Bilder (`images/`) und JWT-Schlüssel | `./data` |
| `JWT_SECRET` | Schlüssel für Anmelde-Tokens; leer = wird einmalig zufällig erzeugt und in `DATA_DIR/jwt.secret` gespeichert | leer |
| `ANTHROPIC_API_KEY` | optional, nur für den Foto-Import (Ausbaustufe 2) | leer |

Alle Daten liegen in `DATA_DIR`. Dieser Ordner wird **nicht** ins Git eingecheckt. Für eine Sicherung
reicht es vorerst, den Server zu stoppen und den Ordner zu kopieren. Automatisches Backup *(folgt)*.

### Datenbank-Updates
Das Schema wird mit Flyway verwaltet (`backend/src/main/resources/db/migration`). Neue Versionen
spielen ihre Migrationen beim Start automatisch ein. Eine Übersicht des Schemas steht in
[schema.sql](schema.sql).

## 2. Anmeldung, Rollen und Registrierung *(folgt mit US1)*

Geplant: Anmeldung mit E-Mail und Passwort, Rollen Administrator / Mandantenadministrator /
Benutzer, Registrierung nur mit Einladungscode (`XXXX-XXXX`). Demo-Zugänge siehe [README](../README.md).

## 3. Rezepte

### Übersicht (`/rezepte`)
- Umschalten zwischen **Kacheln** (mit Vorschaubild) und **Liste**; die Wahl bleibt gespeichert.
- **Suche** im Titel, in der Beschreibung und in den Zutaten. Ergebnisse erscheinen beim Tippen.
- **Filter**: eine oder mehrere Kategorien (alle müssen zutreffen) und maximale Zubereitungszeit.
- **Sortierung**: nach Titel, neueste zuerst oder nach Zubereitungszeit.
- **Mehrfachauswahl**: mehrere Rezepte markieren, dann gemeinsam löschen oder als PDF exportieren.
  Beim Löschen werden nur Rezepte gelöscht, die man bearbeiten darf; die übrigen werden gemeldet.

### Rezept anlegen und bearbeiten (`/rezepte/neu`, `/rezepte/:id/bearbeiten`)
- Pflicht: Titel (max. 150 Zeichen), Zubereitungszeit (1–1440 Minuten), Portionen (1–99),
  mindestens eine Zutat und ein Zubereitungsschritt.
- **Zutaten** werden zeilenweise mit Menge, optionaler Höchstmenge (Bereich wie „2–3“), Einheit und
  Name eingetragen. Ohne Menge gilt die Zutat als „nach Geschmack“.
- **Kategorien** zuordnen (beliebig viele).
- **Bilder**: JPEG oder PNG, max. 10 MB und 40 Megapixel, bis zu 8 Bilder pro Rezept.
  Das erste Bild ist das Titelbild; die Reihenfolge lässt sich ändern. Für die Übersicht wird
  automatisch ein kleines Vorschaubild erzeugt.
- Bearbeiten und Löschen dürfen nur der Ersteller und Mandantenadministratoren.
- Bearbeiten zwei Personen gleichzeitig dasselbe Rezept, bekommt die zweite beim Speichern einen
  Hinweis, dass das Rezept inzwischen geändert wurde (keine stillen Überschreibungen).

### Kategorien (`/kategorien`)
Kategorien gelten für den ganzen Mandanten. Anlegen, Umbenennen und Löschen ist Sache des
Mandantenadministrators. Beim Löschen einer Kategorie bleiben die Rezepte erhalten, nur die
Zuordnung entfällt.

> Hinweis zum aktuellen Stand: Solange die Rollen aus US1 im Frontend fehlen, werden die
> Verwaltungsknöpfe allen angezeigt; das Backend lehnt die Aktion für normale Benutzer trotzdem ab.

## 4. Portionsrechner und Kochansicht
- In der Rezeptansicht die Portionszahl mit **−/+** ändern. Alle Mengen werden umgerechnet und
  sinnvoll gerundet (Brüche wie ½, ¼; Bereiche wie „2–3“ werden mitgerechnet; Zutaten ohne Menge
  bleiben unverändert).
- **Kochansicht** (`/rezepte/:id/kochen?portionen=n`): große Schrift, Schritt für Schritt, für das
  Handy in der Küche gedacht. Der Bildschirm bleibt dabei eingeschaltet, sofern der Browser das
  unterstützt.

## 5. PDF-Export
- In der Rezeptansicht oder über die Mehrfachauswahl in der Übersicht „PDF“ wählen.
- Optional wird eine **Einkaufsliste** angehängt, in der gleiche Zutaten (gleicher Name und gleiche
  Einheit) zusammengezählt werden. Die Wahl wird im Browser gespeichert.
- Die eingestellte Portionszahl wird im PDF übernommen.

## 6. Einkaufsliste *(folgt mit US5)*
## 7. Einstellungen: Hell/Dunkel, Sprache, Passwort *(folgt mit US8)*
## 8. Mandanten- und Benutzerverwaltung *(folgt mit US7)*
## 9. Backup und Wiederherstellung *(folgt)*
## 10. Betrieb auf dem NAS mit HTTPS *(folgt, siehe research.md R-13)*
## 11. App auf dem Handy installieren *(folgt)*
