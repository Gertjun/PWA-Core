# PWA Improvement Program
Akkoord gebruiker 2 december 2026. Referentie Cryptotracker 5.7.0. Geen merge/publicatie zonder expliciete toestemming. Scope: Core, Template en vijf apps; SyncData buiten scope. Geen echte data of geheimen in tests. Behoud kluizen, passkeys, paden, schema's tenzij afzonderlijk goedgekeurd.

## Werkpakketten
IDs WP<fase>.<volgnummer> volgen onderstaande volgorde; 127 voorlopige pakketten. Na audit splitsen/vervallen met traceerbaarheid.
| Fase | Werkpakketten in volgorde | Gewicht |
|---|---|---:|
| 0 | Main/CI; Crypto referentie; Core; Template; Vaste Lasten; Energie; Games; MW4; security/dependencies; gap-analyse | 8 |
| 1 | Syncdialoog; laatste sync; mutatietijd; dirty; cache/lokaal/gedeeld; stale writes; merge; fouten; import/herstel; offline; compatibiliteit; regressie/release | 15 |
| 2 | Tokens; zes thema's; contrast; semantische kleuren; kaarten; formulieren; uitleg; privacy; grafiekstijlen; zoom/responsief; toegankelijkheid; regressie | 12 |
| 3 | Core-pin; architectuur; domeinscheiding; mobile-first; rustig/volledig; filters/details; kaarten; validatie; Node; Playwright; CI; documentatie; demoacceptatie | 8 |
| 4 | Core; sync per kluis; kluisscheiding; rekenkern; validatie; mobiel; privacy; grafieken; perioden; prijsontwikkeling; categorieën; afsluiting; scenario's; dupliceren; overzicht; export; prestaties; acceptatie | 15 |
| 5 | Core; sync; rekenkern; meterstanden; datakwaliteit; mobiel; privacy; grafieken; perioden; verbruik/kosten; tarieven; prognoses; signalen; scenario's; rapportages; overzicht; prestaties; acceptatie | 14 |
| 6 | Core; sync; duplicaten; mobiel; rustig/volledig; filters; detail; snelle status; statistiek; historie; overzicht; prestaties; acceptatie | 8 |
| 7 | Core; sync; catalogusbehoud; mobiel; registratie; filters; rustig/volledig; detail; voortgang; historie; prestaties; acceptatie | 7 |
| 8 | Core; sync UI; thema/UI; privacy/uitleg; grafieken; duplicatie; financiële equivalentie; prestaties; acceptatie | 6 |
| 9 | Architectuur; security; herstel; compatibiliteit; regressie; fysieke tests; prestaties; documentatie; branches; afsluiting | 7 |

Volgorde 0→1→2→3→4→(5,6,7)→8→9. Core optionele generieke modules; app-specifieke regels in apps; Template geen runtime-afhankelijkheid. Vaste Lasten pilot, inclusief multi-vault isolatie. Bestaande voorzieningen niet herbouwen. Historie niet fabriceren. Privacy geen vervanging van encryptie. Geen nieuwe afhankelijkheden zonder afweging.

## Acceptatie en beheer
T0 statisch, T1 unit, T2 gerichte browser, T3 volledige regressie bij acceptatie, T4 pin/manifest/precache, T5 fysiek iPhone/iPad Safari/PWA en Windows Chrome/Edge met passkey, T6 deployment. Exacte HEAD verifiëren; lege status niet groen noemen. Bundel wijzigingen; geen onnodige workflows. Fase 0 alleen documentatie, bronanalyse en bestaande CI-bewijzen; geen productiecode. Elke fase formeel accepteren; merge/release apart akkoord. Behoud bestaande ROADMAP als takenbron; centrale programma-index verwijst naar lokale W-nummers in plaats van parallelle lijsten. Gewichten voorlopig.
## Nulmeting 2 december
| Repo | main SHA | changelogversie | Core-lock |
|---|---|---|---|
| PWA-Core | 25706c975e82766f9e91d6627a750aca8a125cde | 1.5.0 kandidaattekst | n.v.t. |
| PWA-Template | 4ff0a30b7b7e5d8cb52440a5a7d38113a850dfb6 | 1.6.0 | 1.4.0 |
| Cryptotracker | 8330f9ae8fcde862423e1caff89aff849b1a43eb | 5.7.0 | 1.5.0 |
| vaste-lasten | 6f4c0b229162afa47cad2f72167301d5edf96b5f | 3.10.1 | 1.4.0 |
| Energieverbruik | e53c26b3b31afe9b8839636f88f6f8a61bd70283 | 1.46.0 | 1.4.0 |
| Games-Backlog | 1d8e762d90b915dd5a796addc50ea45abe3e4c1a | 1.35.0 | 1.4.0 |
| MW4-CAMO | fbab35daeadf8e36c0598dba38a0a60e8c232f2b | 1.35.0 | 1.4.0 |

README/changelog/roadmap gelezen op main (Template ROADMAP.md 404); locks gelezen. Nog geen volledige broncode- of CI-audit; live versies en tags niet onafhankelijk geverifieerd. 1.5.0 lock Crypto wijst naar Core main; overige locks naar 208062143441b96c2587dfef311ea0843618b87c. Lock is geen bewijs van lokale checksumvalidatie. Documentatie loopt achter op gemelde acceptaties; verifieer bewijs voordat status wordt aangepast.
## Eerste gaps / hypotheses
- Core EA-06 bestaat al: optionele validator, recovery, races; eerst adoptie/contract testen, niet herbouwen. Syncdetails 5.6.1 generiek extraheren, app-administratieve betekenis behouden; oorspronkelijke kasconflictoorzaak niet bewezen.
- Vaste Lasten W47 CSP/modularisering, W43–46 tests/sync, W48 koppeling; eerst actuele bron en multi-vault isolatie auditen. Jaarvergelijkingen/categorie/scenario bestaan volgens README.
- Energie: W38 UI audit; periodevergelijking, ontbrekende dagen, tarieven en prognoses bestaan. Behoud bronprioriteit, salderings- en tariefregels.
- Games: W13 duplicaten, W20 UI, W6/7 statistiek; historisch verloop alleen met echte historie.
- MW4: W1 tombstones, W8 catalogusverificatie apart; behoud IDs, voortgang en recente correcties.
- Template: bestaande shell/security/offline/pinchecks; inventariseer bestaande teststructuur, geen ROADMAP.md aangetroffen op hoofdbranch.
- Crypto: W52 afstemming security; 5.7.0 acht praktijktests door gebruiker bevestigd; releasebewijs/documentatie nog te verifiëren. Financiële equivalentie bij fase 8.
## Voortgang
WP0.1 gedeeltelijk (heads, locks en changelog; branches/CI open). WP0.2–0.8 documentatiescan gedeeltelijk; broncode, testinventaris en volledige wensenmapping open. WP0.9–0.10 open. Geen faseacceptatie. Vervolg: pin alle reads op nulmeting-SHA, inventariseer bestanden/architectuur, validators, sync- en UI-contracten; verifieer bestaande CI en releasegegevens; complete gapmatrix per WP, risico- en compatibiliteitsregister. Maak definitieve acceptatiecriteria toetsbaar. Geen workflows handmatig gestart.
