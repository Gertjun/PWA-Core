# PWA Ecosystem Governance Program — WP1 nulmeting en concept-programmaregister

Peildatum: 4 december 2026. Status: voorlopige, gedeeltelijk inhoudelijk geverifieerde nulmeting; WP1 open, geen formele acceptatie. Basis: main 5feed396cb7c96a2afdd6268599d7e39b72c26d2. Dit register is geen vervanging van bestaande besluiten of het Improvement Program. Geen runtimewijziging, merge, release, tag, Pages-publicatie, instellingwijziging of gegevensbewerking geautoriseerd.

## Doel, scope en gezag
Centrale architectuur, security/privacy, offline/sync/passkeys/herstel, historische integriteit waar toepasselijk, ontwikkeling/CI/testen, prestaties, UX/toegankelijkheid, documentatie, releases/migratie, acceptatie en AI-samenwerking. Core is gezaghebbend voor centrale standaarden en contracten; Template voor standaardimplementatie en verwijzingen; apps voor domeinarchitectuur, ontwerp, roadmap, voortgang, bewijs en afwijkingen. GitHub is leidend; opdrachtgever is formele acceptant. MES uitgesloten (lessen mogelijk); SyncData uitsluitend beleidsmatig, geen inhoud inspecteren. Geen lokale Core-forks. Geen concurrerende wijzigingen in actieve PR's. Algemene afspraken eenmaal centraal, behoud geaccepteerde besluiten; onderscheid voorstel, implementatie, technische validatie, formele acceptatie, merge en publicatie.

## Repositorymomentopname
Branch- en PR-lijsten, releases, open issues, documentboom en runmetadata rechtstreeks via GitHub API gecontroleerd. Heads zijn momentopnamen, geen permanente pins. Voor nieuwe apps is actieve ontwikkelhead onderzocht; main-boom nog te vergelijken. Core test/release-CI en app CI-status zijn runconclusies, geen onafhankelijke heruitvoering of volledige job/logreview.

| Repository | Main SHA | Actieve ontwikkelhead / PR | Core lock op onderzochte head | Geslaagde test-run(s) op onderzochte head |
|---|---|---|---|---|
| PWA-Core | 5feed396cb7c96a2afdd6268599d7e39b72c26d2 | 0bd74f0242ae6cddb2baad4b5767cd71ee859710 / #78 concept, feature/history-merge-restore | bron; officiële v1.8.0 | 47294841091; release 47295223571 (main) |
| PWA-Template | c6d93cad24d894a5bc231c58e0b11c262bac7922 | — | 1.6.0 | 47216229502 |
| Cryptotracker | 1850281b1072d0a03e99284b5a5a847d2e58207b | — | 1.6.0 | 47217366432, 47217366423 |
| Energieverbruik | a10c65d7336bea7bc1991982aff0c3cfdea33057 | — | 1.6.0 | 47217294447 |
| Vaste-Lasten | cf106a2dd3c7ea85a0705d651dfc095d560fe345 | — | 1.6.0 | 47216755119 |
| Games-Backlog | 0609437d8f52fd6a06bb222e5892480b2265dd93 | — | 1.6.0 | 47217321629 |
| MW4-CAMO | e4960d5d2569ce35cf0651ead1280456334abd9e | — | 1.6.0 | 47217349290 |
| Films-Series-Backlog | a9079e7b975f20f3c7ec24f7ace99c672a64d089 | f51db1160f8e8880cf190491d197cd1053a53018 / #1 concept, feature/phase-0-design | 1.8.0 | 47313967032 |
| Project-Tracker | 724f33c1b86cb7b7172a4739c395bb639ec769a4 | 0a58061994724874bb6bb7ca88475e023ad9dd89 / #1 concept, feature/phase-0-design | 1.6.0 | 47312855730 |
| Chemical-Engineering-Toolbox | e01c5e2377e1242733ad58a8d892a564b5b7ad14 | a2167d6d17226b658fafffd0d1d1d582a456021f / #1 concept, feature/phase-0-design | 1.6.0 | 47312826162 |

