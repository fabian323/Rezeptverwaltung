# Feature Specification: Rezeptverwaltung – Kernsystem (Ausbaustufen 1 und 2)

**Feature Branch**: `001-rezeptverwaltung-kernsystem`

**Created**: 2026-12-04

**Status**: Draft

**Input**: User description: "Spezifikation auf Basis des Pflichtenhefts: Pflichtenheft Dokument für Rezeptverwaltung_V3.1.pdf"

**Quelle**: Pflichtenheft Rezeptverwaltung V3.1 (06.11.2026, Fabian Plainer, Michael Plainer).
Anforderungs-IDs des Pflichtenhefts (F-xx, S-x) stehen in Klammern zur Nachverfolgung.

## Clarifications

### Session 2026-12-04

- Q: Registrierung neuer Personen – offen, per Einladungscode oder nur durch den Mandantenadministrator? → A: Nur mit Einladungscode des Mandanten (geklärt während `/speckit-specify`, siehe FR-007)
- Q: Ab wie vielen Fehlversuchen wird die Anmeldung gesperrt, und wie lange? → A: 5 Fehlversuche je E-Mail oder 20 je IP-Adresse innerhalb von 15 Minuten → 15 Minuten gesperrt
- Q: Wie lange bleibt man nach dem Anmelden angemeldet? → A: 30 Tage; eine Passwortänderung beendet alle älteren Anmeldungen sofort
- Q: Was passiert mit den Rezepten eines gelöschten Benutzers? → A: Sie bleiben im Mandanten und gehen an den löschenden Mandantenadministrator über; die Einkaufsliste des Benutzers wird gelöscht
- Q: Wann läuft die tägliche Sicherung und wie viele werden aufbewahrt? → A: Täglich um 03:00 Uhr, die letzten 14 Sicherungen bleiben; zusätzlich vor jedem Update
- Q: Was ist am Smartphone ohne Verbindung möglich? → A: Nur Lesen (zuletzt geladene Rezepte und Einkaufsliste); Änderungen inkl. Abhaken sind gesperrt mit der Meldung „Nur mit Verbindung möglich“

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Anmelden und nur die Daten des eigenen Mandanten sehen (Priority: P1)

Eine Person meldet sich im Browser oder am Smartphone mit E-Mail und Passwort an und landet in der
Rezeptübersicht ihres Mandanten (z. B. Familie oder Küche). Rezepte, Kategorien und Einkaufslisten
anderer Mandanten sind für sie nie sichtbar. (S-6, F-11, F-12)

**Why this priority**: Ohne Anmeldung und Mandantentrennung kann keine andere Funktion sicher
genutzt werden; die Mandantentrennung ist ein Abnahmekriterium.

**Independent Test**: Zwei Mandanten mit je einem Benutzer und einem Rezept anlegen; beide
anmelden und prüfen, dass jeweils nur das eigene Rezept erscheint und ein direkter Zugriff auf das
fremde Rezept abgewiesen wird.

**Acceptance Scenarios**:

1. **Given** ein aktives Benutzerkonto, **When** die Person korrekte E-Mail und Passwort eingibt,
   **Then** wird sie zur Rezeptübersicht ihres Mandanten weitergeleitet.
2. **Given** falsche Zugangsdaten, **When** die Person sich anmelden will, **Then** erscheint eine
   verständliche Fehlermeldung, ohne zu verraten, ob die E-Mail existiert.
3. **Given** ein Benutzer von Mandant A, **When** er ein Rezept von Mandant B aufrufen, ändern
   oder löschen will, **Then** verweigert das System den Zugriff.
4. **Given** ein deaktivierter Mandant oder gesperrter Benutzer, **When** eine Anmeldung versucht
   wird, **Then** wird sie mit einer verständlichen Meldung abgelehnt.

---

### User Story 2 - Rezept manuell anlegen, ansehen, bearbeiten und löschen (Priority: P1)

Ein Benutzer erfasst ein Rezept über eine Eingabemaske mit Titel, Zutaten (Menge, Einheit,
Bezeichnung), Zubereitungsschritten, Zubereitungsdauer und Portionsanzahl sowie optional
Beschreibung, Kategorien, Bildern und Sprache. Er sieht das Rezept in einer Detailansicht und kann
es später ändern oder nach Bestätigung löschen. (S-2, S-7, F-20, F-22)

**Why this priority**: Das Verwalten von Rezepten ist der Kernzweck des Produkts.

