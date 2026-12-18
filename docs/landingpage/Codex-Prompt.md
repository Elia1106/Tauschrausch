# Codex-Auftrag · Swaply – Projektseite für die KI-Themenwoche

Erstelle eine vollständige, responsive, deutschsprachige Landingpage zur Präsentation unseres Projekts Swaply. Arbeite selbständig bis zum getesteten, lokal startbaren Ergebnis. Setze die Seite direkt um. Liefere Quellcode, Vorschauen und eine kurze Anleitung. Nutze die mitgelieferten Dateien index.html, style.css und site.js als funktionierenden Ausgangspunkt. Die Bilder Desktop.png, Handy.png und die beiden Langansichten zeigen die gewünschte Gestaltung.

## Ziel und Abgrenzung

Wir präsentieren im Basislehrjahr unsere Tauschbörse. Im ursprünglichen Businessplan und im Werbefilm heisst das Projekt «Tauschrausch». Der aktuelle Produktname ist «Swaply». Besucher sollen innerhalb weniger Sekunden verstehen, was die App kann, den Werbefilm starten und die echte App öffnen können. Für die Lehrpersonen müssen Projektidee, Umsetzung, KI-Einsatz und Arbeitsnachweise leicht zu finden sein.

- Lies den beiliegenden Projektauftrag, sofern vorhanden, sowie README und die Projektunterlagen unter docs/. Ordne die bestätigten Vorgaben der App, die Marketingwünsche für die Projektseite und mögliche spätere Erweiterungen sauber zu. Ergänze zum Schluss eine kleine Checkliste mit Fundstelle auf der Seite und offenen Punkten.
- Behalte die bestehende React-/TypeScript-App, ihr Routing, ihre Datenbank, die Supabase-Konfiguration und die Railway-Einstellungen unverändert. Die Landingpage benötigt weder Anmeldung noch eine weitere Datenbank. Keine kostenpflichtigen Dienste. Keine automatische Veröffentlichung.
- Nutze eine eigenständige, statisch auslieferbare Seite mit HTML, CSS und wenig JavaScript. Wenn du im App-Repository arbeitest, lege die Projektseite in einem separaten Ordner mit relativen Asset-Pfaden an. Keine globalen CSS-Regeln über Projektgrenzen hinweg. Die Uiverse-Animation mit schwarzem Hover und schwarzem Schatten gehört nur zur App. Verwende auf der Projektseite schlichte schwarze Buttons mit weisser Schrift.
- Schreibe Schweizer Hochdeutsch, verwende «ss» und echte Umlaute. Sprich Besucher mit «du» an. Beschreibe unsere Arbeit mit «wir». Keine erfundenen Mitglieder, Kennzahlen, Nutzerstimmen, Auszeichnungen, Links oder Live-Funktionen.

## Inhalte und Reihenfolge

### Kopfbereich und Einstieg

Oben links die Wortmarke «Swaply» neben dem runden Tauschsymbol. In der Mitte Sprunglinks «Das Projekt», «So funktioniert’s», «Werbung», «Team». Rechts die schwarze Schaltfläche «Zur App ↗». Verwende für beide App-Links exakt https://tauschrausch-production.up.railway.app/#/ und prüfe die öffentliche Zielseite.

Übernimm den Hero der Swaply-App mit weissem Hintergrund, grosser schwarzer Schrift links und dem freigestellten Tauschmotiv aus Rucksack, Kamera und Sneakers rechts. Die Kopfzeile zeigt das runde schwarze Logo mit dem weissen Phosphor-Repeat-Symbol.

- Kleine Zeile «KI-Themenwoche / Basislehrjahr»
- H1 in zwei Zeilen «Ein Rucksack.» und «Null Franken.»
- Text «Was bei dir im Regal steht, bringt jemand anderen auf den Gipfel. Tausche oder verschenke Dinge in deiner Nähe.»
- Primäre Aktion «Film ansehen» mit Play-Symbol und daneben «01:46 min». Ein Klick führt zum Film und startet ihn, sofern der Browser dies erlaubt. Falls der Start blockiert wird, zeige den bedienbaren Player.
- Im Abschnitt «Das Projekt» auf dem Bergfoto unten links eine weisse, anklickbare Bildlegende mit kleinen Produktfotos und «Getauscht gegen» über «Holzeisenbahn & 3 Bücher». Sie führt zum Tauschablauf.

### 01 / Das Projekt

Titel «Anfragen statt verhandeln.»

