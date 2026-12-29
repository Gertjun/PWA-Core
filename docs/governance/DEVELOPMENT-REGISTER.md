# Centraal ontwikkelregister

Dit bestand op `main` van PWA-Core is de bron voor het ontwikkelregister ([D41](../../DECISIONS.md)). De branches `governance/development-coordination*` zijn historisch. Verwijzingen daarnaar verderop en in [PARALLEL-DEVELOPMENT](PARALLEL-DEVELOPMENT.md) gelden niet meer als ingang. De [aangewezen norm](../governance-program/PROGRAMMA-STATUS.md#definitieve-normaanwijzing--9-december-2026) blijft de vaste ref `6deafef6ffb1c30d7128018c91231f1fd9d675b1`; dit register bijwerken wijzigt die norm niet.

Het register is een coördinatie-index, geen tweede takenlijst en geen vrijgave. Voortgang, besluiten en bewijs staan in de repo van de eigenaar. Een reservering is geen technisch slot: controleer vóór schrijfwerk altijd opnieuw de head, de PR's en de laatste meldingen. Werk alleen de sectie "Actuele stand" bij en vervang daarin wat niet meer klopt. Statussen volgen [PARALLEL-DEVELOPMENT](PARALLEL-DEVELOPMENT.md#levenscyclus-van-de-reservering).

## Actuele stand — 29 december 2026

Gepeild op GitHub op 29 december 2026, rond 11:35 (Nederlandse tijd): `main`, open PR's en issues in alle tien repo's, en van Films en Project-Tracker ook de ontwikkelbranch, pin en CI. De wachtwoordreparatie in de zes andere apps is gepeild op 28 december. Dit is een peiling van refs, PR's, CI en meldingen, geen inhoudelijke beoordeling. Overnemen tussen Claude en ChatGPT gaat volgens [HANDOVER](HANDOVER.md). Deze sectie gaat vóór alle oudere peilingen hieronder.

### Officiële Core

Alle vijf de releases hieronder zijn volgens GitHub immutable. Voor v1.12.3 zijn de [main-CI](https://github.com/Gertjun/PWA-Core/actions/runs/52368028657) en de [releaseworkflow](https://github.com/Gertjun/PWA-Core/actions/runs/52369825817) geslaagd. Voor v1.13.0 is de [releaseworkflow](https://github.com/Gertjun/PWA-Core/actions/runs/52475373166) geslaagd. Die release bevat minder herhaalde kluiscontroles ([PR #113](https://github.com/Gertjun/PWA-Core/pull/113)) en is met akkoord van Geert uitgegeven zonder proeven op apparaten ([D48](../../DECISIONS.md)). Gebruik voor een app altijd een release en niet `main`.

| Release | Voor | Commit | Manifest (SHA-256) |
|---|---|---|---|
| [v1.13.0](https://github.com/Gertjun/PWA-Core/releases/tag/v1.13.0), laatste | nieuwe integraties | `f43e8dd2a3f9df7f39903bddf8de02995612f4ff` | `3544ff6b9286156756e6db704b7e2b1f4be56fb9ce6696256be90acb4c61fa46` |
| [v1.12.3](https://github.com/Gertjun/PWA-Core/releases/tag/v1.12.3), vorige | in gebruik als pin in PWA-Template en Project-Tracker | `db352379669b480d168285e5e0c8712fa5aa0877` | `baea724041a25f70210c8a6b49e7cb75d1218349b455f47ef7f043c8a21877d5` |
| [v1.8.1](https://github.com/Gertjun/PWA-Core/releases/tag/v1.8.1), onderhoud | Chemical-Engineering-Toolbox | `a32877d4563116f61779fd02aac7e1b6ad1f16b3` | `7c509f8623c897dc2bc3d58d7f4bf2ea01403aed8520feaf3a2dd655111b3775` |
| [v1.6.1](https://github.com/Gertjun/PWA-Core/releases/tag/v1.6.1), onderhoud | apps op v1.6.0 | `2ad6c6db9eb578568f93f2795d79b3550a94b18a` | `efc99990a697783019d5c60b3f95ccdb4c6195bd44aa7a7b0b4c663336aa5d22` |
| [v1.12.2](https://github.com/Gertjun/PWA-Core/releases/tag/v1.12.2), ouder | niet meer in gebruik als pin op de gepeilde branches | `a042ccbef1d56e5b052be510b8bfed921a999d33` | `d2448556ea37f7d53bb352f9fd7b4da8cd310b6821a099533e487ba9f46cfd9b` |

**Wachtwoordfout.** Alle releases van v1.1.0 tot en met v1.12.2, behalve v1.6.1 en v1.8.1, kunnen gegevens verliezen als er een opslag loopt tijdens een wachtwoordwijziging. De reparatie zit in v1.13.0, v1.12.3, v1.8.1 en v1.6.1. Geert gaf akkoord op de uitgave van v1.12.3 ([D45](../../DECISIONS.md)), zonder proeven op iPhone, iPad, Safari en Windows. D35 blijft gelden voor gebruik in een app.

| Repo | Pin op `main` | Pin op de ontwikkelbranch | Kandidaat |
|---|---|---|---|
| PWA-Template | v1.12.3 | geen aparte ontwikkelbranch | overgenomen met [PR #9](https://github.com/Gertjun/PWA-Template/pull/9) |
| Films-Series-Backlog | v1.6.0 | v1.13.0 (`feature/phase-0-design`) | geen; overgenomen in [PR #13](https://github.com/Gertjun/Films-Series-Backlog/pull/13) |
| Project-Tracker | v1.6.0 | v1.12.3 (`feature/phase-0-design`) | geen; overgenomen in [PR #17](https://github.com/Gertjun/Project-Tracker/pull/17) |
| Chemical-Engineering-Toolbox | v1.8.1 | v1.8.0 (PR #3 en #4) | geen; overgenomen in [PR #5](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/5) |
| Cryptotracker | v1.6.1 | geen | geen; overgenomen in [PR #115](https://github.com/Gertjun/Cryptotracker/pull/115) |
| Energieverbruik | v1.6.1 | geen | geen; overgenomen in [PR #27](https://github.com/Gertjun/Energieverbruik/pull/27) |
| Games-Backlog | v1.6.1 | geen | geen; overgenomen in [PR #21](https://github.com/Gertjun/Games-Backlog/pull/21) |
| MW4-CAMO | v1.6.1 | geen | geen; overgenomen in [PR #33](https://github.com/Gertjun/MW4-CAMO/pull/33) |
| Vaste-Lasten | v1.6.1 | geen | geen; overgenomen in [PR #53](https://github.com/Gertjun/vaste-lasten/pull/53) |

PWA-Template [v1.7.1](https://github.com/Gertjun/PWA-Template/releases/tag/v1.7.1) is de laatste officiële Template-release, commit `26ea79857a9aef14dfdd0589ab88f5fa298ca6a9`, volgens GitHub immutable. Nieuwe apps starten hiermee op Core v1.12.3. Start geen nieuwe app meer vanaf v1.7.0; die bevat de wachtwoordfout nog.

### Reserveringen en lopend werk

| ID | Branch en PR | Schrijver en gereserveerd gebied | Status | Volgende poort |
|---|---|---|---|---|
| G-COORD | PWA-Core `claude/project-thread-o4nssu`, [PR #115](https://github.com/Gertjun/PWA-Core/pull/115) | Regie: "Actuele stand" in dit register en ROADMAP 36, 38 en 43 tot en met 46 | VRIJGEGEVEN zodra PR #115 is gemerged | geen; Geert gaf akkoord op de merge |

Bij de oorspronkelijke peiling waren er geen andere lopende taken. De reserveringen A-FILMS ([PR #13](https://github.com/Gertjun/Films-Series-Backlog/pull/13) en [PR #14](https://github.com/Gertjun/Films-Series-Backlog/pull/14)), A-PT ([PR #17](https://github.com/Gertjun/Project-Tracker/pull/17) en [PR #18](https://github.com/Gertjun/Project-Tracker/pull/18)), G-HANDOVER ([PR #114](https://github.com/Gertjun/PWA-Core/pull/114)), C-PERF verbetering 3 ([PR #113](https://github.com/Gertjun/PWA-Core/pull/113) en [PR #116](https://github.com/Gertjun/PWA-Core/pull/116), uitgegeven als v1.13.0), G-COORD ([PR #112](https://github.com/Gertjun/PWA-Core/pull/112)), A-TEMPLATE ([PR #9](https://github.com/Gertjun/PWA-Template/pull/9), uitgegeven als v1.7.1), C-PERF ontwerp ([PR #104](https://github.com/Gertjun/PWA-Core/pull/104)), C-ONDERHOUD ([PR #110](https://github.com/Gertjun/PWA-Core/pull/110)), C-PERF verbetering 1 en 2 ([PR #103](https://github.com/Gertjun/PWA-Core/pull/103)), C-LEDGER ([PR #105](https://github.com/Gertjun/PWA-Core/pull/105)), de wachtwoordreparatie ([PR #107](https://github.com/Gertjun/PWA-Core/pull/107)) en de onderhoudsuitgaven ([PR #108](https://github.com/Gertjun/PWA-Core/pull/108) en [PR #109](https://github.com/Gertjun/PWA-Core/pull/109)) zijn VRIJGEGEVEN: gemerged, en de runtimewijzigingen van Core en Template zijn uitgegeven. De wijzigingen van Films en Project-Tracker staan alleen op hun ontwikkelbranch.

De wachtwoordreparatie is op 28 december met akkoord van Geert gemerged en gepubliceerd in alle zes de apps. Die reserveringen zijn VRIJGEGEVEN. De CI op `main` is in alle zes geslaagd. Er is geen bewijs per apparaat vastgelegd voor iPhone, iPad of Windows.

| App | Versie | Stand van `main` | Publicatie |
|---|---|---|---|
| Chemical-Engineering-Toolbox | 0.9.3 | `cd83692bdaa84f0999a8d7e8ba3945e0fcacd507` | [run](https://github.com/Gertjun/Chemical-Engineering-Toolbox/actions/runs/52393530945) |
| Cryptotracker | 5.8.1 | `e61b52958d0776a944a20de3c14ca4237c416075` | [run](https://github.com/Gertjun/Cryptotracker/actions/runs/52391613995) |
| Energieverbruik | 1.47.1 | `069bea0e0bfbee63f9eeafe6ebc1e11f0ecf80f8` | [run](https://github.com/Gertjun/Energieverbruik/actions/runs/52391605215) |
| Games-Backlog | 1.36.1 | `d80710b849e30ce641eb9d55aa7e2902cc46c0f7` | [run](https://github.com/Gertjun/Games-Backlog/actions/runs/52391603050) |
| MW4-CAMO | 1.36.1 | `d556148377494fdbb4884d6e3d610a9c92892c04` | [run](https://github.com/Gertjun/MW4-CAMO/actions/runs/52392527700) |
| Vaste-Lasten | 3.10.3 | `829ac326cbcd52391bd1ef22a2e4d41cef4db2d0` | [run](https://github.com/Gertjun/vaste-lasten/actions/runs/52391612931) |

In Chemical-Engineering-Toolbox staan de concept-PR's [#3](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3) (fase 9) en [#4](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/4) (fase 10) nog op Core v1.8.0. Zij moeten de reparatie van `main` nog overnemen.

Voor de ontwikkelbranch `feature/phase-0-design` is in Films (`6262bdff9580c2aa5b48349080587aadf4902ebe`) en in Project-Tracker (`64c91ba70cd8a103f8ca24975f31f5f73230a9ab`) geen actuele schrijver aangetroffen. Wie daar wil schrijven, reserveert eerst.

Project-Tracker WP2.5 stap 3 loopt inmiddels in [PR #20](https://github.com/Gertjun/Project-Tracker/pull/20) op een eigen branch van sessie `pt261229-7ac4` ([reservering #19](https://github.com/Gertjun/Project-Tracker/issues/19)). De actuele overdracht staat in die PR.

### Klaar om op te pakken

Geert heeft Films-Series-Backlog op 29 december 2026 de laagste prioriteit van alle apps gegeven. De open proeven en beoordelingen blijven staan.

Dit is geen vrijgave. Geert wijst een taak aan; daarna geldt [HANDOVER](HANDOVER.md). Merge, uitgave, publicatie en ingebruikname vragen altijd apart akkoord.

| Volgorde | Taak | Beginpunt | Nog nodig van Geert |
|---|---|---|---|
| 1 | PWA-Core: ontwerp voor ROADMAP 43 (uploads zonder nieuws), daarna 44 en 45. Moet klaar zijn vóór schema 2 in Project-Tracker | `main` van PWA-Core, release v1.13.0 | akkoord om te beginnen, en later op de bouw |
| 2 | Chemical-Engineering-Toolbox: de reparatie van `main` overnemen in de concept-PR's #3 en #4 | de alinea over deze app hierboven | aanwijzing van de taak |
| 3 | Films: test op iPhone, iPad en Windows met de [testlijst](https://github.com/Gertjun/Films-Series-Backlog/blob/feature/phase-0-design/docs/phase-8/device-test-checklist.md). Die lijst is geschreven voor 0.41.2; de nieuwe schermen staan er nog niet in | 0.46.0 op `6262bdff9580c2aa5b48349080587aadf4902ebe` | de test zelf uitvoeren |
| 4 | Films: de zeven scenario's die onder D18 nog beoordeling vragen, daarna [issue #6](https://github.com/Gertjun/Films-Series-Backlog/issues/6) en WP8.3 afronden | dezelfde commit; volledige D18-meting op 0.45.1 in [run 52486352853](https://github.com/Gertjun/Films-Series-Backlog/actions/runs/52486352853) | akkoord op de uitkomst |

Daarnaast staan er zeven automatische PR's van Dependabot open: drie in Cryptotracker en één in vaste-lasten, Energieverbruik, Games-Backlog en MW4-CAMO. Die zijn niet beoordeeld.

### Stilstaand of open, zonder actieve schrijver

| ID | Bron | Stand |
|---|---|---|
| C-IDB | [PR #94](https://github.com/Gertjun/PWA-Core/pull/94), [#95](https://github.com/Gertjun/PWA-Core/pull/95), [#97](https://github.com/Gertjun/PWA-Core/pull/97) en [#98](https://github.com/Gertjun/PWA-Core/pull/98), gemerged | Opslag voor één kluis is officieel sinds v1.12.0 (D34–D38). [D49](../../DECISIONS.md) vervangt de volgorde uit D34, D35 en D42. Project-Tracker kan zelfstandig worden beoordeeld na eigen proeven op iPhone, iPad en Windows. Per app blijft apart akkoord vereist. [Issue #96](https://github.com/Gertjun/PWA-Core/issues/96) staat nog open; de eigen instellingenschermen van de schil wissen een geplande synchronisatie nog steeds |
| C-H1 | [PR #83](https://github.com/Gertjun/PWA-Core/pull/83), head `0f03195174c0a62f432decf9bd69483778541146` | VRIJGEGEVEN en stilgezet door D34. De laatste [beoordeling](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-8063343292) is NO-GO voor D; er komt geen ronde R7-G. De branches `evidence/m14-r7-*` en `opdracht/m14-r7-e` horen hierbij en blijven bewaard |
| C-MULTI | [PR #84](https://github.com/Gertjun/PWA-Core/pull/84), head `b62cbcbe373ecfbe3557ddf85d62d7d5bf975a65` | Alleen ontwerp, head ongewijzigd sinds 9 december. F01/AC4 FAIL, F02–F04 open |
| C-AUTH | [issue #88](https://github.com/Gertjun/PWA-Core/issues/88), [PR #89](https://github.com/Gertjun/PWA-Core/pull/89), head `27cb214ac4b8874f54e471e055e966c1835155cc` | Alleen ontwerp, [laatst gemelde schrijver](https://github.com/Gertjun/PWA-Core/pull/89#issuecomment-7562378962) PT-AUTH-20261209-EVENING-01, geen commits sinds 9 december. De PR voegt ook een sectie aan dit register toe; herpeil die vóór een merge |
| HARM | [issue #90](https://github.com/Gertjun/PWA-Core/issues/90) | Gesloten als niet gepland. D39 ([PR #100](https://github.com/Gertjun/PWA-Core/pull/100), gemerged) vervangt de verplichte ombouw: Template is alleen de startbasis voor nieuwe apps. De schil en koppelflow uit Core blijven gelden (D23–D25) |
| G-INSTR | [instructiesets](project-instructions/README.md) | Nieuwe zinnen ([D43](../../DECISIONS.md)) en de regel "Melden aan PWA Regie" ([D44](../../DECISIONS.md)) staan op `main` sinds [PR #101](https://github.com/Gertjun/PWA-Core/pull/101) en [PR #102](https://github.com/Gertjun/PWA-Core/pull/102). Geert meldde op 29 december dat hij alle teksten in ChatGPT heeft vervangen; dat is hier niet gecontroleerd |
| C-CLOUD | [issue #91](https://github.com/Gertjun/PWA-Core/issues/91) | Voorstel voor andere clouddiensten. Geen reservering en geen autorisatie |
| C-HIST, C-SET | [PR #78](https://github.com/Gertjun/PWA-Core/pull/78), [PR #80](https://github.com/Gertjun/PWA-Core/pull/80) | Oude concepten; de functies zijn al uitgegeven via #77 en #81. Sluiten vraagt akkoord van Geert |
| C-AUDIT | [issue #68](https://github.com/Gertjun/PWA-Core/issues/68) | Open |

### Open generieke tekortkoming: grote synchronisatie (C-PERF)

**Status: uitgegeven in Core; doel gehaald in de CI van Films en daar overgenomen op de ontwikkelbranch.** Verbetering 1 en 2 zijn uitgegeven in v1.12.3 en verbetering 3 in v1.13.0. Films nam v1.13.0 over met [PR #13](https://github.com/Gertjun/Films-Series-Backlog/pull/13), alleen op de ontwikkelbranch. Gemeld door Films in [issue #6](https://github.com/Gertjun/Films-Series-Backlog/issues/6) op 28 december.

| Veld | Inhoud |
|---|---|
| Probleem | Eén synchronisatie van de grootste testbibliotheek van Films duurt te lang. Het ontwerpdoel van het lokale besluit D18 is 60 seconden. Drie metingen met voorbereiding passen niet in de procesgrens van 300 seconden. De melding noemt 103 seconden op Core v1.12.1 en 79 tot 81 seconden op v1.12.2 ([prestatiejob, rood](https://github.com/Gertjun/Films-Series-Backlog/actions/runs/52342040331/job/161887590113)). Volgens een lokale meting van Films zit de meeste tijd in kopieën, herhaalde controles en base64 in Core |
| Huidige pin | v1.13.0 op de ontwikkelbranch van Films, commit `f43e8dd2a3f9df7f39903bddf8de02995612f4ff`, manifest `3544ff6b9286156756e6db704b7e2b1f4be56fb9ce6696256be90acb4c61fa46`. De melding ging over v1.12.1 en v1.12.2 |
| Gevraagd | (1) Base64 in blokken omzetten, `bytesToB64` in `js/core/crypto.js`. (2) Eén kopie minder in `persist` in `js/core/vault-factory.js`, alleen als de app een validator heeft. (3) Minder herhaalde volledige controles binnen één synchronisatie; eerst een ontwerp |
| Alternatieven | Alleen Films versnellen, meer geheugen of multipart lost het rekenwerk volgens de melding niet op. De grens verhogen versoepelt D18 en vraagt een besluit van Geert. Een lokale Core-fork is niet toegestaan. Niets doen houdt WP8.3 open |
| Compatibiliteit en veiligheid | Kluisformaat, versleuteling, schema en publieke API blijven gelijk. (1) moet teken voor teken dezelfde uitkomst geven. Bij (2) blijft de kopie nodig voor apps zonder validator. (3) raakt de bescherming van de kluis en vraagt vóór de bouw een onafhankelijke veiligheidsbeoordeling. Meet ook geheugen: een eerdere proef met minder kopieën in de IndexedDB-opslag is ingetrokken na [hoger gemeten geheugengebruik](../INDEXEDDB-VAULT-STORAGE.md) |
| Criteria (voorstel uit het issue) | Gelijke base64 op alle grensgevallen; bestaande en nieuwe Core-tests slagen; Films haalt alle 21 scenario's van D18 ongewijzigd; mediaan van de grote synchronisatie hoogstens 60 seconden; geen scenario zonder beoordeling meer dan 10% trager |
| Afhankelijkheid | Voor Films: de open beoordeling onder D18, en apart akkoord voor ingebruikname. Issue #6 staat nog open. Overlap in `vault-factory.js` met de oude concepten #78, #80 en #83. Echte opslag van 150 MB op GitHub hangt daarnaast af van C-MULTI |

Films heeft v1.13.0 volledig gemeten volgens D18 in [run 52486352853](https://github.com/Gertjun/Films-Series-Backlog/actions/runs/52486352853) op [PR #13](https://github.com/Gertjun/Films-Series-Backlog/pull/13), met nagebootst GitHub. De grote synchronisatie heeft een mediaan van 44,4 seconden (doel 60) en de normale 7,3 seconden (doel 20). Alle 21 scenario's halen hun doel; 7 vragen onder D18 nog beoordeling, omdat de oude vergelijkingsversie daar de tijdslimiet niet haalt.

Nog open: de grote synchronisatie gebruikt volgens de PR in de test tot 4,0 GB geheugen, en iPhone, iPad, Safari, Windows, echte passkeys en echt GitHub-verkeer zijn niet getest. De grote testbibliotheek is versleuteld ongeveer 150 MB. GitHub ondersteunt [het gebruikte adres](https://docs.github.com/en/rest/repos/contents) niet boven 100 MB, dus zo'n kluis kan niet als één bestand synchroniseren. Dat is een generieke grens van Core en hoort bij C-MULTI ([ROADMAP](../../ROADMAP.md) #46); snelheid lost die niet op.

### Open generieke tekortkoming: synchroniseren (Project-Tracker issue 16)

**Status: geregistreerd, bouwen niet geautoriseerd.** Gemeld in [Project-Tracker issue 16](https://github.com/Gertjun/Project-Tracker/issues/16) en vastgelegd als punt 43, 44 en 45 in de [ROADMAP](../../ROADMAP.md): uploads zonder nieuws, onduidelijke foutmeldingen en onnodig afschermen. Volgens PT-D23 moeten ze klaar zijn vóór schema 2 in Project-Tracker.

### Lokale stand volgens de apps

Peiling van 29 december.

- **Films:** v0.46.0 op de ontwikkelbranch, na [PR #14](https://github.com/Gertjun/Films-Series-Backlog/pull/14) (Terugblik), met Core v1.13.0. De [CI](https://github.com/Gertjun/Films-Series-Backlog/actions/runs/52494499642) is geslaagd, ook de prestatiejob. WP8.3 en fase 5 staan open. De [testsite](https://gertjun.github.io/Films-Series-Backlog-Test/) toont in de map kandidaat versie 0.46.0. Geert gaf op 28 december akkoord zonder de testlijst uit te voeren; alle stappen staan nog op niet gedaan. `main` is niet gewijzigd en de app is nog niet in gebruik genomen.
- **Project-Tracker:** v0.2.3 op de ontwikkelbranch, met Core v1.12.3, na [PR #17](https://github.com/Gertjun/Project-Tracker/pull/17) en [PR #18](https://github.com/Gertjun/Project-Tracker/pull/18) (WP2.5 stap 1 en 2). De [CI](https://github.com/Gertjun/Project-Tracker/actions/runs/52499270867) is geslaagd. Volgens de eigen README zijn 17 van de 54 werkpakketten formeel geaccepteerd (31%). WP2.5 (stap 3 en 4) en WP2.6 staan open. Schema 1 blijft actief. Nog niet geschikt voor eigen gegevens.

### Beperkt gepeild

Geert koos op 28 december om de wachtwoordreparatie voor de zes overige apps voor te bereiden, en gaf daarna akkoord op merge en publicatie. Chemical-Engineering-Toolbox en de vijf stabiele apps vallen daardoor binnen de scope van de regie. Hun roadmaps, besluiten en andere lopende werk zijn niet opnieuw gelezen; de laatste volledige registratie (A-ET9, A-ET10 en A-STABLE) is van 9 december.

# Historische peilingen

Alles hieronder is de stand van het moment zelf en blijft bewaard als bewijs. Woorden als "actueel" en "leidend" gelden alleen voor die datum. De registratievelden en de prioritering hieronder blijven wel van toepassing.

## Actieve trajecten — peiling 5 december 2026
Eigenaars hieronder zijn projectrollen, geen bevestigde individuele schrijverleases. Scope-reserveringen zijn voorgestelde uitsluitingsgebieden voor coördinatie; bevestig ze met actieve eigenaar vóór nieuwe writes. Percentages en lokale acceptaties: lokale bron leidend, onbekend indien niet geverifieerd. Klik PR voor actuele head, CI en besluiten; exacte snapshots in nulmeting.

| ID / eigenaar | Repo / bron | Gereserveerd wijzigingsgebied | Afhankelijkheid en doel | Status / volgende poort |
|---|---|---|---|---|
| C-HIST / Core | [#77](https://github.com/Gertjun/PWA-Core/pull/77), [#78](https://github.com/Gertjun/PWA-Core/pull/78) | herstel, reconciliatie, vault/shell | D28–D30, officiële 1.8–1.9 | #77 gemerged, #78 oudere draft; geen nieuwe implementatie; vergelijk bewijs en leg sluitingsvoorstel voor |
| C-SET / Core | [#81](https://github.com/Gertjun/PWA-Core/pull/81), [#80](https://github.com/Gertjun/PWA-Core/pull/80) | device settings, vault/shell, request lifecycle | D31 officieel 1.10, D32 1.11 | #81 gemerged, #80 oudere draft; bewijsrelatie verifiëren, niet opnieuw integreren |
| C-IDB / Core vanuit PT | [#83](https://github.com/Gertjun/PWA-Core/pull/83) | indexeddb-vault-storage/session, vault-/sync-factory, manifest, tests en workflow | D33/PT-D15; 1.11 basis, 1.12 kandidaat (geen release) | geautoriseerde uitvoering door huidige eigenaar; M3f.3 cleanup/nieuwe generatie en sessiedeel technisch beproefd; M4 offline tweedetabproef groen; shell/privacy, koude PWA-start, integrale lifecycle/platform en M5 open; geen activatie in PT |
| C-MULTI / Core vanuit Films | [#84](https://github.com/Gertjun/PWA-Core/pull/84) | transportcontract, remote generation, auth/bootstrap, sync | ontwerp afhankelijk van D33 en D28–D32; versie onbeslist | ontwerp-only, F01/AC4 FAIL voor universele legacy-garantie, F02–F04 OPEN; onafhankelijke securityreview en expliciete ontwerp-/implementatieautorisatie open |
| A-FILMS / Films | [#1](https://github.com/Gertjun/Films-Series-Backlog/pull/1); feature/phase-0-design | domein, WP8.3, synthetische capaciteit | pin 1.10; C-MULTI en C-IDB voor grote kluizen | fase 0–4, 6, 7 lokaal formeel geaccepteerd; fase 5 open, WP8.1/8.2/8.4 geaccepteerd binnen scope; WP8.3 performance/capaciteit open (18/21 op historische kandidaat), providerpoort gesloten; geen conflicterende Core-edits |
| A-PT / Project Tracker | [#1](https://github.com/Gertjun/Project-Tracker/pull/1) | fase 2 domein, causale historie, CPM/EVM | pin 1.11; C-IDB voor capaciteit | fase 0/1 formeel 19% volgens lokale gewichten; fase 2 in uitvoering, lokale tests; geen automatische nieuwe backend |
| A-ET9 / Toolbox | [#3](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3), feature/phase-9-design | fase 9 methodes/bronpoorten, geïsoleerde F08-integratie | pin 1.8, wetenschappelijke validatie; geen Core-upgrade nodig voor bronwerk | historisch 112/154; na ET-D21–25 herijking 112/189 (59,3%) formeel, fase 9 3/45; F08 deelacceptatie, geen volledige WP9.2b; IF97 officiële PDF-hash volgens actuele lokale bron vastgelegd; coëfficiënten-/domeinpoort en overige bronpoorten open |
| A-ET10 / Toolbox | [#4](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/4), feature/phase-10-standalone-design | geaccepteerde ET-D21–25 voorbereidende ontwerpdocumentatie, bevroren | harde eis volledig offline zonder installatie, GitHub, internet of persoonlijke accounts; centrale afstemming bij generieke adapter | [acceptatie](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/4#issuecomment-7435664465), 0/35 fase 10; geen volledige WP10.1, techniekkeuze of implementatie toegestaan |
| G-WP5 / Governance + lokale eigenaars | [WP5b integratie](../governance-program/WP5B-INTEGRATIE.md) | uitsluitend documentatie; geaccepteerde snapshots bevroren | 8/8 kandidaten, actieve overname en eindreview open | R01/R02, R04, R05; geen concurrente writes |
| G-COORD / Governance | governance/development-coordination | deze nieuwe Markdown-documenten en statusappend | WP5, WP6 samenwerking, WP7 | onafhankelijke leesreview en formele aanwijzing open |
| T / Template | [repo](https://github.com/Gertjun/PWA-Template), governance/wp4-template | setup/demo/documentatie | 1.6 pin, WP4 geaccepteerd | geen open PR, setup T-W02 open; upgrade alleen bij aantoonbaar nut |
| A-STABLE / vijf app-eigenaars | [WP5-validatie](../governance-program/WP5-VALIDATIE.md) | geen actieve runtime-PR aangetroffen; WP5 snapshots | 1.6 pin | bestaande afwijkingen/praktijkpoorten blijven open; geen massaupgrade |
| C-AUDIT / Core | [issue #68](https://github.com/Gertjun/PWA-Core/issues/68) | optionele app-validator / auditnazorg | bestaande D26-contracten | open issue, geen sluitingsbewijs afleiden |

## Registratierecord bij start/overdracht
ID; eigenaar/project/tool en bevestigde schrijver; repo, branch, issue/PR; doel en uitgesloten scope; padsets én gedeelde contracten; basis/head/tree, huidige officiële pin en beoogde capability; afhankelijkheden/blocked-by; technische status en formele status afzonderlijk met exacte acceptatiebron; lokale voortgangslink; risico's/conflicten/besluiten; laatste CI run/job/head en beperkingen; volgende poort, beoogde integratievolgorde; laatste actualisatie en overdracht. Geen secrets, gegevens, tokens of productie-inhoud. Een ontbrekend veld krijgt onbekend/open, nooit een verzonnen waarde. Bij beëindiging scope vrijgeven met bewijs, niet branch verwijderen. Voeg alleen centrale coördinatiegegevens toe; link naar lokale details. Lokale eigenaar meldt wijzigingen via eigen PR of issue; Governance is enige schrijver van registerbranch. Bij onbekende reservering geen overlappende write. Dit register is niet een technisch afdwingbare mutex.

## Prioritering
Veiligheid/data-integriteit en bestaande releaseblokkades eerst; daarna gedeelde afhankelijkheden, vervolgens onafhankelijke functionaliteit. Onafhankelijke app- en wetenschappelijke proeven mogen binnen bestaande autorisatie doorgaan. Geen automatische budgetquota of verschuiving van geaccepteerde criteria. MES alleen gedeeld budget; SyncData uitsluitend beleidsmatige scope.

## Actuele overdracht: 5 december (opvolging van eerste peiling)
[Overdrachtskaarten, expliciete stopgrenzen en actuele CI](../governance-program/COORDINATION-HANDOFF.md). De daarin genoemde scopevoorstellen zijn geen bevestigde individuele schrijversreserveringen. Eén actieve eigenaar per branch blijft de randvoorwaarde. Fase 9 en 10 van Toolbox hebben op de gelezen heads nul overlappende paden, maar fase 10 is bevroren en niet voor implementatie vrijgegeven. D33 en multipart hebben een harde semantische afhankelijkheid ondanks aparte branches. Geen automatische schrijfovername.

## Opvolgende peiling
Zie [actuele bronrefs en CI](../governance-program/COORDINATION-HANDOFF.md#opvolgende-peiling--5-december). Vijf actieve heads verschoven sinds verzending; ET10 bevroren. Geen expliciete bevestiging na de zes coördinatieberichten aangetroffen. Toolbox lokale PROGRESS plant WP5b na F08-mijlpaal, niet als overdrachtbevestiging. C-MULTI F03 omvat ook onopgeloste publicatie-intent versus D33 destructieve reset, targetwijziging en generatievervanging. Zie het releaseplan; geen nieuwe implementatieautorisatie.

## Correctie en vervolgpeiling — 5 december 2026 (13:21 CET)
Correctie A-FILMS: actieve branch is `feature/phase-0-design`, bevestigd via PR #1 en [verzoek actieve eigenaar](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7436398126). De oude quota-regressiebranch is niet de actuele ontwikkelbranch. Zie de [nieuwe peiling](../governance-program/COORDINATION-HANDOFF.md#chat-vervolgpeiling--5-december-2026). Dit dossier is een afzonderlijke correctiekandidaat, niet een formele aanwijzing; oorspronkelijke reviewref blijft bevroren.

| ID | Afbakening en afhankelijkheid | Status / exitpoort |
|---|---|---|
| C-PERF (voorstel; C-IDB/C-AUDIT/A-FILMS, PT belanghebbend) | Gezamenlijke synthetische profilering van clone-eigendom, callback-/validatorgrenzen, serialisatie, buffers en piekheap/RSS. Officiële basis en door D33-eigenaar bevestigde kandidaat; geen nieuwe runtimewijziging. | [Films-aanvraag](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7436398513), [Governance-reactie](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7436481075). Eigenaar, basis en eventuele exclusieve schrijfperiode nog onbevestigd. Eerst vergelijkbare metingen en semantische gelijkheid, dan afzonderlijke implementatieautorisatie indien nodig. D33 niet ophouden; geen parallelle Core-fork. |

C-MULTI: [aanvullende T0 review](https://github.com/Gertjun/PWA-Core/pull/84#issuecomment-7436398326) en [herstelmodel](https://github.com/Gertjun/PWA-Core/pull/84#issuecomment-7436490996) ontvangen; F01/AC4 FAIL, AC2/3 en overige AC OPEN. Geen T0 acceptatie. C-IDB: laatste tests op nieuwe head in progress; geen shell/privacy- of native-acceptatie afleiden. A-PT R08/R09 voorbereidingsmatrix, geen D33-activering. G-WP5 actieve overnames blijven 0/3 bewezen. Geen schrijverlease afgeleid uit voortzettingscommentaar.

## PR-herpeiling op 6 december

De [overdrachtspeiling](../governance-program/COORDINATION-HANDOFF.md#pr-herpeiling--6-december) volgt de zes actuele trajecten. De Films-branch is gecorrigeerd op basis van PR #1. De D33-proef op de huidige head omvat een offline koude start in Chromium. Native platformbewijs en de integrale eindpoorten blijven open.

## Actuele opvolging — 6 december 2026
Deze sectie gaat voor oudere peilingen; historische bronnen blijven herkenbaar. Zie [consolidatiepeiling](../governance-program/COORDINATION-HANDOFF.md#consolidatiepeiling--6-december-2026).
- A-FILMS en A-ET9: opdrachtgeverbevestigde overdrachten naar Chat lokaal geregistreerd; geen technische mutex. WP5b twee actieve kandidaten, eindbeoordeling open. A-FILMS v0.39.0 performance 19/21 op kandidaat, grote sync 0/3; formele voortgang uit lokale bron 37/48 en 78,5% gerapporteerd (rekenkundige verhouding 77,1%, lokale weging verifiëren; geen nieuw percentage vaststellen).
- A-PT: actieve WP5b-overname nog niet vastgesteld; C-IDB officiële release en R08/R09 open. Geen schrijverovername door Governance.
- C-IDB: actuele CI groen, geen officiële release; C-MULTI replay/continuïteit toegevoegd aan ontwerptoets, F01/AC4 FAIL. C-PERF bevestiging door actieve eigenaar open.
- A-ET10: geaccepteerde ontwerpbron bevroren; geen implementatie. G-COORD: geconsolideerde kandidaat in afzonderlijke governancebranch, bronbranches bevroren; nog geen formele aanwijzing. Officiële Core blijft v1.11.0 volgens vorige gecontroleerde releasepeiling. Geen wijziging van productiepins.
- G-WP5: 8/8 historische snapshots technisch geaccepteerd; 2/3 actieve integratiekandidaten aangetroffen, 0/3 centrale eindacceptaties; zie [integratiebewijs](../governance-program/WP5B-INTEGRATIE.md#opvolgende-integratiepeiling--6-december-2026).

## Actuele stand na onafhankelijke beoordeling — 6 december (leidend voor deze peiling)
[Geconsolideerd correctiedossier](../governance-program/COORDINATION-AUDIT-CORRECTIONS.md) bevat exacte actuele hoofdrefs/tree, pin, CI/job, overdracht, lokale bronnen, beperkingen en volgende poort. Oudere tabellen zijn historische peilingen. G-COORD navigatie: governance/development-coordination-consolidated, geen formele normaanwijzing.
| ID | Actuele schrijver / status | Volgende poort |
|---|---|---|
| C-IDB | PT-D33-20261206-01, [bevestigd](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7457992560), e8b174246bacff84a151b812a0037ccc76afc3f0 | echte shell wiring, M3f/M4/M5, geen actieve backend/nieuwe release |
| A-PT | PT-D33-20261206-01, [bevestigd](https://github.com/Gertjun/Project-Tracker/pull/1#issuecomment-7457992143), a003c67ce7aba132b7d5d06df3c995bdd8c77c5d | R08/R09, fase2, geen schema-activering |
| A-ET9 | A-ET9-CHAT-20261206, [bevestigd](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7455968451), 807b92d1ea3d8f1353994945480b55e8f9fa7d18 | alle wetenschappelijke bron-/reviewpoorten, geen fase10 |
| A-FILMS | Overdracht gemeld maar uniek sessielabel en actuele scopebevestiging OPEN; 33713dc1ce58cda89af21946392e7a5571f486eb | [aanvulverzoek](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7460451221), WP8.3/fase5; 37/48 versus 78,5% gewogen lokaal verduidelijken |
| C-MULTI | design-only #84, b62cbcbe373ecfbe3557ddf85d62d7d5bf975a65, geen nieuwe schrijfovername | F01/AC4 FAIL, F02–F04 OPEN, F03 forward replay, onafhankelijke securityreview |
| C-PERF | PT/D33 eigenaar bekend, aparte onderzoekseigenaar en basis OPEN | begrensde geïsoleerde vergelijking, geen nieuwe runtimeautorisatie, D33 niet vertragen |
| A-ET10 | 5833d066d43738756b0711315a5c8209a8f011e4, bevroren ontwerp | geen implementatie, volledig offline zonder installatie/GitHub/internet/accounts |
| G-WP5 | 8/8 historische snapshots technisch, 3/3 daadwerkelijke WP5b-toepassingen, 0/3 nieuwe formele integratieacceptaties | R01–R04 positief onafhankelijk advies, R05 actualisatie ter herreview |
| C-HIST / C-SET | #78/#80 nog open/draft; officiële functies via #77/#81 | geen dubbele integratie; administratieve sluiting alleen met bewijs en toestemming |
| T / A-STABLE / C-AUDIT | alle stabiele main en kandidaatrefs gelijk; issue #68 open | T-W02, bestaande afwijkingen en platformpoorten behouden, geen massaupgrade |
Geen technisch afdwingbare mutex, geen nieuwe scopes of formele acceptaties.

## Vervolgpeiling 6 december — actuele delta
[Exacte bronrefs en CI](../governance-program/COORDINATION-AUDIT-CORRECTIONS.md#exacte-nieuwe-ontwikkelbewijzen) actualiseren C-IDB naar 220b4499c8856145e3ebb99822ad9375bcf3e4e8 (M3f.8e–f DOM-host en recoveryfixture groen, normale productie-entry nog niet operationeel) en A-PT naar 263aecf279e32b4383b053bf2573db56a3640a7e (herhaalmeting R09 en twee lineaire actoren, geen algemeen piek-RSS-bewijs). Beide eigenaars ongewijzigd PT-D33-20261206-01. Andere vier actieve PR-heads ongewijzigd. Geen nieuwe eigenaarreviewreacties of Films-label. C-MULTI F04 resource-/retentieontwerptoets als model, niet als productlimiet. Voor stabiele apps zie [historische publicatie en T6](../governance-program/COORDINATION-AUDIT-CORRECTIONS.md#reconciliatie-van-oorspronkelijke-improvement-acceptaties-en-publicatie); alle actuele main-refs exact gelijk aan gepubliceerde merges, geen actuele live sitecontrole. Lokale verouderde kandidaatstatus als risico behouden; geen ongeautoriseerde appwijziging. WP5b en alle beperkingen ongewijzigd.

## Vervolg 7 december — bevestigde Films-overdracht en lokale reviews
[Correctiedossier](../governance-program/COORDINATION-AUDIT-CORRECTIONS.md#nieuwe-lokale-bewijzen-en-gerichte-correcties--7-december-2026) en [handoff](../governance-program/COORDINATION-HANDOFF.md#bevestigde-a-films-overdracht--7-december-2026) actualiseren eerdere open melding: A-FILMS-CHAT-20261207-1429-01 bevestigd binnen WP8.3; head e8eb48901fb31703bc78929d94e674005117610a docs-only. 37/48 = 77,1% ongewogen, 78,5% gewogen technisch/formeel lokaal; fase5/WP8.3 open, D33/multipart/C-PERF afhankelijkheid behouden. A-PT head 87deb95f09d4d4ff6932241624cd6be0283c71d3, C-IDB 284cf0da389004fefba2907c3d338ca3c3449f16, zelfde bevestigde schrijver PT-D33-20261206-01; geen release of activering, R08/R09 open. PT lokale herreview 6/7 PASS, I05 correctie; Films review ontvangen en verwerkt. Andere trajecten ongewijzigd in PR-peiling; Toolbox-eigenaarreview open. Geen nieuwe scope, technische mutex, formele acceptatie of normaanwijzing.

## Opvolging 8 december — gerichte index
[Handoff](../governance-program/COORDINATION-HANDOFF.md#bevestigde-centrale-en-lokale-overdrachten--8-december-2026): G-COORD-CHAT-20261208-1531-01 exclusief voor governancebranch; PT/D33 PT-D33-20261208-02; ET9 A-ET9-CHAT-20261208-01; Films bestaande bevestiging. [Actuele exacte bronnen](../governance-program/COORDINATION-AUDIT-CORRECTIONS.md#gerichte-actuele-pr-peiling--8-december-2026). PT WP2.4 formeel geaccepteerd (22% lokaal), D33 nog niet officieel gepubliceerd, Films/WP8.3 en multipart-poorten behouden, ET10 bevroren. Geen nieuwe runtimeopdracht. G-WP5 8/8 historische snapshots en 3/3 toepassing; R05 gerichte review en formele acceptatie open. G-COORD doelgerichte afronding: [WP5–7 en WP-C](../governance-program/PROGRAMMA-AFRONDING.md), daarna regulier beheer. Geen centrale duplicatie van dagelijkse appvoortgang.

## Formele WP5-acceptatie en opvolgende centrale eigenaar — 8 december 2026

G-WP5 formeel geaccepteerd, R05 PASS op 6c866cf7e967a6fa4db00d633e1d1978c0087caf / 68ce696c89e86fa11cdd908700262fdf3ff78172; 8/8 historische snapshots en 3/3 werkelijke WP5b-toepassingen. Zie [status](../governance-program/PROGRAMMA-STATUS.md#formele-acceptatie-wp5-en-actuele-stand--8-december-2026). Geen toestemming tot overige doc-merges of normaanwijzing. G-COORD: G-COORD-CHAT-20261208-REVIEW-01 exclusief bevestigd, voorganger beëindigd volgens opdrachtgever, [overdracht](../governance-program/COORDINATION-HANDOFF.md#centrale-schrijfoverdracht-na-onafhankelijke-review--8-december-2026). WP-C C1 NOT RUN, C2/C3/C4 PASS (governance), C5/C6 FAIL; WP6/WP7 open, formeel 80%. Tien relevante repoheads opnieuw gepeild zonder verschuiving ten opzichte van onafhankelijke review. Geen nieuwe lokale writer of runtimeautorisatie; C-PERF en overige bestaande technische poorten blijven open.

## Formele WP6-acceptatie — actuele G-COORD-mijlpaal

G-WP6 formeel geaccepteerd op adcc42e5aa4ba3bb12d97db635f1ba0ce3498c80 / 15dd4bd859a55ea8b06110380c9ceb29375b2adb, alle elf exacte sets, GOV-P05 en oorspronkelijke exitcriteria inclusief beperkingen. AC-C1/AUD-C05 PASS en IR08-afhandeling externe kopieën formeel bevestigd; C2–4 PASS behouden. G-COORD uitsluitend resterende oorspronkelijke HTML/UX-brontrace C5/AUD-C04, C6 en WP7. [Actuele programmastatus](../governance-program/PROGRAMMA-STATUS.md#formele-wp6-acceptatie-en-actuele-programmastand--8-december-2026) formeel 95%, geen herweging. Bestaande exclusieve centrale schrijfscope G-COORD-CHAT-20261208-REVIEW-01 ongewijzigd; geen nieuwe eigenaar of technische mutex. C-PERF en alle operationele app/Core-poorten afzonderlijk open; geen nieuwe runtimeopdracht of normaanwijzing.

## Programma-eindacceptatie en overgangsstatus — 9 december 2026

G-COORD: WP-C technisch governancewerkpakket formeel geaccepteerd op 6deafef6ffb1c30d7128018c91231f1fd9d675b1 / e088a617d583dc9827bd6c9fabbfe6715a0f07a3, C1–5 PASS, C6 technisch gereed en formele werkpakketacceptatie verleend, expliciete normaanwijzing nog open. G-WP7 formeel geaccepteerd op dezelfde basis; WP1–7 100% formeel, WP-C ongewogen. [Formele status](../governance-program/PROGRAMMA-STATUS.md#formele-programma-eindacceptatie--9-december-2026). Volgende actie uitsluitend afzonderlijke opdrachtgeverautorisatie voor normaanwijzing, integratie en installatie; [overgangsroute](../governance-program/PROGRAMMA-AFRONDING.md#overgang-naar-regulier-governancebeheer--9-december-2026). Geen nieuwe lokale schrijfrechten of runtimeopdracht.

Gerichte branchpeiling op 9 december: alle tien repohoofden en de eerder geregistreerde actieve governance-/appbranches behouden hun bekende refs; Core-main 373d9587cb36ff03c7bde0dd0182d989de860904, officiële laatste release v1.11.0, D33 15d0c1b91480bb289e0299a189b3f189ceacb14d, multipart b62cbcbe373ecfbe3557ddf85d62d7d5bf975a65, Films 2eb151af372b6ebf114d798ea2d76d2ffa3dbbdb, PT 4e463be4561a655739b61d374fdeaf441eb5d8c0, ET9 ea4cac12f5044385dcb6ad84322d756b3a468aab, ET10 5833d066d43738756b0711315a5c8209a8f011e4. Dit is een ref-peiling, geen nieuwe volledige CI-/inhoudsaudit van alle apps of bevestiging van nieuwe auteurs. Eerdere geaccepteerde bewijsrefs en operationele risico's blijven. C-PERF afzonderlijke onderzoekseigenaar/basis open; multipart F01/AC4 FAIL en andere contract-/veiligheidspoorten niet gesloten; D33 en lokale release-/praktijkpoorten blijven bij eigen trajecten. Geen appstatus afleiden uit 100% governance. Onderhoud na autorisatie volgens WORKFLOW, PARALLEL-DEVELOPMENT en CORE-INTEGRATION-PLAN; gebeurtenisgestuurd, geen dubbele dagelijkse appadministratie.

## Definitieve norm aangewezen — 9 december 2026

G-COORD: opdrachtgever heeft de definitieve centrale governancenorm aangewezen op 6deafef6ffb1c30d7128018c91231f1fd9d675b1 / e088a617d583dc9827bd6c9fabbfe6715a0f07a3, geldig vanaf zijn expliciete akkoord. AC-C6 PASS, WP-C volledig afgesloten (ongewogen), formeel gewogen WP1–7 blijft 100%. [Normaanwijzing](../governance-program/PROGRAMMA-STATUS.md#definitieve-normaanwijzing--9-december-2026). Regulier governancebeheer binnen bestaande bevoegdheden; integratievoorbereiding B en installatie C nog afzonderlijk ter autorisatie. Geen nieuwe lokale/runtime-eigenaar, geen automatische merge, geen sluiting van operationele risico's of acceptatiepoorten. Bestaande geaccepteerde referenties en uitzonderingen behouden; huidige administratieve registerupdates zijn geen wijziging van de aangewezen norm.

## Stap B — tien integratiekandidaten gereed voor gebundelde review — 9 december 2026

Opdrachtgever heeft uitsluitend documentatievoorbereiding geautoriseerd. Tien afzonderlijke branches `governance/integration-20261209` aangemaakt, exacte bases/heads/trees, bronrefs en auteursbewijs in [integratiedossier](../governance-program/PROGRAMMA-AFRONDING.md#stap-b--gebundelde-documentatie-integratiekandidaten--9-december-2026). 63 Markdownpaden; 1602/1602 niet-Markdown identiek aan de actuele afzonderlijke bases, nul verwijderingen, nul nieuwe Actions-runs op kandidaatbranches. Voor drie actieve apps WP5b reeds toegepast, uitsluitend normverwijzingsappend op afzonderlijke snapshot, geen overdracht of dubbele toepassing. De 10 basisbranches zijn postflight exact behouden. De aangewezen norm en alle eerdere acceptaties blijven ongewijzigd; Governance 100% en C1–6 PASS. Geen nieuwe werkpakketten. Volgende poort: onafhankelijke leesreview en gebundeld acceptatievoorstel; elke merge, eventuele publicatie en installatie afzonderlijk geautoriseerd. Geen nieuwe operationele runtimeautorisatie.

## Stap B — formeel geaccepteerd, integratie gestart — 9 december 2026

Opdrachtgever accepteert de onafhankelijke technische beoordeling van de tien exacte kandidaten op 60582ff6ae541d9c9c296b6ceac7fabf77609c9b / 01408550621cc5635fee94dbe763879af8f0b4a0 en autoriseert integratie in opgegeven volgorde binnen documentatiescope. Alle 10 kandidaat- en doelheads opnieuw bevestigd. Core [PR #85](https://github.com/Gertjun/PWA-Core/pull/85), kandidaat 998e246a6d4cf63d1d9ac73cd9c9e65539a084f0, [CI 48256766059](https://github.com/Gertjun/PWA-Core/actions/runs/48256766059) success via normale PR-trigger, mergeable clean; niet gemerged. Geen afzonderlijke dispatch. 0/10 feitelijk geïntegreerd; volgende negen wachten op Core conform volgorde. Automatische headbranchverwijdering staat aan in Core/Template/vijf stabiele apps en is apart te verduidelijken binnen verbod branchopruiming. Pages-bronconfiguratie niet rechtstreeks leesbaar; geen ongeautoriseerde deployment. [Integratiedossier](../governance-program/PROGRAMMA-AFRONDING.md#stap-b--formele-acceptatie-en-eerste-integratiepoort--9-december-2026). Governance blijft 100%, C1–6 PASS; operationele grenzen intact. Geen wijziging runtime, instellingen, branches verwijderd, releases/tags/publicaties of installatie.

## Stap B — zeven daadwerkelijke documentatiemerges — 9 december 2026

Aanvullende opdrachtgevertoestemming voor uitsluitend automatische verwijdering van succesvol gemergede governance-integratiebranches en automatische Pages-deployment bij ongewijzigde runtime/versies/pins/precache ontvangen. Core, Template en vijf stabiele apps daadwerkelijk gemerged; 7/10, 1242/1242 niet-Markdown identiek, merge-trees exact gelijk aan formeel geaccepteerde kandidaten. Alle PR-checks geslaagd, 7 automatische integratiebranchverwijderingen, nul handmatige. Main-CI en automatische Pages-runs per exact mergecommit geregistreerd in [uitvoeringsdossier](../governance-program/PROGRAMMA-AFRONDING.md#stap-b--uitvoering-na-aanvullende-toestemming-zeven-integraties--9-december-2026). Cryptotracker en VL resterende automatische checks nog in uitvoering bij peiling; geen afzonderlijke dispatch/publicatie. Films/PT/ET heads ongewijzigd en eerder bevestigde exclusieve schrijvers nog geregistreerd; tijdelijke overdracht of toepassing door huidige eigenaar nodig vóór write. Geen bestaande ontwikkel-PR gemerged. Geen releases, tags, instellingenwijzigingen, runtimewijzigingen, SyncData, instructie-installatie. Formeel Governance 100%, C1–6 PASS; administratieve registraties afzonderlijke delta, niet automatisch gemerged in Core-main.

## Stap B — tien daadwerkelijke integraties; tijdelijke overdracht beëindigd — 9 december 2026

Opdrachtgever bevestigde pauze van de drie schrijvende sessies en tijdelijke exclusiviteit uitsluitend voor de geaccepteerde documentatie-integratie. Films 25d42f866a1df9ba15127292a537ac49eeaa0a76, PT 02c1439145795ecfeea60525623e997310c99087 en Toolbox 6ca684dd59be5b18f7cf00f13ef7fbf69b0e0d09 exact fast-forward op hun actieve doelbranches met expected SHA, force=false. Alleen AGENTS.md append per repo; 360/360 niet-Markdown identiek. Main en bestaande ontwikkel-PR's behouden; ET10 onveranderd. Teruggave schrijfrecht via [Films](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7546943378), [PT](https://github.com/Gertjun/Project-Tracker/pull/1#issuecomment-7546944426), [ET](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7546945445). Governance schrijft niet verder op deze branches. Oorspronkelijke sessies mogen hervatten na actuele head-/CI-controle. Alle tien integraties uitgevoerd; 63 Markdownpaden, 1602/1602 niet-Markdown identiek, zeven automatische branchverwijderingen, drie integratiebranches behouden. Zeven main-CI's en vijf automatische Pages-deployments success; actieve PR-CI op vier normale runs in_progress bij peiling. Zie [uitvoeringsdossier](../governance-program/PROGRAMMA-AFRONDING.md#stap-b--alle-tien-documentatie-integraties-uitgevoerd-en-schrijfrechten-teruggegeven--9-december-2026). Geen runtimewijziging, dispatch, release/tag, afzonderlijke publicatie of instructie-installatie. Formeel 100%, C1–6 PASS. Alleen automatische CI-eindcontrole, afzonderlijke administratieve delta op Core en stap C resteren; geen heropening programma.

## Stap B — laatste automatische CI-eindresultaten — 9 december 2026

De vier resterende automatische runs zijn rechtstreeks gecontroleerd op hun exacte integratieheads. Films audit 48273872297 success; Tests 48273872294 failure uitsluitend performancejob 148198439352 ("Vergelijk exacte fase-7-baseline en kandidaat"), reguliere testjob 148198439764 success. PT 48273881622 success; Toolbox 48273887516 success. De zeven main-integraties en vijf automatische Pages-deployments behouden eerder geregistreerde success. 9/10 volledig groene integratie-CI; Films operationele performancepoort blijft open, eerdere runtimefailure 47626834815 bekend, alleen AGENTS.md gewijzigd bij integratie. Geen oorzakelijke of onafhankelijke gelijkwaardigheidsclaim, geen versoepeling of nieuwe runtimeacceptatie. Alle tien documentatie-integraties uitgevoerd, schrijfrechten teruggegeven. [Eindresultaten en administratieve reviewopdracht](../governance-program/PROGRAMMA-AFRONDING.md#stap-b--definitieve-ci-peiling-en-administratieve-integratiekandidaat--9-december-2026). Formeel 100%, AC-C1–6 PASS. Alleen administratieve delta afzonderlijk beoordelen/integreren en stap C afzonderlijk autoriseren; geen nieuwe runtimeopdracht of blokkade voor reeds geautoriseerde parallelle ontwikkeling.


## Stap C — negen installaties bevestigd — 9 december 2026

Opdrachtgever heeft stap B definitief afgesloten, stap C geautoriseerd en bevestigd dat de instructies uit PWA-Core-main 284a828cc8d32f3503e0b6fd923c52936e376beb / b5f00f1ac1744861d3b473f8940380877d43c0a8 in alle negen bestaande ChatGPT-projecten zijn geïnstalleerd, opgeslagen en teruggelezen. 9/9 opdrachtgeverbewijs; onafhankelijke live teruglezing NOT RUN; Core/Template 2/2 reserve NVT conform GOV-P05. Elf exacte blobs en lengtes, bewijsgrens en actuele stand in [stap-C-dossier](../governance-program/PROGRAMMA-AFRONDING.md#stap-c--bevestigde-installatie-en-overgang-naar-regulier-beheer--9-december-2026). Main-CI 48299332411 success; normref en alle instructieteksten ongewijzigd. Formeel Governance 100%, AC-C1–6 PASS, alle tien stap-B-integraties en lokale uitzonderingen/autorisaties behouden. Films WP8.3 performancepoort blijft open; geen nieuwe runtimeacceptatie, geen lokale schrijfrechten gewijzigd. Alleen administratieve registratie op afzonderlijke branch; geen merge, release, publicatie, CI-dispatch of instellingenwijziging door Governance. Regulier beheer binnen bestaande bevoegdheden, geen heropening zonder concrete regressie.
