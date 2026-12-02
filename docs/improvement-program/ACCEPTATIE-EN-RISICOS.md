# Acceptatie, compatibiliteit en risico's

## Compatibiliteitsmatrix

De paden hieronder komen uit bronconfiguratie. Tests gebruiken een gesimuleerde GitHub API en fictieve paden. Er is geen toegang tot gebruikersdata nodig.

| Afnemer | Opslagidentiteit / standaardpad | Payload bij nulmeting | Nieuwe Core-kandidaat |
|---|---|---|---|
| PWA-Template | `mijn-app`, `workspaces/mijn-app/pwa-core-v1/vault.json` | demo schema 1, geen EA-06 | Verse synthetische demo en upgrade van oude demo; generieke validator als expliciet opt-in voorbeeld. |
| Cryptotracker | `cpt`, `crypto-portfolio.pwa-core-v1.json`; eigen lokale instellingen en koershistorie | Core schema 1, apppayload v1/v2 en optioneel administratiemoment, validator actief | Bestaande versleutelde payloads, koerscache en passkeys behouden. Historische of ontbrekende mutatiegegevens zichtbaar als onbekend. Laat oudere clients met onverenigbare semantiek veilig stoppen. |
| Vaste Lasten | `vaste-lasten-${workspaceId}-…`; `workspaces/{workspaceId}/pwa-core-v1/{samen,eigen-p1,eigen-p2}.json`; aparte legacy/default-namespace | schema 2 per gegevensdomein, profiel en lokale sleutelbundel afzonderlijke contracten | Test offline en online profielen, beide personen en beide wachtwoordrollen. Bestaande QR-context, passkeys, paden en scheiding behouden. Geen migratie van productiegegevens in dit programma zonder eigen besluit. |
| Energieverbruik | `energieverbruik`, `energieverbruik/vault.json` | schema 5 met vaste IDs per bron-/tijdsrecord | Controleer oude en nieuwe synthetische gegevens, bronprioriteit, merge en modelvalidatie vóór omschakelen. |
| Games Backlog | `games-backlog`, `games-backlog/vault.json` | schema 9, games/verrijking en tombstones | Behoud versies/edities, voorkeuren, tombstones en oude back-up. Test twee clients met herstel, delete en opnieuw synchroniseren. |
| MW4-CAMO | `mw4-camo`, `mw4-camo/vault.json` | schema 4, voortgang, loadouts en pins | Behoud catalogus-ID's, voortgangsverwijzingen en update/offline-pad. Controleer oude pending mutaties en gecachte assets. |

## Testmatrix en toetsbare criteria

| Test | Bestaand bewijs | Criteria voor volgende kandidaat |
|---|---|---|
| T0 Statisch | Manifest/pin/precache lokaal groen, CI-syntax waar geconfigureerd. | Document- en code-diff op actuele HEAD. Diff per opslagnamespace, syncpad, schema, appversie en cacheversie. Wijzigingen alleen met expliciete functionele grond. Risicovolle wijzigingen aan gegevenscontract blokkeren acceptatie totdat verklaard en getoetst. |
| T1 Node/contract | Core unit/crypto/sync/EA-06, Vaste Lasten domeinherstel/CR06, Energie reken-/importcases, Games tombstone, MW4 data/progressie, Crypto financieel/validatie, Template deleties. | Per gewijzigde functie een regressie op bestaande synthetische fixtures. Ongeldige payload wijzigt geen opgeslagen envelop, remote SHA of gereedgemelde revisie. Crypto: overeenkomst per boeking en tijdpunt binnen bestaande referentieprecisie. Storting/opname op zichzelf verandert absolute winst/verlies niet. Energie: gelijke bronprioriteit, tijdvakken, hiaten en kosten voor de referentie-input. |
| T2 Gericht browser | Core koppelfixture, Crypto brede Chromium-suite, Vaste Lasten Python/Chromium met legacy-zwaartepunt, Energie en Games startup-smoke. Template/MW4 geen browserjob. | Test alleen gewijzigde gebruikersroutes tijdens iteraties. Core: apart status, tijd en actie, herstel na netwerk-/schrijffout en lokale dirty tijdens sync. Pilot: twee workspaces, twee personen, onjuiste domeincode, mislukte tweede QR-import, herstel, logout/tabblad en bevestigde convergentie. Appfasen: ontgrendeld gebruik en bestaande kernhandeling met synthetische data. Grafiekbediening met touch/toetsenbord, focus, privacy (incl. tooltip en ARIA), geen afgesneden kernactie op 320 CSS-px, bruikbaar bij 200%. Normale tekst ≥4,5:1; grote tekst en essentiële besturingsgrenzen ≥3:1. Leg meting per geactiveerd thema vast. |
| T3 Volledige regressie | Bestaande Actions op de nulmetingscommits in de audit. | Bundel in bestaande workflows bij inhoudelijke faseacceptatie. Leg volledige SHA, run, feitelijk uitgevoerde jobs en bewust toegestane beperkingen vast. Een bekende afwijking heeft eigenaar, scenario en afzonderlijke acceptatie. Geen automatische PASS bij lege, lopende, overgeslagen of oudere uitvoer. |
| T4 Distributie | Lokale bytevergelijking versiepins, ZIP-hash, manifests en precache. | Verifieer gekozen immutable tag/bron-SHA, ZIP en manifest, vendorchecksums en precache. Controleer gelijke runtime- en cacheversie waar van toepassing. Simuleer update vanaf vorige cache en testen met oude en nieuwe client. |
| T5 Fysiek | Geert bevestigde 8/8 voor Crypto v5.7.0. MW4 v1.35.0 heeft zes beschreven iPhone-controles in CAMO-AUDIT. Bestaande oudere Core- en Vaste Lasten-resultaten blijven bewijs voor hun eigen scope. | Relevant per release: iPhone/iPad Safari en geïnstalleerde PWA, Windows 11 Chrome en Edge. Registreer OS/browser, app/cacheversie, wachtwoord, Face ID/Windows Hello waar van toepassing, offline herstart, handmatige en automatische sync, en een veilige app-specifieke actie. Als PRF ontbreekt of de prompt wordt geannuleerd, moet wachtwoordterugval werken. Controleer herinstallatie/herkoppeling uitsluitend met testprofiel wanneer de wijziging dat nodig maakt. Geert bevestigt PASS per daadwerkelijk uitgevoerd scenario. |
| T6 Deployment | Vijf app-Pages-runs groen op exacte main-commits. Core distributiejob v1.5.0 groen. | Alleen na afzonderlijk merge- en publicatieakkoord. Koppel deploymentrun aan actuele main-SHA en controleer runtime-/cacheversie, laadscherm en bestaande kluisroute. |