Run-link patroon https://github.com/Gertjun/<repo>/actions/runs/<id>. Pages-run conclusies op main success: Crypto 47217362539, Energie 47217287998, Vaste 47216749213, Games 47217317300, MW4 47217344265. Geen nieuwe publicatie uitgevoerd. Core-release v1.8.0 gepubliceerd 2026-12-04 08:10:53 UTC; Crypto meest recente GitHub Release-object V5.0.0 (niet verwarren met actuele app/Pages-versie); overige acht ontvangende repositories geen release-object in bevraagde lijst. Core heeft daarnaast branch ci/t6-pages-verification b75868452a43b118220d9dd21b8ac77836b2f610 en open issue #68 EA-06; overige technische repositories geen open niet-PR issues in de bevraagde lijst. SyncData: private, default main, geen open issues; geen inhoud gelezen. Geen branchopruiming.

Alle negen lockbestanden geven officiële versie/commit/hash aan: v1.6.0 commit 3cddf39ff1e145e9b6134449ab55f199d6a1c259; v1.8.0 commit 5feed396cb7c96a2afdd6268599d7e39b72c26d2. Geen eigen hashherberekening of assetdownload; geen verplichte upgrade in governance.

## Documentinventaris en voorlopige traceermatrix
Bronnen op bovenstaande refs, tenzij anders aangegeven. Gelezen: Core README, CLAUDE, DECISIONS, ROADMAP, CHANGELOG, ARCHITECTURE, CONTRACTS, RELEASING, APP-ACCEPTANCE-MATRIX, PLATFORM-ACCEPTANCE, Improvement definitief voorstel, vrijgavematrix en voortgang; actieve Core DECISIONS; Template README, CLAUDE, DECISIONS, ONTWIKKELSTANDAARD, PWA-CORE-ARCHITECTUUR, PWA-CORE-CONTRACTS, CLAUDE-INSTRUCTIES; vijf bestaande apps CLAUDE en ARCHITECTUUR; Films en PT AGENTS, nieuwe apps fase-0 DECISIONS en PROGRESS, Chemical CLAUDE en VALIDATION; Core test.yml. Overige documentbomen geïndexeerd, inhoudelijke review nog open. Niet beweren dat alle documenten gelezen of alle besluiten getraceerd zijn.

| Thema | Bestaande bron | Voorgestelde bestemming/actie | Behoud |
|---|---|---|---|
| Runtime/distributie | Core docs/ARCHITECTURE.md, CONTRACTS.md, RELEASING.md, DECISIONS D1–D14; Template docs/PWA-CORE-ARCHITECTUUR.md, PWA-CORE-CONTRACTS.md, SHARED-CORE.md | Bestaande Core-docs gezaghebbend; Template na vergelijking verwijzen | lokale pin, offline cache, app-eigen SW, releasehash, afzonderlijke PR |
| Veiligheid | Core ARCHITECTURE, CONTRACTS, PLATFORM-ACCEPTANCE, DECISIONS D15–D20, D24–D29; app ARCHITECTUUR | Geen nieuwe concurrerende security-specificatie; index naar bestaande contracten; ontbrekende beleidsgrenzen inventariseren | echte platformacceptatie, geen tokens/data; gedeelde origin bewust geaccepteerd, geen harde isolatie claimen |
| Herstel/historie | Core docs/HISTORY-RECONCILIATION.md, MERGE-RESTORE.md, APP-PAYLOAD-VALIDATION.md; actieve #78 | afzonderlijke technische contracten behouden; verwijzen, status reconciliëren | opt-in, backwards compatibility; geen schema- of runtimewijziging |
| Ontwikkeling/CI | Core CLAUDE.md, Template CLAUDE.md en docs/CLAUDE-INSTRUCTIES.md, app CLAUDE, Films/PT AGENTS, Crypto D85 | centrale toolneutrale werkafspraken; lokale AGENTS verwijst; CLAUDE compatibiliteitsverwijzing pas na review | expliciete merge/release; exacte CI-head; doc-only geen versie/cachebump; gerichte tests en bundeling |
| UX/toegankelijkheid/prestaties | Template docs/ONTWIKKELSTANDAARD.md; Improvement FASE-1, FASE-2, WP9-PRESTATIES-DOCUMENTATIE; app architecturen | inventariseren en indexeren; generieke normen vs app-grenzen expliciet maken | geaccepteerde afwijkingen D1–D5 behouden; fysiek bewijs apart |
| Acceptatie | Core APP-ACCEPTANCE-MATRIX, PLATFORM-ACCEPTANCE, RELEASING; Improvement MASTER-PLAN, WERKPAKKETTEN, ACTUELE-VRIJGAVEMATRIX, DEFINITIEF-ACCEPTATIEVOORSTEL, VOORTGANG | historische snapshots onderscheiden van actuele matrix; geen acceptatie opnieuw uitvinden | T0–T6, open praktische tests en WP6.10-uitstel verifiëren tegen besluiten; geen criteria versoepelen |
| Documentatie | Core DECISIONS D21/D22, Template D5, CLAUDE | bestaande verleden/heden/toekomst structuur behouden; index en statusverwijzing, geen dubbele takenlijst | ROADMAP als open takenlijst per repo, CHANGELOG geschiedenis, README actuele stand |
| Domein | app ARCHITECTUUR, DECISIONS en fase-documentatie | blijft lokaal; geen generieke vervanging | hieronder |
| AI-rollen | bestaande CLAUDE/AGENTS en projectinstructies | toolneutraal rol-/overdracht-/bewijsbeleid als voorstel | Chat ontwerp, Work audit/coördinatie, Codex uitvoering waar passend, Actions onafhankelijk bewijs, opdrachtgever accepteert; geen MES-procedures blind overnemen |