**Independent Test**: Ein Rezept mit allen Pflichtfeldern anlegen, in der Detailansicht prüfen,
bearbeiten, Anwendung neu starten, Änderung prüfen und Rezept nach Bestätigung löschen.

**Acceptance Scenarios**:

1. **Given** die leere Eingabemaske, **When** der Benutzer speichern will, ohne alle Pflichtfelder
   auszufüllen, **Then** werden die fehlenden Felder sichtbar markiert und nichts gespeichert.
2. **Given** vollständig ausgefüllte Pflichtfelder, **When** der Benutzer speichert, **Then** ist
   das Rezept dauerhaft gespeichert und erscheint in der Übersicht.
3. **Given** ein gespeichertes Rezept, **When** die Anwendung oder der Server neu startet,
   **Then** ist das Rezept unverändert vorhanden.
4. **Given** die Detailansicht eines eigenen Rezepts, **When** der Benutzer „Löschen“ wählt,
   **Then** erscheint eine Sicherheitsabfrage und erst nach Bestätigung wird das Rezept entfernt.
5. **Given** ein Rezept einer anderen Person desselben Mandanten, **When** ein normaler Benutzer
   es öffnet, **Then** kann er es ansehen, aber nicht bearbeiten oder löschen.

---

### User Story 3 - Rezepte überblicken, suchen und filtern (Priority: P1)

Ein Benutzer sieht alle Rezepte seines Mandanten wahlweise als Kacheln oder Liste, sucht per
Volltext (Titel, Beschreibung, Zutaten, Schritte) und grenzt nach Kategorie und maximaler
Zubereitungsdauer ein. Die Trefferliste aktualisiert sich während der Eingabe. (S-4, F-23, F-30, F-31)

**Why this priority**: Rezepte müssen im Kochalltag schnell gefunden werden; Suche und Filter sind
Abnahmekriterien der Ausbaustufe 1.

**Independent Test**: Mit einem Testbestand (z. B. 50 Rezepte) nach einem Zutatenbegriff suchen,
Kategorie- und Zeitfilter kombinieren und prüfen, dass nur passende Rezepte erscheinen.

**Acceptance Scenarios**:

1. **Given** die Rezeptübersicht, **When** der Benutzer zwischen Kachel- und Listenansicht
   wechselt, **Then** werden dieselben Rezepte in der gewählten Darstellung angezeigt.
2. **Given** ein Rezept mit der Zutat „Basilikum“, **When** der Benutzer „basil“ eingibt,
   **Then** erscheint das Rezept in der Trefferliste, ohne dass eine Taste zum Suchen nötig ist.
3. **Given** Filter „Vegetarisch“ und „höchstens 30 Minuten“, **When** beide aktiv sind,
   **Then** erscheinen nur Rezepte, die beide Bedingungen erfüllen (UND-Verknüpfung), auch in
   Kombination mit einem Suchbegriff.
4. **Given** keine Treffer, **When** die Suche abgeschlossen ist, **Then** zeigt das System einen
   Hinweis „Keine Rezepte gefunden“ und eine Möglichkeit, die Filter zurückzusetzen.

---

### User Story 4 - Portionen anpassen und kochen (Priority: P1)

Ein Benutzer öffnet ein Rezept beim Kochen (Browser oder Smartphone), stellt die gewünschte
Personenanzahl ein und alle Zutatenmengen werden proportional umgerechnet. Am Smartphone nutzt er
dafür eine Kochansicht, die einen Schritt nach dem anderen groß anzeigt. (S-4, F-40,
Pflichtenheft 3.5.1 „Detailansicht beim Kochen“)

**Why this priority**: Der Portionsrechner ist ein Kernmehrwert und Abnahmekriterium.

**Independent Test**: Ein Rezept für 4 Portionen mit 200 g Mehl auf 6 Portionen umstellen und
prüfen, dass 300 g angezeigt werden.

**Acceptance Scenarios**:

1. **Given** ein Rezept für 4 Portionen mit 200 g Mehl, **When** der Benutzer 6 Portionen wählt,
   **Then** werden 300 g Mehl angezeigt.
2. **Given** eine Zutat ohne Mengenangabe (z. B. „Salz nach Geschmack“), **When** die Portionen
   geändert werden, **Then** bleibt diese Zeile unverändert.
3. **Given** eine geänderte Portionsanzahl, **When** der Benutzer die Ansicht verlässt, **Then**
   bleibt das gespeicherte Rezept unverändert.