Prestatiecontrole bij de relevante appfasen en fase 9: vergelijk oude en kandidaatversie in dezelfde runner en hetzelfde browserprofiel, met identieke synthetische kleine en grote datasets. Meet koude en warme start, render/filter, grafiekzoom en import waar relevant. Doe per scenario minstens vijf metingen en rapporteer mediaan en spreiding. Leg tijd, aantallen netwerkverzoeken en tab-/geheugenbelasting vast waar zinvol. Bij een reproduceerbare vertraging van meer dan 10% in de mediaan of extra verzoeken bij ongewijzigde data is vóór acceptatie een verklaring en besluit nodig. De fase-0-audit heeft geen nieuwe runtimemetingen uitgevoerd.

## Risicoregister

| ID | Risico | Prioriteit | Beheersing / controle | Eigenaar |
|---|---|---|---|---|
| R01 | Mutatie uit andere workspace of van andere persoon belandt in verkeerde kluis. | Hoog | Isoleer storage, path, lock en passkey per profiel en domein. Negatieve tests bij switch, QR, fouten en herstel. | Vaste Lasten WP4.2–4.5 |
| R02 | Gelijklopende wijzigingen, herstart of oude client laten eerdere gegevens terugkomen. | Hoog | SHA/revisie opnieuw controleren, dirty behouden, synthetische concurrentie plus oude tombstones; herstelreview. | Core WP1.4–1.9 en alle adapters |
| R03 | Opt-in validator maakt een geldige oude kluis ontoegankelijk. | Hoog | Oude en nieuwe synthetische representaties en encrypted recovery vóór opt-in. Afwijzing voor schrijven, herstelroute na fout. | Core WP1.9–1.11 en appvalidators |
| R04 | Scopevermenging toont privésaldi, persoonlijke lasten of metadata op gedeeld scherm. | Hoog | Controleren van UI, tooltips, toegankelijkheidsboom, status en export. Domeinisolatie ook testen zonder privacymodus. | WP2.8, WP4.3/4.7, WP5.7, WP8.4 |
| R05 | Groen resultaat verbergt verouderde CI, startup-smoke of bekende uitzonderingen. | Hoog | Run- en stapbewijs per volledige HEAD, apart register voor waivers en fysieke bevestiging. | WP0.1, WP1.12, WP4.18, WP9.5–9.6 |
| R06 | Oude PWA houdt cache, past nieuwe payload anders toe of functioneert offline onvolledig. | Hoog | T4/T5 op vorige en nieuwe versie. Handmatige sync toont consistente status na netwerkwissel; bestaande updatebarrière behouden. | Core WP1.10–1.11, WP9.3–9.4 |
| R07 | Passkey/PRF hangt af van authenticator en platform. | Hoog | Daadwerkelijk platformbewijs per toepasselijke combinatie en wachtwoordterugval; bestaande passkeys houden hun namespace. | WP4.3/4.18, WP9.6 |
| R08 | CSP-verstrakking breekt export, QR, offline of externe appfunctie. | Middel | Per app expliciete bronnen, functionele browsercontrole en beperkte uitzonderingen. Vaste Lasten W47 eerst op pilotbasis. | WP4.6/4.16, WP9.2 |
| R09 | Denkbeeldige historie of andere periodegrens geeft verkeerde financiële of gebruiksuitkomst. | Hoog | Onbekend modelleren; oude datums niet terugrekenen. Synthetische referentieberekeningen voor kas, energie en historie. | WP5.10, WP6.10, WP7.10, WP8.7 |
| R10 | Cataloguscorrectie wijzigt ID's of breekt voortgang in MW4. | Hoog | Snapshot van IDs en velden, aantal invarianten en voortgangsverwijzingen. W8 los van UI-werk. | WP7.3/7.9/7.12 |
| R11 | Testtooling haalt wisselende afhankelijkheden op of testtijd groeit. | Middel | Bestaande workflows, bundeling, triage van reproducerende jobs. Fix alleen relevante pin-/installatiereproduceerbaarheid. | WP3.9–3.11, WP9.5 |
| R12 | Kopiëren van referentiecode verdubbelt domeinregels en schaadt prestaties. | Middel | Generieke UI-/synccontracten in Core, domeinberekeningen in apps. Meet equivalente uitkomsten en prestaties. | WP1–WP3, WP8.6–8.8 |
| R13 | Verouderde README/ROADMAP leidt tot opnieuw bouwen of verkeerd releasebegrip. | Middel | Lokale ID's behouden, koppelen aan bron/CI/deployment en bij volgende relevante PR actualiseren. | WP3.12, WP9.8 |
| R14 | Een onbevestigde oorspronkelijke oorzaak wordt als opgelost of gereproduceerd geboekt. | Middel | Crypto 5.6.1 KT-races als afgedekte gevallen registreren. Oorspronkelijk kasconflict alleen op basis van bewijs toeschrijven. | WP1.3–1.8, WP8.2 |

