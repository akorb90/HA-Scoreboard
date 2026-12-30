# Scoreboard für Home Assistant OS

Eine gemeinsame Billard-Partie für alle verbundenen Tablets. Einträge im Archiv und die aktuelle Partie liegen im selben MariaDB-Datensatz.

## Installation über das App-Repository

1. Vor dem Wechsel die Datenbank sichern. Auf allen bisherigen Tablets warten, bis die Speicheranzeige verschwunden ist und das bisherige Dashboard schließen.
2. Falls die lokale Version läuft, diese stoppen. [Repository hinzufügen](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fakorb90%2FHA-Scoreboard) und die Auswahl bestätigen. Alternativ im App-Store unter ⋮ → Repositories die URL `https://github.com/akorb90/HA-Scoreboard` eintragen.
3. Im App-Store unter „HA Scoreboard“ die App „Scoreboard“ installieren. Unterstützt werden aarch64 und amd64 ab Home Assistant 2026.12. Der Build benötigt Internetzugriff. Einstellungen der lokalen App werden nicht automatisch übernommen.
4. Die App konfigurieren, speichern und starten. „In Seitenleiste anzeigen“ aktivieren. Vor dem ersten Bearbeiten Spieler, Spielstände und Archiv mit der bisherigen Ansicht vergleichen.
5. Wenn alles stimmt, den alten Dashboard-Eintrag aus der Seitenleiste ausblenden. Die alte Integration wird von der App nicht benötigt. Für die Rückkehr zur V11 zuerst die neue App schließen und stoppen. Beide benutzen dieselbe Datenbank.

## Datenbank

Für V11 die bisherigen Werte für Host, Port, Datenbank, Benutzer und Passwort verwenden. Vorgaben sind `core-mariadb`, `3306`, `scoreboard` und `scoreboard`. Die App benötigt SELECT und UPDATE auf `scoreboard_state`. **„Fehlende Tabelle für eine Neuinstallation anlegen“ beim Wechsel ausgeschaltet lassen.** Zeile 1 mit rev, payload und modified bleibt erhalten. Bei fehlender Tabelle oder inkompatiblen Daten bleibt die Ansicht gesperrt. Ein alter Browserstand aus dem V11-Dashboard wird nicht importiert.

Nur bei einer Neuinstallation zuerst eine separate Datenbank und einen eigenen Benutzer in MariaDB anlegen. Zum erstmaligen Einrichten zusätzlich CREATE und INSERT erlauben, die Initialisierung einschalten und die App öffnen. Danach Initialisierung ausschalten, Rechte reduzieren und die App neu starten.

### Passwort

Entweder das Passwortfeld in der App verwenden oder die Datei `example.env` ausgefüllt als `.env` im **eigenen Konfigurationsordner der installierten App** ablegen. Für die Repository-Version den Ordner unter `/app_configs/` mit der Repository-ID und der Endung `_scoreboard` verwenden. Bei lokaler Installation ist das typischerweise `/app_configs/local_scoreboard/.env`, innerhalb der App `/config/.env`. Es genügt eine Zeile wie `DB_PASSWORD='hier ersetzen'`. Die vorhandenen DB-Felder der Datei haben Vorrang. Nach Änderungen die App neu starten. Die Datei enthält Klartext. Zugriff auf den Konfigurationsordner und Sicherungen einschränken. Keine Zugangsdaten in www oder das Installationspaket legen.

## Bedienung