4. **Given** die Detailansicht mit gewählter Portionszahl, **When** der Benutzer „Kochen“ wählt,
   **Then** zeigt die Kochansicht die skalierten Zutaten und danach jeweils einen Schritt groß mit
   „Weiter“/„Zurück“; der Bildschirm bleibt an, sofern das Gerät dies unterstützt.

---

### User Story 5 - Einkaufsliste aus mehreren Rezepten erzeugen (Priority: P1)

Ein Benutzer wählt in der Übersicht mehrere Rezepte aus und erzeugt daraus eine Einkaufsliste, in
der gleiche Zutaten mit gleicher Einheit zusammengefasst werden. Am Smartphone hakt er im
Supermarkt Einträge ab. (S-5, F-23, F-41)

**Why this priority**: Strukturierte Einkaufsplanung ist ein Kernziel der Benutzer und
Abnahmekriterium.

**Independent Test**: Zwei Rezepte mit je 200 g Mehl auswählen, Liste erzeugen und prüfen, dass
„400 g Mehl“ einmal erscheint; einen Eintrag abhaken und Zustand nach erneutem Öffnen prüfen.

**Acceptance Scenarios**:

1. **Given** zwei ausgewählte Rezepte mit je 200 g Mehl, **When** „Einkaufsliste generieren“
   gewählt wird, **Then** enthält die Liste einen Eintrag „400 g Mehl“.
2. **Given** gleiche Zutaten mit unterschiedlichen Einheiten (z. B. „2 Stk Zwiebel“, „100 g
   Zwiebel“), **When** die Liste erzeugt wird, **Then** erscheinen sie als getrennte Einträge.
3. **Given** eine bestehende Einkaufsliste, **When** der Benutzer einen Eintrag abhakt, **Then**
   bleibt der Status nach erneutem Öffnen erhalten.
4. **Given** eine bestehende Liste, **When** weitere Rezepte hinzugefügt werden, **Then** werden
   deren Zutaten in die vorhandenen Einträge eingerechnet.

---

### User Story 6 - Rezepte als PDF teilen (Priority: P1)

Ein Benutzer exportiert ein einzelnes oder mehrere ausgewählte Rezepte als formatiertes PDF. Die
zugehörige Einkaufsliste wird standardmäßig mitgedruckt und kann in den Exporteinstellungen ab-
oder wieder eingeschaltet werden. (S-5, F-51)

**Why this priority**: PDF-Export ist Teil der Ausbaustufe 1 und Abnahmekriterium.

**Independent Test**: Zwei Rezepte auswählen, PDF erzeugen, Inhalt (Titel, Zutaten, Schritte,
Einkaufsliste) prüfen; Option „Einkaufsliste mitdrucken“ ausschalten und erneut prüfen.

**Acceptance Scenarios**:

1. **Given** ein ausgewähltes Rezept, **When** „Als PDF exportieren“ gewählt wird, **Then** wird
   ein PDF mit Titel, Portionen, Zubereitungsdauer, Zutaten, Schritten und Bild erzeugt.
2. **Given** mehrere ausgewählte Rezepte und Standardeinstellung, **When** exportiert wird,
   **Then** enthält das PDF alle Rezepte und eine zusammengefasste Einkaufsliste.
3. **Given** die Option „Einkaufsliste mitdrucken“ ist ausgeschaltet, **When** exportiert wird,
   **Then** enthält das PDF keine Einkaufsliste.

---

### User Story 7 - Mandanten und Benutzer verwalten (Priority: P1)

Der Administrator legt Mandanten an, ändert und deaktiviert sie und ernennt je Mandant einen
Mandantenadministrator. Dieser legt Benutzerkonten für seinen Mandanten an, ändert, sperrt und
entfernt sie. (S-1, F-10, F-11, F-12)

**Why this priority**: Ohne Mandanten und Benutzer kann das System nicht in Betrieb gehen;
Rollenprüfung ist Abnahmekriterium.

**Independent Test**: Als Administrator Mandant und Mandantenadministrator anlegen, mit diesem
einen Benutzer anlegen, mit dem Benutzer anmelden; prüfen, dass der Benutzer keine
Verwaltungsfunktionen erreicht.

**Acceptance Scenarios**:

1. **Given** der Administrator ist angemeldet, **When** er einen Mandanten mit
   Mandantenadministrator anlegt, **Then** kann sich dieser anmelden und sieht einen leeren
   Mandanten.
