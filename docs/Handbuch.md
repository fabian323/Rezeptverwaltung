# Benutzer- und Administrationshandbuch – GourmetDesk Rezeptverwaltung

## 1. Anmelden und Registrieren (S-6, F-12)
- Adresse im Heimnetz: `http://nas:8085/index.html`
- **Anmelden:** E-Mail + Passwort (Mandant optional wählbar). Nach dem Login öffnet sich die Rezeptübersicht.
- **Registrieren:** Auf der Anmeldeseite „Registrieren“ → Name, E-Mail, Passwort (min. 6 Zeichen) und Mandant wählen.
  Neue Konten haben die Rolle *Benutzer*.
- Die Anmeldung bleibt 90 Tage gültig (stateless JWT). „Abmelden“ unter *Einstellungen*.

## 2. Rollen (F-11)
| Rolle | Darf |
|---|---|
| Administrator | Mandanten anlegen/ändern/deaktivieren/löschen, Datensicherung auslösen |
| Mandantenadministrator | Benutzer und Kategorien des eigenen Mandanten verwalten, alle Rezepte des Mandanten bearbeiten |
| Benutzer | Rezepte des Mandanten ansehen, **eigene** Rezepte anlegen/bearbeiten/löschen |

Daten verschiedener Mandanten sind strikt getrennt.

## 3. Rezepte
- **Neues Rezept (S-2):** Pflicht: Titel, Zutaten (Menge/Einheit), Zubereitungsschritte, Dauer, Portionen.
  Fehlende Pflichtfelder werden rot markiert. Optional: Beschreibung, mehrere Kategorien, mehrere Fotos.
- **Per OCR & KI (S-3):** „Neues Rezept“ → Kochbuchseite fotografieren/hochladen (JPEG/PNG, max. 10 MB) →
  der Entwurf wird angezeigt, prüfen/korrigieren, speichern. Benötigt `ANTHROPIC_API_KEY` auf dem Server.
- **Ansehen, Bearbeiten, Löschen (S-7):** Detailansicht; Löschen verlangt eine Bestätigung.
- **Übersicht (F-23):** Kachel- oder Listenansicht (Umschalter oben rechts), „Mehrfachauswahl“ für Löschen/Teilen/Einkaufsliste.

- **Von Webseite:** „Neues Rezept“ → Reiter *Von Webseite* → Adresse einfügen. Titel, Zutaten, Schritte, Dauer, Portionen und Bild werden als
  Entwurf übernommen (Quelle steht in der Beschreibung). Seiten ohne Rezeptdaten lassen sich nur mit KI-Schlüssel lesen. Adressen im
  lokalen/privaten Netz werden aus Sicherheitsgründen abgelehnt.
- **Fotos:** bis zu 8 Bilder je Rezept (mehrere auf einmal wählbar); „★ Hauptbild“ bestimmt das Titelbild. Im Detail wischt man durch die
  Galerie, Tippen öffnet die Vollbildansicht.
- **Bewertung, Notiz, Schlagwörter:** Sterne im Detail (zweites Tippen auf die eigene Sternzahl entfernt die Bewertung), angezeigt wird der
  Durchschnitt des Mandanten. Die Notiz sieht nur man selbst. Schlagwörter werden im Editor vergeben und in der Übersicht gefiltert.

## 4. Suchen und Filtern (S-4)
Die Suche durchsucht Titel, Beschreibung, Zutaten und Zubereitungsschritte und aktualisiert sich beim Tippen.
Kategorie und maximale Dauer sind zusätzlich filterbar (UND-verknüpft mit der Suche).

## 5. Portionsrechner, Einkaufsliste, PDF (S-4, S-5)
- **Portionsrechner:** In der Detailansicht mit −/＋ die Personenzahl ändern; Mengen werden proportional umgerechnet.
- **Einkaufsliste:** Rezepte wählen → „Einkaufsliste“. Gleiche Zutaten werden zusammengefasst. Die Liste ist **auf allen Geräten
  synchron**, abgehakte Einträge bleiben gespeichert. Oben wechselt man zwischen **Meine Liste** (persönlich, wird beim Erstellen ersetzt)
  und **Gemeinsam** (eine Liste für alle Mitglieder des Mandanten; neue Rezepte werden ergänzt, gleiche offene Zutaten addiert). Über das
  Eingabefeld lassen sich Artikel wie „2 Eier“ von Hand hinzufügen. Das Zahlensymbol zählt offene Artikel beider Listen.
- **PDF:** „PDF“ → Exporteinstellungen. Die Einkaufsliste wird standardmäßig mitgedruckt (Haken entfernen zum Abschalten).

## 6. Einstellungen (S-8)
Sprache (Deutsch/Englisch) und Darstellung (Hell/Dunkel/System). Beides auch über die Schalter in der Kopfzeile.
Wird im Benutzerprofil gespeichert und auf allen Geräten übernommen.
**Passwort ändern:** Einstellungen → Karte „Passwort ändern“ (aktuelles + neues Passwort, mind. 6 Zeichen). Danach sind andere angemeldete
Geräte abgemeldet. **Passwort vergessen:** Es gibt keinen E-Mail-Versand – der Mandanten-Admin vergibt unter *Verwaltung → Mitglieder →
Bearbeiten* ein neues Passwort (den Mandanten-Admin setzt der SysAdmin zurück). **Login-Schutz:** nach 5 falschen Passwörtern für dieselbe
E-Mail ist die Anmeldung 15 Minuten gesperrt (Meldung „Zu viele Fehlversuche“).
**Postfach:** Das Briefsymbol in der Kopfzeile zeigt, wie viele gesendete Rezepte auf Annahme warten.

