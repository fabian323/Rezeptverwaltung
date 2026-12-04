# Quickstart & Abnahme: Rezeptverwaltung – Kernsystem

Anleitung zum Starten und zur Abnahme laut Pflichtenheft 4.4. Details zu Endpunkten:
[contracts/rest-api.md](./contracts/rest-api.md), Datenmodell: [data-model.md](./data-model.md).

## Voraussetzungen

- Java 21+ (`java -version`), Node.js 22+ (nur für Frontend-Entwicklung), Git
- Optional: `ANTHROPIC_API_KEY` für den Foto-Import (Ausbaustufe 2)

## Bauen und starten (Arbeitsordner `speckit/`)

```powershell
cd frontend; npm ci; npx ng build; cd ..
Copy-Item frontend\dist\frontend\browser\* backend\src\main\resources\static -Recurse -Force
cd backend; .\mvnw.cmd package; cd ..
$env:DATA_DIR = "$PWD\data"; java -jar backend\target\rezeptverwaltung.jar
```

Browser: http://localhost:8080. Beim ersten Start werden ein Administrator und zwei Demo-Mandanten
mit Benutzern angelegt (Zugangsdaten in der Konsole und im Handbuch).

Tests: `cd backend; .\mvnw.cmd test` und `cd frontend; npx ng test --watch=false` – beide müssen
grün sein (Constitution III).

## Abnahmeszenarien

| # | Szenario (Spec) | Schritte | Erwartet |
|---|---|---|---|
| A1 | Mandantentrennung (US1, SC-001) | Als Benutzer von Mandant A anmelden, ID eines Rezepts von Mandant B in der Adresse `/recipes/<id>` öffnen; `TenantIsolationTest` ausführen | „Nicht gefunden“, Test grün |
| A2 | Rollen (US7) | Als Benutzer `/admin` bzw. `/tenant/users` aufrufen | Zugriff verweigert |
| A3 | Mandant + TA anlegen (S-1) | Als Administrator Mandant „Test“ mit TA anlegen, mit TA einen Benutzer anlegen und anmelden | Benutzer sieht leeren Mandanten |
| A4 | Registrierung (FR-007) | TA zeigt Einladungscode; auf Registrierungsseite damit Konto anlegen; Code erneuern, alten erneut verwenden | Konto im richtigen Mandanten; alter Code abgelehnt |
| A5 | Rezept anlegen (US2) | Leeres Formular speichern; dann Pflichtfelder + Bild ausfüllen und speichern | Felder markiert; Rezept in Übersicht |
| A6 | Persistenz (SC-005) | Server stoppen und starten | Rezept, Bild, Einkaufsliste, Einstellungen unverändert |
| A7 | Bearbeiten/Löschen (US2) | Rezept ändern; löschen → Abfrage bestätigen; als anderer Benutzer fremdes Rezept bearbeiten | Änderung gespeichert; gelöscht erst nach Bestätigung; Bearbeiten nicht möglich |
| A8 | Suche & Filter (US3) | „basil“ tippen; Kategorie „Vegetarisch“ + max. 30 min | Treffer während Eingabe; nur passende Rezepte |
| A9 | Portionsrechner (US4) | Rezept 4 Portionen/200 g Mehl auf 6 stellen, dann „Kochen“ | 300 g; Kochansicht zeigt 300 g und Schritte einzeln |
| A10 | Einkaufsliste (US5) | 2 Rezepte mit je 200 g Mehl wählen → Liste erzeugen; Eintrag abhaken; neu laden | „400 g Mehl“ einmal; Haken bleibt |
| A11 | PDF (US6) | 2 Rezepte → PDF; dann Option Einkaufsliste aus | PDF mit beiden Rezepten + Liste; ohne Liste |
| A12 | Design & Sprache (US8) | Dunkel + Englisch wählen; auf anderem Gerät anmelden | sofort umgestellt; Einstellungen übernommen |
| A13 | Smartphone (FR-050) | Handy (375 px) über die HTTPS-Adresse des NAS-Proxys öffnen (research.md R-13), als App installieren, Flugmodus, App starten; Kochansicht eines Rezepts öffnen | Installation möglich; Übersicht/Detail/Einkaufsliste lesbar, Offline-Hinweis; Kochansicht schrittweise, Bildschirm bleibt an |
| A14 | Backup (SC-008) | Als Administrator Sicherung erstellen; laut Handbuch wiederherstellen | Stand wiederhergestellt, Dauer notiert (< 4 h) |
| A15 | JSON (US9, Stufe 2) | 2 Rezepte exportieren, in Mandant B importieren; kaputte Datei importieren | identische Rezepte; Fehlermeldung, nichts importiert |
| A16 | Foto-Import (US10, Stufe 2) | 10 Kochbuchfotos des Auftraggebers hochladen und Zutatenzeilen mit Original vergleichen; 15-MB-Datei hochladen; ohne API-Key starten | ≥ 80 % der Zutatenzeilen ohne Korrektur richtig (SC-010); Größenmeldung; Funktion ausgeblendet |

## Performance-Prüfung (SC-003, SC-004)

Mit dem Demo-Generator 500 Rezepte in einem Mandanten anlegen
(`POST /api/admin/demo-data?tenantId=<id>&recipes=500`, nur im Profil `dev`, siehe contracts/rest-api.md), Übersicht in den Browser-DevTools
messen (≤ 1 s bis vollständig sichtbar) und Suchanfragen beobachten (≤ 0,5 s).
