# WP9.3/9.4 – herstel- en compatibiliteitsmatrix

Peildatum 3 december 2026. Broninventarisatie op de actuele technische kandidaten en hun vastgelegde CI-resultaten, geen nieuwe uitvoerings-PASS. Alle proeven uitsluitend met synthetische gegevens, afzonderlijke namespaces, gemockte remote repository, geen echte SyncData of productiecredentials. Fase 4 pilot eerst; eindpins pas na akkoord. 

## Identiteitscontract

| App | Schema | Lokale prefix / remote pad (bestaande default) | Huidige Core |
|---|---:|---|---|
| Template | 1 | mijn-app / workspaces/mijn-app/pwa-core-v1/vault.json | 1.6.0 |
| Vaste Lasten | 4 | vaste-lasten-shared, vaste-lasten-personal-p1, vaste-lasten-personal-p2 / pwa-core-v1/samen.json, eigen-p1.json, eigen-p2.json | 1.6.0 |
| Energieverbruik | 5 | energieverbruik / energieverbruik/vault.json | 1.4.0 |
| Games Backlog | 9 | games-backlog / games-backlog/vault.json | 1.4.0 |
| MW4-CAMO | 4 | mw4-camo / mw4-camo/vault.json | 1.4.0 |
| Cryptotracker | 1 (Core sync-schema; eigen backup v1/v2 apart) | cpt / crypto-portfolio.pwa-core-v1.json | 1.5.0 |

Vaste Lasten benoemde workspace: lokale prefix vaste-lasten-${workspaceId}-<domein>; paden workspaces/${workspaceId}/pwa-core-v1/{samen,eigen-p1,eigen-p2}.json; apparaatinstellingen per workspace en persoon. Default namespace niet migreren naar benoemde workspace. Bron: js/multi-vault-adapter.js en js/vastelasten-core.js. Template js/items.js; Energie js/energie/model.js; Games/MW4 js/app.js; Crypto js/core/runtime.js en js/config.js. Geen schema-upgrade of wijziging opslagidentiteit geautoriseerd door deze inventarisatie.

## Generieke herstelpoorten

| ID | Scenario | Vereist bewijs |
|---|---|---|
| H01 | Bestaande versleutelde kluis openen op kandidaat, juiste en verkeerde wachtwoorden | Gelijke gegevens en DEK bij geldig wachtwoord, verkeerde afwijzing vóór wijziging envelope/revisie/remote |
| H02 | Verkeerde app/workspace/persoon en ongeldige payload, ook met geldig wachtwoord | Geen onbedoelde adoptie of remote PUT; domein- en validatorgrenzen expliciet; geen claim dat een generieke envelope op zichzelf app-identiteit garandeert |
| H03 | Oudere geldige back-up herstellen, met andere DEK waar relevant | Gecontroleerde preview/akkoord, exacte beoogde data, metadata/tombstones behouden volgens appcontract, duurzame lokale flush vóór succes |
| H04 | Verouderde offline client, tombstone, legitieme nieuwere heraanmaak | Geen resurrectie door oudere of gelijke mutatie; vaste-ID heraanmaak uitsluitend volgens appcontract |
| H05 | Toekomstige schema/envelope, beschadigde ciphertext, validatorfout | Fail-closed zonder mutatie of PUT; oorspronkelijke versleutelde herstelkopie toegankelijk volgens geautoriseerde route |
| H06 | Netwerk-/lokale schrijffout, race na preview, lock tijdens import/herstel | Geen vals succes; dirty/revisie/SHA behouden; expliciet retry; gesloten kluis heropent niet |
| H07 | Oude en nieuwe client na update/cachewisseling | Oude ondersteunde payload opent, toekomstige payload stopt veilig; offline data en passkey/wachtwoordterugval behouden |
| H08 | Twee clients convergeren na herstel en opnieuw syncen | Gelijke beoogde data en ledger, alleen juiste remote paden, geen onverwachte wijziging andere kluis |

Voor elke afwijzing snapshot vóór/na van envelopebytes, lokale revision/dirty/forceSync, remote SHA en PUT-teller, actieve workspace/domein. Bij geldige restore dezelfde app-invariant plus volledige heropening en tweede sync. Gegevensmutatietijd en administratieve revisie niet verwisselen. Geen losstaande test die alleen een melding controleert als bewijs van opslagintegriteit.