## Fasepoorten

| Poort | Vereist resultaat |
|---|---|
| 0 | Zeven bevroren main-SHA's en release/pin/CI-bewijs; bronvergelijking; 127 herleidbare pakketten; risico-, compatibiliteits- en testmatrix; documentatiediff in #71; formeel akkoord op de volledige PR-HEAD. |
| 1 | Optionele syncdetails en contractsuite. Synthetische race, offline doorloop, invalid import/recovery en oude route slagen; kandidaat-Core en distributiebewijs gereed. |
| 2 | Gedeelde tokens en grafiek/UI-contract met responsieve, thema-, contrast- en privacychecks in fixture, bestaande apps visueel compatibel. |
| 3 | Demo op geaccepteerde pin, met synthetische appvalidatie, Node en gerichte browsercheck; distributie- en ontwikkelstappen reproduceerbaar. |
| 4 | Pilot bewijst workspace- en persoonsisolatie, huidig gedrag, export, conflict/herstel en apparaatroutes. W43/W46/W48 zijn uitgevoerd voor de gewijzigde scope of expliciet geadresseerd in de acceptatie. |
| 5 | Bronprioriteit, meterimports, tarief/periodeberekening en analyses blijven aantoonbaar equivalent. Verbeterde UI en offline-/kwaliteitsroutes hebben gerichte dekking. |
| 6 | Titel/platform-dubbelcheck, filters, status en statistiek werken met bestaande schema- en tombstonegedrag; historische onbekenden correct. |
| 7 | Catalogus-IDs en bestaande challengewaarden blijven behouden, progressie/loadouts/pins blijven bereikbaar en gerichte browser/pin/precache-controles slagen. |
| 8 | Cryptotracker blijft equivalent qua waardering, kas, FIFO, grafieken en privacy. Geslaagde sync-/herstel- en prestatieregressie plus relevante fysieke controles. |
| 9 | Alle relevante T0–T5-controles op geverifieerde eindcommits, geregistreerde afwijkingen en formele acceptatie. T6 en branchafsluiting uitsluitend met de afzonderlijke vereiste toestemming. |

## Registratie platformdekking

| Platformroute | Fysieke nulmeting | Eindbewijs te registreren voor gewijzigde functies |
|---|---|---|
| iPhone Safari en geïnstalleerde PWA | Oudere Core-fixture en deeltests per app. MW4 1.35.0 iPhone-deelscope is bevestigd. Crypto 5.7.0 acht geslaagd, verdeling per route ontbreekt in het overdrachtsbewijs. | Safari en PWA afzonderlijk met Face ID waar beschikbaar, wachtwoordfallback, QR indien gewijzigd, offline en update/herstart. |
| iPad Safari en geïnstalleerde PWA | Oudere Core-fixture en eerder bevestigd lockgedrag. Geen fase-0-herhaling. | Safari en PWA afzonderlijk, split-view indien relevant, Face ID indien ondersteund, navigatie, passkey-/wachtwoordroute en offline herstel. |
| Windows 11 Chrome en Edge | Oudere Core-fixture op beide browsers; Vaste Lasten heeft historische Edge-deeltests. | Chrome en Edge afzonderlijk, inclusief Windows Hello/PRF of wachtwoordterugval. Geïnstalleerde modus waar gebruikt, plus offline, update en handmatige sync. |