2. **Given** ein Mandantenadministrator, **When** er einen Benutzer anlegt, **Then** gehört der
   Benutzer automatisch zu seinem Mandanten.
3. **Given** ein Mandantenadministrator, **When** er Benutzer eines anderen Mandanten verwalten
   will, **Then** wird das abgewiesen.
4. **Given** ein normaler Benutzer, **When** er eine Verwaltungsfunktion aufrufen will, **Then**
   wird das abgewiesen – auch bei direktem Aufruf ohne Oberfläche.
5. **Given** der Administrator deaktiviert einen Mandanten, **When** dessen Benutzer sich
   anmelden wollen, **Then** wird die Anmeldung abgelehnt; die Daten bleiben erhalten.
6. **Given** eine Person ohne Konto mit gültigem Einladungscode, **When** sie sich registriert,
   **Then** wird ein Benutzerkonto im Mandanten des Codes angelegt.
7. **Given** ein ungültiger oder erneuerter (alter) Einladungscode, **When** sich jemand damit
   registrieren will, **Then** wird die Registrierung mit einer neutralen Meldung abgelehnt.

---

### User Story 8 - Darstellung und Sprache einstellen (Priority: P2)

Ein Benutzer wählt in den Einstellungen unter „Darstellung“ Hell-, Dunkel- oder Systemmodus und
stellt die Sprache auf Deutsch oder Englisch. Die Oberfläche übernimmt die Wahl sofort und merkt sie
sich im Benutzerprofil. (S-8, F-42, F-43)

**Why this priority**: Teil der Ausbaustufe 1 und der Abnahme, aber ohne Einfluss auf die
Kernabläufe.

**Independent Test**: Dunkelmodus und Englisch wählen, abmelden, auf einem anderen Gerät anmelden
und prüfen, dass beide Einstellungen übernommen sind.

**Acceptance Scenarios**:

1. **Given** Hellmodus, **When** der Benutzer Dunkelmodus wählt, **Then** wechselt die gesamte
   Oberfläche ohne Neuladen in das dunkle Farbschema.
2. **Given** Systemmodus, **When** das Gerät auf dunkel umstellt, **Then** folgt die Oberfläche.
3. **Given** Sprache Deutsch, **When** der Benutzer Englisch wählt, **Then** erscheinen alle
   Bedienelemente und Meldungen auf Englisch; Rezeptinhalte bleiben unverändert.
4. **Given** gespeicherte Einstellungen, **When** sich der Benutzer auf einem anderen Gerät
   anmeldet, **Then** gelten dieselben Einstellungen.

---

### User Story 9 - Rezepte als JSON austauschen (Priority: P3, Ausbaustufe 2)

Ein Benutzer exportiert ausgewählte Rezepte als standardisierte JSON-Datei (Recipe Schema) und
importiert solche Dateien wieder, z. B. aus einem anderen Mandanten oder System. (S-9, F-50)

**Why this priority**: Ausbaustufe 2 – nur bei verbleibender Zeit.

**Independent Test**: Zwei Rezepte exportieren, in einem anderen Mandanten importieren und prüfen,
dass Titel, Zutaten, Schritte, Dauer und Portionen identisch sind.

**Acceptance Scenarios**:

1. **Given** ausgewählte Rezepte, **When** „Exportieren (JSON)“ gewählt wird, **Then** wird eine
   Datei im Recipe-Schema-Format heruntergeladen.
2. **Given** eine gültige Datei, **When** sie importiert wird, **Then** werden die Rezepte dem
   eigenen Mandanten hinzugefügt und die Anzahl importierter Rezepte angezeigt.
3. **Given** eine ungültige oder beschädigte Datei, **When** sie importiert wird, **Then** wird
   nichts übernommen und eine verständliche Meldung nennt das Problem.

---

### User Story 10 - Rezept aus Foto oder Scan erfassen (Priority: P3, Ausbaustufe 2)

Ein Benutzer fotografiert eine Kochbuchseite oder lädt einen Scan hoch. Das System erkennt den Text,
strukturiert ihn in Titel, Zutaten (Menge, Einheit, Bezeichnung) und Schritte und zeigt einen
bearbeitbaren Entwurf, den der Benutzer prüft, korrigiert und speichert. (S-3, F-21)

**Why this priority**: Ausbaustufe 2; hängt von der Entscheidung des Auftraggebers zum
Texterkennungsdienst ab.

