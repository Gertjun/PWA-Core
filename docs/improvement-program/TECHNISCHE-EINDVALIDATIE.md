# Integrale technische eindvalidatie – actuele poorten

Peildatum 3 december 2026. D1/D2 expliciet geaccepteerd in [BESLUITEN-D1-D2.md](BESLUITEN-D1-D2.md). Geen merge/publicatie. T5 door opdrachtgever uitgesteld tot na publicatie, niet PASS. T6 nog niet uitvoerbaar. Dit document vervangt eerdere momentopnamen uitsluitend voor actuele stand; historische bewijsregels blijven bestaan.

## WP9.1 – architectuurvergelijking afgerond

Officiële Core-bron 1.6.0 3cddf39ff1e145e9b6134449ab55f199d6a1c259. Op de zes actuele kandidaatheads volledige niet-afgekorte Git-trees rechtstreeks gelezen: 126/126 allowlistblobs identiek, 6/6 manifestblobs 4962f91a5a233b4c4a1bb3aa5c35b5758aae43d2 en 6/6 lockblobs a429d7c10a3fc145205b2ef224c8c40145e14663. Nieuwe Template-head wijzigt alleen workflow/test/documentatie, dus geen wijziging van deze distributieblobs. Vier normale apps (Template, Energie, Games, MW4) starten aantoonbaar via js/main.js → lokale core/shell.js. Vaste Lasten js/vastelasten-core.js importeert lokale vault-, sync-, session-lock- en biometric-factories, aparte bundle-biometric en workspace-/domeinadapter. Crypto js/bootstrap.js importeert lokale Core-allowlistmodules en eigen runtime/legacy-adapter; bootstrap-fout sluit veilige opslagroute af, geen automatische legacy fallback; expliciete legacy-testmodus behouden. Alleen Crypto heeft twee app-eigen js/core-bestanden buiten allowlist. Geen autonome wijziging aan generieke kern of onverklaarde vendorafwijking. App-eigen financiële/domeinregels, catalogus en worker blijven apart. Configuratie- en schema-matrix in WP9-AUDIT-INTEGRITEIT.md: alle opslagidentiteiten en datapaden behouden, schema Vaste Lasten 2→4 afzonderlijk, andere schemas gelijk. Dit sluit WP9.1 af; geen absolute beveiligingsclaim, ZIP-, runtime-update- of cross-version-PASS (WP9.2/4).

## WP9.7 – definitieve prestatiesynthese op D1-scope

Vaste baseline en kandidaat op dezelfde runner, vijf afwisselende paren per scenario, synthetische gegevens, ruwe metingen/mediaan/spreiding in CI. Voor Template, VL, Energie, Games en MW4 zijn eerdere CI-rapporten lokaal op GitHub-SHA256 gecontroleerd; Crypto CI-log met alle scenario's. Extra requests exact verklaard waar van toepassing. Geen algemene native, geheugen- of batterijclaim. Zie ook vrijgavematrix en besluitregistratie voor alle review-signalen; geen nieuwe reviewgrens.

