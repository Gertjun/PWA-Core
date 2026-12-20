# PWA-Core

Centrale bron en distributiepunt voor de gedeelde, modulaire kern van de PWA's.

**Status:** [v1.11.0](https://github.com/Gertjun/PWA-Core/releases/tag/v1.11.0) is officieel immutable gepubliceerd; v1.12.0 D33-ontwikkelkandidaat (niet gepubliceerd).

PWA-Core beheert generieke JavaScript-modules en de gedeelde basis-CSS. Ontvangende apps laden vastgepinde Core-bestanden lokaal vanaf hun eigen GitHub Pages-origin.

## Waar vind je wat

Elk onderwerp staat op één plek (D21).

| | Vraag | Bestand |
| --- | --- | --- |
| Heden | Waar staan we nu, hoe zit het in elkaar, hoe gebruik je het? | dit bestand, `README.md`, met de technische documenten onder `docs/` |
| Heden | Welke app pint welke versie, wat is per app getest? | [`docs/APP-ACCEPTANCE-MATRIX.md`](docs/APP-ACCEPTANCE-MATRIX.md) |
| Toekomst | Wat moet of kan er nog gebeuren? | [`ROADMAP.md`](ROADMAP.md) |
| Verleden | Wat is er per versie veranderd? | [`CHANGELOG.md`](CHANGELOG.md) |
| Verleden | Waarom is iets zo gekozen? | [`DECISIONS.md`](DECISIONS.md) |

Werkafspraken voor Claude: [`CLAUDE.md`](CLAUDE.md).

## Stand

- 20 december 2026 — [Opdrachtgeversbesluit O1–O4](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7891977188) na de [onafhankelijke M14-R4-beoordeling](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7891877055) (alle tien JSONL-hashes gereproduceerd, MIX NO-GO). De begrensde herstelroute O2 is normatief geregistreerd in [§95.2.7](docs/H1-GROUP-CONTRACT.md#9527-opdrachtgeversbesluit-o1o4--normatieve-registratie-o2), alleen als documentatie. CI [50613691996](https://github.com/Gertjun/PWA-Core/actions/runs/50613691996) op e8d77f61: 1142 Node groen. M14-R5 is nog niet gestart. F2, H1-R01, R08 en R09 blijven open.

- 18 december 2026 — [M14-heronderzoek](docs/H1-MIX-MATRIX.md#cyclus-14--private-controle-en-kosten-van-heronderzoek) lokaal getoetst op private bewijsvelden, tien kostenmetingen en diagnose na classificatie. [Vorige CI](https://github.com/Gertjun/PWA-Core/actions/runs/50244368951) 1135 Node groen, offlineproef FAIL. Gezamenlijke capaciteit, vervolgbevoegdheid, matrix en onafhankelijke beoordeling open. F2 open, MIX NO-GO.

- [G-MIX-MATRIX-R2](docs/H1-MIX-MATRIX.md#cyclus-13) verwerkt [Work](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7716717556) met synthetische historie-, inventaris- en reserveringsproeven. T01 en T06 behouden technisch PASS binnen scope. Nieuwe herstelcontracten zijn uitsluitend ontwerp. Integrale acceptatie blijft NOT RUN.

- 13 december 2026 — Na [R1 GO](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7679829313) koppelt [§95.2](docs/H1-GROUP-CONTRACT.md#952-integrated-group-stage-evidence-and-disjoint-approval) synthetisch groepsherstel aan de oorspronkelijke historie. Afzonderlijke stage-ACK, verouderde goedkeuring, gelijktijdige gate-aanvraag en twee langere MIX-ketens zijn lokaal beproefd. [PR #83](https://github.com/Gertjun/PWA-Core/pull/83) bevat de exacte CI en beoordelingsstatus. H1-R01 blijft FAIL.

- 13 december 2026 — MIX-1.2f/g voegt synthetische verificatie toe van geordende groepsbevestiging tot en met vrijgave van de eigen index. Zie [§93](docs/H1-GROUP-CONTRACT.md#93-mix-12f-and-mix-12g--ordered-group-completion-and-retirement-evidence). Basis MIX-1.2e [CI 49084618603](https://github.com/Gertjun/PWA-Core/actions/runs/49084618603) groen met 758 Node-tests, 27 native scenario’s en 28 checksums. Elf nieuwe Node-tests. Exacte kandidaat-CI en zelfstandige beoordeling via [PR #83](https://github.com/Gertjun/PWA-Core/pull/83). Geen nieuw native MIX-bewijs of vrijgave.

- 13 december 2026: MIX-1.2d exact [CI 49083580789/job 150983838434](https://github.com/Gertjun/PWA-Core/actions/runs/49083580789/job/150983838434) groen (752/752 Node, 27 native / 1614 controles, 28 checksums). MIX-1.2e — synthetisch bewijs van enter-committing, eerste-kluispromotie (actieve snapshot en receipt) en afzonderlijke commit-ACK; stage en index behouden. Exacte CI vereist. Zie [§92](docs/H1-GROUP-CONTRACT.md#92-mix-12e--first-domain-promotion-evidence). Geen volledige MIX-acceptatie of vrijgave.

- 13 december 2026: MIX-1.2c exact [CI 48953932049/job 150567383274](https://github.com/Gertjun/PWA-Core/actions/runs/48953932049/job/150567383274) groen (746/746 Node, 27 native / 1614 controles, 28 checksums). MIX-1.2d — synthetisch bewijs van afzonderlijke stage-ACK met gereserveerde journaalrevisie, geordende tweede-kluisstage en tweede ACK; register-CAS en fysieke stage afzonderlijk. Exacte CI vereist. Zie [§91](docs/H1-GROUP-CONTRACT.md#91-mix-12d--ordered-stage-acknowledgement-evidence). Geen volledige MIX-acceptatie of vrijgave.

- 12 december 2026: MIX-1.2b exact [CI 48949843711/job 150554198509](https://github.com/Gertjun/PWA-Core/actions/runs/48949843711/job/150554198509) groen (740/740 Node, 27 native / 1614 controles, 28 checksums). MIX-1.2c — afgebakend oorspronkelijk bewijs voor eerste fysieke group-stage na bewezen opname; één exacte ADD, actieve snapshot en register onveranderd, expliciete eenmalige poging en uitkomst. Exacte CI vereist. Zie [§90](docs/H1-GROUP-CONTRACT.md#90-mix-12c--original-first-domain-stage-evidence). Geen volledige MIX-acceptatie of vrijgave.

- 12 december 2026: MIX-1.2a exact [CI 48948358503/job 150549440008](https://github.com/Gertjun/PWA-Core/actions/runs/48948358503/job/150549440008) groen (734/734 Node, 27 native / 1614 controles, 28 checksums). MIX-1.2b — oorspronkelijke allocaties tussen afgehandelde synthetische groepsopnamepogingen; volledige keten en globale ID-uitsluiting blijven behouden; bij actieve/onzekere poging geen nieuwe allocatie. Exacte CI vereist. Zie [§89](docs/H1-GROUP-CONTRACT.md#89-mix-12b--original-interleaved-allocation-evidence). Geen volledige MIX-acceptatie of vrijgave.

- 12 december 2026: MIX-1.1 exact [CI 48826897780/job 150130468251](https://github.com/Gertjun/PWA-Core/actions/runs/48826897780/job/150130468251) groen (724/724 Node, 27 native / 1614 controles, 28 checksums). MIX-1.2a — synthetisch overgangsbewijs voor één/twee-kluis groepsopname; exacte voorbereiding, vooraf goedgekeurde delta, eenmalige dispatch en gemodelleerde uitkomst; onzekere uitkomst blokkeert vervolg. Nieuwe CI vereist, geen native MIX-acceptatie. Zie [§88](docs/H1-GROUP-CONTRACT.md#88-mix-12a--original-group-admission-transition-evidence). H1-R01 FAIL en alle formele poorten blijven open.

- Officiële v1.11.0, commit 373d9587cb36ff03c7bde0dd0182d989de860904, [release-CI 47343241855](https://github.com/Gertjun/PWA-Core/actions/runs/47343241855), 245/245 en 21 checksums. D30–D32 inbegrepen; Project Tracker pint 1.11.0, PT-D14 negatief groen.
- D33 / PT-D15: [PR #83](https://github.com/Gertjun/PWA-Core/pull/83), [harmonisatie #90](https://github.com/Gertjun/PWA-Core/issues/90), [uniforme Template-architectuur](docs/TEMPLATE-SHELL-HARMONIZATION.md). Stand 11 december 2026: G3.2–G3.3 technisch groen ([CI 48780455158](https://github.com/Gertjun/PWA-Core/actions/runs/48780455158), 696/696 Node en vier bestaande browserproeven). [G3.4–G3.5 §76](docs/H1-GROUP-CONTRACT.md#76-g34g35--archive-aware-commit-acknowledgement-and-finalization): synthetische bevestiging en afsluitbewijs voor de uitgevoerde verwerking, met archiefbehoud en readback. G3.6 synthetisch technisch groen ([CI 48786240693](https://github.com/Gertjun/PWA-Core/actions/runs/48786240693), 712/712 Node, vier bestaande browserproeven, 28 manifestchecks). G4.1 afzonderlijke native H1-fixtures voorbereid ([§78](docs/H1-GROUP-CONTRACT.md#78-g41--dedicated-native-synthetic-fixture-preparation)); G4.2 [native CI 48789889768](https://github.com/Gertjun/PWA-Core/actions/runs/48789889768) groen: 712/712 Node, tien native H1-scenario's / 532 controles, vier bestaande browserproeven, 28 manifestchecks. G4.3 [CI 48792334279](https://github.com/Gertjun/PWA-Core/actions/runs/48792334279) FAIL door fout in negatieve testfixture (eerste nieuwe proef FAIL, drie NOT RUN); G4.3-A [CI 48796336827](https://github.com/Gertjun/PWA-Core/actions/runs/48796336827) groen: 14/14 native scenario's / 588 controles. G4.4-A [CI 48802359426](https://github.com/Gertjun/PWA-Core/actions/runs/48802359426) groen: 22/22 native scenario's / 956 controles, 24 annuleringsdeelfasen. G4.5 [CI 48804543262](https://github.com/Gertjun/PWA-Core/actions/runs/48804543262) groen: 27/27 native scenario's / 1614 controles. G4.6-MIX optie B voorwaardelijk geautoriseerd; onafhankelijke [NO-GO](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7624634270) R02/R04/R05, R01/R03/R06 PASS. MIX-A [gerichte herreview NO-GO](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7625111741) uitsluitend A1/A2. MIX-B onafhankelijke [GO](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7626449181), 6/6 ontwerpcriteria, 9/9 testontwerpen; exacte CI 48813417386 groen (712/27/1614). MIX-1.1 geïsoleerde originele bewijs-/allocatieprefix en Node-fixture kandidaat (§87; exacte CI open). Volledige MIX-proeven NOT RUN, geen schema-activering. H1-R01 FAIL, M5 en formele acceptatie blijven open. Alle acht apps zijn onderdeel van het gezamenlijke traject. #89/#84 afzonderlijk.

## Principes

- Apps bevatten core-bestanden lokaal op hun eigen origin.
- Een app-update gebruikt een expliciete release-identificatie: versie, tag, volledige commit-SHA en SHA-256 van de exacte manifestbytes.
- Updates verlopen per ontvangende app via een featurebranch en pull request.
- Geen automatische merge en geen directe wijziging van app-`main`.
- App-specifieke code, configuratie, gegevens, iconen en tokens blijven in de app-repository of op hun bestaande veilige locatie.
- Gepubliceerde core-releases en tags worden niet overschreven.

## Inhoud en structuur

- `js/core/`: gedeelde JavaScript-modules.
- `css/base.css`: gedeelde basisstijl en componentstijlen.
- `tests/`: generieke tests met synthetische data.
- `tests/acceptance/`: geïsoleerde browserfixture voor handmatige WebAuthn PRF-platformacceptatie.
- `tools/manifest.mjs`: manifest- en SHA-256-validatie.
- `tools/precache.mjs`: controleert of allowlisted bestanden lokaal bestaan en in de statische service-worker-`PRECACHE` staan.
- `tools/release.mjs`: controleert releasevoorwaarden.
- `tools/pin.mjs`: valideert een app-specifieke release-pin tegen manifest en lokale core-bestanden.
- `docs/`: architectuur, API-contracten, acceptatie en releaseproces.
- `core-manifest.json`: allowlist en checksums van distributiebestanden.

De huidige v1.3.0-allowlist bevat uitsluitend de gedeelde modules onder `js/core/` en `css/base.css`. App-specifieke bestanden zoals `js/config.js`, `js/app.js`, `css/app.css`, `index.html`, iconen en de volledige `sw.js` vallen erbuiten.

## Gebruik door een ontvangende app

Een app importeert de kern vanaf lokale relatieve paden. De distributie wijzigt dus geen runtime-imports naar GitHub of een CDN.

Bij een formele migratie/update moet de ontvangende app:

1. De gewenste stabiele release kiezen en de tag naar de volledige commit-SHA verifiëren.
2. Alleen de bestanden uit de manifest-allowlist opnemen.
3. `core-manifest.json` en `pwa-core.lock.json` vastleggen.
4. De pin en lokale bestanden controleren met `node tools/pin.mjs verify`.
5. Controleren dat alle allowlisted bestanden in de statische `PRECACHE` van de eigen service worker staan:
   `node tools/precache.mjs --manifest core-manifest.json --service-worker sw.js`.
6. De eigen tests en relevante online-, offline-, browser- en app-contractcontroles uitvoeren.
7. De wijzigingen via een eigen featurebranch en PR aanbieden.

De validator wijzigt geen service worker. Een ontbrekende precache-entry moet expliciet in de ontvangende app-PR worden aangepast. De volledige service worker blijft app-eigendom.

## Releaseproces

Een release wordt voorbereid via een featurebranch en PR. De workflow publiceert pas na merge naar `main`, na manifest-, checksum- en testvalidatie en na een handmatige workflowstart. Een bestaande versie-tag wordt nooit overschreven.

Zie [docs/RELEASING.md](docs/RELEASING.md) voor de volledige procedure en het app-pincontract.

## Beveiligingsgrenzen

- De actieve ruleset beschermt `main`; een pull request en de vereiste CI-statuscheck zijn verplicht.
- De actieve tag-ruleset beschermt gepubliceerde `v*`-tags tegen wijzigen en verwijderen.
- Git-tagbescherming en GitHub Release-immutability zijn afzonderlijke beveiligingslagen.
- De GitHub Release API rapporteerde voor v1.0.0 `immutable: false`. De release, tag en assets zijn niet aangepast. Zie `docs/RELEASING.md`.
- Tests gebruiken synthetische data. Productie-kluizen, data-repositories en persoonlijke tokens zijn buiten scope.

## App-integraties

De vijf apps zijn gemigreerd naar PWA-Core en pinnen v1.3.0. Zie [de portfolio-acceptatiematrix](docs/APP-ACCEPTANCE-MATRIX.md) voor versies, bewijs en openstaande praktijktests.

## Documentatie

- [Architectuur](docs/ARCHITECTURE.md)
- [API- en gegevenscontracten](docs/CONTRACTS.md)
- [Release- en distributieproces](docs/RELEASING.md)
- [Platformacceptatie](docs/PLATFORM-ACCEPTANCE.md)


## Apparaatkoppeling

Vanaf v1.4.0 biedt Core één gedeelde koppelflow. Een nieuwe v3-code draagt de GitHub Sync-configuratie én kluissleutel over zonder PIN of wachtwoord; de ontvangende app haalt de versleutelde kluis op via GitHub. De code is een geheim met volledige toegang, geen intrekbare eenmalige sleutel. De app accepteert hem drie minuten; een gekopieerde sleutel of token blijft bruikbaar. Oude v2-codes blijven ondersteund met PIN en wachtwoord. Zie [de API-contracten](docs/CONTRACTS.md#6-apparaatkoppeling-github-sync-toegang).
