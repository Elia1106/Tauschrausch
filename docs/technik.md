# Wie der Tausch funktioniert

React zeigt Daten und sendet Aktionen. Im normalen Betrieb ermittelt PostgreSQL die Person über auth.uid() aus der Supabase-Sitzung. Die öffentliche Funktion market_action läuft mit Aufruferrechten. Sie delegiert an eine eng definierte Funktion im privaten Schema market mit festem Suchpfad. Die Funktion prüft Identität, Eigentum, Rolle, Zustand und Version selbst, da sie als Eigentümer RLS umgehen kann. Direkte Tabellenrechte im privaten Schema sind nicht vorgesehen. Das Schema darf nicht als Data API exponiert werden.

| Daten | Gast | Eigentümer | Beteiligte | Dritte |
|---|---|---|---|---|
| Öffentliches Profil, Bewertung und freie Inserate | lesen | eigene ändern | lesen | lesen |
| Favoriten, Suchaufträge, Entwürfe | nein | lesen und ändern | nein | nein |
| Hochgeladene Fotos | veröffentlichte lesen | hochladen und unbenutzte löschen | auch vereinbarte sehen | wie Gast |
| deals, messages, Termin | nein | nur als Partei | nach Status | nein |
| history und reports | nein | Meldung einreichen | Meldung einreichen | kein Lesen |
| public.alerts | nein | eigene lesen und markieren | nur eigene | nein |

members enthält die öffentlichen Felder und separat ausgeblendete Zustimmungs- und Aktivitätsdaten. Ein Trigger erstellt das Profil bereits beim Eintrag in auth.users. items enthält die geordneten Pfade der Fotos. Das erste ist das Titelbild. Ein Deal verweist auf ein Hauptinserat und speichert die ausgewählten UUIDs im Paket. Die Zuordnung wird in der Funktion geprüft. history protokolliert Versionswechsel. reviews erlaubt eine Bewertung je Autor und Deal. prefs trennt private Einträge nach Besitzer und Art. Die Teilnehmer-ID des Anfragenden heisst a, die der anbietenden Person b.

| Ausgang | Aktion und Rolle | Ergebnis |
|---|---|---|
| verfügbar | a stellt eine Frage | Rückfrage, separater Verlauf |
| verfügbar | a fragt an | Offen, bei Gratis verbindliche Übernahmezusage |
| Offen oder Änderung | b wählt freie Artikel von a | Vorschlag mit Paket und neuer Version |
| Vorschlag | a bittet um Änderung | Änderung, Auswahl zurückgesetzt |
| Vorschlag | a bestätigt diese Version | Match bestätigt |
| Offen bei Gratis | b wählt a aus | Match bestätigt |
| vor Match | a zieht zurück oder b lehnt ab, a darf Vorschlag ablehnen | Zurückgezogen oder Abgelehnt |
| Angebot geändert oder anderweitig vergeben | Server prüft Überschneidung | Nicht mehr verfügbar |
| Match bestätigt | eine Seite schlägt Termin vor, andere bestätigt | Termin in derselben Vereinbarung, neue Version |
| Match bestätigt | eine Seite storniert | Storniert, Paket wieder frei |
| Match bestätigt | eine Seite bestätigt Übergabe | Übergabe ausstehend |
| Übergabe ausstehend | andere Seite bestätigt | Abgeschlossen, Bewertung möglich |

Lukas fragt den Rucksack an. Elena wählt vier Artikel. Die erste Zustimmung ist mit Paket und Zeitpunkt protokolliert. Erst die Bestätigung der aktuellen Version reserviert alles. Für das Schulprojekt serialisiert eine transaktionsgebundene Advisory-Sperre sämtliche Schreibaktionen. Die Funktion sperrt zusätzlich die fünf Zeilen sortiert nach UUID, zählt die verfügbaren Artikel mit den richtigen Eigentümern und ändert deren Status zusammen. Konkurrierende Vorschläge verlieren in derselben Transaktion ihre Gültigkeit. Ein Fehler rollt auch die Hinweise zurück. Ein zweiter Versuch trifft auf einen neuen Status oder eine andere Version. Der Deal selbst ist die eindeutige Chat-ID. Eine Rückfrage hat eine andere ID und erlaubt keinen Termin.

Realtime meldet neue Hinweise nur über public.alerts mit einer Empfänger-Policy. Die Anwendung liest den gefilterten Stand erneut, auch periodisch nach Verbindungsunterbrüchen. Die lokale Demo aktualisiert per Polling. Der Feed lädt den gesamten sichtbaren Bestand und zeigt ihn in Zwölfergruppen. Das ist für eine Schulvorführung gedacht. Bei grossen Beständen sind serverseitige Pagination, kleinere Abfragen und feinere Sperren erforderlich.

