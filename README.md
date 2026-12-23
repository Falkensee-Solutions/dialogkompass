# Dialogkompass

Mobile Kartenbewertung für Forum Dialog. Die öffentlich beschriebene Ausrichtung
([Über uns](https://www.forumdialog.org/ueber-uns/)) und die ergänzenden Prioritäten
sind im Bewertungsmaßstab der Seite getrennt dargestellt. Der Export bewahrt
Ersturteil, Endurteil und die zugehörigen Modellverteilungen mit Quellenangaben.

## Spielen

- Die Karte zweimal wischen: erst Missionspassung, dann Relevanz. Links steht für
  die niedrigste, unten für die mittlere und rechts für die höchste Stufe. Dieselben
  Optionen lassen sich auch per Tastatur oder Antippen auswählen.
- Mit **Zeit starten** beginnt die Runde. Die zwei Antworten teilen sich pro Karte
  ein Zeitbudget von 6 Sekunden plus der aufgerundeten Lesezeit (10, 17 oder 25
  Buchstaben pro Sekunde für langsam, mittel oder schnell). Leerzeichen, Satzzeichen
  und Ziffern zählen nicht. Der Timer lässt sich pausieren oder ausschalten.
- Bei Ablauf wird auch ein Teilurteil verworfen und zur nächsten Karte gewechselt.
  Nach zwei Antworten stoppt die Uhr für den Decision-1-Vergleich. Mit **Weiter**
  geht die Runde auf der nächsten unbewerteten Karte weiter. Urteile bleiben gespeichert.
- **Überspringen** lässt eine Karte ohne Urteil aus; bereits bewertete Karten
  behalten ihr Ersturteil, wenn man zurückgeht.

## Lokal öffnen und veröffentlichen

- `python3 -m http.server --bind 127.0.0.1 8000` starten, dann `http://127.0.0.1:8000` öffnen.
- `node --test` prüft das Importformat und die getrennte Speicherung beider Urteile.
- Auf GitHub: **Settings → Pages → Source → GitHub Actions** wählen. Der Workflow
  veröffentlicht bei einem Push auf `main` ausschließlich die fünf Webdateien.
  Das Ziel-Repository und seine Sichtbarkeit müssen vor der Veröffentlichung feststehen.

## Bücher und Online-Ausgaben

Die drei mitgelieferten Karten sind keine Buchauszüge. Ihre Werte stammen aus einem
echten Decision-1-Testlauf. Die Website ruft kein Modell auf und braucht keinen Schlüssel.
Die Vorbewertung ist bis zum Ersturteil in der Oberfläche verborgen, nicht vor den
Entwicklerwerkzeugen des Browsers geschützt.

1. Originaldatei bzw. Online-Quelle und Nutzungsrechte prüfen. Vor der Verarbeitung die
   konkrete Freigabe für Microsoft Content Understanding und Decision-1 einholen.
2. Abschnitte mit Content Understanding vorbereiten. Original, Ausgabe/URL, Seiten oder
   Abschnittsanker, Rohantworten und Fehler im privaten Arbeitsbestand aufbewahren.
3. Freigegebene Abschnitte mit Decision-1 vorbewerten: je eine `choice`-Frage für
   Missionspassung (`voll`, `teil`, `nicht`) und Relevanz (`hoch`, `gering`, `keine`).
   Beide Verteilungen sowie den Stand des Maßstabs übernehmen; bei Fehlern
   `"model": {"status": "unavailable", "reason": "…"}` statt erfundener Werte verwenden.
4. Ein JSON-Paket nach dem Muster von [examples.json](./examples.json) im Browser importieren.
   IDs müssen eindeutig sein. Importierte Texte und Urteile bleiben in diesem Browser;
   beim Löschen der Website-Daten gehen sie verloren. Der Export enthält keine Abschnittstexte.

Keine privaten Bücher, Pakete, Rohantworten oder Schlüssel ins Repository legen. Die
Vorbereitung und Batch-Bewertung von Buchbeständen laufen außerhalb der Website und sind
nicht automatisiert.
