# Roadmap – PWA-Core

> **Dit bestand (toekomst):** alles wat nog moet of kan gebeuren: releases, acceptatie, audit-nazorg en open vragen. Het is de enige takenlijst.
> **Niet hier:** wat al is uitgebracht → [`CHANGELOG.md`](CHANGELOG.md); waarom → [`DECISIONS.md`](DECISIONS.md); de stand van nu → [`README.md`](README.md) en per app [`docs/APP-ACCEPTANCE-MATRIX.md`](docs/APP-ACCEPTANCE-MATRIX.md).

Bijgewerkt op 28 december 2026 · v1.12.3 goedgekeurd voor uitgave

Elk punt houdt zijn nummer. Is een punt afgerond, dan haal je het hier weg (bij een release komt het in de changelog). Volgende vrije nummer: #43. Merge, release, tag en wijzigingen aan apps of repository-instellingen blijven afhankelijk van afzonderlijk expliciet akkoord (zie `CLAUDE.md`).

## Release
- #38 **Reparatie van de wachtwoordfout naar de apps** — Zit in v1.12.3 ([D45](DECISIONS.md)), v1.6.1 en v1.8.1 ([D46](DECISIONS.md)). De zes apps op v1.6 en v1.8 zijn bijgewerkt en gepubliceerd. Template, Films en Project Tracker volgen nog, elk met een eigen PR en apart akkoord (zie het [ontwikkelregister](docs/governance/DEVELOPMENT-REGISTER.md)). Tot een app is bijgewerkt: wijzig het wachtwoord alleen als alles is opgeslagen en gesynchroniseerd, en herstel op dat moment geen back-up.
- #39 **Mislukte wachtwoordwijziging gaat later toch in** — Mislukt alleen het wegschrijven, dan krijgt de gebruiker een foutmelding. De volgende geslaagde opslag gebruikt toch het nieuwe wachtwoord, en het oude werkt dan niet meer. Gevonden in de beoordeling van [PR #107](https://github.com/Gertjun/PWA-Core/pull/107); bestond al. Reparatie vraagt apart akkoord.
- #40 **Opslaan tijdens het wissen zet de kluis terug** — Begint een opslag terwijl `reset()` nog wacht, dan staat de versleutelde kluis daarna weer op het apparaat. Zelfde bron; bestond al. Reparatie vraagt apart akkoord.
- #41 **Enige apparaat afmelden vóór de eerste synchronisatie** — Meldt een nieuw apparaat het enige geregistreerde apparaat af vóór zijn eigen eerste synchronisatie, dan raakt een nog niet vastgelegde verwijdering kwijt. Het verwijderde record komt bij het samenvoegen terug. Ernst: middel. Gevonden in de [veiligheidsbeoordeling van PR #104](https://claude.ai/artifact/Hyk8mcniCtpbGNFwrzYwfp); bestond al. Open en nog niet geautoriseerd.
- #42 **Extern bestand met andere wachtwoordgegevens** — Core neemt een synchronisatiebestand over dat geldige gegevens maar andere wachtwoordgegevens bevat. Daarna opent het eigen wachtwoord de lokale kluis niet meer. Vereist schrijftoegang tot het bestand of een beschadigd bestand. Ernst: middel. Zelfde bron; bestond al. Open en nog niet geautoriseerd.
- #36 **Snellere synchronisatie van grote kluizen (C-PERF)** — [Films issue 6](https://github.com/Gertjun/Films-Series-Backlog/issues/6). Verbetering 1 en 2 zitten in v1.12.3. Nog te doen: overname en meting in Films met apart akkoord. Het doel van 60 seconden vraagt ook verbetering 3, minder herhaalde controles ([ontwerp, PR #104](https://github.com/Gertjun/PWA-Core/pull/104)); de bouw is gestart met akkoord van Geert; merge en uitgave vragen apart akkoord.
- #35 **Automatische synchronisatie in IndexedDB** — v1.12.2 is uitgegeven en beoordeeld ([D40](DECISIONS.md)). Nog te doen: de open platformproeven en overname per app met apart akkoord. Houd de beperking bij [#96](https://github.com/Gertjun/PWA-Core/issues/96) zichtbaar. De eigen instellingenschermen van de schil wissen een geplande synchronisatie nog steeds. Volgens de eindbeoordeling gebeurt dat al bij openen en annuleren.
- #17 **Optionele herstelpreview (D30 / PT-D13)** — [contract](docs/RESTORE-PREVIEW.md); technisch geaccepteerd; TTL-grensproef en definitieve releasevalidatie, daarna afzonderlijk merge-/tag-/publicatieakkoord.
- #16 **Historiebehoudende herstelmodus (D29)** — [contract](docs/MERGE-RESTORE.md); technische kandidaat geaccepteerd; releasekandidaat eindvalideren, afzonderlijke toestemming voor merge en publicatie, vervolgens aparte Films-integratie.
- #3 **Release-immutability** — De GitHub Release-assets en immutability van v1.3.0 onafhankelijk controleren, en de repository-instelling voor immutable releases onderzoeken en inschakelen voor toekomstige releases. Bestaande releases niet stilzwijgend aanpassen.

