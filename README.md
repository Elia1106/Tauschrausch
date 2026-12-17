# Tauschrausch

Kostenlos tauschen oder verschenken. Die anbietende Person wählt die Gegenartikel aus. Beide Seiten sehen vor der Zusage das ganze Paket.

## Demo unter Windows
Node.js 26 mit npm und Git installieren. Im Projektordner in PowerShell ausführen.

```powershell
npm.cmd ci
npm.cmd run demo
```

[Demo öffnen](http://127.0.0.1:5174). In einem zweiten Terminal im selben Ordner zeigt `Get-Content .local/5174.txt` das bei jedem Start zufällig erzeugte Demopasswort. Nur lokal verwenden. Konten und Klickfolge stehen in [Demo](docs/demo.md). Für ein frisches Szenario mit Strg+C beenden und neu starten. Die eingebettete PostgreSQL-Datenbank lebt im Serverprozess. Tabs teilen sie, Browserprofile haben getrennte Sitzungen. Die Demo ist nur über Loopback erreichbar. Keine echten Daten eingeben.

## Entwicklung und Prüfung
```powershell
npx.cmd playwright install chromium webkit
npm.cmd test
npm.cmd run e2e
npm.cmd run lint
npm.cmd run build
```

Die Browsertests starten eine eigene Demo auf Port 5187. Bei belegtem Port zuerst den alten Prozess im zugehörigen Terminal beenden. Bei fehlenden Browsern die Installation wiederholen. Bei abgelaufener Demositzung das aktuelle Passwort neu lesen.

## Supabase und Hosting
1. In einem separaten Free-Projekt explizit **Central Europe (Zurich), eu-central-2** wählen. Projektkennung und Region im Dashboard mit der Projekt-URL abgleichen. [Regionen](https://supabase.com/docs/guides/platform/regions). Bei fehlender Auswahl stoppen. Das Free-Projekt Tauschrausch-Zuerich in Gruppe 3 ist in eu-central-2 eingerichtet. Die Migration ist bereits angewendet. Die nachfolgenden Einrichtungsschritte sind für neue Instanzen gedacht. Jede Installation benötigt ihre eigene öffentliche Konfiguration beim Build. Es gibt keine fest eingebaute Domain und keinen automatischen Zugriff auf das Zürcher Projekt.
2. SQL-Dateien aus [migrations](supabase/migrations) in aufsteigender Reihenfolge einmal in einem frischen Projekt anwenden. Alternativ mit Docker und `npx.cmd supabase start` die lokale Umgebung aufbauen. Die CLI-Konfiguration für lokale Entwicklung ist in supabase/config.jsonc hinterlegt. In der Data API nur public exponieren, market privat lassen. In der Realtime-Publikation public.alerts prüfen. Im Storage muss photos privat sein, nur WebP bis 2 MiB. Die Migration definiert den Bucket, Rollen und Policies. [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) und [Storage](https://supabase.com/docs/guides/storage/security/access-control).
3. Auth im Dashboard separat einstellen. E-Mail aktivieren, Bestätigung erforderlich, mindestens zehn Zeichen mit Klein- und Grossbuchstaben und Ziffern. [Passwortregeln](https://supabase.com/docs/guides/auth/password-security). Im Zürcher Projekt wurden diese Regeln im Dashboard gespeichert und die E-Mail-Bestätigung ist aktiv. Site URL auf die endgültige HTTPS-Adresse setzen. Für Entwicklung http://localhost:5173 und http://127.0.0.1:5173 sowie die endgültige Origin mit abschliessendem Schrägstrich erlauben. Bestätigungs- und Recovery-Mail an einem separaten Konto prüfen.
4. `Copy-Item .env.example .env.local` nur beim ersten Mal ausführen. VITE_SUPABASE_URL und VITE_SUPABASE_PUBLISHABLE_KEY eintragen. Ausschliesslich veröffentlichbaren Schlüssel verwenden. `npm.cmd run dev` starten. Bei fehlender Verbindung URL, Schlüssel, Migration, Freigabe der RPC und Neustart nach Änderung prüfen. Der normale Build enthält keine Demoanmeldung.
5. Für Handytests im vertrauenswürdigen WLAN mit gehostetem Testprojekt `npm.cmd run dev -- --host 0.0.0.0` und die angezeigte Netzwerkadresse verwenden. Für Kamera, Teilen und externe Rückleitungen HTTPS verwenden. Für Hosting vor dem Build die beiden öffentlichen Werte setzen und nur dist auf einer eigenen HTTPS-Origin veröffentlichen. Hash-Routen erlauben direkte Links ohne Server-Rewrite. Die GitHub-Ablage allein startet keinen Webserver.

Bei Railway unter Variables beide Werte für den Dienst eintragen und neu deployen. Die URL des Frontends bei Supabase für Site URL und erlaubte Weiterleitungen prüfen. Bei fehlenden Werten bricht der Build mit gesetzter RAILWAY_PROJECT_ID ab. Lokale Builds ohne beide Werte warnen und zeigen beim Öffnen eine Konfigurationsmeldung. Ein einzelner Wert oder ein ungültiges Schlüsselformat stoppt jeden Build. Keine privaten Schlüssel in VITE-Variablen eintragen. Git verfolgt nur die leere Vorlage .env.example.

[Anforderungen](docs/anforderungen.md) · [Technik](docs/technik.md) · [Tests](docs/tests.md) · [KI-Protokoll](docs/ki-protokoll.md)

Im Zürcher Projekt warnt die App nach 180 Tagen Inaktivität und sieht nach weiteren 30 Tagen die Kontolöschung vor. [Ablauf und Freigabe](docs/technik.md#inaktive-konten) · [Lokaler Probelauf](docs/demo.md#inaktivität-vorführen)

Schulversion. Impressum, Kontaktstelle und rechtliche Prüfung stehen aus. Keine Produktionsfreigabe.
