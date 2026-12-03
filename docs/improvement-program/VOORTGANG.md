# Programmavoortgang – 3 december 2026

Dit register is een aanvulling op het geaccepteerde fase-0-masterplan, geen wijziging van die nulmeting. [PR #71](https://github.com/Gertjun/PWA-Core/pull/71) blijft op 8a976bc492ba54e4d3dc6f15b25905e35d8711b1. De tien fasegewichten en 127 werkpakket-ID's blijven ongewijzigd.

## Overdracht fase 5 naar fase 6

[Energieverbruik concept-PR #24](https://github.com/Gertjun/Energieverbruik/pull/24), branch feature/pwa-improvement-phase-5, HEAD 918fe5175899bc9f9acc937c352683da2a2a2af8, tree 21b10d4f7c0bf77723cb1d9623f6d142cca4f844, base e53c26b3b31afe9b8839636f88f6f8a61bd70283. Core-pin 1.4.0, commit 208062143441b96c2587dfef311ea0843618b87c.
[Actions #100](https://github.com/Gertjun/Energieverbruik/actions/runs/47067810251) onafhankelijk gecontroleerd op deze SHA: 148/148 Node, 14/14 Playwright, pin/precache en synthetische prestatiemeting geslaagd; geen overgeslagen of mislukte unit-tests. W39–W44 technisch onderbouwd binnen geteste scope; [lokale matrix](https://github.com/Gertjun/Energieverbruik/blob/918fe5175899bc9f9acc937c352683da2a2a2af8/docs/PWA-FASE-5.md). Voor 175.297 synthetische regels: CSV 612,6 ms; import 32,3 ms; analysegegevens 4,0 ms; maandreeks 5,8 ms mediaan (Node 22.23.5, andere runner dan eerdere nulmeting).

Open: officiële Core-pin na pilot, syncdetails/mutatietijd en herstel, privacymodus, gedeelde grafiekvergroting, volledige offline herstart, externe sync, eindregressie en finale prestatiemeting op de definitieve pin, fysieke iPhone/iPad/Windows, schermlezer, contrast, zoom 200% en lokale ROADMAP-praktijkcontroles. Dynamisch sluit klokwisseldagen uit wegens 24-uurs-cache; historische geschatte uurverdelingen zijn niet altijd herleidbaar. Geen fase-5-acceptatie of vrijgave van de pilotpoort.

## Fase 6

[Games Backlog concept-PR #18](https://github.com/Gertjun/Games-Backlog/pull/18), branch claude/pwa-improvement-phase-6, base 1d8e762d90b915dd5a796addc50ea45abe3e4c1a, base-tree e3111d291bdb780eb339e8336e265f13325fd3d6. Eerste kandidaat d6b6be2bfac1e84dd6da147a67d034405af67ba8, tree 4b40ae95758c4c54431e0410b22465654f2de5fd. [13 werkpakketten, plan en afhankelijkheden](https://github.com/Gertjun/Games-Backlog/blob/d6b6be2bfac1e84dd6da147a67d034405af67ba8/docs/PWA-FASE-6.md). W13: mogelijke duplicaten bij handmatig toevoegen en gekoppelde versies signaleren; geen automatisch samenvoegen, geen schemawijziging. Actions #49: [run](https://github.com/Gertjun/Games-Backlog/actions/runs/47072504852), 92/92 Node, pin/precache groen; browserjob bij momentopname nog lopend. Serie-import en overige W13-scope blijven open. Lokale Git-DNS faalt, tijdelijke CI-afspraak geldt. Geen productiegegevens of SyncData benaderd. Core 1.4.0 blijft.

## Gewogen technische stand (conservatieve telling)

Binnen iedere fase gelijke pakketgewichten. Tel alleen pakketten met aantoonbare technische mijlpaal binnen de huidige scope; tel gedeeltelijke gedeelde adoptie, voorlopige prestatiemeting en eindacceptatie niet mee. Technische telling is geen garantie van fysieke acceptatie; beperkingen blijven expliciet open. Fase 3 demo technisch volledig onderbouwd op de officiële pin, maar niet als gehele fase formeel geaccepteerd. Bij fase 4 zijn 1–16 technisch onderbouwd binnen huidige pilotvoorbereiding; 17–18 blijven open. Bij fase 5 tellen 3–6 en 9–16; 1,2,7,8,17,18 blijven open. Fase 6 eerste bundel is nog niet volledig bewezen. Bestaande functionaliteit uit nulmeting zonder nieuwe pakketverificatie telt niet mee.

| Fase | Gewicht | Technische pakketten | Technische bijdrage | Formele bijdrage |
|---|---:|---:|---:|---:|
| 0 | 8 | 10/10 | 8,00 | 8 |
| 1 | 16 | 12/12 | 16,00 | 16 |
| 2 | 11 | 12/12 | 11,00 | 11 |
| 3 | 8 | 13/13 | 8,00 | 0 |
| 4 | 17 | 16/18 | 15,11 | 0 |
| 5 | 12 | 12/18 | 8,00 | 0 |
| 6 | 7 | 0/13 | 0 | 0 |
| 7 | 7 | 0/12 | 0 | 0 |
| 8 | 6 | 0/9 | 0 | 0 |
| 9 | 8 | 0/10 | 0 | 0 |
| Totaal | 100 | 75/127 | 66,11 | 35 |

Fase 1 en 2 zijn eerder technisch geaccepteerd met expliciete beperkingen; de 35% betreft geregistreerde fasebesluiten, niet alle fysieke en distributiecontroles. Fase 3 [Template #6](https://github.com/Gertjun/PWA-Template/pull/6), CI op officiële pin [46951204479](https://github.com/Gertjun/PWA-Template/actions/runs/46951204479) geslaagd. Fase 4 [Vaste Lasten #50](https://github.com/Gertjun/vaste-lasten/pull/50), [CI #907](https://github.com/Gertjun/vaste-lasten/actions/runs/47046267836) op 91f2559f12f27ca8fd735c6b7c7a74d1f9f87811 geslaagd. Fase 5 matrix en CI hierboven. Geen nieuwe formele acceptatie, merge of publicatie.

Volgende stap: W13-browserbewijs op exacte SHA verifiëren, eventuele fout triëren, vervolgens W20 en gerichte status/filter/detail/overzicht-regressies. WP6.10 vraagt beoordeling van gegevenscontract voordat opslagsemantiek verandert.

## Aanvullende verificatie en fouttriage

- Core v1.6.0 is daadwerkelijk gepubliceerd op 3cddf39ff1e145e9b6134449ab55f199d6a1c259; ZIP en SHA256-sidecar aanwezig. [Release #10](https://github.com/Gertjun/PWA-Core/actions/runs/46950183081) en [Core checks #454](https://github.com/Gertjun/PWA-Core/actions/runs/46946498908) geslaagd. Latere release #11 weigerde bestaande tag v1.6.0 te overschrijven en #12 weigerde aanvraag 1.7.0 bij manifest 1.6.0. Dit zijn geweigerde publicatiepogingen, geen mislukte v1.6.0-release.
- Games #49: 92/92 Node, pin/precache groen; browser 2/4, beide nieuwe W13-proeven timeout vóór kluisaanmaak door exacte wachtwoordlabelselectie in de door Core verrijkte UI. Alleen de twee wachtwoordselectors aangepast; productcode en assertions behouden. Actuele Games HEAD 37312436a21669e6c079972a261df3a13a2ae513, tree 84f5654f4d4b8bb1c954695c4591550ef55c4df5. [CI #50](https://github.com/Gertjun/Games-Backlog/actions/runs/47072993091): #50 completed/failure; Unit, contract and release-pin tests: success; Playwright browser smoke tests: failure. WP6.3 blijft open voor volledige scope.
- W20 broninventarisatie: mobiele statuschips hebben 36 CSS-px minimumhoogte (doel 44), worden bij iedere filterrefresh opnieuw opgebouwd en gebruiken tabrol zonder bijbehorende pijlnavigatie. Bestaande dropdown heeft al toetsenbordroute; hergebruiken. Statusknop gebruikt --tap en lijst heeft beperkte reflow; toetsen op 320 CSS-px. Detailweergave wordt asynchroon hertekend; focus na metadata-update, statuswijziging en sluiten expliciet verifiëren. Jaaranalyse onderscheidt ongedateerde games al; datumvalidatie en bekende registraties beoordelen vóór uitbreiding. Dit zijn bronbevindingen, geen browserbewijs.

## W20 – herstel mobiele kernactie

CI #50: 3/4 Playwright, beide rooktests en desktop-W13 geslaagd. Op WebKit-iPhone onderschept de onderste Core-navigatiebalk de klik op Game toevoegen. Broncontrole: de app-FAB had een vaste ondermarge van 20px plus safe-area zonder de balkhoogte. App-CSS gebruikt nu de al aanwezige Core-variabele --tabbar met 0px terugval; de kernbestanden, schema 9 en pin 1.4.0 blijven intact. W19 verouderde CSS-opmerking gecorrigeerd. Nieuwe kandidaat Games #18: HEAD 9b9ae7fc60e05e8d835a67260a43416d31b9595c, tree 3753e0ec40c36beb6bd456d5de06f4ff5b6a0aed. [CI #51](https://github.com/Gertjun/Games-Backlog/actions/runs/47073524339): in_progress, conclusie open. Geen geforceerde klik of verlaagde eisen. WP6.3/WP6.4 blijven open; totale telling ongewijzigd.

## W13-serie-import en statusfilters

CI #51 op 9b9ae7fc60e05e8d835a67260a43416d31b9595c onafhankelijk bevestigd: 92/92 Node, 4/4 Playwright, pin/precache groen. Handmatige waarschuwing en mobiele toevoegknop bewezen. Nieuwe Games-kandidaat HEAD 041fb6fcc4a7dc53ecfd683edcd0e3562994a446, tree dcca996c926e6ff8f13eb4668b5864f6e6b444fe: gedeelde duplicaatcontrole voor serie-import en Controle → Series, vergelijking binnen batch, mobiele filterknoppen met aria-pressed, 44 px en focusbehoud. [CI #52](https://github.com/Gertjun/Games-Backlog/actions/runs/47074524118): in_progress/open; Unit, contract and release-pin tests: success; Playwright browser smoke tests: in_progress. WP6.3 nog open tot volledige scope bewezen; WP6.4 gedeeltelijk. Geen nieuwe afgeronde werkpakketten in telling (66,11% technisch, 35% formeel). Core-pin/schema ongewijzigd; lokale Git-DNS opnieuw niet beschikbaar. Volledige CI vereist. [Actuele lokale matrix](https://github.com/Gertjun/Games-Backlog/blob/041fb6fcc4a7dc53ecfd683edcd0e3562994a446/docs/PWA-FASE-6.md).

## WP6.6–8: filterreset, detail en status

CI #52 op 041fb6fcc4a7dc53ecfd683edcd0e3562994a446: onafhankelijk gecontroleerd 93/93 Node, 8/8 Playwright en pin/precache groen. Nieuwe Games-kandidaat HEAD 41a23af4023cd31d0cce28aa6b848f28d35c1f26, tree 036cbe7fe722af6abfa6dd173fcc2704f3c3d40e. Filterreset behoudt weergave/sortering, lijst- en detailstatus gebruiken dezelfde mutator op actueel record, focusherstel op record-ID en detailstatus. Synthetische tests voor gecombineerde filters, lege uitkomst, status/datum en versleutelde heropening bij geblokkeerde externe metadata. Geen volledige offline-cacheherstart. [CI #53](https://github.com/Gertjun/Games-Backlog/actions/runs/47075394451): in_progress/open; Unit, contract and release-pin tests: success; Playwright browser smoke tests: in_progress. WP6.3 en WP6.4 gedeeltelijk, overige pakketten wachten op toepasselijk bewijs; telling blijft 66,11% technisch, 35% formeel. Git-DNS opnieuw daadwerkelijk getest en niet beschikbaar. Geen wijziging in Core of kluiscontract. [Actuele matrix](https://github.com/Gertjun/Games-Backlog/blob/41a23af4023cd31d0cce28aa6b848f28d35c1f26/docs/PWA-FASE-6.md).

## WP6.9 en CI #53-triage

CI #53 op 41a23af4023cd31d0cce28aa6b848f28d35c1f26: 93/93 Node, pin/precache groen, 10/12 browserproeven. WP6.6 combinatiefilters/reset in beide browsers groen; WP6.7–8 strandt na juiste status en focus op onjuist geneste datumlocator. Hersteld met relatieve locator en exacte datumvergelijking na heropening. Nieuwe HEAD a150842b2acd83a7b65840d0b31ea286f3e7db16, tree 833e0a6817243f832b3041ae349ac2fd52d5d8c5: WP6.9 valide datum en expliciete ontbrekende/ongeldige registraties, scoredekking en transparante referentiescore, geen gefingeerde historie. [CI #54](https://github.com/Gertjun/Games-Backlog/actions/runs/47076233384): in_progress/open; Unit, contract and release-pin tests: success; Playwright browser smoke tests: in_progress. WP6.6 technisch bewezen binnen geteste scope; programmabrede telling voorlopig ongewijzigd tot eindbewijs per pakket (66,11% technisch, 35% formeel). Git ls-remote in lokale omgeving faalt op DNS github.com; geen volledige lokale suite. Core-pin en schema ongewijzigd. [Werkpakketmatrix](https://github.com/Gertjun/Games-Backlog/blob/a150842b2acd83a7b65840d0b31ea286f3e7db16/docs/PWA-FASE-6.md).

## WP6.5/11/12 – weergaven en prestaties

CI #54 op a150842b2acd83a7b65840d0b31ea286f3e7db16: onafhankelijk bevestigd 95/95 Node, 14/14 Playwright en pin/precache groen. WP6.6–9 gerichte scope bevestigd, fysieke/offline-cache/oudere kluis en eindregressie nog open. Nieuwe Games-HEAD 059315964454e6f2181bd46f4696202913a31bf0, tree 5cb1dfceb19f4ad8157d833cbe6012037a820f0b: bestaande weergaven behouden, unieke resultatenteller, luie opbouw ingeklapte groepen, facetten gecachet per refresh. Synthetische tests voor equivalentie en voorkeuren. WP6.12 vergelijkende app-render/filter/verrijkingsproef met exacte fase-6-nulmeting, 100/1000 records en vijf metingen per variant/browser. >10% mediaanverschil vereist verklaring en besluit; geen volledige PWA-opstart of heapmeting. [CI #55](https://github.com/Gertjun/Games-Backlog/actions/runs/47076970220): in_progress/open; Playwright browser smoke tests: in_progress; Unit, contract and release-pin tests: success. Telling voorlopig ongewijzigd (66,11% technisch, 35% formeel), herijking na bundelbewijs. Lokale git ls-remote bevestigt DNS-blokkade. Geen Core-/schema-/syncwijziging. [Werkpakketmatrix](https://github.com/Gertjun/Games-Backlog/blob/059315964454e6f2181bd46f4696202913a31bf0/docs/PWA-FASE-6.md).
