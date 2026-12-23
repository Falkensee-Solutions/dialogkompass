# Dialogkompass-Karten erstellen

Das Skript verbindet vorhandene Kapitel-JSONs mit gespeicherten Decision-1.1-
Bewertungen. Es erstellt eine importierbare `cards.json` (Formatversion 1) mit
stabilen Karten-IDs, Quellenangaben, Urheberrechtshinweisen und beiden
Wahrscheinlichkeitsverteilungen. Es braucht nur Node.js, keine Pakete und kein
Internet. Es lädt keine Dateien herunter, ruft kein Modell auf und lädt nichts hoch.

```bash
node pack-cards.mjs <bewertungen.json> <kapitelordner> <ausgabe.json>
```

Der Kapitelordner enthält je eine Datei `<slug>.json` mit `slug`, `url` und
`paragraphs`. Die Bewertungsdatei enthält `deployment` (`Decision-1.1`), `rubric`,
`source` (`author`, `book`, `copyright`) und `chapters` mit den zugehörigen
`reviews`. Pro Absatz werden die Wahrscheinlichkeiten unter `fit.probabilities`
und `relevance.probabilities` übernommen. Fehlende, doppelte oder ungültige
Absatzdaten brechen den Export ab. Eine vorhandene Ausgabedatei wird nicht
überschrieben.

Beispiel mit lokal gespeicherten Daten:

```bash
node pack-cards.mjs .work/chapters/Olcu-decision-1.1-vektoren.json .work/chapters/raw .work/chapters/cards.json
```

Originaltexte, Bewertungsdateien und fertige Karten bleiben privat. Sie gehören
nicht ins öffentliche Repository.
