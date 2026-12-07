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

- Officiële v1.11.0, commit 373d9587cb36ff03c7bde0dd0182d989de860904, [release-CI 47343241855](https://github.com/Gertjun/PWA-Core/actions/runs/47343241855), 245/245 en 21 checksums. D30–D32 inbegrepen; Project Tracker pint 1.11.0, PT-D14 negatief groen.
- D33 / PT-D15: geautoriseerde opt-in transactionele IndexedDB-opslag, [concept-PR #83](https://github.com/Gertjun/PWA-Core/pull/83), [ontwerp, werkpakketten en exact testbewijs](docs/INDEXEDDB-VAULT-STORAGE.md). Stand 6 december 2026: M1–M3e en deelstappen M3f incl. startup, privacy, reset, appctx, DOM-host, recovery, handmatige sync/status en atomaire doelwisseling/verbindingsinterface synthetisch beproefd. Laatst volledig groen vóór lock-intent: ea40bac0ed840f04436d26f901ff7d984bbdd71a, [CI 47702163259](https://github.com/Gertjun/PWA-Core/actions/runs/47702163259), 246/246 Node, 28 cache-items/0 requests in geïsoleerde offline fixture, 44,37 MB plaintext / 59,15 MB encrypted duurzaam geschreven en heropend. Lock-intent/drain exact 064a206018f441fbcbc9331b17b748b1ad0d5483, [CI 47702591870](https://github.com/Gertjun/PWA-Core/actions/runs/47702591870) groen. Idlelock exact 284cf0da389004fefba2907c3d338ca3c3449f16, [CI 47830794405](https://github.com/Gertjun/PWA-Core/actions/runs/47830794405) groen. Foreground auto-sync exact 5b3511029853b6f50ea96b6839f47ea569eeb38b, [CI 47930727075](https://github.com/Gertjun/PWA-Core/actions/runs/47930727075) groen. Apparaatbeleid-formulier exact 4219d2e67357e3e7bba238d921a5245216348d21, [CI 47931466419](https://github.com/Gertjun/PWA-Core/actions/runs/47931466419) groen. Policy-commit-racefix exact b28ca4a0c685452e3ad1f420d7b2525212d59e74, [CI 47932036808](https://github.com/Gertjun/PWA-Core/actions/runs/47932036808) groen. Beveiligingsformulier exact 0d7853dd5a0029f2df16731b219f1c040ccc30c6, [CI 47933274730](https://github.com/Gertjun/PWA-Core/actions/runs/47933274730) groen. Uitgaande koppeling/lokale reset UI vereist exacte CI. Geen volledige productie-entry, automatische planning, volledige settings-/nav-/update-/recovery-integratie, M4/M5 of native acceptatie. Publieke IndexedDB-selectie faalt bewust gesloten; legacy default. Officiële apppins blijven ongewijzigd.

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