**Independent Test**: Ein Foto einer Testrezeptseite hochladen, Entwurf mit dem Original
vergleichen, einen Fehler korrigieren und speichern.

**Acceptance Scenarios**:

1. **Given** ein JPEG- oder PNG-Foto bis 10 MB, **When** der Benutzer es hochlädt, **Then**
   erscheint ein bearbeitbarer Entwurf; nichts wird ohne Bestätigung gespeichert.
2. **Given** eine Datei über 10 MB oder in nicht unterstütztem Format, **When** sie hochgeladen
   wird, **Then** erscheint eine verständliche Meldung mit den erlaubten Formaten und der Grenze.
3. **Given** ein unlesbares Bild oder ein nicht erreichbarer Erkennungsdienst, **When** die
   Erkennung fehlschlägt, **Then** erhält der Benutzer eine verständliche Meldung und kann es
   erneut versuchen oder das Rezept manuell erfassen.

---

### Edge Cases

- Zutatenmengen als Brüche oder Bereiche („1/2 TL“, „2–3 Stk“): Portionsrechner skaliert Brüche;
  Bereiche werden an beiden Grenzen skaliert.
- Sehr kleine skalierte Mengen werden sinnvoll gerundet (z. B. auf höchstens 2 Nachkommastellen).
- Löschen eines Rezepts, das in einer Einkaufsliste verwendet wurde: Die Liste bleibt mit den
  bereits übernommenen Einträgen bestehen.
- Löschen einer Kategorie, die Rezepten zugeordnet ist: Die Rezepte bleiben erhalten, nur die
  Zuordnung entfällt.
- Mehrfachauswahl löschen mit Rezepten, die nicht dem Benutzer gehören: Nur erlaubte Rezepte
  werden gelöscht; die Meldung nennt die übersprungenen.
- Zwei Personen bearbeiten dasselbe Rezept gleichzeitig: Die zweite Speicherung wird erkannt und
  die Person informiert, statt Änderungen still zu überschreiben.
- Der letzte Mandantenadministrator eines Mandanten kann nicht entfernt oder herabgestuft werden.
- Verbindungsabbruch am Smartphone: verständliche Meldung statt leerer Seite; zuletzt geladene
  Rezepte und die Einkaufsliste bleiben lesbar. Änderungen (auch Abhaken) sind offline nicht
  möglich und zeigen „Nur mit Verbindung möglich“; nach dem Abmelden werden gespeicherte Daten
  vom Gerät entfernt.
- Bild-Upload über der Größengrenze oder in falschem Format wird mit Meldung abgelehnt.

## Requirements *(mandatory)*

### Functional Requirements

**Mandanten, Rollen, Anmeldung (F-10, F-11, F-12)**

- **FR-001**: Das System MUSS mehrere Mandanten auf einer Installation mit strikt getrennten Daten
  (Rezepte, Kategorien, Bilder, Einkaufslisten, Benutzer) führen.
- **FR-002**: Der Administrator MUSS Mandanten anlegen, umbenennen sowie deaktivieren und wieder
  aktivieren können; deaktivierte Mandanten können sich nicht anmelden, ihre Daten bleiben erhalten.
- **FR-003**: Das System MUSS die Rollen Administrator, Mandantenadministrator und Benutzer
  unterscheiden und jede Aktion serverseitig anhand der Rolle und des Mandanten prüfen.
- **FR-004**: Mandantenadministratoren MÜSSEN Benutzer ihres Mandanten anlegen, bearbeiten,
  sperren und entfernen können, jedoch keine Benutzer anderer Mandanten. Beim Entfernen bleiben
  die Rezepte des Benutzers im Mandanten erhalten und gehen an den ausführenden
  Mandantenadministrator über; die Einkaufsliste des Benutzers wird gelöscht.
- **FR-005**: Benutzer MÜSSEN alle Rezepte ihres Mandanten sehen und eigene Rezepte bearbeiten und
  löschen können; Mandantenadministratoren dürfen alle Rezepte ihres Mandanten bearbeiten und
  löschen.
- **FR-006**: Die Anmeldung MUSS mit E-Mail und Passwort erfolgen; Passwörter werden nur als
  gesalzener, nicht umkehrbarer Hash gespeichert; nach der Anmeldung bleibt die Sitzung ohne
  serverseitigen Sitzungszustand 30 Tage gültig, bis der Benutzer sich abmeldet oder sein Passwort
  ändert (dann werden alle älteren Anmeldungen sofort ungültig); gesperrte Benutzer und
  deaktivierte Mandanten verlieren den Zugriff sofort.