- Zum Tippen direkt auf den Namen drücken. Der Pfeil daneben öffnet alle Namen aus der Gesamtwertung, unabhängig vom Spielartfilter. Die Liste zeigt maximal zehn Namen gleichzeitig. Für weitere Namen in der Liste wischen. Neue Spieler erscheinen nach der ersten gewerteten Partie.
- Teilnehmerzahl und optional ein Ziel wählen. Plus und Minus ändern den Stand um eins. Für 14/1 den Punktestand antippen und die Punktzahl eingeben.
- Bei zwei Spielern die Namen setzen und „Lag & erstes Break“ am Zähler oder im Spielplan öffnen. Zuerst den Gewinner des Ausstoßens wählen, dann unabhängig davon den Spieler für das erste Break. Erst die zweite Auswahl speichert beide Angaben. Ein vorheriger Tipp auf den Zähler startet die Auswahl und zählt noch keinen Punkt.
- Bei 8-, 9- und 10-Ball wechselt das Anstoßrecht mit jedem Punkt, auch bei einer Korrektur. Den Sieger im Spielplan antippen **oder** den Zähler verwenden. Ein im Spielplan erfasster Sieg wird automatisch mitgezählt. Nach Erreichen des Ziels verschwindet die Markierung. Bei 14/1 bleiben Lag und erster Anstoß gespeichert, die Punkte werden am Zähler erfasst und es gibt keinen automatischen Wechsel.
- Den nächsten Anstoß bei Bedarf über das Auswahlfeld ändern. Für eine Korrektur der Vorbereitung unten auf die Lag-Angabe tippen. Angefangene Zweierserien ohne Vorbereitung behalten die bisherige Anstoßlogik, bis die beiden Angaben ergänzt werden. „Abschließen & Reset“ löscht die Vorbereitung für die nächste Zweierserie. Im Archiv lassen sich Lag und erstes Break nach Bestätigung ergänzen oder korrigieren. Einzelne gespeicherte Anstöße bleiben bei einer Archivkorrektur erhalten.
- Ab drei Spielern im Spielplan die Startpaarung wählen. Doppel sind mit vier oder sechs Spielern verfügbar. Automatische Anstöße orientieren sich am ersten Anstoß und sollen bei den persönlichen Einsätzen möglichst wechseln. Die Auswahl lässt sich pro Begegnung ändern.
- Auf Sieger oder Team tippen. Erneutes Tippen hebt die Wertung auf. Die gewonnene Begegnung zählt für jeden Sieger einen Punkt zusätzlich zum manuellen Stand. Spielpläne behalten ihre eigenen Ergebnisse.
- „Abschließen & Reset“ archiviert den aktuellen Stand auch ohne Paarungen und setzt die Zähler sowie den aktiven Plan nach Bestätigung zurück. Andere Varianten bleiben erhalten. Vollständig ausgefüllte Pläne erscheinen bereits im Archiv. Mit dem Abschluss wird der Eintrag aktualisiert.
- „Vergangene Partien“ zeigt Namen, Abschlusszeit in Europe/Berlin, Gesamtstand und Siegerfolge. Löschen erfordert Bestätigung. Es gilt für alle Geräte. Alle Benutzer mit Zugriff auf die App können bearbeiten und löschen.

## Synchronisation

Die App verwendet Home Assistant Ingress und öffnet keinen Host-Port. Nur der Python-Dienst verbindet sich mit MariaDB. Bei geöffneter Ansicht wird etwa alle vier Sekunden nach Änderungen gesucht. Bestätigte Eingaben bleiben beim Neuladen erhalten. Bei fehlender Verbindung versucht die App erneut zu speichern und puffert offene Änderungen, sofern der Browser lokalen Speicher zulässt. Solange „Speichern …“ oder eine Warnung sichtbar ist, die Ansicht offen lassen. Bei einem Konflikt die lokale Fassung als JSON sichern, den Serverstand laden und fehlende Punkte nachtragen. Es gibt keinen automatischen Import der JSON-Sicherung.

Die V11-Größengrenze beträgt 3.500.000 Byte für Partie und Archiv zusammen. Bei Erreichen der Grenze die Datenbank sichern und alte Einträge gezielt entfernen. Keine automatische Löschung. Die Datenbank separat in das Sicherungskonzept aufnehmen.

Bestehende Tablet-Automationen, die den URL-Teil `/dashboard-scoreboard` überprüfen, bei Bedarf auf den tatsächlich angezeigten neuen Seitenpfad anpassen. Keine temporäre Ingress-Sitzungsadresse fest eintragen.

