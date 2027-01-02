# PWA-Core

Centrale bron en distributiepunt voor de gedeelde, modulaire kern van de PWA's.

**Status:** v1.14.0 is goedgekeurd voor uitgave en herstelt bekende fouten in wachtwoord wijzigen, wissen, afmelden en synchroniseren. De nieuwste officiële uitgave staat op de [releasepagina](https://github.com/Gertjun/PWA-Core/releases/latest). De onafhankelijke beoordeling gaf GO na één herstelronde; er zijn geen proeven op echte apparaten gedaan ([D51](DECISIONS.md)).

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

Werkafspraken voor Claude en andere tools: [`CLAUDE.md`](CLAUDE.md). Verdergaan in ChatGPT of Claude na een limiet: [`HANDOVER.md`](docs/governance/HANDOVER.md).

## Stand

- 2 januari 2027 — [PR #124](https://github.com/Gertjun/PWA-Core/pull/124) staat op main en vormt v1.14.0: betrouwbaarheidsronde voor ROADMAP #39 tot en met #43 en #47 ([changelog](CHANGELOG.md), [D50](DECISIONS.md)). Punt 42 is deels hersteld. De [CI](https://github.com/Gertjun/PWA-Core/actions/runs/53267895638) is geslaagd, met 365/365 Node-tests, 28 controlesommen, oude versies en zes browserproeven. De eerste onafhankelijke beoordeling gaf NO-GO om één punt; na herstel gaf de herbeoordeling GO voor de merge en voorwaardelijk GO voor de uitgave. Niet getest op iPhone, iPad, Safari en Windows; Geert aanvaardt dat voor deze uitgave ([D51](DECISIONS.md)). Een app krijgt de reparaties pas met een eigen PR en apart akkoord.

- 29 december 2026 — [PR #113](https://github.com/Gertjun/PWA-Core/pull/113) staat op main en vormt v1.13.0: minder herhaalde kluiscontroles tijdens synchronisatie ([changelog](CHANGELOG.md), [ontwerp en metingen](docs/SYNC-VALIDATION-DESIGN.md)). De grote testset van Films synchroniseert lokaal in 43,3 in plaats van 80,4 seconden; het doel van 60 seconden in CI is niet bewezen. De [main-CI](https://github.com/Gertjun/PWA-Core/actions/runs/52472726566) is geslaagd, met 337/337 Node-tests, 28 controlesommen, oude versies en zes browserproeven. De [onafhankelijke beoordeling](https://claude.ai/artifact/Q64LJ6CudjAMYXW6H2PhAr) gaf GO voor de merge en voorwaardelijk GO voor de uitgave. Niet getest op iPhone, iPad, Safari en Windows; Geert aanvaardt dat voor deze uitgave ([D48](DECISIONS.md)). Een app krijgt de versnelling pas met een eigen PR en apart akkoord.

- 28 december 2026 — PR [#107](https://github.com/Gertjun/PWA-Core/pull/107), [#103](https://github.com/Gertjun/PWA-Core/pull/103) en [#105](https://github.com/Gertjun/PWA-Core/pull/105) staan op main en vormen samen v1.12.3 ([changelog](CHANGELOG.md)). De CI van elke PR is geslaagd ([107](https://github.com/Gertjun/PWA-Core/actions/runs/52363195748), [103](https://github.com/Gertjun/PWA-Core/actions/runs/52364523070), [105](https://github.com/Gertjun/PWA-Core/actions/runs/52365744316)), met op de laatste 292/292 Node-tests, 28 controlesommen, oude versies en zes browserproeven. De drie runtimebestanden zijn gelijk aan de beoordeelde versies. Niet getest op iPhone, iPad, Safari en Windows; Geert aanvaardt dat voor deze uitgave ([D45](DECISIONS.md)). Een app krijgt de reparatie pas met een eigen PR en apart akkoord.

- 28 december 2026 — [PR #97](https://github.com/Gertjun/PWA-Core/pull/97) staat op main. De [Core-controles](https://github.com/Gertjun/PWA-Core/actions/runs/52320019246) zijn geslaagd. Bij IndexedDB blijft een geplande synchronisatie behouden na een geweigerde wijziging of onder de [beschreven voorwaarden](CHANGELOG.md) na een bevestigde instelling via de app. De eigen instellingenschermen van de schil wissen een geplande synchronisatie nog steeds. De Chromium-proeven gebruiken nagebootst GitHub. [PR #98](https://github.com/Gertjun/PWA-Core/pull/98) is gemerged en v1.12.2 is uitgegeven met akkoord van Geert ([D40](DECISIONS.md)); de [main-CI](https://github.com/Gertjun/PWA-Core/actions/runs/52326789553) en de [releaseworkflow](https://github.com/Gertjun/PWA-Core/actions/runs/52338178865) zijn geslaagd. De onafhankelijke eindbeoordeling is na de uitgave gedaan en vond geen technische blokkades. Geert aanvaardt voor deze uitgave het risico dat er geen proeven op iPhone, iPad en Windows zijn gedaan. Lopend werk per repo staat in het [ontwikkelregister](docs/governance/DEVELOPMENT-REGISTER.md).

- Officiële v1.11.0, commit 373d9587cb36ff03c7bde0dd0182d989de860904, [release-CI 47343241855](https://github.com/Gertjun/PWA-Core/actions/runs/47343241855), 245/245 en 21 checksums. D30–D32 inbegrepen; Project Tracker pint 1.11.0, PT-D14 negatief groen.
- 25 december 2026: opslag voor één kluis (D33) is volgens [D34](DECISIONS.md) losgemaakt van H1, op branch `feature/indexeddb-een-kluis` ([PR #94](https://github.com/Gertjun/PWA-Core/pull/94)). De eisen 5a t/m 5d zijn gebouwd en getest, en de normale start is aangesloten. De [eerste eindbeoordeling](https://github.com/Gertjun/PWA-Core/pull/94#issuecomment-8064888977) gaf NO-GO: een back-up kiezen lukte niet op een computer. Dat is hersteld in herstelronde 1; de [herbeoordeling](https://github.com/Gertjun/PWA-Core/pull/94#issuecomment-8066917679) gaf GO. Tests: 264/264 Node, 28 checksums, oude versies en zes browserproeven. Een app kiest deze opslag zelf; zonder keuze blijft localStorage in gebruik. [Dossier](docs/INDEXEDDB-VAULT-STORAGE.md).
- v1.12.0 is uitgegeven zonder [proeven op iPhone en Windows-pc](docs/D34-APPARAATPROEF.md) ([D35](DECISIONS.md)). Neem deze versie niet in gebruik in een app, maar v1.12.1: bij elke vensterwissel gaan het open scherm en ongeslagen invoer verloren.
- v1.12.1 herstelt dat ([D36](DECISIONS.md)), op branch `fix/scherm-blijft-bij-vensterwissel` ([PR #95](https://github.com/Gertjun/PWA-Core/pull/95)). De [eerste beoordeling](https://github.com/Gertjun/PWA-Core/pull/95#issuecomment-8071239441) gaf NO-GO: na een synchronisatie ging invoer toch verloren. Dat is hersteld. De [herbeoordeling](https://github.com/Gertjun/PWA-Core/pull/95#issuecomment-8074419266) gaf opnieuw NO-GO: in Films ging tekst verloren als alleen de volgorde van de gegevens veranderde. Dat is in herstelronde 2 opgelost in Films; de Core-code is gelijk gebleven. Tests: 264/264 Node, 28 controlesommen, oude versies en zes browserproeven (`focus.mjs`: 56 geslaagd). De [herbeoordeling daarvan](https://github.com/Gertjun/PWA-Core/pull/95#issuecomment-8076272803) gaf GO, samen met Films `b526b1c`; Geert gaf akkoord voor merge en uitgave ([D37](DECISIONS.md)). Nog geen app gebruikt deze versie. Daarna volgt, met apart akkoord, [Films](https://github.com/Gertjun/Films-Series-Backlog/pull/2).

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