- **FR-007**: Personen MÜSSEN sich selbst registrieren können, und zwar nur mit einem gültigen
  Einladungscode eines Mandanten; das neue Konto (Rolle Benutzer) gehört dann diesem Mandanten.
  Der Mandantenadministrator kann den Code anzeigen, erneuern (alter Code wird ungültig) und
  die Registrierung per Code abschalten. Ohne gültigen Code ist keine Registrierung möglich; die
  Fehlermeldung verrät nicht, welche Mandanten existieren.
- **FR-008**: Nach 5 Fehlanmeldungen für dieselbe E-Mail oder 20 Fehlanmeldungen von derselben
  IP-Adresse innerhalb von 15 Minuten MUSS das System weitere Versuche 15 Minuten lang mit einer
  verständlichen Meldung blockieren; falsche Einladungscodes zählen für die IP-Grenze mit.

**Rezepterfassung und -verwaltung (F-20, F-22, F-23)**

- **FR-010**: Benutzer MÜSSEN Rezepte mit den Pflichtfeldern Titel, mindestens einer Zutat (Menge,
  Einheit, Bezeichnung; Menge optional für „nach Geschmack“), mindestens einem Zubereitungsschritt,
  Zubereitungsdauer (Minuten) und Portionsanzahl anlegen können.
- **FR-011**: Optional MÜSSEN Beschreibung, eine oder mehrere Kategorien, ein oder mehrere Bilder in
  festgelegter Reihenfolge und die Rezeptsprache (DE/EN) angegeben werden können.
- **FR-012**: Fehlende oder ungültige Pflichtfelder MÜSSEN vor dem Speichern sichtbar markiert und
  mit einem verständlichen Hinweis versehen werden.
- **FR-013**: Die Detailansicht MUSS alle Angaben und Bilder eines Rezepts vollständig darstellen.
- **FR-014**: Bearbeiten und Löschen MÜSSEN möglich sein; jedes Löschen (einzeln oder mehrfach)
  erfordert eine ausdrückliche Bestätigung.
- **FR-015**: Die Übersicht MUSS als Kachel- und als Listenansicht verfügbar sein und eine
  Mehrfachauswahl für Löschen, PDF-Export, JSON-Export und Einkaufsliste bieten.
- **FR-016**: Kategorien MÜSSEN je Mandant verwaltet (anlegen, umbenennen, löschen) werden können.
- **FR-017**: Alle Schreibvorgänge MÜSSEN vollständig oder gar nicht ausgeführt werden; gespeicherte
  Daten MÜSSEN einen Neustart von Anwendung oder Server unverändert überstehen.

**Suchen und Filtern (F-30, F-31)**

- **FR-020**: Die Volltextsuche MUSS Titel, Beschreibung, Zutatenbezeichnungen und
  Zubereitungsschritte ohne Beachtung der Groß-/Kleinschreibung und mit Teilwörtern durchsuchen.
- **FR-021**: Die Trefferliste MUSS sich während der Eingabe ohne zusätzliche Bestätigung
  aktualisieren.
- **FR-022**: Filter nach Kategorie und maximaler Zubereitungsdauer MÜSSEN untereinander und mit der
  Suche UND-verknüpft kombinierbar und mit einem Schritt zurücksetzbar sein.

**Komfortfunktionen (F-40, F-41, F-42, F-43)**

- **FR-030**: Der Portionsrechner MUSS alle Zutatenmengen proportional zur gewählten Portionszahl
  (1–99) umrechnen, ohne das gespeicherte Rezept zu ändern.
- **FR-031**: Benutzer MÜSSEN aus einem oder mehreren Rezepten (optional mit angepasster
  Portionszahl) eine Einkaufsliste erzeugen können; gleiche Zutaten mit gleicher Einheit werden
  zusammengefasst.
- **FR-032**: Einträge der Einkaufsliste MÜSSEN abgehakt, manuell ergänzt, gelöscht und die Liste
  geleert werden können; der Status bleibt gespeichert.
- **FR-033**: Jeder Benutzer MUSS genau eine eigene Einkaufsliste haben, die ausschließlich dieser
  Benutzer sieht und bearbeitet – auch andere Benutzer desselben Mandanten haben keinen Zugriff.
