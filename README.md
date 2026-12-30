# HA Scoreboard

Ein Billard-Punktezähler für 1–6 Spieler in der Home-Assistant-Seitenleiste. Die Oberfläche ist für 12-Zoll-Tablets im Querformat ausgelegt. Mehrere Geräte teilen sich einen Spielstand und das Archiv in MariaDB.

[![Repository in Home Assistant hinzufügen](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fakorb90%2FHA-Scoreboard)

## Funktionen

- **Lag und erstes Break** bei Zweierpartien unabhängig auswählen. Bei 8-, 9- und 10-Ball zeigt der Zähler das nächste Break gemäß dem Gesamtstand.
- **Zähler** mit freier Namenseingabe oder Auswahl aus der ewigen Rangliste, Minus und Plus, optionalem Spielziel und Nummernblock für 14/1.
- **Spielpläne** für 2–6 Spieler mit Wechselanstoß zu zweit und wählbarer Startpaarung ab drei Spielern. Einzel und bei 4 oder 6 Spielern auch Doppel. Die Anstoßvorschläge berücksichtigen die bisherigen Einsätze und lassen sich ändern.
- **Ergebnisse** durch Antippen des Siegernamens oder Teams. Die Punkte erscheinen direkt auf dem Zähler.
- **Archiv** für freie Partien und Spielpläne mit Abschlusszeit, Gesamtstand, Siegerfolge und Zwischenständen. Spielart, Gewinnspiele, Teilnehmer, Endstände und Spielverlauf lassen sich nachträglich bearbeiten. Speichern und Löschen erfordern eine Bestätigung.
- **Ewige Rangliste** mit Siegen, Remis, Niederlagen und Siegquote. Gesamtwertung und Filter für 8-Ball, 9-Ball, 10-Ball und 14/1. Ein Tipp auf den Spielernamen zeigt alle Partien und Ergebnisse dieser Person. Über das Profil lässt sich der Name für das gesamte Archiv und den Zähler ändern.
- **Gegnerbilanz** im Spielerprofil mit Ergebnissen und Siegquote pro Gegner, aufgeteilt nach Zweierpartien, Einzel und Doppel im Spielplan.

## Installation

Vorausgesetzt werden Home Assistant OS ab 2026.12 auf aarch64 oder amd64, Internetzugriff für den ersten Build und eine MariaDB-Datenbank mit eigenem Benutzer. Die App verwendet Home Assistant Ingress. Die Datenbankzugangsdaten bleiben im Backend.

1. Oben auf den Button klicken und das Repository hinzufügen. Alternativ unter **Einstellungen → Apps → App installieren → ⋮ → Repositories** die URL `https://github.com/akorb90/HA-Scoreboard` eintragen.
2. **Scoreboard** im App-Store installieren. HACS unterstützt diesen App-Typ nicht.
3. Unter **Konfiguration** die Datenbankverbindung und das Passwort eintragen. Nur bei einer leeren neuen Datenbank die Initialisierung aktivieren.
4. App starten und **In Seitenleiste anzeigen** aktivieren.

**Wechsel von der lokalen App oder V11** — Datenbank sichern, lokale App stoppen bzw. bisheriges Dashboard schließen. Die Repository-Version wird separat installiert. Die bisherigen Datenbankwerte erneut eintragen und die Initialisierung ausgeschaltet lassen. Vor dem Entfernen der alten Installation Spielstand und Archiv prüfen.

[Konfiguration und Bedienung](scoreboard/DOCS.md) · [Änderungen](scoreboard/CHANGELOG.md) · [Fehler melden](https://github.com/akorb90/HA-Scoreboard/issues)

## Entwicklung

Im Repository-Stamm mit Node.js 20+ und Python 3.12+ ausführen.

```sh
node tests/test10.cjs
node tests/test11.cjs
node tests/client10.cjs
python -B tests/test_server.py
```

Die JavaScript-Tests simulieren das DOM und zwei Clients. Der Client-Test erneuert die beiden JSON-Beispiele für die Python-Tests. Diese rufen die WSGI-App direkt auf und verwenden einen SQLite-Adapter im Arbeitsspeicher. Sie prüfen keine reale MariaDB-Verbindung, Docker-Builds oder Supervisor-Ingress.
