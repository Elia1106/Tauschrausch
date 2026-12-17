# Anforderungsmatrix

Die Funktionstests beziehen sich auf die isolierte lokale Demo. Den späteren Cloud-Test dokumentiert das Testprotokoll. Die Test-IDs folgen dem Auftrag. PGlite, die vierte Person Mia, das integrierte Ortsverzeichnis und die globale Schreibsperre sind eigene Umsetzungsentscheidungen.

|Vorgabe|Herkunft|Priorität|Umsetzung|Test-ID|Ergebnis|Offen|
|---|---|---|---|---|---|---|
|Region und Backend|Technik|A|Supabase-Migration, Demo mit PostgreSQL|Infra|teilweise|Free und eu-central-2 bestätigt, Geräteprüfung offen|
|Gäste|MVP|A|Feed, Auth-Schranke, Rückkehr|A01|lokal bestanden|echte Auth-Sitzung|
|Passwort|Technik|A|Checkliste, CLI-Konfiguration, Demo-Server|A02|teilweise|Auth-Test ausführen|
|Konto|MVP|A|Registrierung, Sitzung, Logout, Reset|A03|teilweise|E-Mail, Neustart und Recovery|
|Artikel|MVP|A|Upload, Vorschau, Bearbeitung, Status, Löschen|A04|teilweise|Kamera, Sortierung und Fehler auf Gerät|
|Rechte|Technik|A|Identität im Server, private Daten|A05|teilweise|Storage- und API-Policies live|
|Rückfragen|MVP|A|eigener Verlauf|A06|lokal bestanden|Realtime|
|Entdecken|Businessplan|B|Vollbestand und kombinierte Filter|B01|teilweise|alle Kombinationen und Scrollposition|
|Mehrfachtausch|Businessplan|B|versioniertes Paket|B02|lokal bestanden|Supabase|
|Ungültige Aktionen|Technik|B|Rollen und Versionsprüfung|B03|lokal bestanden|gehostete API|
|Konkurrenz|Technik|B|Schreibsperre und FOR UPDATE|B04|teilweise|zwei echte parallele DB-Verbindungen|
|Abbruch|Businessplan|B|Änderung und Storno|B05|teilweise|Ablehnen und Zurückziehen im Browser|
|Verschenken|Businessplan|B|Mia ohne eigene Inserate|B06|lokal bestanden|Supabase|
|Vertraulichkeit|Technik|B|Teilnehmerfilter|B07|teilweise|Realtime mit fremder Sitzung|
|Termine|Businessplan|B|Version und Gegenbestätigung|B08|lokal bestanden|Kalenderimport|
|Abschluss|Businessplan|B|zwei Personen, einmalige Bewertung|B09|lokal bestanden|Supabase|
|Komfort|Erweiterung|B|Merkliste, Suchauftrag, Bilanz, Entwurf, Empfehlungen, Teilen, Meldung, Blockieren|B10|teilweise|Teilen, Melden und Empfehlung auf Geräten|
|Störungen|Technik|B|Fehlerhinweise und veraltete Versionen|B11|teilweise|Offline-Wiederholung, abgelaufene Sitzung, Doppelklick|
|Responsive|Technik|B|vier Grössen, zwei Engines|B12|teilweise|echtes Gerät, Tastatur und vollständige Fokusprüfung|
|PWA und Kalender|Erweiterung|C|Manifest, Offline-Seite, ICS|C01|implementiert|Installation und Kalenderimport prüfen|
|Inaktivität|Erweiterung|C|Vorwarnung in der App, Reaktivierung, Schutz und Bereinigung|C02|lokal geprüft, 180 + 30 Tage freigegeben, Cron aktiv|Echte Löschung bewusst nicht getestet|
|Externe Kanäle und Anbieter|Erweiterung|C|ausgeblendet|C03|offen|Push, Mail, Social-Logins, private Chatbilder und Moderationsansicht|
