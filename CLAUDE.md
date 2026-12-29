# CLAUDE.md – PWA-Core werkafspraken

Deze repository beheert uitsluitend generieke, gedeelde PWA-kernbestanden. De actuele projectafspraken en besluiten in deze repository zijn leidend.

## Begin van iedere sessie
1. Controleer de actuele `main`, branches, openstaande PR's, commits en CI-runs.
2. Lees dit bestand, het blok "Stand" in `README.md`, `ROADMAP.md`, `DECISIONS.md`, de recente `CHANGELOG.md` en relevante documenten onder `docs/`.
3. Controleer welke PWA's de gewijzigde modules gebruiken en of de wijziging hun publieke contract raakt.
4. Behandel de gepubliceerde PWA-Core `v1.0.0` als de eerste stabiele distributiebasis; gebruik `PWA-Template 1.5.0` uitsluitend als historische bronbasis voor de oorspronkelijke extractie.
5. Benader nooit app-datarepositories, kluisbestanden, persoonlijke tokens of productiegegevens.

## Tijdens het werk
- Communiceer in het Nederlands en leg technische keuzes kort en feitelijk uit.
- Werk uitsluitend via feature-/fix-branches en PR's. Push nooit rechtstreeks naar `main`.
- Open PR's en bereid wijzigingen zelfstandig voor, maar merge nooit zonder expliciet akkoord van de gebruiker voor die specifieke merge. Dit geldt ook wanneer diff, backwards compatibility, relevante tests en CI volledig groen zijn.
- Productie-apps en repository-instellingen vallen buiten deze mergebevoegdheid: wijzig die niet zonder de daarvoor vereiste expliciete toestemming.
- Houd backwards compatibility aan. Een wijziging aan een publiek contract die bestaande apps breekt, vereist een MAJOR-versie en migratieplan.
- Geen runtime-CDN, remote ES-module imports, npm-package of verplichte build-stap in de PWA-runtime.
- Apps nemen core-bestanden lokaal op dezelfde paden op en pinnen zowel een SemVer-versie als een volledige commit-SHA.
- Wijzig geen app-repository in dezelfde PR als PWA-Core. Elke pilotapp krijgt een afzonderlijke distributie-PR.
- Een distributie-update mag uitsluitend allowlisted bestanden kopiëren. Controleer manifest, SHA-256, precache en app-specifieke bestanden vóór een PR wordt geopend.
- Gebruik geen persoonlijke PAT. Automatisering in de ontvangende app gebruikt alleen minimaal benodigde GitHub Actions-permissies.
- Pin externe GitHub Actions op vaste commit-SHA's voordat distributie in productie wordt gebruikt.
- Tests met synthetische gegevens zijn toegestaan. Deel geen echte kluisdata of geheimen in tests, logs of PR's.
- Een groene CI bewijst niet dat browser-, offline-, passkey- of multi-devicegedrag werkt. Benoem niet-uitgevoerde praktijktests expliciet.
- Volg SemVer: MAJOR voor incompatibele contractwijzigingen, MINOR voor backwards-compatible functionaliteit, PATCH voor backwards-compatible fixes.
- Wijzig gepubliceerde release-tags nooit achteraf. Behandel release-assets en gepubliceerde GitHub Releases eveneens als distributie-artefacten: wijzig of verwijder ze niet zonder voorafgaande expliciete toestemming en een afzonderlijke risicoanalyse.
- Gebruik voor toekomstige stabiele GitHub Releases immutable-releasebescherming zodra de repository-instelling is gecontroleerd en ingeschakeld; verwar deze bescherming niet met de afzonderlijke `v*`-tag-ruleset. Bestaande releases worden niet stilzwijgend aangepast.

## Overdracht
Push na elk afgerond onderdeel en houd het blok "Overdracht" in de PR bij volgens [HANDOVER.md](docs/governance/HANDOVER.md). Lees vóór elke push de nieuwste reacties op de PR; stop bij een overnamemelding.

## Einde van iedere sessie
1. Controleer diff, branch, PR, laatste commit en bijbehorende CI-run.
2. Overschrijf het blok "Stand" in `README.md` met datum, stand en tests, en werk `docs/APP-ACCEPTANCE-MATRIX.md` bij als de stand per app verandert. Zet open punten met een nummer in `ROADMAP.md` en haal afgeronde punten weg. Geen sessielog: de geschiedenis staat in `CHANGELOG.md`, de PR's en Git.
3. Voeg relevante nieuwe besluiten toe aan `DECISIONS.md`; herschrijf historische besluiten niet.
4. Werk `CHANGELOG.md` bij voor wijzigingen aan core-code of distributiecontracten.
5. Werk de PR-beschrijving bij met scope, testresultaten, risico's en resterende handmatige controles.
6. Rapporteer de PR-link, mergebeslissing en onderbouwing. Vraag expliciet akkoord voordat je mergeert; groene CI of een geslaagde review vervangt dat akkoord niet.

## Scopegrenzen
PWA-Core bevat alleen generieke modules en basis-CSS. App-schermen, configuratie, datamodellen, `app.js`, `config.js`, `index.html`, manifest, iconen en de volledige service worker blijven eigendom van iedere app. De service worker krijgt per app een eigen precache-update via de afzonderlijke distributie-PR.

## Centrale governancenorm — 9 december 2026

De opdrachtgever heeft de definitieve centrale governancenorm aangewezen op [exacte normreferentie 6deafef6ffb1c30d7128018c91231f1fd9d675b1](https://github.com/Gertjun/PWA-Core/tree/6deafef6ffb1c30d7128018c91231f1fd9d675b1/docs/governance), tree e088a617d583dc9827bd6c9fabbfe6715a0f07a3. Zie [normaanwijzing en actuele status](docs/governance-program/PROGRAMMA-STATUS.md#definitieve-normaanwijzing--9-december-2026), [normindex](docs/governance/INDEX.md), [workflow](docs/governance/WORKFLOW.md), [uitzonderingen](docs/governance/EXCEPTIONS.md) en [actueel ontwikkelregister](docs/governance/DEVELOPMENT-REGISTER.md). De lokale kopie van de aangewezen inhoud is een integratiekandidaat; de immutable normreferentie blijft leidend. Bestaande technische contracten, officiële Core-releases, lokale uitzonderingen en strengere eisen blijven gelden. Geen runtimewijziging, merge, release, publicatie of installatie door deze documentatievoorbereiding.
