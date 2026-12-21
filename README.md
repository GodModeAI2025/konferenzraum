# Konferenzraum

[Im Browser öffnen](https://godmodeai2025.github.io/konferenzraum/) · [Lizenzen](docs/QUELLEN.md) · [Prüfung und Grenzen](docs/TESTS.md)

Plane ein Gespräch, teile den Link oder eine Kalenderdatei und öffne den Raum zum Termin. Die Gäste benötigen einen Browser und die Einladung. Kameras und Mikrofone sind zunächst aus. Die Leitung lässt Anfragen einzeln zu. Die Einladung ist ein vertraulicher Zugangscode und kein Identitätsnachweis.

## Alltag

- Soforträume und einmalige oder wiederkehrende Termine mit Agenda, Dauer, QR-Code, Link und Kalendereinträgen. Der Mailentwurf wird im eigenen Mailprogramm geöffnet. Die App versendet keine Nachrichten im Hintergrund.
- Bis zu acht Personen über WebRTC. Die Leitung mischt für jeden Gast einen eigenen Ton ohne dessen Stimme und verteilt Kameraspuren und eine Bildschirmfreigabe. Die verfügbare Rechenleistung und Netzqualität begrenzen die Gruppengröße. Das alternative Relay ermöglicht bis zu vier Personen mit Sprache und komprimierten Einzelbildern.
- Warteraum, Raumsperre, Mikrofonsteuerung, Wortmeldungen, Blick auf Sprechende, Galerie, fester Fokus für alle oder nur für mich, Reaktionen, Klangsignale, Chat, Dateien bis 2 MB, Einzelwahl mit gemeinsamer Auszählung und lokale Notizen.
- Auf Wunsch ein gemeinsamer Videomitschnitt mit Zustimmung aller. Er enthält das Originalbild und keine internen Notizen oder Übersetzungen. Der Browser schreibt bestätigte Teile und den Index zusammen in IndexedDB. Nach einem Absturz sind zuletzt bestätigte Teile abrufbar. Ein fehlender Dateiabschluss kann eine Medienreparatur erfordern. Laufende Anrufe, der Chat und noch ungesicherte Pakete überleben den Verlust des leitenden Tabs nicht.

## Persönliche Bildübersetzung

1. Die präsentierende Person erlaubt die Übertragung an OpenAI beim Start der Bildschirmfreigabe.
2. In einem anderen Tab oder Gerät im Raum „Übersetzen“ wählen. Zielsprache, Bildmodell und Limit festlegen. Jede Person hat ihre eigene Auswahl. Standardmäßig gibt es einen einzelnen Aufruf.
3. Am sichersten ist eine private Bereitstellung mit authentifiziertem, gegen Fremdzugriff geschütztem Gateway unter dem gleichen Ursprung und dem Pfad `/openai-proxy/v1/images/edits`. Das Gateway nimmt das Multipart-Format der Bildbearbeitung an, ergänzt serverseitig die Autorisierung und liefert das JSON-Ergebnis zurück. Auf GitHub Pages existiert dieser Dienst nicht.
4. Alternativ einen eigenen, befristeten API-Schlüssel nach bewusster Zustimmung im Tab eingeben. Klartext im Browser ist für laufende Skripte und Erweiterungen erreichbar. Die App schreibt ihn weder in Termine noch in Protokolle oder den Raum. Mit Stopp, Fehler oder erreichtem Limit löscht die App die Referenz.
5. Die Originalansicht bleibt live. Bei Änderungen kann das System automatisch einzelne Momentaufnahmen senden. Es läuft immer nur eine Anfrage. Die Bilder können Kosten verursachen und fehlerhafte Texte, Zahlen und Grafiken enthalten. Der angezeigte Zeitpunkt bezeichnet das Ausgangsbild. Ein Stopp beendet die automatische Verarbeitung und verwirft ausstehende Resultate.

## Betrieb und Entwicklung

Die einzelnen Module unter `src/` werden mit `npm run build` zu einer portablen `index.html`. Für Freigaben ist HTTPS empfohlen. Die öffentliche Testvermittlung hat keine zugesicherte Verfügbarkeit. Bei restriktiven Netzwerken einen eigenen TURN-Dienst oder ein eigenes iroh-Relay wählen. Ein Relay-Raum braucht eine eigene Einladungsadresse.

Nach `npm ci` und `npx playwright install chromium webkit` startet `npm test` die lokale Abnahme. Dabei kommen ausschließlich generierte Testmedien zum Einsatz. Browserfunktionen für WebMCP sind optional. Die lesende Abfrage liefert nur Sitzungsmerkmale und Zählwerte.