Domeingrenzen voorlopig: Crypto financiële referentiegevallen, kasstromen/XIRR/TWR/FIFO en legacy opslag/merge; Energie meet- en tariefhistorie, import, negatieve metingen niet automatisch afwijzen; Vaste Lasten gezamenlijke kluis, oudere apparaten, DATA_NEEDS en prijs-/perioderekenregels; Games tombstones, vaste seed-ID's, externe cache scheiden en WP6.10 uitstel; MW4 stabiele catalogus-ID's/vrijspeelregels en geen fictieve cumulatieve historie; Films geaccepteerde fases 0–2 volgens PROGRESS, historie/causaliteit/privacy/externe cache; PT fase-0 voorstellen PT-D01–12 (baseline, planning, opt-in EVM) nog niet formeel; Chemical fase-0 voorstellen ET-D, bron/licentie, onafhankelijke methodevalidatie, eenheden/toleranties, geen stille herberekening, geen wetenschappelijke vrijgave claimen. Domeincriteria en besluit-ID's nog volledig traceren.

## Bevindingen en risicoregister
| ID | Bevinding / risico | Prioriteit | Maatregel / eigenaar |
|---|---|---|---|
| G01 | Template CONTRACTS 257 regels vs Core 388; oude inhoud en dubbele autoriteit | Hoog | WP2/3/4: inhoud vergelijken, unieke afspraken bewaren, verwijzen |
| G02 | Core README noemt v1.7.0; CHANGELOG 1.8.0 kandidaat, terwijl release gepubliceerd | Hoog | WP2/3: reconciliatie, niet concurreren met #78 |
| G03 | APP-ACCEPTANCE-MATRIX noemt vijf apps v1.3.0 vs actuele pins | Hoog | WP2/3: scheid historische matrix van actuele status en praktijkbewijs |
| G04 | Core DECISIONS twee D18 (crypto-bouwstenen en gedeelde origin); CONTRACTS dubbele §6 | Middel | WP2/3: stabiele verwijzingen/alias zonder stil hernummeren |
| G05 | CLAUDE herhaalt algemene regels per repo, lokale releasevolgordes verschillen (Crypto D85 vs andere apps) | Hoog | WP2/3/5: vergelijk per besluit; norm en expliciete afwijking |
| G06 | AGENTS alleen Films/PT in onderzochte bomen; tool-specifieke CLAUDE wel aanwezig | Hoog | WP3/4/5: centrale toolneutrale basis met lokale grenzen |
| G07 | Template CLAUDE-INSTRUCTIES bevat veranderlijke versies | Middel | WP6: compacte permanente instructies, versie uit GitHub |
| G08 | Improvement-vrijgavematrix en oude acceptatiematrix tonen verschillende momentopnamen | Hoog | WP1/2: sluiting/acceptatie/uitstel reconstrueren, geen voortgang aannemen |
| G09 | Core test.yml activeert volledige suite op iedere PR naar main, geen doc-only filter | Middel | WP3: ontwerp doc-only bewijs en vereiste check zonder runtime-/workflowwijziging nu; geen PR openen om onnodige run te vermijden |
| G10 | Actieve #78/#1 PR's wijzigen README/DECISIONS/ROADMAP/contracten of app-documentatie | Hoog | WP5: exacte refs herpeilen, geen parallelle edits zelfde bestanden |
| G11 | Permanente projectinstructies niet allemaal beschikbaar via GitHub; geen live toegang tot alle projectinstellingen vastgesteld | Middel | WP1/6: bron per instructieset markeren, lengte programmatisch meten |
| G12 | Groene CI is geen fysieke acceptatie; risico onterechte acceptatieclaim | Hoog | WP7: exacte head, run/job bewijs, aparte apparaat-/praktijkstatus |
| G13 | Versieverschil 1.6/1.8 kan ten onrechte leiden tot verplichte runtimeupgrade | Middel | WP2: pinbeleid behouden; afzonderlijke autorisatie technische wijziging |

