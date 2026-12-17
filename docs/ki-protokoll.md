# KI-Protokoll

- Die Ausgangslage bestand aus einer README und einem bereits verbundenen Git-Repository. Codex verglich Zielpfad, lokale Regeln und Auftrag und legte die Matrix an.
- Die CLI fand keine angemeldete Supabase-Sitzung. Docker fehlte. Deshalb entstand eine isolierte lokale PGlite-Demo mit demselben SQL-Kern und eigenen Sitzungen. Das gehostete Projekt blieb unangetastet.
- Codex erzeugte 20 Produktmotive mit Imagegen, ordnete sie den Artikeln zu und entwickelte die Ansichten mit React. Phosphor wird als Schrift eingebunden. Eigene PNG-Icons wurden mit Playwright gerendert.
- Der erste Build fand den Import der Symbolschrift nicht. Der korrigierte Import nutzt den Paketexport. Der erste Browserlauf bekam eine leere JSON-Antwort. Die Demo-API wird nun vor Vites Standardrouten registriert.
- Auf der ersten Aufnahme der Auswahl war ein markiertes Spielzeug ausserhalb des sichtbaren Ausschnitts. Kompaktere Zeilen zeigen jetzt alle vier Artikel. Die Artikelvorschau erhielt eine eigene Darstellung, da eine Feedkarte vor der Veröffentlichung noch keine ID besitzt.
- SQL- und Browserprüfungen verwenden ausschliesslich erfundene Daten. Ergebnisse und Grenzen stehen im Testprotokoll. Es wurde kein Hosting eingerichtet.
