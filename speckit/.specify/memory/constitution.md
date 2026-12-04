# Rezeptverwaltung (GourmetDesk) Constitution

## Core Principles

### I. Spec-First
Jede Funktion entsteht nach dem Spec-Kit-Ablauf: `/speckit-specify` → (`/speckit-clarify`) →
`/speckit-plan` → `/speckit-tasks` → `/speckit-implement`.
- Es wird KEIN Produktivcode geschrieben, für den es keine Spezifikation unter `specs/` gibt.
- Spezifikationen beschreiben *was* und *warum* aus Sicht der Nutzer:innen, nicht *wie*.
- Jede User Story hat prüfbare Akzeptanzkriterien (Gegeben / Wenn / Dann).
- Ändert sich eine Anforderung, wird zuerst die Spezifikation angepasst, dann der Code.

Begründung: Das Projekt wird bewusst neu und nachvollziehbar aufgebaut; Spezifikation, Plan
und Aufgaben sind die Dokumentation für Lehrkraft und Team.

### II. Mandantentrennung & Sicherheit (NON-NEGOTIABLE)
- Daten eines Mandanten (Kochraum/Haushalt) DÜRFEN für Benutzer:innen anderer Mandanten nie
  sichtbar oder änderbar sein; jede Abfrage filtert serverseitig nach Mandant.
- Rollen: Administrator (systemweit), Mandantenadministrator, Benutzer. Berechtigungen werden im
  Backend geprüft – das Frontend blendet nur aus.
- Passwörter nur als BCrypt-Hash; Anmeldung über signierte Tokens; Fehlversuche werden begrenzt.
- Geheimnisse (API-Keys, Token-Schlüssel, Datenbank) stehen NIE im Repository, sondern in
  Umgebungsvariablen bzw. im Datenordner.
- Externe URLs (z. B. Rezept-Import) werden gegen Zugriffe ins interne Netz abgesichert.

Begründung: Mehrere Haushalte/Küchen teilen sich einen Server; ein Datenleck wäre der
schwerste denkbare Fehler.

### III. Testbar & nachweisbar
- Jede User Story wird durch automatisierte Tests abgesichert (Backend: Unit- und
  Integrationstests; mindestens ein Test pro Akzeptanzkriterium mit Priorität P1).
- Mandantentrennung und Rollenrechte haben eigene Tests, die fremden Zugriff gezielt versuchen.
- Ein Stand gilt nur als fertig, wenn Build und alle Tests grün sind und die Funktion einmal
  im laufenden Programm vorgeführt wurde.
- Fehler werden zuerst mit einem fehlschlagenden Test nachgestellt, dann behoben.

Begründung: Das Projekt wird bewertet und von zwei Personen entwickelt; Tests verhindern, dass
Änderungen des einen die Arbeit des anderen still kaputt machen.

### IV. Selbst gehostet & datensparsam
- Das Programm läuft als EIN ausführbares Paket auf einem Heim-NAS bzw. Laptop, ohne
  verpflichtende Cloud-Dienste.
- Daten liegen in einer lokalen SQL-Datenbank im Datenordner; Schemaänderungen nur über
  versionierte Migrationen (keine automatische Schemaerzeugung im Betrieb).
- Vor Updates wird automatisch gesichert; es gibt Backup und Wiederherstellung.
- KI-Funktionen (z. B. Rezept-Erkennung aus Fotos) sind optional; ohne API-Key funktioniert
  alles andere vollständig.

Begründung: Rezepte und Familiendaten bleiben zu Hause; das System muss ohne Fachwissen
betreibbar und wiederherstellbar sein.

### V. Handy-tauglich & einfach
- Die Oberfläche funktioniert auf Handy (ab 360 px Breite) und Laptop gleichermaßen und ist
  als App installierbar (PWA).
- Rezepte und Einkaufsliste bleiben ohne Verbindung lesbar; Fehler zeigen eine verständliche
  Meldung statt einer leeren Seite.
- Sprache der Oberfläche: Deutsch (Englisch als Option); Texte sind kurz und alltagsnah.
- Einfachheit vor Vollständigkeit (YAGNI): keine Funktion, Bibliothek oder Schicht ohne
  konkrete User Story; zusätzliche Komplexität wird im Plan begründet.

Begründung: Das Programm wird in der Küche und im Supermarkt am Handy benutzt, oft mit
schlechtem Empfang.

## Technische Rahmenbedingungen

- Backend: Java 21+ mit Spring Boot, REST-API mit JSON, Spring Security.
- Frontend: Angular (Standalone-Komponenten), ausgeliefert vom Backend als statische Dateien.
- Datenbank: H2 im Dateimodus mit Flyway-Migrationen; SQL-Schema wird in `docs/` dokumentiert.
- Build: Maven Wrapper (`mvnw`) bzw. `npm`; Ergebnis ist eine einzelne `.jar`.
- Konfiguration nur über Umgebungsvariablen (z. B. `PORT`, `DATA_DIR`, `JWT_SECRET`,
  `ANTHROPIC_API_KEY`).
- Abweichungen vom Tech-Stack werden im jeweiligen `plan.md` begründet und hier nachgetragen.

## Entwicklungsablauf & Qualität

- Team: Fabian und Michael (SWP1). Gearbeitet wird auf Feature-Branches; `main` enthält nur
  Stände mit grünem Build.
- Jede Änderung an `main` läuft über einen Pull Request, den die jeweils andere Person prüft.
- Spec-Kit-Artefakte (`spec.md`, `plan.md`, `tasks.md`) werden mit dem Code committet.
- Pro Feature werden Benutzerhandbuch und API-Dokumentation aktualisiert.
- Commit-Nachrichten beschreiben kurz *was* und *warum* (Deutsch).

## Governance

- Diese Constitution hat Vorrang vor allen anderen Vorgaben im Projekt. Jeder Plan enthält
  einen „Constitution Check“; Verstöße müssen dort begründet oder behoben werden.
- Änderungen erfolgen über `/speckit-constitution`, als eigener Commit und mit Zustimmung
  beider Teammitglieder.
- Versionierung nach SemVer: MAJOR = Grundsatz entfernt oder grundlegend geändert,
  MINOR = Grundsatz/Abschnitt neu oder wesentlich erweitert, PATCH = Klarstellungen.
- Bei jedem Pull Request wird geprüft, ob die Grundsätze I–V eingehalten sind.

**Version**: 1.0.0 | **Ratified**: 2026-12-04 | **Last Amended**: 2026-12-04