| App | Baseline / kandidaat getest | Werkelijke meting | Restbeperking (D1) |
|---|---|---|---|
| Template | 4ff0a30… / 05067aa… #39 | 100/1000 items, Chromium 390/1280 CSS-px, 40 samples; 1000 telefoon unlock 233,72→233,32 ms, filter 28,95→31,20; laptop overzicht 30,27→36,66. Data identiek. | +2 items.js over twee laads, extern 0/0; kleine persist/filter/overzichtafwijkingen. |
| Vaste Lasten | 6f4c0b2… / f0d69da… #909 | 100/500 lasten, 390/1280 Chromium, 40 samples; 500 telefoon setup 327,53→325,09 ms, herstel 156,14→169,86, filter 30→33; twaalf grafieklabels gelijk. | +2 lokale month-close.js, extern gelijk; geen native of echte worker-update uit benchmark. |
| Energie | e53c26b… / c3424ce… #108 | 365/1826 dagen, 35041/175297 rijen, desktop Chromium / telefoon WebKit; 40 browser-samples en Node-paren. Directe render+layout desktop 4,05→3,15 / 6,4→4,8 ms; telefoon 11→9 / 12→12. Grote telefoonimport 1076,89→1122,19; meetwaardedigests gelijk. | Kleine telefoon klik +15,43%, grote +9,58%; setup/kleine import nog review-signalen, oorzaak niet volledig bewezen. +2 lokale modules, extern 2/2. |
| Games | 1d8e762… / cc92b7b… #64 | 100/1000 games, Chromium/WebKit, 40 samples; Chromium 1000 filter 35→30, ingeklapt 11,6→6,8 ms, DOM 1247→117. Metadata-aanvragen 12/12, writes 2/2. | Worker 8,9→13,0, expand 13,2→17,1 ms; import-/detailverschillen. |
| MW4 | fbab35d… / 1432428… #129 | Leeg/gevuld, Chromium/WebKit, 40 samples; gevuld WebKit raster 97→25 ms, nodes 6280→533, 166→86 lokale requests; 639 records,100 loadouts,35 kaarten,18 detailchecks behouden. | Detail 7→10, lijst 37→42 ms; +1 validator, 81 minder afbeeldingaanvragen. |
| Crypto | 8330f9a… / 071fe45… #1217/#1065 | 40/600 transacties, beide Chromiumprofielen, vijf paren per legacy en encrypted scenario, totaal 80 samples; 600 encrypted unlock telefoon 566,27→558,82, laptop 579,28→565,81; alle vier encrypted reviewRequired=[]. Financiële digests identiek. | Legacy 600 laptop startup 249,86→302,66 ms, eerder omgekeerd; geen bewezen structurele oorzaak. 44 profielskips apart. |

D1 expliciet akkoord; WP9.7 afgerond voor huidige runtime-scope. Nieuwe materiële runtimewijziging kan herbeoordeling vereisen. Nieuwe Template-test/doc/workflow-head heeft identieke runtime, prestatiebewijs #39 blijft aan oude head gekoppeld totdat nieuwe CI draait.

## Vijf finale apppoorten en T0–T4

| Pakket | Onafhankelijk bewijs op actuele exacte head | Nog niet afgesloten |
|---|---|---|
| WP4.18 | f0d69da7355372a0357afaa53d801d4956b022b0 #909, 168 Node, 1097 OK-controles, scope-/workspace-/domain-/herstelproeven, D1. | W44/W45 expliciet behandelen; schema2→4 en echte update/cross-version; docreconciliatie. |
| WP5.18 | c3424cef95c2a48e746dfd4ce5e832e115ec3404 #108, 159 Node, 17 functioneel, 4 vergelijkend; reken/meetwaarden, herstel, 6 grafiekmodi/zoom, privacy, import, perioden, D1. | Echte cache-upgrade en koude offline heropening niet bewezen door loaded-page offlineproef; documentatie, finale T4. |
| WP6.13 | cc92b7b18e7620acc8d0e566ff8d523e33f0e355 #64, 102 Node, 26 functioneel (13 per browser), 2 vergelijkend. W13 duplicate/series, W20 320px, echte offline SW, ontbrekende metadata, status en bewaarde mutatie. D1/D2. | W16/W19 en release-documentatie, echte vorige→nieuwe worker, cross-version; W17 fysiek uitgesteld. |
| WP7.12 | 14324288beef87738b99c602565c1d0a15b0c94e #129, 82 Node, 12 functioneel (6 per browser), 2 vergelijkend. Catalogus, registratie/undo, mastery, 320px, 200%, offline, syncdetails; D1. | W5/W6 bron-/release-doccontrole, echte vorige→nieuwe worker, cross-version; W4 fysiek uitgesteld. |
| WP8.9 | 071fe450cd159f0cfee0543608f24236ae259ecc #1217/#1065, 96 Node, 356 browser PASS, 44 skips, 8 vergelijkend. Financieel, sync/restore/lock, grafiek/privacypaden, D1. | Einddocs, actualisatie W49/W55, cross-version en update; native fysiek uitgesteld. |