«Elena braucht ihren Wanderrucksack kaum noch. Lukas sucht genau so einen für seine nächste Tour. Was er dafür geben kann? Das entscheidet Elena mit einem Blick auf seine Angebote.»

«Wir haben Swaply in der KI-Themenwoche als Web-App für alle entwickelt, die gut erhaltene Dinge weitergeben wollen. Wer Platz braucht, kann auch etwas verschenken. Dafür ist kein Gegentausch nötig.»

Zeige daneben das Motiv mit dem Wanderer und seinem orangefarbenen Rucksack über dem See. Vermittle den Nutzen für Familien, junge Erwachsene und Menschen, die weniger neu kaufen wollen. Der entscheidende Unterschied zu einem Verkauf ist die Auswahl möglicher Gegenstände aus dem Profil der anfragenden Person, auch mehrere auf einmal. Beim Verschenken braucht der Empfänger kein eigenes Inserat.

### 02 / So funktioniert’s

Titel «Vom ersten Klick bis zur Übergabe.» Baue einen bedienbaren Rundgang mit fünf einzeln anwählbaren Schritten und genau einer jeweils passenden echten Handyansicht. Der erste Schritt ist beim Laden aktiv. Zeige den ausgewählten Schritt deutlich, per Tastatur erreichbar und programmatisch markiert. Schalte den Text und die Abbildung ohne Neuladen um. Übernimm die genauen Beschreibungen aus site.js. Kein automatischer Bildwechsel.

1. «Angebote entdecken» – Lukas stöbert ohne Login und nutzt Suche, Filter und Merkliste. Für persönliche Funktionen meldet er sich an. Bild 01-feed.png.
2. «Rucksack anfragen» – Zustand und Ort prüfen, mit Konto eine Anfrage senden. Bild 02-rucksack.png.
3. «Gegenstände auswählen» – Elena wählt eine Holzeisenbahn und drei Kinderbücher aus Lukas’ Angeboten aus. Bild 03-auswahl.png.
4. «Vorschlag bestätigen» – Lukas kann zustimmen, eine Änderung erbitten oder ablehnen. Erst beide Zusagen machen den Tausch verbindlich. Bild 04-bestaetigen.png.
5. «Übergabe vereinbaren» – Ort und Zeit im privaten Chat festlegen, Übergabe bestätigen, einander bewerten. Bild 05-match-chat.png.

### 03 / Film & Reel

Titel «Ein Tausch, zwei Formate.» Darunter «Im Film begleiten wir Lukas und Elena vom ersten Klick bis zum Treffen. Das 3D-Reel zeigt in 17 Sekunden, wie aus zwei Büchern ein Rucksack wird.»

- Zwei echte HTML-Videoplayer mit controls, playsinline, passenden Postern und preload="none". Der Hauptfilm hat das Format 16:9 und dauert 1:46, das Swaply-3D-Reel 9:16 und 0:17. Die ältere 30-Sekunden-Fassung bleibt als separater Link verfügbar. Videos vollständig und ohne Beschnitt darstellen. Kein Autoplay beim Aufruf. Wenn ein Video startet, das andere pausieren. Direkte Dateilinks als Alternative.
- Unter dem Instagram-Post steht der Link «Auf Instagram ansehen ↗», sobald eine echte Beitrags- oder Reel-URL bekannt ist. Hinterlege sie einmal zentral in instagramPost. Bei fehlender URL das Originalbild Post1.png und «Beitrag als Bild öffnen ↗» anbieten. Keine erfundene URL, kein leeres #, kein automatisches Einbetten von Instagram. Weise in der Übergabe darauf hin, wenn der externe Link noch fehlt.
- Ergänze einen aufklappbaren Text «Die Geschichte zum Nachlesen» mit der Handlung aus der Vorlage. Verwende Untertitel, falls eine geprüfte Datei vorliegt. Die beiden vorhandenen Videos tragen den ursprünglichen Projektnamen. Belasse sie unverändert.

### 04 / Social Media & Print

Zeige «Vom Feed bis zum Plakat.» mit Post1.png, Flyer-A5.pdf und Swaply-Gipfel-A3.pdf. Nutze verlinkte Vorschaubilder und biete QR.png zum Herunterladen an. Der QR-Code führt auf die Hauptadresse.

### 05 / Team & Technik

Titel «Was hinter Swaply steckt.» Erkläre den Wechsel von Tauschrausch zu Swaply in einem Satz. Beschreibe anhand von docs/ki-protokoll.md, wie KI für Entwürfe, Code und Testfälle eingesetzt wurde und was das Team anschliessend getestet hat. Benenne die Rollen aus dem Businessplan, ohne Personen zu erfinden. EDB steht für Produktidee und Nutzerbedürfnisse, MMA für Gestaltung, Film und Social Media, INP für den Betrieb und INA für Entwicklung und Tests. Nenne echte Namen erst nach Bestätigung.