## Bestaand brondekking en vervolgscope

| App | Exacte bestaande testbronnen | Nog gericht verifiëren op finale kandidaat |
|---|---|---|
| Core | tests/payload-validation.test.js: EA-06 create/setData/import/remote/recovery; CEA-01/03/08/09 stale plan, lock, concurrent edit; vault-contract.test.js, sync-contract.test.js, multi-vault.test.js | Hergebruik generieke contracten; H01–H08 op definitieve appadapter; geen vervanging van domeinvalidatie |
| Template | tests/items.test.js, deletions.test.js, demo-browser.mjs; officiële 1.6.0 | Demo-H01–H08 voor eigen schema en validatoropt-in, oude kluis en remote afwijzing in echte adapterroute |
| Vaste Lasten | tests/backup-restore.test.mjs (flush, locked, legacy, maandafsluitingen/scenario); multi-vault-adapter.test.mjs (exact domein/workspace, DEK, remote ontbreekt, concurrent create); deletion-acceptance.test.mjs; CR06 | Eerst fysieke pilot: twee workspaces, twee personen, verkeerde domeincode, QR tweede import faalt, oude standaardkluis, herstel en gelijktijdige sync; cachecorrectie #908 opnieuw bij finale release |
| Energieverbruik | tests/fixed-id-deletion-contract.test.js (undo→reimport→sync); vault-/sync-contract | H01–H08 na 1.6.0, behoud schema5, meter-/weer-ID, bronprioriteit, hiaten en importundo; oude backup en ongeldige payload vóór opslag |
| Games Backlog | tests/deletion-revival.test.js (nieuwere heraanmaak, gelijk/oud/ontbrekend geweigerd), vault-/sync-contract | H01–H08 na 1.6.0, schema9, edities, metadata en voorkeuren; WP6.10 historieontwerp geen automatische invoering |
| MW4-CAMO | tests/vault.test.js (legacy Core1.0 envelope, andere DEK, verkeerd wachtwoord, forceSync); sync.test.js (toekomstig schema/409) en app-data/progression/deletions | H01–H08 na 1.6.0, 639 bekende keys, vrijspeelregels, doneAt, loadouts en tombstones; oude backup zonder nieuwe tijdhistorie |
| Cryptotracker | tests/specs/core-restore.spec.mjs (andere DEK en veranderde remote SHA), core-deletion-revival.spec.mjs, payload-guard.spec.mjs (EA06 ongeldige write, recovery), sync-mutation-status.spec.mjs, payload-validation.test.mjs | H01–H08 na pilot, behoud kas, FIFO, alle v1/v2 backupvormen, adminUpdated, ontbrekende koersen, geen nieuw schema; byte- en rekenbewijs opnieuw |

Referenties en actuele CI: Core 3cddf39ff1e145e9b6134449ab55f199d6a1c259 #454; Template 0dd78d9784ff2bf9de9ba972c8e75b12f9389196 CI 46951204479; Vaste Lasten 55b8d570944913f6f995f0b6080d081e15aeff8b #908; Energie 918fe5175899bc9f9acc937c352683da2a2a2af8 #100; Games 9faaa20b58cb831c24b5c406210194f776bf2947 #59; MW4 5d3840357cb5f4596d367cecb40da9ee59e77ad9 #125; Crypto 5f306fa3db1f5ae850bf6f120a76b241b872b37e #1214. Deze zijn bestaande testbundels, geen H01–H08 eindacceptatie. Expliciete onbekende gevallen blijven open; finale matrix per app met exact head, case-ID, testlocatie, run en status. 

## Prestatiebewijs Cryptotracker