### Crypto 44 skips: gecontroleerde afbakening

Job 144437442855, exact #1217: alle 44 unieke skipgevallen gematcht op bestand + teststartregel met PASS in het tegenovergestelde profiel; 44/44 match, 0 geheel onuitgevoerde testgevallen uit deze groep. Bronnen op exacte kandidaat gecontroleerd: a11y (1 keyboard laptop), beveiliging (15 telefoon; beforeEach laptop-only), coingecko (3 telefoon; beforeEach), columns (7 telefoon), fit (1 telefoon, 1 laptop), indeling (4 telefoon, 4 laptop), sync (4 telefoon; beforeEach), update (2 telefoon; beforeEach), zijbalk (1 telefoon), mobile-layout (1 laptop). 38 telefoon, 6 laptop; 356 geslaagde profieluitvoeringen blijven de correcte telling. Niet gelijkstellen aan werkelijke iPhone/Safari of uitvoering van alle tests op beide profielen. Quick-job skipped blijft afzonderlijk. Afbakening bewezen; geen nieuw skipbesluit nodig.

### Vaste Lasten: bekende uitzonderingen niet wegpoetsen

Job 144263884813 #909: 1097 OK, 0 onverwacht mislukt, 3 bekend probleem. W45 test_bijwerken en test_bundelen: bestaande voorbeeldlasten verdwijnen na oude koppeling; de tests proberen deze af te vinken. W44 test_tabbladen: tweede tabblad in oude synchronisatiemodus start leeg en maakt eerste lijst leeg. ROADMAP.md benoemt dit expliciet. De tests dateren uit legacy 2.x; nog geen bewijs dat de huidige Core-mode dit gedrag heeft. W44 heeft gegevensintegriteitsrisico; D1 is geen toestemming om dit te accepteren. Onderzoek de oude route/fixture en vergelijking met huidige Core-mode; herstel of expliciet apart besluit op veilig behoud/uitfasering van legacy. W45 onderscheid fixture van werkelijk gegevensverlies vóór aanpassen van tests. Geen test verbergen of legacyroute uitschakelen zonder akkoord.

## WP9.4 nieuwe concrete upgradeproef

Template nieuwe head ac46e619d87845d681e6eaca88ebe350c2c02f7d / tree d19cf0a7bbbccc9c80128de45223abaf73aa56df. Volledige treevergelijking toont uitsluitend .github/workflows/test.yml, tests/demo-update.mjs, docs/ONTWIKKELSTANDAARD.md gewijzigd. Bestaande workflow gebruikt vaste baselinecheckout 4ff0a30b7b7e5d8cb52440a5a7d38113a850dfb6, zelfde Playwright-installatie/runner. Echte worker onder /template/ met bestaande encrypted synthetische kluis; server wisselt van baseline naar kandidaat op dezelfde origin, wachten op waiting-worker, normale Bijwerken-klik, app én worker-versie, oude cache weg en sibling-cachemarker behouden, data-ID/timestamps/status gelijk, offline herstart/mutatie/tweede herstart. Geen nieuwe productiecode, Core, schema of versie; geen nieuwe lokale volledige suite of browseruitvoering in deze stap. [CI #40](https://github.com/Gertjun/PWA-Template/actions/runs/47172478729) in_progress/open. CI vereist; geen PASS vooruitlopen. Dit is geen daadwerkelijke oude én nieuwe syncclient tegelijk, daarvoor apart contractbewijs. 

## Stand

WP9.1 en WP9.7 technisch afgesloten; overige acht fase-9-pakketten open. Vijf finale apppoorten open, WP6.10 uitgesteld. **113/127 technisch (89,66% gewogen), 13 actief open, 1 uitgesteld, 35% formeel.** Geen echte data, SyncData, MES, fysieke PASS, merge of publicatie.