Erkläre unter «Wie funktioniert die Technik?» verständlich, was die Nutzer davon haben. Responsive React-/TypeScript-Web-App auf Handy und Laptop, Login mit E-Mail und Passwort über Supabase Auth, Supabase Free in Zürich für Angebote und Anfragen, Zugriffsschutz über Row Level Security, serverseitige Prüfung der beidseitigen Zustimmung und Hosting auf Railway. Keine nativen Apps oder Push-Benachrichtigungen als fertig darstellen. Keine Zugangsdaten im Frontend.

Verlinke das öffentliche Repository https://github.com/Elia1106/Tauschrausch und die vorhandenen Dateien unter /blob/main/docs/anforderungen.md, /blob/main/docs/ki-protokoll.md und /blob/main/docs/tests.md. Prüfe weitere verlangte Dokumente gegen die tatsächliche Aufgabenstellung und füge nur existierende, zur Veröffentlichung bestimmte Nachweise hinzu.

### Abschluss

Grosse dunkle Fläche mit «Was gibst du weiter?» und «App öffnen ↗». Im Fussbereich stehen Wortmarke, «KI-Themenwoche · Basislehrjahr» und «Nach oben ↑».

## Gestaltung und Assets

- Verwende die lokalen Motive aus assets/. tauschkreis.png ist das Hero-Motiv, goods.png die Produktübersicht und see.png das Foto im Projektabschnitt. Verwende die fünf echten App-Screens, Tauschrausch-Film.mp4, Tauschrausch-Reel.mp4 und die beiden gleichnamigen JPGs sowie Swaply-3D-Reel.mp4 mit dem passenden PNG-Poster. Keine generischen Ersatzfotos und keine Stock-Wasserzeichen.
- Nutze Weiss, fast schwarzes #0A0A0A und hellgraue Flächen #F6F6F6. Die Farben der Fotos und Filme bleiben erhalten. Verwende die lokalen Schriften Outfit und Phosphor mit den mitgelieferten Lizenzen. Setze Überschriften in Outfit mit Schriftgewicht 790 und enger Laufweite wie in der App.
- Bei 1440 px Breite oben eine 88 px hohe Navigationsleiste mit feiner Trennlinie. Der Einstieg füllt die restliche erste Bildschirmhöhe aus. Inhalt bis 1280 px breit. Nutze 44 % der Fläche für die Überschrift mit bis zu 90 px Schriftgrösse und 56 % für das Foto der drei Gegenstände.
- Unter 881 px steht der Inhalt mittig in einer Spalte. Zeige zuerst den Titel, dann das Tauschmotiv, den Einführungstext und die Film-Aktion. Die Wortmarke und der App-Link bleiben oben sichtbar. Auf Handys stehen die Medien und Schritte untereinander. Kein seitlicher Überlauf.
- Falls neue SVGs eingesetzt werden, beachte die geltende AGENTS.md und prüfe vor dem Einbinden jede aktuelle Fassung in Playwright in der tatsächlichen Anzeigegrösse, einschliesslich visueller Screenshotkontrolle.

## Abnahmetests und Übergabe

Teste mit Playwright in Chromium und WebKit bei 320, 390, 768, 1024 und 1440 Pixel Breite. Prüfe Umbrüche, Bildausschnitte, Tastaturbedienung, sichtbaren Fokus, Alternativtexte, semantische Überschriften, Farbkontrast, reduzierte Bewegung und ausreichend grosse Touch-Ziele. Keine horizontale Scrollleiste oder überdeckten Texte. Teste alle fünf Schritte, den Filmstart direkt aus dem Hero, Pausieren beim Wechsel, Wiedergabe des Reels, die Navigation und die externen Ziele. Prüfe die Variante ohne Instagram-Link und die Variante mit einer verifizierten URL. Lies die Browserkonsole und behebe Fehler. Vergleiche die fertigen Screenshots visuell mit der Vorlage.

Liefere die vollständige Seite mit lokalen Medien, eine kurze Startanleitung, zwei Screenshots der ersten Ansicht und zwei der vollständigen Seite für Desktop und Handy. Liste konkret auf, was du getestet hast und welche Inhalte das Team noch ergänzen muss. Veröffentliche nichts ohne ausdrücklichen Auftrag.
