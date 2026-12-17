# Testprotokoll vom 17.12.2026

Die [Matrix](anforderungen.md) enthält den Stand jeder Abnahme-ID. Getestet wurde unter Windows mit Node 26.13, Supabase CLI 3.6.0, Supabase JS 2.120.1 und Playwright 1.66.0.

|Befehl|Ergebnis und Nachweis|
|---|---|
|npm.cmd run build|Bestanden. Strict TypeScript und Vite. Hinweise von React Router zu use client beim Bundeln.|
|npm.cmd run lint|Keine Fehler. 34 Warnungen und 44 Hinweise, überwiegend zu Selektoren und Code-Stil.|
|npm.cmd test|Drei PostgreSQL-Tests in tests/market.test.mjs bestanden. Je Test eine leere Datenbank und Neuaufbau des SQL-Kerns.|
|node --test tests/inactivity.test.mjs|Zusätzlicher Unit-Test bestanden. Vorwarnung, Schonfrist, Reaktivierung, Schutz und Prüfstatus mit fiktiven Fristen.|
|npm.cmd run e2e|Vier Tests aus tests/app.spec.mjs bestanden. Tausch und Schenkung mit getrennten Chromium-Kontexten, zwei Gasttests und Inserat mit Rückfrage.|
|npm.cmd run e2e -- tests/account.spec.mjs|Zusätzlicher fünfter Browserfall bestanden. Registrierung aus Artikelansicht, Ablehnung zweier schwacher Passwörter direkt durch den Demo-Endpunkt, Rückkehr, Filter, Reload, Merkliste, Entwurf und Logout.|
|node --env-file=.env.local tests/auth.mjs|Nicht ausgeführt. Erfordert lokale Supabase-Instanz und öffentlichen Testschlüssel. Der Test ruft signUp direkt auf und erwartet weak_password oder ein neues gültiges Testkonto.|
|npm.cmd run demo|Gestartet. Startseite auf 127.0.0.1:5174 mit HTTP 200 bestätigt.|

Die Gasttests prüfen Feedbreite, Detail-Reload und Auth-Schranke in Chromium und WebKit mit 360 × 800, 390 × 844, 768 × 1024 und 1440 × 900. Die fünf Handy- und zwei Desktopbilder wurden visuell geprüft. Keine echte Smartphone-Hardware. Die erste Auswahlaufnahme war abgeschnitten und wurde korrigiert. Nach dem ersten fehlgeschlagenen Import und der leeren API-Antwort bestanden Build und Browserläufe.

Der SQL-Test ruft die Funktion unter anon beziehungsweise authenticated mit serverseitiger Testidentität auf. Er lehnt unter anderem Selbstanfrage, doppelte Gegenartikel, Bestätigung durch die falsche Person, veraltete Versionen, Fremdzugriff und zweite Übergabe durch dieselbe Person ab. Zwei gleichzeitig eingereichte Bestätigungen hinterlassen genau einen Gewinner und 15 von 20 freien Artikeln. PGlite führt die Transaktionen nacheinander aus. Ein Lasttest mit unabhängigen PostgreSQL-Verbindungen steht aus. Ein weiterer Test bestätigt genau einen Suchtreffer, keine Eigenmeldung, fremde Bildzuordnung abgelehnt und ungültige Anfrage nach Bearbeitung.

## Noch zu prüfen

Docker und Supabase-Anmeldung fehlten. Keine gehosteten Daten verändert. Nach Einrichtung die Migration im isolierten Supabase-Testprojekt ausführen. Mit zwei Konten und einem dritten Leser die Demo wiederholen, private Entwürfe und Fotos als Gast prüfen, getrennte Realtime-Sitzungen und erneuten Verbindungsaufbau testen. Nach Passwortänderung das alte Passwort abweisen lassen. Im Dashboard Free-Plan, eu-central-2, Mailversand und Auth-Regeln protokollieren. Keine erfolgreiche Supabase-Prüfung aus der lokalen Demo ableiten.

Weitere Grenzen sind der vollständige Datenabruf pro Aktualisierung, mögliche ungenutzte Fotos nach abgebrochenen Uploads oder ersetzt gebliebenen Profilbildern. Eine automatische Bereinigung braucht einen Abgleich mit Entwürfen, abgeschlossenen Vorgängen und Profilen. Der lokale Probelauf verwendet ausschliesslich fiktive Konten. Externe Hinweise würden gesonderte Opt-ins, einen Zustelldienst, Push-Schlüssel und serverseitige Auslieferung benötigen. Social-Logins erfordern Anbieterregistrierung und Redirect-URLs. Es sind keine externen Kanäle aktiviert.