- **FR-034**: Benutzer MÜSSEN zwischen Hell-, Dunkel- und Systemmodus wählen können; die Wahl gilt
  sofort und wird im Benutzerprofil gespeichert.
- **FR-035**: Benutzer MÜSSEN die Oberflächensprache zwischen Deutsch und Englisch umschalten können;
  alle Bedienelemente und Meldungen sind in beiden Sprachen vorhanden; die Wahl wird im Profil
  gespeichert.

**Datenaustausch (F-50, F-51)**

- **FR-040**: Einzelne oder ausgewählte Rezepte MÜSSEN als formatiertes PDF exportiert werden
  können; eine zusammengefasste Einkaufsliste wird standardmäßig angehängt und ist abschaltbar.
- **FR-041** *(Ausbaustufe 2)*: Rezepte MÜSSEN als JSON-Datei im standardisierten Recipe-Schema
  exportiert und solche Dateien importiert werden können; ungültige Dateien werden vollständig
  abgelehnt.
- **FR-042** *(Ausbaustufe 2)*: Benutzer MÜSSEN ein Foto oder einen Scan (JPEG, PNG, max. 10 MB)
  hochladen können, aus dem ein bearbeitbarer Rezeptentwurf erzeugt wird; gespeichert wird erst
  nach Bestätigung.
- **FR-043** *(Ausbaustufe 2)*: Ist die Texterkennung nicht verfügbar oder schlägt fehl, MUSS eine
  verständliche Meldung erscheinen; alle anderen Funktionen bleiben nutzbar.

**Plattform, Betrieb, Qualität**

- **FR-050**: Alle Endbenutzerfunktionen MÜSSEN im Browser (Desktop, Tablet) und auf dem
  Smartphone mit touch-optimierter Oberfläche nutzbar sein; am Smartphone stehen Übersicht,
  Detailansicht zum Kochen, Portionsrechner und Einkaufsliste im schnellen Zugriff.
- **FR-051**: Das System MUSS täglich um 03:00 Uhr sowie vor jedem Update automatisch eine
  Datensicherung (Daten und Bilder) erstellen, die letzten 14 Tagessicherungen aufbewahren und ein
  dokumentiertes Wiederherstellungsverfahren bieten.
- **FR-052**: Bei Fehlern (ungültige Eingaben, Verbindungsabbruch, fehlgeschlagene Erkennung) MUSS
  eine verständliche Meldung erscheinen und der Vorgang wiederholbar sein.
- **FR-053**: Im Betrieb MUSS die Kommunikation zwischen Geräten und Server über HTTPS (TLS)
  erfolgen (Pflichtenheft 4.6); unverschlüsseltes HTTP ist nur für die lokale Entwicklung erlaubt.
  HTTPS ist zugleich Voraussetzung, um die App am Smartphone zu installieren und offline zu nutzen.

### Key Entities *(include if feature involves data)*

- **Mandant**: Abgeschlossene Gruppe (Familie, Küche, Organisation) mit Name, Status
  (aktiv/deaktiviert), Einladungscode (erneuerbar, abschaltbar) und Erstellungsdatum; besitzt
  Benutzer, Rezepte, Kategorien.
- **Benutzer**: Person mit E-Mail, Name, Passwort-Hash, Rolle (Administrator,
  Mandantenadministrator, Benutzer), Status (aktiv/gesperrt), Einstellungen (Design, Sprache);
  gehört genau einem Mandanten (Administrator: systemweit).
- **Rezept**: Titel, Beschreibung, Zubereitungsdauer, Portionsanzahl, Sprache, Ersteller,
  Erstellungs- und Änderungsdatum; gehört einem Mandanten; hat Zutaten, Schritte, Bilder,
  Kategorien.
- **Zutat**: Bezeichnung, Menge (optional), Einheit; gehört zu einem Rezept, mit Reihenfolge.
- **Zubereitungsschritt**: Schrittnummer und Beschreibungstext; gehört zu einem Rezept.
- **Kategorie**: Name; gehört einem Mandanten; einem Rezept können mehrere zugeordnet sein.
- **Rezeptbild**: Bildreferenz und Reihenfolge; gehört zu einem Rezept.
- **Einkaufslisteneintrag**: Zutatentext, Menge, Einheit, Status (offen/erledigt); gehört einem
  Benutzer innerhalb seines Mandanten.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In einem Test mit zwei Mandanten gelingt kein einziger Zugriff (Lesen, Ändern,
  Löschen) auf Daten des jeweils anderen Mandanten – weder über die Oberfläche noch über direkte
  Aufrufe.