## PWA Improvement Program

- #14 **Technische betrouwbaarheid en opvolging** — Zie [fase 1, WP1.1–WP1.12](docs/improvement-program/FASE-1.md) voor de kandidaat, fysieke releasecontroles en de aansluiting per app. [PR #71](https://github.com/Gertjun/PWA-Core/pull/71) bewaart de geaccepteerde nulmeting.

## Eén koppelflow in alle apps (D24/D25)
- #9 **MW4-CAMO, Energieverbruik, Games Backlog naar v1.4.0** — Per app een distributie-PR: allowlist kopiëren (incl. `pairing-ui.js` en `qrcode.js`), precache bijwerken, `defaultOwner`/`defaultRepo` in `config.js`. In MW4 `js/device-pairing-ui.js`, `js/device-pairing.js`, `js/vendor/qrcode.js` en de aanroep in `js/main.js` verwijderen. Hint-teksten op het startscherm gelijktrekken.
- #10 **Cryptotracker: koppelen via `pairing-ui.js`** — Koppelcode/QR-link ook op het eigen startscherm (`js/core/runtime.js`) accepteren, `openPairOutDialog()` gebruiken in plaats van de eigen dialoog in `app.js`, en het oude passkey-blok verwijderen. Context blijft `cpt`.
- #11 **Vaste Lasten: koppelen via `pairing-ui.js`** — De eigen QR-module (`js/device-pairing.js`, vendor-QR) vervangen door `pairing-ui.js`, met behoud van de eigen padvalidatie en meerdere kluizen; het huidige v3-contract draagt één sleutel over, dus per geautoriseerd domein sleuteloverdracht en gedeeltelijke foutafhandeling uitwerken; samen met #7.
- #12 **Acceptatie koppelen** — Eerst synthetische integrale browsertest met fictieve data en nagebootste GitHub API: v3 QR/tekst zonder PIN/wachtwoord, fragment opschonen, juiste kluis, foutieve sleutel, verlopen code, bestaande/beschadigde lokale kluis, offline/netwerk- en opslagfouten, lokale replay, legacy v2 en handmatige import. Daarna per app op iPhone en laptop: camera, Safari versus geïnstalleerde PWA, passkey bestaand/nieuw, wachtwoord-terugval, herinstallatie, offline en bestaande kluis. Geen echte tokens in tests of logs. 

## Audit-nazorg
- #13 **App-specifieke validatie aan de Core-opslaggrens (EA-06)** — [Issue #68](https://github.com/Gertjun/PWA-Core/issues/68). Optioneel backwards-compatible contract, vóór opslag, import, herstel en sync. Zie [ontwerp en acceptatie](docs/APP-PAYLOAD-VALIDATION.md). CEA-01 t/m CEA-10 geïmplementeerd; 190/190 Node-tests en synthetische browsertest groen op efed996 (run 46312454950). Open: definitieve review, publicatievoorwaarden en finale CI (21 checksums groen op 41d681b), afzonderlijk merge-/releaseakkoord, Cryptotracker-integratie en app-praktijkacceptatie. Cryptotracker PR #88 blijft een afzonderlijke acceptatiepoort.
- #2 **F08: legacy-opruiming op apparaten bevestigen** — De codefix is uitgevoerd; nog bevestigen dat oude gegevens op de apparaten zijn opgeruimd.
- #6 **Cryptotracker: aanvullende read-only audit afronden** — Legacy plaintext-opruiming blijft een expliciete gebruikershandeling na geverifieerde migratie.