## Nachtrag zur gehosteten Instanz am 17.12.2026

Nach der lokalen Abnahme wurde das Free-Projekt Tauschrausch-Zuerich in eu-central-2 eingerichtet. Die Projektabfrage bestätigte ACTIVE_HEALTHY und PostgreSQL 17. Die Marktplatzmigration wurde angewendet. Der Bucket photos ist privat mit WebP-Limit 2 MiB. public.alerts ist in supabase_realtime enthalten. Ein HTTP-Aufruf der RPC mit dem öffentlichen Client-Schlüssel lieferte einen leeren Gastbestand. Eine zurückgerollte SQL-Transaktion prüfte Profiltrigger und Identität unter der Rolle authenticated.

Im Dashboard wurden die Site URL auf die Railway-Origin, die Redirects auf diese und die beiden Entwicklungsadressen sowie die Passwortanforderungen auf zehn Zeichen mit beiden Schreibweisen und Ziffer gesetzt. Die Auth-Schnittstelle bestätigt aktivierte Anmeldung mit E-Mail-Bestätigung. Mailzustellung, echte Sitzungen, Live-Uploads und Realtime-Zustellung wurden damit noch nicht durchgespielt. Die privaten Tabellen sind absichtlich nicht über direkte Policies freigegeben. Die Anwendung nutzt die geprüften Funktionen.

## Zusatzprüfung für C02 und Gestaltung

Alle sechs Tests mit `npm.cmd test` und alle fünf Browserfälle mit `npm.cmd run e2e` bestanden. tests/retention.test.mjs prüft die Fristfreigabe, einen reinen Probelauf, eine einmalige Warnung, Reaktivierung, eine spätere Anmeldung, Schutz bis zum Abschluss und offene Meldungen zu Profil, Artikel und Tausch. Der Abschluss läuft in einer flüchtigen Testdatenbank. Die Aufrufe von Storage und Auth sind im Test durch lokale Funktionen ersetzt. Playwright prüft zusätzlich den Bildwechsel im Hero, den Wechsel zwischen «Tauschen» und «Verschenken» und den Sprung zur Suche, die Grösse der Kennzeichnungen, die Profilübersicht, die Warnung bei Mia und die Reaktivierung nach einem Reload.

In Supabase wurde der geschützte Dienst mit einem ungültigen Auftrag ohne Konto-ID aufgerufen. Der Dienst lehnte ihn ab. Die Fristen wurden nach Freigabe eingetragen und der tägliche Auftrag ist aktiv. Bei der Prüfung gab es keine fälligen Konten, Warnungen oder Löschaufträge. Der Prüflauf in einer zurückgerollten Transaktion hatte keine Änderungen. Eine echte Auth-Löschung und eine Zustellung ausserhalb der App wurden nicht getestet.

## Nachprüfung des Code-Reviews am 17.12.2026

- Acht Node-Tests und sechs Playwright-Fälle bestanden. Der Build mit beiden öffentlichen Einstellungen und die Lint-Prüfung auf Fehler waren erfolgreich.
- Der Sitzungstest prüft den Grenzwert von 24 Stunden mit einer kontrollierten Uhr, die Bereinigung und das Abmelden.
- Der Datenbanktest prüft den Gastzugriff auf Anbieter und Profilbilder, das eigene Profil, den Wechsel der Identität, kompakte Favoritenantworten und zwei Seiten mit 60 Inseraten sowie 56 Nachrichten. Die Inaktivitätstests bleiben aktiv.
- Der Browser klickt zwei Herzen ohne Wartezeit, lädt die Seite neu und prüft beide Einträge. Im Desktop-Chat bleibt die Navigation nach Fokus des Nachrichtenfelds sichtbar.
- Im Zürcher Projekt lieferte der Gastaufruf nur Anbieter sichtbarer Inserate mit erlaubten Feldern und keine Nachrichten. Der direkte Zugriff auf die privaten Hilfsfunktionen war für Gäste gesperrt. Die konfigurierten Fristen blieben bei 180 und 30 Tagen.
- Der lokal gebaute Client und die bestehende Railway-Seite zeigten als Gast das verfügbare Inserat. Railway lieferte weiterhin den älteren Frontend-Build. Es gab keinen Lasttest mit parallelen PostgreSQL-Verbindungen und keinen Schreibtest mit echten Konten.