CI #1214 exact 5f306fa3db1f5ae850bf6f120a76b241b872b37e, tree bc494ec815489cfb721d582a7354e5dccdc005c0: [Tests](https://github.com/Gertjun/Cryptotracker/actions/runs/47102494099) 96/96 Node, 354 browser geslaagd, 44 bestaande profielafhankelijke skips, 4/4 geïsoleerde benchmarks, nul failures; [Core #1062](https://github.com/Gertjun/Cryptotracker/actions/runs/47102494062) pin/precache groen, job 144239571784. Veertig samples (5 per variant/dataset/profiel), 40/600 transacties, 4/8 munten, financiële outputdigest a4991f81367b08aeaac442153ddc932753d8d9d0ad142cb993ded0eca836aee0 / ae2252fa10ed7e2d110db02f3da72a5003a98affea6a39544726c626ff8588c4 exact gelijk, transactiedigest gelijk, 705/1249 punten. Bij 600 records: telefoon start 449,93→445,68ms, lijst 96→95, filter 52→52, serie 19→19, zoom 52,57→53,77; laptop start 473,92→478,91, lijst 113→111, filter 58→58, serie 19→19, zoom 57,91→58,52. Geen >10%-signaal groot. Alle vier scenario's 35 startuprequests, 1 actieaanvraag, externe gemockte aanvragen beide 1/1; geen extra requests. Klein telefoon filter 4→5ms (range 4–5/4–5), laptop 5→6ms (5–6/5–6), #1213 laptop 3→4ms. Herhaald klein signaal met 1ms resolutie, geen bewezen oorzaak; niet automatisch als meetruis afdoen. Review bij finale pin met herhaalde filterinteracties binnen elk sample en dezelfde data, hogere effectieve meetprecisie, DOM/output gelijk; behoud oorspronkelijke >10%-grens, geen stilzwijgende acceptatie. Volledige versleutelde/native startup en relevante heap nog open. WP8.8 bewijs verzameld, beslissing open. WP8.1/2/6/8/9 blijven open, 4/9 technisch. Fase 9 voorbereiding onafhankelijk.

## Volgende poort

Technische onafhankelijke voorbereiding is vergevorderd, maar geen pilotafhankelijke uitvoering zonder fysiek bewijs. Eerst de resterende beoordelingspunten (prestatie Games/MW4/Crypto, WP6.10 ontwerp) en fysieke fase-3/4-pilots organiseren. Bestaande veiligheids-/acceptatiepoorten blijven. Geen nieuwe Core-distributie, merge, release, of productiegegevens. Telling 95/127, 77,75% technisch; 35% formeel.

## Definitieve technische pin- en schema-matrix

Alle zes apps zijn op Core 1.6.0, immutable release 3cddf39ff1e145e9b6134449ab55f199d6a1c259; 126/126 gedeelde blobs, ZIP 22/22 inclusief manifest, lock identiek. Oude app-pins: Template/VL/Energie/Games/MW4 1.4.0, Crypto 1.5.0. 
| App | Oud → kandidaat | Schema oud → nieuw | Cross-version |
|---|---|---|---|
| Template | 1.6.0 → 1.6.1 | 1→1 | beide clients convergeren; toekomstig schema stopt |
| Vaste Lasten | 3.10.1 → 3.10.2 | 2→2/3/4 per domein | schema2 samenvoegen, oude client stopt bij schema3/4 zonder PUT, niet opgewaardeerd domein blijft bruikbaar |
| Energie | 1.46.0 → 1.47.0 | 5→5 | beide clients convergeren, toekomstig schema stopt |
| Games | 1.35.0 → 1.36.0 | 9→9 | beide clients convergeren, toekomstig schema stopt; WP6.10 uitgesteld |
| MW4 | 1.35.0 → 1.36.0 | 4→4 | beide clients convergeren, toekomstig schema stopt |
| Crypto | 5.7.0 → 5.8.0 | 1→1 | beide adapters convergeren na kasherstel/deletion; schema2 geweigerd |

Zie [finale H-bewijsmatrix](WP9-HERSTELBEWIJS-ACTUEEL.md) en [CI #3](https://github.com/Gertjun/PWA-Core/actions/runs/47211374216). Alle zes browserupgrades groen op gevalideerde broncommits; doc-only opvolgers veranderen geen runtime. WP9.3/4 technisch afgerond binnen synthetische scope; fysieke T5 uitgesteld, T6 na expliciete publicatie. Geen echte data of universele compatibiliteitsclaim.
