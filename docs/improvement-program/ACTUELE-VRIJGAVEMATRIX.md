# Actuele vrijgavematrix – PWA Improvement Program

Peildatum 3 december 2026. **Technische kandidaatmatrix, geen acceptatie- of mergeautorisatie.** Vervangt uitsluitend de actuele momentopname in oudere fase-9-documenten; behoud historische registraties. Exacte heads hieronder, vóór eventuele volgende wijzigingen opnieuw controleren. T5 vóór publicatie uitgesteld door opdrachtgever; niet als geslaagd registreren. T6 en werkelijk geserveerde versies pas na expliciet geautoriseerde publicatie.

## Kandidaat en onafhankelijk testbewijs

| Repo | PR | HEAD | Git-tree | Core | Laatste bewijs |
|---|---:|---|---|---|---|
| PWA-Template | 6 | a274fee5985642b944708761f21dc1fa78557220 | 74861cd52d2a8891d0f7828c951f39a5d8ab4e4e | 1.6.0 | [#37](https://github.com/Gertjun/PWA-Template/actions/runs/47117111660), 11/11 Node, demo, 40/40 samples |
| vaste-lasten | 50 | f0d69da7355372a0357afaa53d801d4956b022b0 | 9c4bf74a8a9010487f9ad4ef7f5d1c3acfaca8a4 | 1.6.0 | [#909](https://github.com/Gertjun/vaste-lasten/actions/runs/47109429249), 168/168 Node, 1097 browsercontroles OK, 3 bekende legacyafwijkingen W44/W45, 40/40 samples |
| Energieverbruik | 24 | f81a838912638c128d050bad7d965fa1c66b5c0e | 4fc7b5b7bffb66446abff18fe24e1df235e068b8 | 1.6.0 | [#107](https://github.com/Gertjun/Energieverbruik/actions/runs/47162554375), 159/159 Node, 17/17 functionele browser, 4/4 vergelijkende proeven, pin/precache groen |
| Games-Backlog | 18 | cc92b7b18e7620acc8d0e566ff8d523e33f0e355 | 670e22b3e0caa82a40ba27df2a22d5a7821a8937 | 1.6.0 | [#64](https://github.com/Gertjun/Games-Backlog/actions/runs/47161538677), 102/102 Node, 26/26 browser, 2/2 vergelijkend |
| MW4-CAMO | 30 | 14324288beef87738b99c602565c1d0a15b0c94e | 2f2d6e02062b518db39bf1658ee1af3f6473cdb3 | 1.6.0 | [#129](https://github.com/Gertjun/MW4-CAMO/actions/runs/47159845789), 82/82 Node, 12/12 browser, 2/2 vergelijkend |
| Cryptotracker | 105 | 071fe450cd159f0cfee0543608f24236ae259ecc | 0d4622f86a58b28a9b7b022e7a8b015bf57240b9 | 1.6.0 | [#1217](https://github.com/Gertjun/Cryptotracker/actions/runs/47158050015), [#1065](https://github.com/Gertjun/Cryptotracker/actions/runs/47158050175), 96/96 Node, 356 browser PASS, 44 skips, 8/8 vergelijkend |

Alle zes exacte kandidaat-trees rechtstreeks opnieuw gelezen, niet afgekapt: **126/126** gedeelde allowlistblobs identiek aan officiële Core 1.6.0 commit 3cddf39ff1e145e9b6134449ab55f199d6a1c259, zes manifesten identiek (4962f91a5a233b4c4a1bb3aa5c35b5758aae43d2), zes lockblobs identiek (a429d7c10a3fc145205b2ef224c8c40145e14663). Alleen Cryptotracker twee bekende app-specifieke js/core-bestanden (runtime, legacy-adapter) buiten allowlist; geen afwijkende vendored modules. Dit is bronintegriteit, geen cross-version-runtimebewijs. Core-main ongewijzigd; eerdere release-evidence #454, niet een nieuw uitgevoerde Core-workflow.

## Prestatiebesluiten – voorstel, nog geen opdrachtgeverakkoord

Alle vergelijkingen per run met gelijke synthetische dataset, vijf afwisselende paren, geen fysieke toestellen. Grens >10% of meer aanvragen blijft reviewgrens; niet automatisch als PASS interpreteren. Afzonderlijke lokale en externe aanvragen; versleuteling niet uitschakelen om prestatiewinst te behalen.

| App | Belangrijkste bewijs / restpunt | Advies |
|---|---|---|
| Template | #37 1000 telefoon overzicht 29,53→38,62 ms; setup 234,24→241,39; unlock 229,04→228,01. Twee lokale items.js-aanvragen over twee paginalaads bewezen; extern 0/0. | Bewuste extra grafiek-/UI-scope en gedeeld domeincontract; kleine absolute afwijkingen expliciet accepteren of afwijzen, geen bewezen volledige causaliteit. |
| Vaste Lasten | #909 500 telefoon herstel 156,14→169,86 ms, filter 30→33; 100 filter 9→10 beide. +2 lokale month-close.js-aanvragen in ieder paar (klassiek script + module-import), extern gelijk. | Behoud compatibiliteitsroute en maandafsluiting; kleine vertraging en dubbele lokale aanvraag expliciet beoordelen. Drie bekende W44/W45-afwijkingen, schema3/4 en update oude SW afzonderlijk. |
| Energieverbruik | #107 365 desktop import 341,94→379,44 ms (+10,97%), 1826 desktop 1443,80→1559,77 (+8,03%); telefoon 1826 1289,30→1393,13 (+8,05%). Telefoon 1826 periode 389,57→501,15 (+28,64%), 365 264,50→289,19 (+9,33%). Eerdere grote lege-kluissetup +51,6% niet gereproduceerd: 496,20→511,48 (+3,08%); 365 setup 495,91→489,32. +2 lokale modules, extern 2/2. | Onderzoek periodepad gericht: onderscheid synchrone app-render/layout van Playwright klik/wacht en weather-re-render; geen herhaling zonder nieuwe diagnostiek. Validatieversnelling behouden, niet beweren volledige importwinst bewezen. WP5.17 open. |
| Games | #64 1000 Chromium filter 35→30 ms, ingeklapt 11,6→6,8; DOM 1247→117. Workerverrijking 8,9→13,0, expand 13,2→17,1; metadata-aanvragen 12/12, writes 2/2; WebKit 1000 enrich 2/2 ms. | Kleine absolute verschillen afwegen tegen DOM-/renderwinst, uitgestelde opbouw verklaart extra expandwerk. Verrijkingscode identiek, oorzaak 4,1ms niet bewezen; niet eindeloos herhalen. |
| MW4 | #129 gevuld WebKit raster 97→25 ms, nodes 6280→533, 81 minder afbeeldingaanvragen, +1 validator; totaal 166→86. Detail 7→10, lijst 37→42. Chromium gevuld grid 29→11,1. | Bewuste uitgestelde details, extra lokale validator; kleine absolute afwijkingen expliciet beoordelen. |
| Crypto | #1217 600 versleutelde unlock telefoon 566,27→558,82; laptop 579,28→565,81; alle vier encrypted reviewRequired=[]; legacy 600 laptop startup 249,86→302,66 (+21,13%), eerdere #1216 277,20→259,75, bereiken overlappen. | Normale versleutelde route groen, resterende synthetische legacy-afwijking expliciet beoordelen; geen bewezen structurele oorzaak. |

## Actuele branchinventaris (WP9.9 deelbewijs)

Alle zeven branchlijsten rechtstreeks gelezen. 15 branches: 7 main + 8 programmabranches. Geen onverwachte oude branches in deze lijsten. Main-SHA's onveranderd: Core 3cddf39..., Template 4ff0a30..., Vaste Lasten 6f4c0b2..., Energie e53c26b..., Games 1d8e762..., MW4 fbab35d..., Crypto 8330f9a.... Main volgens GitHub beschermd in zes repos; Template niet. Core #71 planbranch 8a976bc492ba54e4d3dc6f15b25905e35d8711b1, #74 registerbranch gericht op #71. Alle appbranches behouden tot merge/acceptatie. Geen automatische branchverwijdering of instellingwijziging. Eindinventaris na eventuele publicatie herhalen.

## Poorten en resterende beslissingen

- WP6.10 Games schema10: afzonderlijk schema-akkoord of expliciet uitstel. Voorkeur uitstel tot aparte release om schema9 en synchronisatiecompatibiliteit te behouden; geen beslissing namens opdrachtgever.
- WP4.17/5.17/6.12/7.11/8.8: prestaties beoordelen op bovenstaande exacte heads, inclusief bekende beperkingen. WP4.18/5.18/6.13/7.12/8.9: finale technische criteria, documentatie, uitzonderingen en expliciete acceptatie.
- WP9.1/4: 126/126, 6/6 manifesten en lockblobs nu groen als deelbewijs; schema-/cross-version-, exacte releaseartifact- en runtime-updatepoorten nog afzonderlijk.
- WP9.2: scopeguard/cache-isolatiecorrectie in kandidaten; security-/dependency-/log- en CI-hardeningpunten uit WP9-AUDIT-INTEGRITEIT.md niet als afgerond claimen.
- WP9.3/5: H01–H08 en T0–T4 per exacte kandidaat consolideren, niet ieder generiek Core-contract blind dupliceren. Alle zes huidige appworkflows groen, maar bekende uitzonderingen, afbakening en skips expliciet registreren.
- WP9.6: T5 uitgesteld conform opdrachtgever, niet uitgevoerd. WP9.7/8: prestatiesynthese en documentatie actualiseren. WP9.10: fase- en releasebesluiten expliciet vastleggen; T6 na publicatie.
- Geen lokale volledige suite in deze stap, geen echte gegevens of SyncData, geen MES, geen merges, publicaties of wijzigingen aan repository-instellingen. Telling blijft 106/127, 84,67% gewogen technisch, 35% formeel. Deze momentopname is geen voltooide eindvalidatie.

## Actualisatie na bovenstaande momentopname

- Energieverbruik kandidaat c3424cef95c2a48e746dfd4ce5e832e115ec3404, tree 4714f6ff59513d3bbccecad5be8eefc312f69fc2, [#108](https://github.com/Gertjun/Energieverbruik/actions/runs/47165173572) groen: 159/159 Node, 17/17 browser, 4/4 vergelijkend. Alleen benchmark/doc gewijzigd sinds #107. Directe handler+layout gelijk of sneller in alle vier scenario's. Volledige klik/kluisaanmaak/import afwijkingen expliciet te beoordelen; zie register. 
- Template nieuwe kandidaat 09b3b9854b706db0cc8cbe50bdcf3a42c47ffdb7, tree b43d4f6e5e79b290dcc89475c8332ad0111827c4, [#38](https://github.com/Gertjun/PWA-Template/actions/runs/47167052317) nog te valideren. App-specifieke validator aangescherpt; officiële Core-blobs, manifest en lock ongewijzigd blijkens volledige treevergelijking. Oude #37 niet als nieuwe PASS gebruiken.
- Overige kandidaten en bewijzen uit de tabel ongewijzigd. Geen definitieve vrijgave of acceptatie.

## Actualisatie Template #38 en workercorrectie

#38 groen op 09b3b9854b706db0cc8cbe50bdcf3a42c47ffdb7: 15/15 Node, demo, 40/40 samples, pin/precache, vier nieuwe herstelproeven. 1000 telefoon filter 24,10→26,60 ms, overzicht 29,50→33,86, unlock 213,56→210,96; laptop overzicht 25,80→37,37 (extra grafiek, +11,57 ms, geen gemeten volledige causaliteit), filter 24,60→25,55, unlock 217,24→220,24. 100 telefoon filter 3,15→3,50, overzicht 27,04→32,57; laptop persist 7,18→8,18, filter 3,15→3,70. +2 lokale verzoeken, extern 0/0. Prestatiebesluit open, geen nieuwe geïsoleerde herhaling voor milliseconden. Nieuwe kandidaat 05067aa9737244ff5abf3a49e2b5bce2ecdf3f7a / ced9252969c691baa9c85c1a02fd0249acf73f7d: worker scopeguard, twee lokale byte-identieke handlerproeven groen; [CI #39](https://github.com/Gertjun/PWA-Template/actions/runs/47168420026) in_progress/open. Overige kandidaten ongewijzigd. 

**Gezamenlijk besluitvoorstel vóór finale pakketafsluiting:** accepteer de gedocumenteerde extra lokale moduleaanvragen en kleine absolute vertragingen bij Template/Vaste Lasten/Games/MW4/Crypto, en de resterende Energieverbruik end-to-end afwijkingen met behoud van validatie (directe render gelijk of sneller, import en setup/input oorzaken niet volledig vastgesteld). Geen verruiming van de 10%-reviewgrens of claim van universele verbetering. WP6.10 schema10 expliciet uitstellen naar afzonderlijke release; niet stilzwijgend afgerond tellen. Drie legacyafwijkingen Vaste Lasten afzonderlijk behouden; geen echte T5-PASS. Eerst bevestiging opdrachtgever; geen impliciete merge/publicatie.

## Besluitactualisatie 3 december 2026

D1 en D2 expliciet geaccepteerd; zie [besluitregistratie](BESLUITEN-D1-D2.md). Template actuele head 05067aa9737244ff5abf3a49e2b5bce2ecdf3f7a / ced9252969c691baa9c85c1a02fd0249acf73f7d [#39](https://github.com/Gertjun/PWA-Template/actions/runs/47168420026) groen. Overige actuele heads en CI zoals laatste actualisaties. Alle zes opnieuw gecontroleerd; 111/127, 88,06% gewogen, 1 uitgesteld, 15 actief open, 35% formeel. De eerdere voorstellen zijn hiermee voor hun exacte scope beslist. Vijf appacceptatiepakketten en fase 9 blijven open. Geen toestemming voor merge/publicatie.

## WP9.1/9.7 afgesloten; actuele eindpoorten

Zie [TECHNISCHE-EINDVALIDATIE.md](TECHNISCHE-EINDVALIDATIE.md). Template nieuwe test/doc/workflow-head ac46e619d87845d681e6eaca88ebe350c2c02f7d, runtime identiek aan #39; [CI #40](https://github.com/Gertjun/PWA-Template/actions/runs/47172478729) in_progress/open. D1/D2 blijven gelden, geen nieuwe materiële runtimewijziging. 113/127 technisch, 89,66%, 13 actief open, 1 uitgesteld, 35% formeel. W44/W45 afzonderlijk open; Crypto 44 profielskips 44/44 tegenovergestelde profiel PASS. Geen merge of publicatie.