Die Ortsvorschläge stammen aus dem [amtlichen Ortschaftenverzeichnis von swisstopo](https://www.swisstopo.admin.ch/de/amtliches-ortschaftenverzeichnis) (© swisstopo). Die Suche läuft lokal. Für jede Kombination aus PLZ und Ortsname verwendet scripts/places.mjs den LV95-Punkt mit dem grössten Adressanteil. Die Umkreissuche berechnet im Browser und für gespeicherte Suchen in PostgreSQL die ungefähre Luftlinie zwischen diesen Punkten. Es gibt keine Standortabfrage.

Die Demo startet PGlite im Arbeitsspeicher und setzt die Testidentität innerhalb jeder Transaktion aus einer serverseitigen Cookie-Sitzung. Sie führt den Kern der Migration mit simulierten Auth- und Storage-Tabellen aus. Der Teil nach dem Kommentar Supabase services wird ausschliesslich in Supabase benötigt. Damit testet die Demo keine Supabase-Token, Zustellung, Storage-Policies oder Realtime-Kanäle.

## Inaktive Konten

Im Zürcher Projekt gilt seit dem 17.12.2026 die freigegebene Regel von 180 Tagen ohne Aktivität und 30 Tagen Schonfrist ab der Vorwarnung. Der tägliche [Cron-Auftrag](https://supabase.com/docs/guides/cron) läuft um 03.15 Uhr UTC. Die Warnung erscheint im Konto und unter Hinweise. Es erfolgt keine E-Mail oder Push-Nachricht. Auch wer die App während der Schonfrist nie öffnet, kann die Frist verpassen.

Die letzte Anmeldung in Auth, erfolgreiche Kontoaktionen und der aktive Besuch der Website zählen. Reine automatische Aktualisierungen zählen nicht. «Konto behalten» setzt die Aktivität zurück. Die Prüfung berücksichtigt auch eine erneute Anmeldung. Offene Anfragen und Vorschläge, bestätigte Tauschgeschäfte, ausstehende Übergaben, Reservierungen und offene Meldungen schützen die Beteiligten. Das betrifft auch Meldungen zu Artikeln und Vorgängen. Nur die Administration kann geklärte Meldungen in market.reports über resolved_at abschliessen.

Die tägliche Prüfung nutzt dieselbe Transaktionssperre wie der Marktplatz. Sie prüft die Voraussetzungen nach dem Sperren erneut. Bei Ablauf der Schonfrist entfernt sie die persönlichen Profilangaben, Suchaufträge und privaten Inhalte der betroffenen Unterhaltungen. Gemeinsame Tauschhistorie, interne IDs, Zeitpunkte und Sterne bleiben unter «Gelöschtes Konto» erhalten. Das ist keine vollständige Anonymisierung aller historischen Verknüpfungen.

Der getrennte Dienst account-cleanup erhält pro Auftrag ein einmalig verwendbares Ticket, gültig für fünf Minuten. Eine [JWT-Prüfung](https://supabase.com/docs/guides/functions/auth) schützt den Eingang. Nur die Serverrolle darf ein Ticket gegen den zugehörigen Datensatz einlösen. Der Dienst entfernt die Fotos und löscht danach den [Auth-Zugang](https://supabase.com/docs/reference/javascript/auth-admin-deleteuser). Ein Fehler lässt den Auftrag für den nächsten täglichen Versuch in market.removal_queue. Ehemalige Konten können ab dem ersten Schritt keine neuen Marktplatzaktionen oder Uploads mehr ausführen.

### Betrieb und Prüfung

Neue Installationen starten ohne Fristfreigabe. Die Migration benötigt pg_cron, pg_net und Vault. Die Funktion unter supabase/functions/account-cleanup mit aktivierter JWT-Prüfung deployen. Für den [geplanten Aufruf](https://supabase.com/docs/guides/functions/schedule-functions) im Vault den öffentlichen Legacy-Token der Rolle anon für das eigene Projekt als retention_anon_jwt hinterlegen. Der privilegierte Server-Schlüssel bleibt ausschliesslich in der Edge-Laufzeit. Die Administration setzt erst nach Freigabe inactive_days, grace_days, project_ref und approved_at gemeinsam in der einzigen Zeile von market.retention. Eine geänderte Freigabe setzt laufende Warnungen zurück. Zum Aussetzen approved_at auf NULL setzen. Bereits entfernte Daten werden dadurch nicht wiederhergestellt.

Die folgenden Abfragen sind nur für die Administration. Sie zeigen Status und Summen ohne Kontodaten. Der Probelauf löst weder Warnungen noch Löschungen aus.

```sql
select inactive_days, grace_days, approved_at from market.retention;
select stage, count(*) from market.inactivity_preview(180) group by stage;
select count(*) as ausstehend, max(attempts) as versuche from market.removal_queue;
select schedule, active from cron.job where jobname='tauschrausch-inactivity';
```