[Lokale Apps](https://contributors.home-assistant.io/apps/first-app/) · [App-Konfiguration](https://contributors.home-assistant.io/apps/reference/configuration/)

## Spielart und ewige Rangliste

Am Zähler oder im Spielplan die Spielart auswählen. 8-Ball ist voreingestellt. Jede Spielplanvariante merkt sich die letzte Auswahl. Ältere Archivdaten bleiben ohne Angabe, bis die Spielart im aufgeklappten Archiveintrag ergänzt wird. Die Punkte bleiben beim Wechsel der Spielart erhalten. Bei 14/1 entfällt die Wechselanzeige.

Die Rangliste wertet jeden Archiveintrag genau einmal anhand des Gesamtstands aus. Einzelne Begegnungen innerhalb eines Spielplans zählen nicht zusätzlich. Vollständig ausgefüllte Spielpläne erscheinen bereits vor dem Reset im Archiv. Nach Korrekturen und Löschungen wird die Rangliste aus dem aktuellen Archiv neu berechnet.

- Ein alleiniger Höchststand zählt als Sieg. Bei geteiltem ersten Platz erhalten die Führenden ein Remis. Alle anderen erhalten eine Niederlage.
- Sortiert wird nach Siegen und dann nach Siegquote (Siege geteilt durch gewertete Partien). Gleiche Werte teilen sich den Platz.
- Groß- und Kleinschreibung und überzählige Leerzeichen spielen beim Namensvergleich keine Rolle. Für verschiedene Personen dauerhaft unterschiedliche Namen verwenden. Auch Standardnamen wie „Spieler 1“ werden zusammengefasst.
- Ohne Wertung bleiben Solopartien, leere oder doppelte Namen innerhalb einer Partie und freie Spiele mit ausschließlich null Punkten.
- Die Gesamtwertung umfasst auch alte Einträge ohne Spielart. Die Filter zeigen nur die jeweilige Auswahl.

## Siegerfolge im Archiv

Unter „Vergangene Partien“ eine Partie aufklappen. Die nummerierten Karten zeigen die Sieger in der Reihenfolge der Eingaben. Die Zwischenstände folgen der angegebenen Reihenfolge der Spielernamen. Ein Doppel ist eine Begegnung und zählt für beide Sieger. Bei mehr als zwei Spielern steht die Spielplannummer auf der jeweiligen Karte.

- Im Spielplan überschreibt ein korrigierter Sieger den alten an derselben Stelle. Wird eine Wertung entfernt und später neu erfasst, steht sie am Ende.
- Beim freien Zählen speichert jedes Plus einen Sieg. Minus nimmt den letzten manuellen Punkt dieses Spielers zurück. „Rückgängig“ macht die letzte manuelle Eingabe rückgängig. Sammelbuchungen über den Nummernblock werden als ein Schritt gezeigt. Bei 14/1 sind auch Punktabzüge im Verlauf sichtbar.
- Ältere Zweierserien enthalten die Reihenfolge der Begegnungen. Bei älteren Mehrspielerplänen zeigt das Archiv die Sieger in Spielplanreihenfolge. Aus reinen Endständen lässt sich keine Reihenfolge rekonstruieren.

## Spieleransicht

Auf einen Namen in der ewigen Rangliste tippen, um alle archivierten Partien dieser Person zu sehen. Die Ansicht beginnt bei allen Spielarten. Die Liste zeigt Datum, Spielart und die Endstände aller Beteiligten. Der eigene Stand ist hervorgehoben. Die jüngste Partie steht oben.

Ein Tipp auf eine Partie zeigt den gespeicherten Verlauf und, falls vorhanden, Lag und erstes Break. Bei „Ohne Wertung“ wird die Partie in der persönlichen Liste angezeigt, aber für die Siegquote ausgelassen. Die Anzahl der Partien kann daher von der gewerteten Anzahl in der Rangliste abweichen. „‹ Rangliste“ führt zum vorherigen Filter zurück.

## Spieler umbenennen

In der ewigen Rangliste einen Namen öffnen und „Umbenennen“ wählen. Den neuen Namen eingeben, die angezeigte Anzahl der Partien prüfen und „Umbenennen“ bestätigen. Das gilt auch bei aktivem Spielartfilter für das gesamte Archiv einschließlich ungewerteter Partien und alle sechs Namensfelder des Zählers. Punkte, Spielverläufe und Anstoßrechte bleiben erhalten.

Die Rangliste erkennt Spieler am Namen. Großschreibung, überzählige Leerzeichen und gleichwertige Unicode-Schreibweisen unterscheiden keine Personen. Alle passenden Einträge ändern sich gemeinsam. Der neue Name darf höchstens 24 Zeichen lang sein und keiner anderen Person im Archiv oder am Zähler gehören. Eine Änderung der Großschreibung ist möglich.

Für einen Spielerwechsel nur das Namensfeld am Zähler bearbeiten. Dadurch bleiben frühere Partien unter ihrem bisherigen Namen erhalten.

## Gegnerbilanz

In der ewigen Rangliste einen Namen öffnen und „Gegnerbilanz“ wählen. Die Spielartfilter gelten für beide Bereiche des Profils. Die häufigsten Gegner stehen oben. Ein Tipp auf einen Gegner öffnet seine Begegnungen, neueste zuerst. Das Ergebnis wird aus Sicht des gewählten Spielers gezeigt.

- Zweierpartien zählen einmal mit dem Endstand. Ein 5:3 ist ein Sieg, unabhängig davon, ob die Racks am Zähler oder im Spielplan erfasst wurden.
- Bei drei bis sechs Spielern zählen nur die tatsächlich eingetragenen Paarungen. Im Einzel zählt die Begegnung gegen den jeweiligen Gegner. Im Doppel zählt sie einmal je Gegenspieler. Der eigene Partner bleibt in dieser Begegnung unberücksichtigt.
- Die Formate haben getrennte Bilanzen. Die Siegquote ist die Zahl der Siege geteilt durch alle Begegnungen des Formats gegen diesen Gegner, einschließlich Remis.
- Partien ohne Wertung sowie freie Mehrspielerstände ohne direkte Paarungen sind ausgeschlossen. Archivänderungen wirken sich automatisch aus.

## Abgeschlossene Partien bearbeiten

Unter **Vergangene Partien** den gewünschten Eintrag aufklappen und **Partie bearbeiten** wählen. Änderungen betreffen nur diese Partie. Für eine Namensänderung über das gesamte Archiv die Umbenennung in der ewigen Rangliste verwenden.

1. Unter **Partie & Ergebnis** Abschlussdatum und Uhrzeit (Berlin), Spielart, Format, Anzahl der Gewinnspiele oder Zielpunkte, geplante Begegnungen, Spieleranzahl, Namen und Endstände ändern. Null bedeutet ein offenes Spielziel. Bei zwei Spielern lassen sich Lag und erstes Break gemeinsam eintragen oder leeren.
2. Unter **Spielverlauf** einzelne Punkte, Spielnummer, Spieler, Teams, Anstoß und Gewinner ändern. Über die Pfeile lässt sich die Reihenfolge festlegen. Punkte und Begegnungen lassen sich hinzufügen oder entfernen. Die Wahl eines bereits eingesetzten Spielers tauscht die beiden Positionen. Doppel sind mit vier oder sechs Spielern möglich. Vor einer Verkleinerung der Spielerliste die betroffenen Begegnungen und Punkte ändern oder entfernen.
3. **Änderungen prüfen** zeigt den neuen Endstand. **Zurück** öffnet den Entwurf erneut. Erst **Speichern** übernimmt die Änderung für alle Geräte. **Abbrechen** verwirft den Entwurf.

Das Ändern eines Siegers oder Punktebetrags berechnet den Endstand neu. Eine direkte Endstandsänderung bei vorhandenem Verlauf fügt eine manuelle Differenz hinzu. Den tatsächlichen Gewinner einer Paarung für die Gegnerbilanz im Spielverlauf korrigieren. Bei alten Partien ohne bekannte Reihenfolge bleibt die Reihenfolge unbekannt, bis die Begegnungen verschoben werden.

Rangliste, Spielerprofile und Gegnerbilanz verwenden den aktualisierten Archivstand. Ein bereits automatisch archivierter Spielplan wird bei einer Archivkorrektur vom laufenden Zähler getrennt. Damit überschreibt ein späterer Reset die Korrektur nicht. Die App prüft beim Speichern, ob die Partie zwischenzeitlich geändert oder gelöscht wurde. Bei einem Konflikt den Editor schließen und die aktuelle Partie nach der Synchronisierung erneut öffnen.
