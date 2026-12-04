# Rezeptverwaltung – Neuaufbau mit Spec Kit

SWP1 - Projekt von Fabian und Michael

Dieser Ordner enthält den Neuaufbau der Rezeptverwaltung nach Spec-Driven Development mit
[GitHub Spec Kit](https://github.com/github/spec-kit). Die bisherige Version liegt in `../backend` und `../frontend`.

## Einrichten
Voraussetzungen: Python 3.11+, [uv](https://docs.astral.sh/uv/), Git, Claude Code.

```powershell
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git
```

Claude Code **in diesem Ordner** (`speckit/`) starten, dann stehen die Skills aus `.claude/skills` zur Verfügung.

## Ablauf
1. `/speckit-constitution` – Projektgrundsätze festlegen
2. `/speckit-specify` – Anforderungen beschreiben (was und warum)
3. `/speckit-clarify` – offene Punkte klären (optional)
4. `/speckit-plan` – technischen Plan erstellen (Tech-Stack, Architektur)
5. `/speckit-tasks` – Aufgabenliste erzeugen
6. `/speckit-analyze` – Konsistenz prüfen (optional)
7. `/speckit-implement` – umsetzen

## Demo-Zugänge
Diese Konten legt der Server nur beim allerersten Start mit leerer Datenbank an (`DataInitializer`).
Sie sind ausschließlich für die Vorführung gedacht und müssen im Betrieb geändert oder gelöscht werden.

| Rolle | Mandant | E-Mail | Passwort |
|---|---|---|---|
| Administrator | – | `admin@rezept.local` | `admin123` |
| Mandantenadministrator | Demo-Küche | `chef@demo.local` | `chef123` |
| Benutzer | Demo-Küche | `koch@demo.local` | `koch123` |
| Mandantenadministrator | Familie Schneider | `maria@familie.local` | `familie123` |
| Benutzer | Familie Schneider | `tom@familie.local` | `familie123` |

## Bauen und starten
```powershell
cd speckit
powershell -ExecutionPolicy Bypass -File .\build.ps1      # Frontend bauen, in die JAR kopieren, JAR erzeugen
$env:DATA_DIR = "$PWD\data"; $env:PORT = "8080"
java -jar backend\target\rezeptverwaltung.jar
```

Tests: `cd backend; .\mvnw.cmd test` und `cd frontend; npx ng test --watch=false`.

## Dokumentation
- [docs/Handbuch.md](docs/Handbuch.md) – Bedienung, Konfiguration, Betrieb
- [docs/API.md](docs/API.md) – REST-API mit Umsetzungsstand
- [docs/schema.sql](docs/schema.sql) – Datenbankschema (Kopie der Flyway-Migration)
- Spezifikation, Plan und Aufgaben: [specs/001-rezeptverwaltung-kernsystem/](specs/001-rezeptverwaltung-kernsystem/)

## Umsetzungsstand
| Teil | Wer | Status |
|---|---|---|
| Setup, Grundlagen (Schema, Security, Mandantentrennung) | Fabian | ✅ |
| US2 Rezepte, US3 Suche/Filter, US4 Portionen, US6 PDF | Fabian | ✅ |
| US1 Anmeldung, US7 Mandanten, US8 Einstellungen, US5 Einkaufsliste | Michael | ⏳ |
| US9/US10 (Ausbaustufe 2), Polish | gemeinsam | ⏳ |

Hinweis: Ohne US1 gibt es noch keine Login-Seite; die Oberfläche ist daher erst nach Michaels Teil
vollständig vorführbar. Die Funktionen sind über die automatischen Tests abgedeckt.