## 7. Import und Export (S-9, F-50)
*Einstellungen → Datenmanagement:* Export aller Rezepte bzw. ausgewählter Rezepte (Mehrfachauswahl → JSON) als Datei im
Recipe Schema (`docs/API.md`), Import validiert jedes Rezept und meldet fehlerhafte.

## 8. Administration (S-1)
- **Administrator (SysAdmin)** – Navigation: *Mandanten · Benutzer · Rechte & Rollen · Audit & System*.
  - *Mandanten*: Übersicht mit Kennzahlen, Suche, Filter (Familie/Privat, Gastronomie, Inaktiv), Karten je Mandant (Mitglieder, Rezepte, Speicher, Admin, Lizenzkontingent) und ⋮-Menü (bearbeiten, Benutzer, Rechte, (de)aktivieren, löschen). „Neu“ startet den 2-stufigen Assistenten (Profil & Lizenzpaket → Mandanten-Administrator & Grundrezepte).
  - *Benutzer*: Mandant wählen, Lizenzkontingent, Mitglieder suchen/filtern, Rolle ändern, Schalter „Rezepte bearbeiten erlaubt“ (Gast = aus), sperren, entfernen.
  - *Rechte & Rollen*: Richtlinien je Mandant (kollaboratives Bearbeiten, Standard-Freigabe, Gäste nur lesen, Versionierung/Audit, Löschschutz, Import/Export, OCR) und Rollenmatrix.
  - *Audit & System*: Audit-Log (je Mandant filterbar), Systemstatus, Datensicherung jetzt erstellen (zusätzlich täglich 03:00 automatisch).
- **Mandantenadministrator** – Menü *Verwaltung* mit Reitern *Dashboard · Team · Richtlinien · Mandant*: Kontingente, Aktivitäten, Mitglieder verwalten, Richtlinien, Stammdaten, Datenhoheit (Backup/Import als JSON), Gefahrenzone (Admin-Rechte übertragen, Kochraum archivieren).
- **Einstellungen (alle):** Farbmodus Hell/Dunkel/System, Akzentfarbe, Schriftgröße, Sprache DE/EN, Einheiten metrisch/imperial (Umrechnung in Detail, Kochmodus und Einkaufsliste), Freigabe-Standard für eigene Rezepte, JSON-Import/-Export mit Umfang.
- **Kochmodus:** In der Rezeptansicht „Kochmodus starten“ – ein Schritt pro Bildschirm, Display bleibt an.

## 9. Handy-App
**Installieren**
- *Android (Chrome):* `http://nas:8085/index.html` öffnen → *Einstellungen → „App auf dem Handy installieren“ → Installieren* (oder Menü ⋮ → „App installieren“).
- *iPhone (Safari):* Seite öffnen → Teilen-Symbol → „Zum Home-Bildschirm“.
- Danach startet GourmetDesk im Vollbild mit eigenem Symbol; lange auf das Symbol drücken zeigt Kurzbefehle (Einkaufsliste, Neues Rezept, Rezepte). Die Anmeldung bleibt 90 Tage gültig.
- Der Server ist nur im Heimnetz (oder per VPN) erreichbar.

**Offline (z. B. im Supermarkt ohne Empfang)**
- Nach der Anmeldung merkt sich die App die Rezeptliste, die ersten 40 Rezepte, Kategorien und beide Einkaufslisten (Auffrischung höchstens alle 6 Stunden, bereits geöffnete Rezepte immer).
- Ohne Verbindung erscheint oben der Hinweis „Offline“. Rezepte, Kochmodus und Einkaufsliste bleiben lesbar.
- **Einkaufsliste:** Abhaken geht auch offline. Die Änderungen werden gesammelt und automatisch gesendet, sobald die Verbindung wieder da ist (bei Konflikten gewinnt die letzte Änderung).
- Alles andere (Rezepte speichern, Artikel hinzufügen, Senden, Import, Passwort) braucht eine Verbindung; die Schaltflächen sind dann gesperrt bzw. es erscheint „Server nicht erreichbar …“.
- Beim Abmelden und Anmelden wird der Offline-Speicher geleert, damit auf geteilten Geräten keine fremden Daten sichtbar bleiben.

## 10. Datensicherung und Wiederherstellung (RTO ≤ 4 h)
- Täglich um 03:00 Uhr wird automatisch ein ZIP der Datenbank in `data/backups/` erstellt (die letzten 14 bleiben erhalten).
  Manuell: Administrator → *Mandanten* → „Datensicherung jetzt erstellen“.
- **Wiederherstellung:**
  1. Server stoppen.
  2. `data/rezepte.mv.db` (und `rezepte.lock.db`) wegsichern/löschen.
  3. Gewünschtes `backup-….zip` entpacken; die enthaltene `rezepte.mv.db` nach `data/` kopieren.
  4. Server starten (`./start.sh`) und Login/Rezeptanzahl prüfen.
  Dauer typischerweise < 15 Minuten. Zusätzlich sollte der Ordner `data/` regelmäßig vom NAS auf ein zweites Medium kopiert werden.
- **Vor jedem Update:** Stehen beim Start Datenbankänderungen (Flyway) an, entsteht automatisch `data/backups/pre-update/pre-update-….zip`
  (plus `jwt-….secret`). Wiederherstellung wie oben mit diesem ZIP. Die Datei `data/jwt.secret` mitsichern – sie hält die Logins gültig.
- Ein Neustart des Servers oder des NAS verliert keine Daten (Datenbank liegt in Dateien, alle Schreibvorgänge sind transaktional).
