# Fase 9 – integrale eindvalidatie: voorbereidende momentopname

3 december 2026. **Geen fase-8- of fase-9-acceptatie.** Alleen onafhankelijk voorbereidend werk, geen uitrol of fysieke pilot. [Geaccepteerd plan](https://github.com/Gertjun/PWA-Core/tree/8a976bc492ba54e4d3dc6f15b25905e35d8711b1/docs/improvement-program), 127 pakketten, ongewijzigde gewichten. Gebruik onderstaande referenties uitsluitend voor hun exacte scope, herverifieer alle eindcommits na pilot en nieuwe pins.

## Repository- en branchinventarisatie (WP9.9 voorlopig)

| Repo | Actuele main | Werkbranch / PR | Kandidaat bij deze momentopname |
|---|---|---|---|
| PWA-Core | 3cddf39ff1e145e9b6134449ab55f199d6a1c259 | docs/pwa-improvement-program #71; docs/pwa-improvement-voortgang #74 | plan 8a976bc492ba54e4d3dc6f15b25905e35d8711b1; register vóór deze commit 472536fdb7f5010a2f9fab4ddcd2d34d602864fc |
| PWA-Template | 4ff0a30b7b7e5d8cb52440a5a7d38113a850dfb6 | feature/pwa-improvement-phase-3 #6 | 0dd78d9784ff2bf9de9ba972c8e75b12f9389196 |
| vaste-lasten | 6f4c0b229162afa47cad2f72167301d5edf96b5f | feature/pwa-improvement-phase-4-pilot #50 | 55b8d570944913f6f995f0b6080d081e15aeff8b (nieuwe cache-isolatiecorrectie, eerdere bewijs-HEAD 91f2559f12f27ca8fd735c6b7c7a74d1f9f87811) |
| Energieverbruik | e53c26b3b31afe9b8839636f88f6f8a61bd70283 | feature/pwa-improvement-phase-5 #24 | 918fe5175899bc9f9acc937c352683da2a2a2af8 |
| Games-Backlog | 1d8e762d90b915dd5a796addc50ea45abe3e4c1a | claude/pwa-improvement-phase-6 #18 | 9faaa20b58cb831c24b5c406210194f776bf2947 |
| MW4-CAMO | fbab35daeadf8e36c0598dba38a0a60e8c232f2b | claude/pwa-improvement-phase-7 #30 | 5d3840357cb5f4596d367cecb40da9ee59e77ad9 |
| Cryptotracker | 8330f9ae8fcde862423e1caff89aff849b1a43eb | feature/pwa-improvement-phase-8 #105 | d55d64065932d87293f72d9e41b2c0f23478c692 |

GitHub branches en open PR's rechtstreeks gelezen. 15 branches, 7 main en 8 programma-/documentatiebranches; 8 open programma-PR's, geen overige open PR's. Alle main-SHA's gelijk aan eerdere momentopname. App-PR's gericht op ongewijzigde eigen main. #74 is gericht op #71, niet op Core-main. Alle PR's concept behalve Crypto #105 (ready voor volledige CI, geen acceptatie). Core, Vaste Lasten, Energieverbruik, Games, MW4, Crypto main beschermd; Template main volgens API niet beschermd. Geen wijziging instellingen; Template-beveiliging beoordelen als afzonderlijk besluit, niet automatisch aanpassen. Geen opruiming zolang referenties/acceptaties nodig zijn. Correctie: eerdere registervermelding Energieverbruik-HEAD was 38 tekens; juiste volledige SHA hierboven geverifieerd met PR REST, branches en Actions #100. Geen wijziging in testuitkomst.

## Voorlopige pin en distributie-inventarisatie (WP9.1/4)

Core 1.6.0 op 3cddf39ff1e145e9b6134449ab55f199d6a1c259. Lockfile rechtstreeks gelezen bij alle zes kandidaten:
| App | Pin | App/cacheversie | Opslagidentiteit |
|---|---|---|---|
| Template | 1.6.0 | 1.6.1 | mijn-app / workspaces/mijn-app/pwa-core-v1/vault.json |
| Vaste Lasten | 1.6.0 | 3.10.2-core-v1.6.0 (cache) | bestaande workspace- en persoonsdomeinen; afzonderlijke validator/herstelcontrole open |
| Energieverbruik | 1.4.0 | 1.46.0 | energieverbruik / energieverbruik/vault.json |
| Games Backlog | 1.4.0 | 1.35.0 | games-backlog / games-backlog/vault.json |
| MW4-CAMO | 1.4.0 | 1.35.0 | mw4-camo / mw4-camo/vault.json |
| Cryptotracker | 1.5.0 | 5.7.0-core1.5.0 (cache) | cpt / crypto-portfolio.pwa-core-v1.json |

1.6.0 commit 3cddf39ff1e145e9b6134449ab55f199d6a1c259, 1.5.0 25706c975e82766f9e91d6627a750aca8a125cde, 1.4.0 208062143441b96c2587dfef311ea0843618b87c; alle lockversies komen overeen per groep. Geen nieuwe Core-distributie. Definitieve bytes/manifest/tag en cacheversie na releasebesluit opnieuw controleren, geen eindmatrix-PASS.

## WP9.2 beveiliging: voorlopige CSP/cache-audit

| App | script-src | style-src | Cache-isolatie |
|---|---|---|---|
| Template | self | self | scope-prefix, eigen oude caches |
| Vaste Lasten | self + cdnjs (SRI aanwezig) | self + inline + Google Fonts | **bevinding**: alle andere origin-caches verwijderd en origin-brede match |
| Energieverbruik | self | self | scope-prefix |
| Games Backlog | self | self | scope-prefix |
| MW4-CAMO | self | self | scope-prefix |
| Cryptotracker | self | self + inline | eigen crypto-portfolio-prefix |

Alle zes hebben object-src none, base-uri self, expliciete connect-src. Externe domeinen app-specifiek, geen brede wijziging zonder functionaliteitsbewijs. Vaste Lasten W47 en Crypto W52 blijven afzonderlijke afwegingen. Nog geen volledige audit van logs, dependencies, updatepaden en alle T4-scenario's.

**R06/WP9.2 bevinding:** bron sw.js op huidige Vaste Lasten main én eerdere pilot-HEAD verwijdert bij activatie elk cacheobject behalve eigen huidige naam (CacheStorage is origin-breed); gebruikt ook globale caches.match. Risico: offline shell van andere apps verdwijnt, of verkeerd cacheantwoord. Geen vastgestelde schade op gebruikersapparaat. Correctie uitsluitend op bestaande pilotbranch #50: HEAD 55b8d570944913f6f995f0b6080d081e15aeff8b, tree f5b51bbdb5514c98f75e91a78c1b7e73b9007fc9. Alleen aantoonbaar oude eigen releasecache-namen verwijderen, uitsluitend eigen cache raadplegen, zustermap en onverwachte externe origin buiten SW, GitHub en version.json niet gecachet; geldige shell niet door foutpagina of andere HTML-route overschrijven. Cache-schrijffout blokkeert geen geldig netwerkantwoord. Vijf Node-handlerproeven en echte Chromium-origin/activering/offlineproef met synthetische vreemde cache toegevoegd. [CI #908](https://github.com/Gertjun/vaste-lasten/actions/runs/47098227490) afgerond en onafhankelijk groen: 168/168 Node en 1.097 browsercontroles OK, 0 onverwachte mislukte tests, 3 bekende legacyproblemen W44/W45; alle tien nieuwe isolatiecontroles groen. Geen wijziging aan data/kluis/credentials/schema/Core-pin of appversie, geen merge/publicatie. Huidige main blijft risico houden tot afzonderlijk goedgekeurde release. Voor fysieke update vanaf oude SW: verifieer cache-isolatie in testprofiel zonder productiegegevens.

## T0–T6 en resterende werkpakketten (voorbereiding)

| Pakket | Vervolg / blokkade |
|---|---|
| 9.1 | Definitieve architectuurvergelijking na pilotadoptie; onderscheid generiek Core-contract en domeincode. |
| 9.2 | Valideer Vaste Lasten #908 en controleer overige SW-read/write grenzen, CSP/SRI/dependencies/logs. |
| 9.3 | Synthetische oude/nieuwe back-up, tombstone, verkeerde workspace/rol en afwijzing voor opslag; behoud bestaande rollback. |
| 9.4 | Definitieve pin/schema/cross-versionmatrix, oude client fail-closed, update van vorige cache en exact manifest. |
| 9.5 | T0–T4 per exacte finale head; CI werkelijk uitgevoerde stappen, bekende uitzonderingen, geen groen uit oudere runs. |
| 9.6 | Fysieke T5 door opdrachtgever: iPhone/iPad Safari én PWA, Windows Chrome én Edge, passkey/fallback, offline, update, sync waar relevant. |
| 9.7 | Vergelijkende prestatie-evidence: Games/MW4 app-level winst en resterende >10%-signalen; Energie andere runner; Crypto #1212 loopt; finale pin, cold/warm, geheugendruk waar zinvol. |
| 9.8 | Reconcileer lokale README/ROADMAP/DECISIONS/CHANGELOG en claude-kopieën bij relevante wijzigingen, behoud historische bewijsdata. |
| 9.9 | Branchinventarisatie hierboven; finale status opnieuw controleren, geen branchverwijdering zonder akkoord. |
| 9.10 | Alle formele fasebesluiten, open risico's en afzonderlijke merge/release-toestemming. T6 uitsluitend na akkoord. |

Niet tellen als afgeronde WP9-pakketten; momentopname is geen eindvalidatie. Fase 8 #1212 volledige bestaande suite als stap geslaagd, prestatiemeting nog actief op d55d64065932d87293f72d9e41b2c0f23478c692; resultaten pas na volledige run/logcontrole. Gewogen technische stand 95/127 = 77,75%; formeel 35%. 

## Aanvullend bewijs CI #908

CI #908 op exacte HEAD 55b8d570944913f6f995f0b6080d081e15aeff8b, tree f5b51bbdb5514c98f75e91a78c1b7e73b9007fc9: [run](https://github.com/Gertjun/vaste-lasten/actions/runs/47098227490) onafhankelijk groen; 168/168 Node, 0 fail/skip, pin/precache en syntax groen; 1097 browsercontroles OK, 0 onverwacht mislukte tests, 3 bekende afwijkingen W44/W45 (tabbladen/bundelen/bijwerken legacy). Vijf Node-cache-isolatieproeven en vijf echte Chromium-controles groen. Oude en vreemde caches, eigen lookup, scope, netwerk-/cachefout en echte offline navigatie afgedekt binnen scope. Huidige main blijft risico houden tot afzonderlijk goedgekeurde release. WP9.2 deelbewijs, geen volledige beveiligingseindacceptatie; fysieke updateproef en overige audits blijven open. Geen pakket extra geteld. Geen merge of publicatie.
