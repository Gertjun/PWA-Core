# Roadmap – PWA-Core

> **Dit bestand (toekomst):** alles wat nog moet of kan gebeuren: releases, acceptatie, audit-nazorg en open vragen. Het is de enige takenlijst.
> **Niet hier:** wat al is uitgebracht → [`CHANGELOG.md`](CHANGELOG.md); waarom → [`DECISIONS.md`](DECISIONS.md); de stand van nu → [`README.md`](README.md) en per app [`docs/APP-ACCEPTANCE-MATRIX.md`](docs/APP-ACCEPTANCE-MATRIX.md).

Bijgewerkt op 11 december 2026 · v1.11.0 gepubliceerd, v1.12.0 D33 ontwikkelkandidaat

Elk punt houdt zijn nummer. Is een punt afgerond, dan haal je het hier weg (bij een release komt het in de changelog). Volgende vrije nummer: #21. Merge, release, tag en wijzigingen aan apps of repository-instellingen blijven afhankelijk van afzonderlijk expliciet akkoord (zie `CLAUDE.md`).

## Release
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
- #20 **D33 / PT-D15** — [ontwikkeldossier](docs/INDEXEDDB-VAULT-STORAGE.md), [PR #83](https://github.com/Gertjun/PWA-Core/pull/83), [HARM #90](https://github.com/Gertjun/PWA-Core/issues/90). M3f.10, M4, H1.1/4/5/6 groen binnen bewijsgrenzen. M-H1d.7f.1–9 en G1.1–4 begrensd synthetisch groen, [§70 checkpoint](docs/H1-GROUP-CONTRACT.md#70-g1-bundled-writer-checkpoint--bounded-evidence-g2-scope-and-remaining-gaps): [G2.1 initiële prepared-opname](docs/H1-GROUP-CONTRACT.md#71-g21--initial-only-prepared-source-admission) technisch groen. [G2.2 leesbewijs](docs/H1-GROUP-CONTRACT.md#72-g22--original-completed-source-allocations) voor opeenvolgende bronafsluitingen en gezamenlijk archief. [G2.3](docs/H1-GROUP-CONTRACT.md#73-g23--prepared-admission-across-a-frontier-without-an-abandon) begrensde synthetische vervolgopname. [G3.1](docs/H1-GROUP-CONTRACT.md#74-g31--archive-aware-source-staging-and-acknowledgement) synthetisch klaarzetten en bevestigen met archiefbehoud. [G3.2–G3.3](docs/H1-GROUP-CONTRACT.md#75-g32g33--archive-aware-committing-and-physical-promotion) synthetische overgang en fysieke verwerking met archiefbehoud. [G3.4–G3.5](docs/H1-GROUP-CONTRACT.md#76-g34g35--archive-aware-commit-acknowledgement-and-finalization) synthetische commitbevestiging en afsluitbewijs met archiefbehoud. G3.6 retirement met archiefbehoud synthetisch technisch groen (§77; CI 48786240693, 712/712). G4.1 dedicated native fixtures voorbereid (§78), G4.2 tien native H1-scenario's / 532 controles PASS (CI 48789889768). G4.3 CI 48792334279 FAIL door negatieve testfixture; G4.3-A 14/14 native scenario's / 588 controles PASS (CI 48796336827). G4.4-A 22/22 native scenario's / 956 controles PASS (CI 48802359426). G4.5 27/27 native scenario's / 1614 controles PASS (CI 48804543262). G4.6-MIX optie B voorwaardelijk akkoord; onafhankelijke NO-GO R02/R04/R05, correctie §85 ter herbeoordeling; daadwerkelijke gemengde cyclus NOT RUN. Exact CI 48807020556 baseline groen (712/27/1614). Open: G4 native/integratiebewijs en G5. H1-R01 mitigatie, M-H1a/b/c/e, resterend d en G-H1 integrale security-/schema-/runtimepoorten open; H1-AC 0 PASS/1 FAIL/7 NOT RUN. Alle acht apps, geen deelvrijgave, lokale ombouw en M5/fysieke/capaciteits-/releasepoorten open. Geheugenoptimalisatie uitgesteld, #89/#84 afzonderlijk.