## Programma en acceptatiecriteria — voorstel
Gewichten ongewijzigd: 15+15+20+10+20+15+5=100. Motivering: belangrijkste werklast centrale standaarden en app-integratie; eerst volledige WP1, pas herwegen met onderbouwde omvang en opdrachtgeverbesluit. Geen geaccepteerde voortgang uit Improvement Program meetellen in Governance. Binnen WP1 vijf gelijke deelcriteria voor transparante voorlopige telling: A repo/ref/PR/release/open issues/CI/locks snapshot (gereed voor 10 technische repos, SyncData beleidsmatig); B volledige inhoudsinventaris en besluittrace (in uitvoering); C duplicatie/conflicten/risico's (voorlopig, open); D instructiebronnen en lacunes (open); E gecontroleerd nulmetingsvoorstel en onafhankelijke review (open). 1/5 WP1 technisch als voorlopige mijlpaaltelling = 3% programma, formeel 0%. Geen opgeblazen voortgang voor concepten.

| WP | Gewicht | Exitcriteria |
|---|---:|---|
| WP1 | 15% | Alle in-scope refs en relevante docs inventariseren; bestaande besluiten traceerbaar; lacunes/risico's/bronbeperkingen; actuele projectinstructies voor zover beschikbaar; gewichten en criteria onderbouwd; onafhankelijk gecontroleerde nulmeting |
| WP2 | 15% | Normhiërarchie, verantwoordelijkheden, uitzonderingsregister, versie-/wijzigingsprocedure, keuze documenteigenaren en traceerbare migratie geaccepteerd; geen geaccepteerde afspraak verloren |
| WP3 | 20% | Eén centrale index, bestaande contracten hergebruikt, ontbrekende standaarden aangevuld, verplicht/aanbevolen/optioneel, test/CI/UX/prestaties/security/AI-rollen; review bewijs en uitzonderingen |
| WP4 | 10% | Template AGENTS, standaarddocumentatie en gecontroleerde links; startbaarheid en bestaande architectuur behouden; geen runtimeverschil tenzij apart geautoriseerd |
| WP5 | 20% | Acht apps per-app gecontroleerde integratievoorstellen; actieve branches beschermd; lokale besluiten en domeincriteria traceerbaar, afwijkingen geregistreerd; geen ongeautoriseerde runtimewijziging |
| WP6 | 15% | Elf afzonderlijke kopieerbare instructiesets, <=8000 tekens inclusief regeleinden/Markdown, streef 2500–4500; programmatische lengtemeting; GitHub kopie; geen veranderlijke status; besluit aparte Core/Template-projecten |
| WP7 | 5% | Onafhankelijke integrale consistentie-/link-/trace-/lengte-/diffcontrole, resterende risico's en onderhoudsprocedure, exacte commits en formeel acceptatievoorstel; geen automatische merge/publicatie |

## Uitvoeringsvolgorde en open werk
Volgende: lees resterende relevante inhoud (met name alle app DECISIONS/README/ROADMAP/changelogs, Core gespecialiseerde contracten, Improvement sluitingsbewijs en eerdere beperkingen, Template overige docs en CI-inrichting, actieve branch-diffs en ontbrekende main-boomvergelijking). Herpeil refs en CI op actieve Core #78; documenteer volledige traceermatrix met bron-ID/sectie, status, eigenaar, bestemming en behoudbewijs. Inventariseer beschikbare projectinstructies zonder te veronderstellen dat alle UI-instellingen toegankelijk zijn. Ontwerp WP2 pas met WP1-bevindingen; eerste formele poort is WP1 nulmeting + besluit over WP2-ontwerp. Geen nieuw normdocument als bestaande bron toereikend is. Voorstellen: Core en Template voorlopig binnen Governance beheren, afzonderlijke projecten alleen bij voldoende zelfstandig runtimewerk; nog niet besloten. Documenteer wijzigingsvoorstellen op afzonderlijke branches. Geen PR nu vanwege bestaande Core workflow zonder doc-only padfilter; onafhankelijke doc-review nog open. Geen runtime-tests gestart.