## Acceptatie
- #4 **Offlineacceptatie per app** — De acceptatiefixture test geen service worker of offline cache; dit wordt per app getest (D12). Openstaande praktijktests per app staan in `docs/APP-ACCEPTANCE-MATRIX.md`.
- #7 **Vaste Lasten: schil uit Core** — Vaste Lasten gebruikt nog een eigen kopbalk, navigatie en eigen lettertypes (van Google Fonts, een externe bron). Volgens D23 overstappen op `css/base.css` als laag en `createNav()`, in een eigen PR in Vaste Lasten.
- #8 **Contrast actief nav-item in lichte thema's** — Met een blauwe accentkleur haalt de tekst van het actieve nav-item op de lichte achtergrond geen 4,5:1 (gezien in Cryptotracker, opgelost met `--accent-text`). Nagaan of Energieverbruik, Games Backlog en MW4 in het lichte thema ook te weinig contrast hebben en zo nodig een veilige standaard in `css/base.css`.
- #5 **Platformgegevens vastleggen** — Bij platformtests de exacte OS- en browserversies, apparaatmodellen en Windows-authenticatorbuild registreren (zie `docs/PLATFORM-ACCEPTANCE.md`).

## App-specifieke apparaatinstellingen en sessie-lifecycle
- #18 **D31 / Films D17** — [contract](docs/APP-DEVICE-SETTINGS.md); technische kandidaat 9619f4a86699f3028d752c6cc18651550d6dbead geaccepteerd. Definitieve releasekandidaat in PR #81, manifestvrijgavestatus en documentatie; eind-CI vereist. Merge, tag/publicatie en app-integratie uitsluitend na afzonderlijke autorisatie. PR #80 alleen bewijs, niet mergen. Fysieke platformacceptatie en app-integratie open.

## Revisiegebonden appmutaties
- #19 **D32 / PT-D14** — [contract](docs/REVISION-BOUND-UPDATES.md); technisch geaccepteerd op e297fdc95594d572e005e4bf913b085fd3b75386; definitieve releasekandidaat en eind-CI inclusief releasevalidator; aparte merge/tag/publicatieautorisatie vereist. Fysieke platform- en app-integratieproeven open.

## Grote kluisopslag
- #20 **D33 / D34, opslag voor één kluis** — [dossier](docs/INDEXEDDB-VAULT-STORAGE.md). Films is de eerste app, daarna Project Tracker. Gebouwd en getest in [PR #94](https://github.com/Gertjun/PWA-Core/pull/94): [D34](DECISIONS.md) punt 5a t/m 5d en de normale start. Punt 5e: [GO](https://github.com/Gertjun/PWA-Core/pull/94#issuecomment-8066917679). Punt 5f vervalt vóór uitgave ([D35](DECISIONS.md)). Nog te doen: ingebruikname in Films en daarna Project Tracker, elk met een eigen PR, een back-up vooraf en apart akkoord. H1 staat stil in [PR #83](https://github.com/Gertjun/PWA-Core/pull/83).
- #21 **Melding na onderbroken overzetting en nieuw wachtwoord** — Uit de [eindbeoordeling van PR #94](https://github.com/Gertjun/PWA-Core/pull/94#issuecomment-8064888977), niet-blokkerend punt 2. Is het overzetten onderbroken en wijzigt de gebruiker daarna het wachtwoord in een oud tabblad, dan noemt de app de actuele kluis "een andere kluis" en herstelt de oudere, met het oude wachtwoord. De nieuwste gegevens staan in de kopie die eerst bewaard moet worden. Geen verlies, wel verwarrend.
- #22 **Kluizen van vóór Core 1.6.0** — In dezelfde beoordeling genoemd als niet gecontroleerd. Nagaan of zulke kluizen nog voorkomen en, zo ja, het overzetten ervan testen.
- #23 **GitHub-bestemming wordt leeg na het bestandsvenster** — Uit de [herbeoordeling](https://github.com/Gertjun/PWA-Core/pull/94#issuecomment-8066917679). Opent de gebruiker op het beginscherm het bestandsvenster voor een back-up, dan zijn daarna eigenaar, repository, branch en pad in het dichtgeklapte GitHub-formulier leeg. "Status opnieuw controleren" zet ze terug. Oorzaak: `beginHold` wist ook de standaardwaarden.
- #24 **Melding bij een verkeerd bestand in een open kluis** — Uit dezelfde herbeoordeling. De app zegt "De handeling is niet bevestigd" in plaats van dat het geen geldig kluisbestand is. De kluis verandert niet.