- **SC-002**: Ein neuer Benutzer ohne Vorkenntnisse legt ein Rezept mit 5 Zutaten und 3 Schritten
  in unter 5 Minuten an; mindestens 9 von 10 Testpersonen schaffen es beim ersten Versuch ohne Hilfe.
- **SC-003**: Die Rezeptübersicht ist bei einem Bestand von 500 Rezepten je Mandant in höchstens
  1 Sekunde vollständig sichtbar.
- **SC-004**: Such- und Filterergebnisse erscheinen nach jeder Eingabe in unter 0,5 Sekunden.
- **SC-005**: Nach einem Neustart von Anwendung und Server sind 100 % der zuvor gespeicherten
  Rezepte, Bilder, Einkaufslisten und Einstellungen unverändert vorhanden.
- **SC-006**: Der Portionsrechner liefert für 20 Testrezepte bei 1, 2, 6 und 12 Portionen die
  mathematisch korrekten Mengen (Abweichung nur durch dokumentierte Rundung).
- **SC-007**: Aus 3 Rezepten mit überlappenden Zutaten entsteht eine Einkaufsliste ohne doppelte
  Einträge gleicher Zutat und Einheit.
- **SC-008**: Ein Systemstand aus der letzten Tagessicherung lässt sich nach dokumentiertem
  Verfahren in höchstens 4 Stunden wiederherstellen.
- **SC-009**: Alle Abnahmefunktionen der Ausbaustufe 1 (Übersicht, Detail, Anlegen/Bearbeiten/
  Löschen, Suche, Filter, Portionsrechner, Einkaufsliste, PDF, Hell/Dunkel, DE/EN) sind im Browser
  und am Smartphone ohne Fehler vorführbar.
- **SC-010** *(Ausbaustufe 2)*: Bei 10 vom Auftraggeber bereitgestellten Kochbuchfotos werden
  mindestens 80 % der Zutatenzeilen ohne manuelle Korrektur richtig erkannt.

## Assumptions

- Umfang dieser Spezifikation ist das Gesamtprodukt laut Pflichtenheft V3.1; Ausbaustufe 1 hat
  Priorität P1/P2, Ausbaustufe 2 (JSON-Austausch, Foto-/Scan-Import) P3 und wird nur bei
  verbleibender Zeit umgesetzt.
- Die Smartphoneanwendung ist eine installierbare Web-App für Android (und iPhone) mit
  touch-optimierter Oberfläche, keine separate native App; dies erfüllt „native oder mobile
  Applikation“ aus dem Pflichtenheft (Begriffsbestimmungen 1.3).
- Endbenutzer sehen alle Rezepte ihres Mandanten (gemeinsame Sammlung); private Rezepte sind nicht
  gefordert.
- Die Einkaufsliste ist pro Benutzer (Datenmodell: Einkaufsliste mit BenutzerId).
- Ein Benutzer gehört genau einem Mandanten; der Administrator gehört keinem Mandanten.
- Der „Standard-Datenbestand“ für Performance-Ziele sind bis zu 500 Rezepte je Mandant und bis zu
  20 Mandanten pro Installation.
- Über den Betrieb des Texterkennungsdienstes (lokal oder Cloud) entscheidet der Auftraggeber
  (Pflichtenheft Kap. 5); bis dahin ist der Dienst austauschbar und optional.
- Das Recipe-Schema-Format für den JSON-Austausch wird vom Auftraggeber freigegeben (Kap. 5); bis
  dahin gilt das öffentliche schema.org-Format „Recipe“.
- Passwort-zurücksetzen per E-Mail ist nicht gefordert; Mandantenadministratoren setzen Passwörter
  ihrer Benutzer zurück.
- Testdaten (Musterrezepte, Kochbuchfotos) stellt der Auftraggeber bereit (Kap. 5).
- Rezeptbilder: bis zu 8 Bilder je Rezept, Formate JPEG und PNG, je höchstens 10 MB (gleiche
  Grenze wie beim Foto-Import, Pflichtenheft F-21).
- Betrieb mit HTTPS: Standardweg ist der Reverse-Proxy des NAS mit einem kostenlosen
  Let's-Encrypt-Zertifikat für eine (DDNS-)Domain; Zugriff von unterwegs nur per VPN.
