# Konferenzraum im Browser prüfen

Stand vom 21. Dezember 2026. SHA-256 der geprüften `index.html` ist `003eec8a4ad37b07aa1a94b82351c371a2e9c522d42c51e2a03477bf32ad6665`.

## Umfang

Die Tests öffnen getrennte Browserprofile mit Playwright in Chromium und WebKit. Alle Kameras, Stimmen und geteilten Bildschirme sind generierte Testquellen. Die Browser führen die Medienverarbeitung, Verbindungen und Downloads selbst aus. Die Zwischenablage ist ein Testersatz. Im Standardlauf wird die Vermittlung von Angeboten und Antworten lokal beantwortet. Mit `--live` wird die echte Vermittlung beziehungsweise das öffentliche Test-Relay verwendet. Die Browser bleiben dabei auf demselben Rechner. Mit `--file` startet die lokale Datei. Mit `--pages` wird die öffentliche HTML-Antwort mit der Projektdatei verglichen.

Prüfprogramme lassen sich nach `npm ci` und `npx playwright install chromium webkit` aus dem Projektordner starten. Die Medienprüfung benötigt zusätzlich FFmpeg und FFprobe. Die Ausgaben mit `QA_OUTPUT` in einen eigenen lokalen Ordner führen. Ohne Angabe verwendet jedes Programm ein temporäres Verzeichnis. Einträge aus einem Browserlauf können Zugangsdaten zu Test-Räumen enthalten. Nur für die eigene Prüfung aufbewahren.

| Programm unter tests/ | Geprüfte Wirkung |
| --- | --- |
| `browser.cjs` | Fehlerhafte Codes und vergangene Termine, Agenda, Serien über die Zeitumstellung, gekürzte und wieder verlängerte Serie, Kalenderdateien mit stabiler UID und erhöhter Sequenz, paralleles Ändern und Löschen, Einladung, QR-Bild, Mailentwurf, Gerätewechsel und Freigabeentzug |
| `raum.cjs` | Warteraum, Ablehnung, Sperren, Kamera, Ton, Bildschirm, Mikrofonrechte, Entfernen, Chat und Dateibytes, Abstimmung einschließlich Umwahl, Reaktionen, Klangsignale, Ansichten, Notizen und Verlassen |
| `gruppen.cjs` | Bis zur Platzgrenze verbinden. Jede virtuelle Kamera anhand der Pixel identifizieren. Am Ausgang die Frequenzen der anderen Personen und die Abwesenheit des eigenen Testtons prüfen. Bildschirm vom letzten Platz freigeben, weitere Personen abweisen, einen Platz freigeben und neu besetzen. |
| `aufnahme.cjs` | Ablehnen, gemeinsam zustimmen, Beitritt blockieren, Zustimmung zurückziehen, wieder öffnen. Die Datei enthält ein 1280 × 720 großes Video und Audio. FFmpeg dekodiert beide Stimmen, beide Kamerafarben und den Bildschirm. Die wiederholt heruntergeladenen Bytes stimmen überein. |
| `teilaufnahme.cjs` | Löschen in einem zweiten Tab während der Aufnahme verhindern. Einen Schreibfehler wegen Speichermangel auslösen, alle bestätigten Teile getrennt von einer späteren vollständigen Aufnahme herunterladen. |
| `bildsprache.cjs` | Erst nach Freigabe und Einwilligung wird ein PNG für die jeweilige Sprache gesendet. Unterschiedliche synthetische Antworten für zwei Betrachtende, Umschalten, manuell anfordern, automatische Änderungsprüfung, Aufruflimit, Fehlerantworten und Beendigung bei laufender Anfrage. Kein Schlüssel im Raum oder Webspeicher. |
| `empfang.cjs` | Ein lokaler HTTP-Empfänger liest die tatsächlich gesendeten Multipart-Daten, dekodiert das PNG und vergleicht seine Pixel. Kein kostenpflichtiger Anbieteraufruf. |
| `labor.cjs` | Projektlink, Kompatibilität, Hilfetexte, WebMCP-Hinweis und echter Download der Lizenztexte. |

## Befunde und Nachprüfung

- Ankommende WebRTC-Audiodaten waren in Chromium zunächst lautlos. Die empfangenen Spuren erhalten nun ein stummes Wiedergabeelement. Der gemischte Ausgang ist separat gemessen. In direkten Räumen hörten acht Testprofile jeweils die anderen sieben Signale.
- Bei vielen Relay-Daten folgte die Freigabeansicht dem Stopp verspätet. Die App begrenzt die noch nicht quittierten Medienpakete, versendet keine stummen Audioblöcke und wartet vor erneuter Bildübersetzung auf ein frisches Bild. Die Vierergruppe läuft mit langsamen Einzelbildern und Ton.
- WebKit konnte einzelne Recorder-Blobs nicht direkt in der Datenbank sichern. Die App speichert die Bytes und die laufende Stückzahl in einer Transaktion. Bei `--crash` wird der Chromium-Renderer zwangsweise beendet. In WebKit wird der Tab geschlossen. Die jeweils bestätigten Teile waren erneut ladbar und dekodierbar. Der letzte, noch nicht bestätigte Teil kann fehlen.
- Die Leiste liegt in einem eigenen Bereich unter der scrollbaren Sitzung. Das Präsentationsbild lässt sich bei Vollbildunterstützung vergrößern. Die Aufnahmetaste führt direkt zur Zustimmung. Die Layoutprüfung umfasst helle und dunkle Browseransichten sowie schmale und breite Fenster. `--axe` prüft in ausgewählten Ansichten automatisiert unter anderem Namen, Kontrast, Fokusziele und Überläufe.
- Bei einer verkürzten Terminserie sind die entfallenen Termine nun in der ICS-Datei als abgesagt markiert. Einladung und Absage sind Kalenderdateien zum Teilen. Es werden keine E-Mails verschickt und die Übernahme durch fremde Kalender wird nicht vorausgesetzt.

## Beispielaufrufe

```sh
npm test
node tests/browser.cjs --webkit --file
node tests/raum.cjs --axe
node tests/raum.cjs --live --mixed
node tests/raum.cjs --live --webkit --mixed
node tests/gruppen.cjs --axe
node tests/gruppen.cjs --live --webkit --relay
node tests/aufnahme.cjs --mixed --crash
node tests/aufnahme.cjs --webkit --mixed
node tests/teilaufnahme.cjs --webkit
node tests/bildsprache.cjs --axe
node tests/bildsprache.cjs --live --webkit --relay
node tests/empfang.cjs --webkit
node tests/labor.cjs --axe --file
```

Der automatisierte Browserlauf belegt weder reale Kameras und Mikrofone noch unabhängige Netze oder bestimmte Firewalls. Für zwei reine WebKit-Endpunkte wurde der Relay-Weg geprüft. Der Dienst und das Netz können die Qualität begrenzen. Die Bildbearbeitung wurde mit isolierten Antworten geprüft. Kosten, Antwortzeiten und Übersetzungsqualität eines echten API-Kontos sind offen. Die direkte Schlüsselübergabe erfordert einen vertrauenswürdigen Browser. Für verwaltete Installationen ist ein eigener, geschützter Zugang auf dem Server vorzuziehen.