### Uit de [beoordeling van PR #95](https://github.com/Gertjun/PWA-Core/pull/95#issuecomment-8071239441), niet-blokkerend
Alleen voor apps met `vaultStorageBackend: 'indexedDB'`.
- #26 **Veld dat bij `change` opslaat** — Start de automatische synchronisatie tijdens een typepauze, dan wordt de halve waarde opgeslagen, bouwt het scherm opnieuw op en gaan de volgende letters verloren. Oplossen vóórdat een app die zo opslaat overgaat op deze opslag. Films slaat invoer niet zo op. Voor Project Tracker is dit nog na te gaan.
- #27 **"Opnieuw tonen" tijdens een trage, asynchrone `ctx.update()`** — Die klik breekt de wijziging af. De app krijgt wel een fout. Zonder klik rondt de wijziging af.
- #28 **Gestapelde dialogen** — Ze komen terug in de volgorde van de pagina, niet in de volgorde van openen. Films gebruikt zelf geen dialogen.
- #29 **Gekozen bestand en echt nieuwe gegevens** — Komen er bij terugkeer echt nieuwe gegevens binnen, dan vervalt een gekozen bestand zonder melding.
- #30 **Leesactie die al liep** — `getDeviceSettings()` kan nog antwoorden, inclusief token, terwijl de app is afgedekt. In v1.12.0 werd dat geweigerd en het contract zegt "elke leesactie". Code of contract aanpassen.
- #31 **Opslaan met vertraging** — Slaat een app bijvoorbeeld 500 ms na het typen op, dan wordt dat geweigerd als de gebruiker intussen van venster wisselt. De tekst blijft staan. Volgens contract, maar app-bouwers moeten het weten: opnemen in de uitleg voor apps.

### Uit de [herbeoordeling van PR #95](https://github.com/Gertjun/PWA-Core/pull/95#issuecomment-8074419266), niet-blokkerend
Alleen voor apps met `vaultStorageBackend: 'indexedDB'`.
- #32 **`ctx.readSyncFile()` bouwt het scherm altijd opnieuw op** — Ook zonder nieuwe gegevens, zichtbaar en na een vensterwissel. Zo was het ook in v1.12.0. De contractregel over `render()` klopt hier dus niet. Oplossen vóórdat een app die deze functie gebruikt overgaat op deze opslag. Films gebruikt haar niet; voor Project Tracker is dit nog na te gaan.
- #33 **Wisselen tijdens het lokaal opslaan van een synchronisatie** — Wisselt de gebruiker precies op dat moment van venster, dan volgt "Opslag is niet bevestigd" en is getypte tekst weg. Gemeten met een proefkluis van 2 MB: 15 van 40 bewust krap getimede wissels. Na "Opslag opnieuw proberen" zijn alle opgeslagen gegevens er nog.
- #34 **Open importvoorbeeld verdwijnt bij afschermen** — Uit de [laatste herbeoordeling](https://github.com/Gertjun/PWA-Core/pull/95#issuecomment-8076272803). Bij elke vensterwissel en automatische synchronisatie wordt het signaal van `getExternalRequestSignal()` afgebroken, volgens contract. Films wist daarop een geopend JSON- of CSV-importvoorbeeld, met een melding; de gebruiker kiest het bestand dan opnieuw. Oplossen in Films; voor Project Tracker nagaan of een scherm iets aan dit signaal koppelt.
