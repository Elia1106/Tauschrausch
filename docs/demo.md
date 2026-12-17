# Vorführung in vier Minuten

Mit npm run demo frisch starten. Zwei verschiedene Browser oder ein normales und ein privates Fenster verwenden. Mehrere private Fenster desselben Browsers können Cookies teilen. Das Einmalpasswort für die Demo steht lokal in .local/5174.txt.

1. **EDB, 30 Sekunden** · Als lukas@demo.test anmelden. «Wanderrucksack» suchen. Ein einziges Angebot bleibt. Lukas möchte den Rucksack für einen Ausflug und muss kein Gegenangebot erraten.
2. **MMA, 45 Sekunden** · Rucksack öffnen, «Tausch anfragen» und «Anfrage senden». Im zweiten Browser als elena@demo.test über die Glocke das Postfach öffnen. «Camping-Rucksack 45 l» wählen. Holzspielzeug, Der kleine Wal, Fuchs im Herbst und Bär im Wald markieren. Paket prüfen und verbindlich senden.
3. **INA, 90 Sekunden** · Lukas sieht einen gegen vier Artikel. Erst «Tausch bestätigen» reserviert alle fünf. Elena öffnet über die Sprechblase den Chat zum Rucksack, schreibt Lukas und schlägt für den kommenden Samstag um 10 Uhr den Wochenmarkt in Luzern vor. Lukas antwortet und bestätigt den Termin. Beide bestätigen separat «Übergabe erfolgt». Anschliessend bewerten. Die Screens zeigen die Schritte vor und nach der Zusage.
4. **INA, 45 Sekunden** · Beide abmelden. mia@demo.test fragt das Babykleider-Paket gratis an. sarah@demo.test wählt über die Glocke im Postfach Mia aus. Beide bestätigen die Übergabe. Mia hat kein eigenes Inserat.
5. **INP, 30 Sekunden** · Die lokale Demo nutzt dieselbe SQL-Geschäftslogik mit eigenem Sitzungsdienst. Zürich ist die Zielregion. Den Nachweis erst nach Prüfung des Supabase-Dashboards zeigen. Private Chats fliessen nur an die Parteien.

[Feed](screenshots/01-feed.png) · [Detail](screenshots/02-rucksack.png) · [Auswahl](screenshots/03-auswahl.png) · [Bestätigung](screenshots/04-bestaetigen.png) · [Chat](screenshots/05-match-chat.png) · [Desktop](screenshots/06-desktop.png) · [Tauschübersicht](screenshots/07-tausch.png)

Die Startseite zeigt den Hero mit den Bereichen «Tauschen» und «Verschenken». «Angebote entdecken» führt zur Suche und den Inseraten. Mit `VITE_SHOW_HERO=false` lässt sich der Hero beim nächsten Build ausblenden. Die 20 Fotos in public/angebote.png wurden für das Projekt mit OpenAI Imagegen als zusammenhängendes Raster generiert. Die App zeigt die einzelnen Bildbereiche per CSS. Die Konten und Artikel sind fiktiv. Die Ortswahl schlägt beim Tippen Ortschaften und Postleitzahlen aus dem amtlichen Verzeichnis von swisstopo vor.

## Inaktivität vorführen

Für die separate Demo mit Vorwarnung `npm.cmd run demo -- --inactivity` statt des normalen Demostarts verwenden. Als mia@demo.test anmelden. Die Demo nutzt fiktive Fristen von 50 und 10 Tagen. «Konto behalten» wählen und neu laden. Die Warnung ist verschwunden. Die Demo hat keinen automatischen Löschauftrag.

[Startseite auf dem Handy](screenshots/08-start.png) · [Profil am Desktop](screenshots/09-profil.png) · [Profil auf dem Handy](screenshots/10-profil-mobil.png)
