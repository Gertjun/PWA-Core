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


## Aanvullende nulmeting — 4 december 2026

Deze sectie actualiseert de eerdere momentopname binnen ditzelfde register. Gelezen op eerder vastgelegde exacte refs: alle acht app-DECISIONS, README, ROADMAP en de bovenste 35 CHANGELOG-regels; Core gespecialiseerde contracten APP-PAYLOAD-VALIDATION, HISTORY-RECONCILIATION, MERGE-RESTORE, MULTI-VAULT-DESIGN, STORAGE-WRITE-QUEUE-DESIGN en actieve #78 HISTORY-MERGE-RESTORE; Improvement BESLUITEN-D1-D2, VRIJGAVE-ZONDER-VOORAFGAANDE-PRAKTIJKTEST, TECHNISCHE-EINDVALIDATIE. Beoordeling op documentniveau en geselecteerde beslissingen, nog geen volledige paragraaf-voor-paragraaf migratietrace. Nieuwe applicaties blijven actief; status niet automatisch extrapoleren naar latere commits.

### Release- en acceptatiereconciliatie
Core v1.8.0 Git-tag wijst exact naar 5feed396cb7c96a2afdd6268599d7e39b72c26d2. Release API: immutable=true, ZIP en ZIP-SHA256 assets aanwezig. Geen nieuwe download/herberekening. Actieve #78 is een oudere alternatieve kandidaat vanaf v1.7.0 (base ae50b0827de2b474084a824dc7107e8eaf515b57), geslaagde run 47292728334 op 0bd74f0242ae6cddb2baad4b5767cd71ee859710; niet gemerged. PR-beschrijving claimt 230/230 tests en specifieke AC1–AC8, niet zelfstandig joblogs gecontroleerd. De twee D29-documenten verschillen materieel over force/keyDirty bij herstel. Main docs/MERGE-RESTORE.md noemt dirty/keyDirty/force; concept-PR docs/HISTORY-MERGE-RESTORE.md noemt dirty zonder nieuwe force/keyDirty. Geen keuze tussen contracten op basis van documenttekst alleen; officiële releasecontract en runtime op exacte pin afzonderlijk beoordelen; geen oude PR mergen of sluiten vanuit deze audit. G14 hoog: expliciete contract-/branchreconciliatie door Core-ontwikkeltraject vereist.

GitHub PR-metadata bevestigt dat alle oorspronkelijke Improvement-eindkandidaten op dezelfde kandidaatheads als het definitieve voorstel zijn gemerged; merge-SHA is telkens de eerder geregistreerde main-SHA voor de zes ontvangende repos. Core #75 is gemerged op cff3f579870839eeac6749a02c9e6a11d82b19f5; #74 op 57aa55b915a601a0b6040e831ab2576453a6274b; #71 op 1a0d7a17545c956645488300593cf38fe5221047. Geen nieuwe merge uitgevoerd. De bronbestanden documenteren T0–T4, D1/D2 expliciet akkoord (10%-reviewgrens blijft), D3/D4/D5 en T5 na publicatie als beperkingen/voorstel; de exacte formele besluittekst en T6-bewijs moeten nog geconsolideerd worden. T5 niet PASS, WP6.10 blijft uitgesteld. T6 vereist meer dan succesvolle Pages-run: daadwerkelijk geserveerde assets/version/cache en passende integriteitscontrole; geen actuele live assetaudit in deze ronde.

| App | Gemergede PR | Versie uit config/version.json op main | Statusdocumentatie |
|---|---:|---|---|
| Template | 6 | 1.6.1 | README/changelog ontwikkelkandidaat |
| Vaste Lasten | 50 | 3.10.2 | README/ROADMAP/CHANGELOG kandidaat |
| Energieverbruik | 24 | 1.47.0 | ROADMAP/CHANGELOG kandidaat |
| Games Backlog | 18 | 1.36.0 | README/ROADMAP/CHANGELOG kandidaat |
| MW4-CAMO | 30 | 1.36.0 | ROADMAP/CHANGELOG kandidaat |
| Cryptotracker | 105 | 5.8.0 | ROADMAP/CHANGELOG kandidaat |

G15 hoog: feitelijke merges en geslaagde main/Pages-runs versus stale kandidaatstatus. Actualiseer status pas met exact bewijs, behoud historische kandidaattekst waar die als bewijs dient. GitHub Release-object en appversie/Pages-deployment afzonderlijk houden. Nieuwe apps: Films 0.15.0 op onderzochte head; PT/Chemical nog generieke templatedemo (1.6.1/1.6.0 volgens README), niet gebruiken voor echte gegevens of synchronisatie. G16 hoog: demo-identiteit mag geen productie-identiteit worden; fase-1 pin/identiteitspoort lokaal behouden.

### Besluittrace — eerste detailniveau
| Bron | Besluitreferenties | Governanceclassificatie |
|---|---|---|
| Core DECISIONS | D1–D14; D15–D20 incl. beide D18; D21–D25; D26–D29 | centraal; status van historische voorstellen vs releasecontract expliciet |
| Template DECISIONS | D1, D3–D12, D2 historisch vervangen door D9 | gemeenschappelijk via Core; implementatie lokaal; historische besluiten bewaren |
| Crypto DECISIONS | D3/D5/D6, D11/D23, D70–D74, D78–D84/D86–D90 | financieel en historisch domein lokaal |
| Crypto DECISIONS | D35 vervangen door D64; D75/D85 gebundelde CI; D57–D69 Core-migraties | centraal normeren met lokale procedure en migratiebewijs |
| Energie DECISIONS | D2–D10 import/graaddagen/brondata; D18 kosten; D29–D31 analyses; D37–D46 prognose en datums | domein lokaal |
| Energie DECISIONS | D49–D53 schil/Core/documentstructuur/UX | centraal waar generiek, app-specifieke presentatie behouden |
| Vaste Lasten DECISIONS | D1–D2, D8–D16/D21 multi-vault en workspace, D6–D7 bevestigde sync en token | domein en multi-vault-instanties; contractverwijzing, geen afzwakking |
| Vaste Lasten DECISIONS | D4 vervangen door D20; D17–D19 documentatie; D8 en D16 elk dubbel | centrale norm; stabiele alias/sectie-identiteit zonder verlies |
| Games DECISIONS | D1–D8, D11 deletion ledger, D12 Core, D11 documentstructuur, D13–D14 | domein lokaal; D11 dubbel, historie WP6.10 apart |
| MW4 DECISIONS | D1–D4, D9/D10, D12/D15/D16 | stabiele catalogus, mastery-/mode-regels en onafhankelijke vrijspeeltests lokaal |
| MW4 DECISIONS | D7/D8/D11/D13/D14 | Core/UX/documentatie centraal met app-implementatie |
| Films docs/phase-0/DECISIONS.md, hoofd-DECISIONS en fase-2 docs | D05, D09, D11–D14 | causale historie, privacy, cache en herstel lokaal; Core D28/D29 technische contracten centraal |
| PT docs/phase-0/DECISIONS.md | PT-D01–PT-D12 (voorstel) | domeinontwerp lokaal; voorstel niet als geaccepteerd beschrijven |
| Chemical docs/phase-0/DECISIONS.md, VALIDATION.md | ET-D03/D04/D06 e.a. (voorstel) | methoderegistry, provenance, immutable historie, validatie/bron/tolerantie lokaal; geen vrijgegeven methoden |

G17 middel: dubbele D8 en D16 bij Vaste Lasten, dubbele D11 bij Games. Historische verwijzingen behouden, kwalificeren met titel/datum/sectie, formele aliasstrategie in WP2. G18 middel: Project Tracker en Chemical root-DECISIONS en CHANGELOG zijn grotendeels geërfde Template-historie. Behoud herkomst via gepinde bron; markeer app-eigen besluiten, voorkom impliciete acceptatie van overgenomen momentopnames. G19 hoog: Core issue #68 staat open ondanks implementatie/merge-documentatie; lifecycle expliciet verifiëren, niet sluiten zonder akkoord.

### ChatGPT-projectinstructies: beschikbaarheid
Governance-instructies zijn in dit project beschikbaar. Eerder opgestelde instructies voor Films, PT en Chemical zijn als eerdere concepten bekend; eerdere programmatische telling Films 3533 tekens, Chemical aanvankelijk >8000; actuele exacte tekst en instellingstatus niet opgehaald. Voor overige zeven projecten (Core, Template en vijf bestaande apps) zijn live instructies niet vastgesteld; repo CLAUDE is een bron voor technische afspraken maar niet bewijs van ChatGPT-instellingen. WP6 moet exacte tekst genereren/meten en door opdrachtgever laten overnemen; geen ongecontroleerde reconstructie of claim dat oude sets definitief zijn. Deze inventarisatie is afgerond voor zover bronnen daadwerkelijk beschikbaar zijn, verificatie van exacte oude sets blijft open.

### Voorstel eerste governanceontwerp (nog geen besluit)
GOV-P01: drie normlagen: centraal normatief (Core), implementatiestandaard (Template), lokale domeinverantwoordelijkheid (app); historische ontwerp- en acceptatiebronnen behouden als niet-normatieve momentopname. Tegenstrijdigheid stopt risicovol werk; geen stilzwijgende voorrang over geaccepteerde uitzonderingen.
GOV-P02: centrale index op Core met norm-ID, eigenaar, normniveau (verplicht/aanbevolen/optioneel), toepassingsscope, gezaghebbend pad en versie-/compatibiliteitsbereik. Gebruik bestaande ARCHITECTURE, CONTRACTS, RELEASING, PLATFORM-ACCEPTANCE als normbron waar passend; geen nieuw document alleen voor herformulering. Leg uitzonderingen vast met ID, motivatie, toepassingsbereik, impact, bewijs, acceptant en herbeoordelingsmoment. Houd besluiten append-only of expliciet superseded, geen stil hernummeren.
GOV-P03: algemene AGENTS/CLAUDE-regels één keer centraal, lokale AGENTS compacte verwijzing + domein-/fasegrens; behoud bestaande CLAUDE-ingang via gecontroleerde verwijzing voor compatibiliteit. Geen mutable main-link als enige bron voor versiegebonden technische API; gebruik officiële releasepin voor contract dat afnemer daadwerkelijk gebruikt; actuele governancebeleid en afwijkingen via aangewezen index en wijzigingslog.
GOV-P04: scheid governance-doc PR van runtime PR. Doc-only: diff-scope, Markdown/links, besluittrace en review; geen app/cachebump. Core huidige workflow start volledige tests bij PR; geen workflow-/required-checkwijziging zonder apart ontwerp en toestemming; liever concept op branch tot gebundelde review. Runtime: gerichte lokale/CI per bundel, alle bestaande verplichte releasechecks daadwerkelijk uitgevoerd en geslaagd op exacte releasehead, fysieke poorten apart. Bestaande verplichte releasechecks, volledige testsuites, main-vangnetten en deploymentcontroles blijven ongewijzigd totdat een gelijkwaardig alternatief onafhankelijk bewezen én formeel geaccepteerd is, inclusief afzonderlijke autorisatie voor workflow-/instellingwijzigingen waar vereist. Impactselectie is aanvullend en mag geen verplichte check wegselecteren; bij onbekende impact volledig uitvoeren. Crypto D75/D85: volledige jobs tests en validate-core-pin op actuele releasehead, geen quick-only of skipped job als acceptatie; main-push en Pages-verificatie behouden. Ongewijzigde runtime kan bestaand bewijs hergebruiken na aantoonbare tree-scope uitsluitend binnen reeds geaccepteerd bewijsbeleid; geen automatisch PASS of vervanging van verplichte releasechecks.
GOV-P05: één Governance-project voor Core en Template voorlopig; aparte projecten alleen bij voldoende zelfstandig runtimewerk en expliciet besluit. Acht apps eigen project. WP6 levert alle elf instructiesets, ook Core/Template als optioneel inzetbare zelfstandige tekst. Toolneutrale overdracht met exacte refs, scope, AC en beperkingen; opdrachtgever houdt merge-/publicatierechten.
GOV-P06: WP5 eerst stabiele repos (Template na WP3; vijf bestaande apps parallel in afstemming), actieve #78 en drie nieuwe app-PR's alleen na herpeiling/afstemming; nooit ongevraagd upgraden. Voorstel gewichten ongewijzigd.

### Voortgang en acceptatiepoort
Voorlopige WP1-deelcriteria: A technische repo-inventaris compleet op genoemde momentopname; B document-/besluittrace inhoudelijk gevorderd, resterende expliciete status-/detailreview open; C risico-inventaris op hoofdlijnen gereed (G01–G19, later bijwerken); D projectinstructie-inventaris voor zover beschikbaar gereed met expliciete lacunes; E onafhankelijke nulmetingsreview open. Daarmee 3/5 WP1 concept-/inventarisatielevering = 9 procentpunten volgens voorgestelde gelijke deelgewichten; geen formele of onafhankelijk gevalideerde programmaprogressie. WP2–7 niet gestart als geaccepteerde implementatie; GOV-P01–P06 uitsluitend voorbereid voor review. Volledige technische WP1-afsluiting vereist resterende brontrace, statusreconciliatie en onafhankelijke review (geen claim dat eigen diffcontrole onafhankelijk is). Eerste acceptatiemijlpaal nog niet bereikt. Geen nieuwe CI, geen PR, geen merge of publicatie.


## Verdieping WP1 — acceptatiebewijs, actuele refs en bronreconciliatie (4 december 2026)

Deze sectie heeft voorrang voor de *status* ten opzichte van voorgaande momentopnamen; de oorspronkelijke brongegevens blijven als audittrail staan. Geen nieuw geaccepteerd technisch contract of formele governanceacceptatie.

### 1. Improvement-programma: formele besluiten en T6 onafhankelijk herleid

- [Opdrachtgeverakkoord #74](https://github.com/Gertjun/PWA-Core/pull/74#issuecomment-7393900730): exact de zeven technische kandidaten uit het definitieve voorstel, T0–T4, D1–D5 inclusief beperkingen, WP6.10 uitstel, T5 na publicatie, centrale docs-integratie en #75 CI-only zonder Core-release, zes appkandidaten (Template plus vijf productie-apps) gemerged/publicatieautorisatie. Geen algemene vrijgave voor toekomstige versies.
- [Integratie- en T6-registratie #71](https://github.com/Gertjun/PWA-Core/pull/71#issuecomment-7394299370): Template bronintegratie expliciet geaccepteerd met Pages NVT. Alle vijf productie-apps gemerged en gepubliceerd; T6 bevestigd. Registreert afwijking in vrijgavevolgorde: na vervolgverzoek resterende merges uitgevoerd vóór afronding alle voorafgaande deploymentcontroles; de uiteindelijke T6-controle omvat alle vijf exacte heads. Geen nieuwe toestemming afleiden uit deze specifieke eerdere vrijgave.
- [T6-run 47217726115](https://github.com/Gertjun/PWA-Core/actions/runs/47217726115) job 144651546996, bewijsbranch b75868452a43b118220d9dd21b8ac77836b2f610, tree 2fd3a20a07590b8b61c61ba84882aa8f0ad1c0ad: jobmetadata én werkelijke logregels direct gelezen. PASS PUBLIC_BYTES en PASS PUBLIC_BOOT per vijf exacte merges, 45+63+51+198+47=404/404 bestanden. 5/5 Chromium bootproeven. Uitsluitend publieke GET, lege geïsoleerde contexten; bootproef met geblokkeerde serviceworkers, geen productiekluis, echte sync of fysieke platformacceptatie. Dit is historisch deploymentbewijs op de exacte genoemde heads op 3 december, geen nieuwe live-audit of bewijs van huidige site na toekomstige wijzigingen.
- T5 blijft open; WP9.6 en WP9.10 blijven open. D2 WP6.10 uitgesteld, niet voltooid; D1/D3/D5 specifieke performancebeperkingen, 10%-reviewgrens blijft; D4 Vaste Lasten twee apparaten bijwerken vóór gebruik schema 3/4, bestaande veilige schrijfblokkade en normale updateherhaalroute behouden. WP9.10 niet automatisch afgesloten.
- Bestaande [definitieve voorsteltekst](https://github.com/Gertjun/PWA-Core/blob/5feed396cb7c96a2afdd6268599d7e39b72c26d2/docs/improvement-program/DEFINITIEF-ACCEPTATIEVOORSTEL.md) blijft een historische voorstelbron, geen actuele statusindex. G08/G15 status gereconcilieerd in governance-nulmeting, broncorrecties nog niet geïmplementeerd; later actuele stand verwijzen naar aantoonbaar bewijs, zonder historische passages te herschrijven alsof ze destijds al akkoord waren.

### 2. D29 en officiële Core v1.8.0

PR #77 gemerged, exacte finale releasehead 833f3182913cad633c1eb6ffebe6713de1ace299 / tree 0a5715b89fe8bcb8b5e06a4e2d661312057f8e7c, technische kandidaat f74e42715d427130e6f9c208b437ec35c3ee3fea. GitHub mergecommit 5feed396cb7c96a2afdd6268599d7e39b72c26d2 bevat expliciete registratie van opdrachtgeveracceptatie op 4 december. [PR #77](https://github.com/Gertjun/PWA-Core/pull/77) vermeldt releasehead-CI 47293740878 success. Op de officiële mergecommit/tag de [Core-checks 47294841091](https://github.com/Gertjun/PWA-Core/actions/runs/47294841091), job 144911741273, daadwerkelijk gelezen: 228 tests, 228 pass, 0 fail, 0 skipped; 21 SHA-256-checksums geldig; releasevalidator v1.8.0 OK; PASS merge restore browser confirmation, retained password and combined data. Release-run 47295223571 success, release immutable en twee assets aanwezig, tag wijst naar main. Geen eigen ZIP-herberekening of nieuwe test.
 
Officiële contractbron [MERGE-RESTORE.md op v1.8.0](https://github.com/Gertjun/PWA-Core/blob/v1.8.0/docs/MERGE-RESTORE.md). Directe codelezing js/core/vault-factory.js op exacte tag, restoreBackup(): updateSyncMeta({dirty:true,keyDirty:true,force:true}) voorafgaand aan merge/replace, behoud actuele key/wrapping bij opt-in merge, één revisieverhoging, persist en mode-resultaat. Hiermee komt beschreven contract overeen met releasecode. PR #78 gebruikt afwijkende gewone dirty sync zonder nieuwe force/keyDirty volgens eigen contract; compare diverged, ahead 3 / behind 1 (richting #78 naar release-main). PR #78 is geen officiële releasebasis. G14: bron van waarheid vastgesteld; voorstel oudere kandidaat expliciet als superseded markeren/sluiten na bevestiging Core-eigenaar en opdrachtgever; geen actie aan #78, geen herinterpretatie van de geaccepteerde #77, geen automatische merge. Geen brede veiligheids- of domeinhistoriegarantie; relevante app-reconciliatie, fysieke passkeys en echte sync apart.

### 3. Herpeiling actieve apps en documentbomen

Main-refs Core/Template/vijf bestaande apps en main-refs drie nieuwe apps ongewijzigd bij tweede peiling; actieve app-branches zijn doorgeschoven. PR #1 blijft de eerder geïdentificeerde ontwikkelroute; actuele runmetadata, README, lock, PROGRESS en waar aanwezig AGENTS op hieronder vastgelegde heads gelezen.

| Repo | Actuele ontwikkelhead bij herpeiling | Core-lock | Versie/status volgens README | Onafhankelijke runconclusie |
|---|---|---|---|---|
| Films-Series-Backlog | 5507c6c1e3c247de54d4ed007a7fac116912651d | 1.8.0 | 0.16.0 fase 3; 0–2 en D14/D15 geaccepteerd, fase 3 niet geaccepteerd | 47316765084 success |
| Project-Tracker | 0642f8e2e9f788905af48d1be7c3a818604369fc | 1.8.0 | fase 0 op fed524b32a1abc102ddf8d9b11246f44ddc3cb10 geaccepteerd incl. PT-D01–12, fase 1 gestart | 47318108998 success |
| Chemical-Engineering-Toolbox | 0f8fbc6d152f1798473be3ac2110cea95cb4a248 | 1.8.0 | 0.1.1 fase 1 eindvalidatie; fase 0 op a2167d6d17226b658fafffd0d1d1d582a456021f geaccepteerd incl. ET-D01–10 | 47317618023 success |

Geen nieuwe faseacceptatie op basis van runmetadata. Chemical README bevestigt unieke app-identiteit; beide nieuwe fundamenten nog niet formeel vrijgegeven; G16 demo-identiteitsrisico geldt specifiek voor oude main/templatebasis en vóór formele fundamentele acceptatie; actuele pin op actieve branch is niet de oude 1.6.0. De lockdistributie over de negen onderzochte ontvangers bij herpeiling is zes op 1.6.0 en drie op 1.8.0. Geen inhoudelijke app-ontwikkeling door Governance. Niet ongevraagd met actieve #1-branches concurreren.

Volledige Git-documentbomen van nieuwe apps main vs ontwikkelhead gecontroleerd (niet afgekapt): alle drie main-bomen hebben de 13 geërfde Markdown/workflowpaden. Films heeft acht oude Template-docs verwijderd (NOTES, WISHLIST, zes docs), 25 nieuwe documentpaden; eigen AGENTS, CLAUDE, DECISIONS en roadmap. Project Tracker heeft 16 nieuwe documentpaden (incl. AGENTS/fase-1), geen verwijderingen; Chemical 12 nieuwe documentpaden, geen verwijderingen en nog geen AGENTS op genoemde head. Dit zijn diff-inventarisaties, geen oordeel dat eerdere verwijderingen onrechtmatig waren. G21: controleer herkomst en dekking van reeds vervangen Template-docs bij Films, niet blind opnieuw introduceren.

### 4. Aantoonbare duplicatie

De volgende zeven bestanden hebben in PWA-Template, Project Tracker en Chemical Engineering Toolbox op hierboven genoemde exacte heads dezelfde Git-blob SHA. Dit is byte-identiteit, niet slechts overeenkomst in titel:

| Bestand | Blob-SHA |
|---|---|
| CLAUDE.md | bb3bb6c67ad7d2fce7752ecc0eb742d1271d8d4c |
| docs/CLAUDE-INSTRUCTIES.md | c1856d3c674a7fb205016bc9f7a0bbade18fa41c |
| docs/ONTWIKKELSTANDAARD.md | 5145f313f919d6f2d49f5f1b3a122f3e2e62f62b |
| docs/PWA-CORE-ARCHITECTUUR.md | addb68eccc4a25848774e8bd5602f10d9c556e3a |
| docs/PWA-CORE-CONTRACTS.md | 9deacdf2c8543662c44c999d9d7de50ae589b1cd |
| docs/SHARED-CORE.md | 631cda70dcbe5c3ff3254b6b5ea7448276d8bbc0 |
| docs/STARTPROMPT.md | e67fa095901e7c571ee3ae3e40960fe9898473bc |

G01/G05/G07/G18 nader bewezen: 21 exemplaren van zeven inhoudelijk identieke bestanden, dus 14 extra kopieën binnen deze drie repositories. Niet alle zeven bestanden zijn louter generieke normen (STARTPROMPT, ONTWIKKELSTANDAARD en SHARED-CORE bevatten setup-/pilot-/historische inhoud). Voor verwijdering per sectie classificeren: norm, template-implementatie, lokale toepassingsinstructie, historische bewijsbron. Bronpin bewaren. WP2/4/5: link/verwijzing met compatibiliteitsbereik waar mogelijk, geen verwijdering in WP1.

### 5. CI-inventaris en ontwerpgrenzen

Alle 10 technische hoofd-/ontwikkelworkflows direct gelezen. Core test.yml en Template test.yml gewone PR-/push-trigger; Crypto tests.yml concept-PR quick/ready volledige regressie; vijf bestaande Improvement-apps (incl. Crypto) en Template hebben extra upgrade/performancepaden met historische branchvoorwaarden; exacte voorwaarden:
- Template: feature/pwa-improvement-phase-3 (prestatie/upgrade).
- Energie: feature/pwa-improvement-phase-5.
- Vaste Lasten: feature/pwa-improvement-phase-4-pilot.
- Games: claude/pwa-improvement-phase-6.
- MW4: claude/pwa-improvement-phase-7.
- Crypto: feature/pwa-improvement-phase-8 (head_ref/ref_name).
- Films en Project Tracker paths-ignore voor **/*.md en docs/**, op PR/push. Chemical geen paths-ignore. Project Tracker en Chemical checkout expliciete kandidaat-SHA en controleren HEAD; de andere workflows niet zonder nadere analyse als exacte-head checkout claimen (PR merge-ref mogelijk).
- G20 hoog: historische branchvoorwaarden maken extra regressie/upgradebewijs niet vanzelfsprekend voor volgende releasebranches; behoud bestaande proeven, vervang selectie pas via onafhankelijk bewezen en formeel geaccepteerd gelijkwaardig impact- en acceptatiebeleid (GOV-P04/N14). Alle bestaande verplichte releasechecks, main-vangnetten en deploymentcontroles blijven gelden. Geen onnodige herhaling van historische meting, wel bewuste herbeoordeling bij relevante wijzigingen.
- G22 middel: generieke docs/** uitsluiting kan uitvoerbare prototypes/fixtures/assets verbergen. Doc-only classificatie baseren op daadwerkelijke diff en gebruik (incl. uitvoerbare docs); required check mag niet permanent pending of ongemerkt skipped raken. Geen workflowwijziging nu. WP3 voorstel: één stabiele verplichte poort, fail-closed classifier, lichte doc-check, volledige relevante tests bij onbekende/risicovolle diff; eerst shadow/meetfase, expliciete besluitvorming, geen tests verwijderen of required checks versoepelen. Classifier moet base/head, rename/delete, merge ref, dispatch en onbekende paden veilig afhandelen.

### 6. Verdiepte normtrace en inventarisgrens

Aanvullend gelezen: Core Improvement MASTER-PLAN, ACCEPTATIE-EN-RISICOS, FASE-1/2, WP9-PRESTATIES-DOCUMENTATIE, WP9-AUDIT-INTEGRITEIT, WP9-HERSTELBEWIJS-ACTUEEL, WP9-HERSTEL-COMPATIBILITEIT, tests/acceptance en tests/browser-pairing README; Template SHARED-CORE en STARTPROMPT; Crypto MOBILE-FIRST-DESIGN en tests/README; VL tests/README; vijf PWA-FASE/pilot-documenten; nieuwe apps VALIDATION. Exacte repo-refs hierboven. Gelezen op relevante hoofdstukken, niet elk historisch bewijsrecord of iedere appfunctie opnieuw beoordeeld. De onderstaande trace is een bronregister op norm-/themaniveau voor WP2, niet het volledige migratiebewijs voor latere bronwijzigingen.

| Norm-ID voorstel | Invariant die behouden blijft | Gezaghebbende bron / aanvullend bewijs | Lokale toepassing |
|---|---|---|---|
| N01 | verplicht: offline-first, statische frameworkloze modulaire PWA, Engelse technische naamgeving, geen remote Core-import/CDN, officiële lokale pin | Governance-projectinstructies § Architectuur en kwaliteitsstandaarden; Core ARCHITECTURE, DECISIONS D1–D4/D8, RELEASING; Films en PT AGENTS.md; Chemical README.md (primaire refs in R04) | Template setup, app-eigen Core-pin; netwerk uitsluitend voor functies die dat vereisen, geen online afhankelijkheid voor normale lokale werking |
| N02 | app-eigen unieke prefix/scope/pad, geen wijziging bestaande identiteit zonder toestemming | Core CONTRACTS §2/3, Improvement WP9-HERSTEL-COMPATIBILITEIT Identiteitscontract | app config en schema, Template demo nooit productie |
| N03 | versleuteling, wachtwoordfallback, PRF-32 bytes, veilige sessie | Core CONTRACTS §3, D9/D11/D15–D19, PLATFORM-ACCEPTANCE | native iPhone/iPad/Windows bewijs apart |
| N04 | gevalideerde revisie en opslagbevestiging, cross-tab en lock/retry | Core CONTRACTS §3.1.1, STORAGE-WRITE-QUEUE-DESIGN, D15/D16; Improvement FASE-1 | app-adapters en synthetische regressies |
| N05 | multi-vault isolatie | Core D17, MULTI-VAULT-DESIGN, CONTRACTS multi-vault | VL gezamenlijke/eigen kluizen; geen kruislingse credentials |
| N06 | veilige beperkte QR-koppeling, geen logs/tokens | Core D20/D24/D25, CONTRACTS apparaatkoppeling, browser-pairing README | app eigen identiteit, platformtest |
| N07 | gedeelde origin niet harde security-isolatie | Core tweede D18 (gedeelde origin), ARCHITECTURE, APP-ACCEPTANCE-MATRIX | serviceworker-scope/cache en CSP app-eigen |
| N08 | tombstones en oude schema's beschermen, geen stille datafix | Core CONTRACTS §5–7, APP-PAYLOAD-VALIDATION, D26, Improvement H-poorten | domeinvalidator opt-in, schema-/historiecontract per app |
| N09 | historiebehoud opt-in, actuele credentials bij merge-restore, fail-closed remote | Core D28/D29, HISTORY-RECONCILIATION, MERGE-RESTORE op v1.8.0 | Films D11–D14; PT/Chemical eigen historie zodra fase dit toestaat |
| N10 | veilige sync en privacybewuste status/mutatietijd | Core CONTRACTS §4, D27, Improvement FASE-1 | Crypto/VL eigen adapters; per kluis waar toepasselijk |
| N11 | verplicht: offline-first app-shell en lokale gegevensbediening na geslaagde installatie, veilige offline heropening en gegevensbehoud bij update; stabiele app/cacheversie, app-eigen precache, geen sibling cacheverwijdering | Governance-projectinstructies § Architectuur en kwaliteitsstandaarden; Core ARCHITECTURE/RELEASING en ROADMAP #4; Improvement WP9-AUDIT-INTEGRITEIT, WP9-HERSTEL-COMPATIBILITEIT | alle app-workers; netwerkafhankelijke sync/externe diensten met expliciete offlinegrenzen; VL legacy updatebeperking D4 |
| N12 | immutable release, exacte dispatch-SHA, manifest/checksum, aparte PR | Core D5–D14, RELEASING | pin/precache, lokale distributie; geen automatische upgrade |
| N13 | geen productiegegevens of secrets in ontwikkeling; minimale CI-rechten | Core CLAUDE, tests/acceptance README; Improvement WP9-AUDIT-INTEGRITEIT | synthetische fixtures, read-only checkout |
| N14 | gerichte tests per bundel; alle bestaande verplichte releasechecks, volledige regressiejobs, main-vangnetten en deploymentcontroles behouden totdat gelijkwaardig alternatief onafhankelijk bewezen en formeel geaccepteerd is | Crypto DECISIONS.md D75/D85, tests/README; Core CLAUDE; Improvement T0–T4/T6 en #74 akkoord | app-specifieke testpiramide behouden; Crypto tests en validate-core-pin daadwerkelijk groen op exacte releasehead, geen quick-only/skipped vervanging; impactselectie aanvullend |
| N15 | fysieke platform- en praktijktests afzonderlijk van synthetisch bewijs | Core PLATFORM-ACCEPTANCE, D7/D12; Improvement ACCEPTATIE-EN-RISICOS en VRIJGAVE-ZONDER-VOORAFGAANDE-PRAKTIJKTEST | T5 uitstel alleen expliciet per release, geen algemene vrijstelling |
| N16 | prestatiebewijs op vergelijkbare scope, 10%-reviewgrens en expliciete afwijkingen | Improvement WP9-PRESTATIES-DOCUMENTATIE, D1–D5, #74 akkoord | app-specifieke samples en bekende beperkingen |
| N17 | verplicht: Nederlandstalige gebruikersinterfaces (inclusief meldingen en foutteksten), Engelse technische naamgeving; mobile-first, shared shell, thema's, privacy, toegankelijke bediening en grafieken | Governance-projectinstructies § Architectuur en kwaliteitsstandaarden; Template docs/CLAUDE-INSTRUCTIES.md regel 21; Films en PT AGENTS.md regel 2; Core D23, Improvement FASE-2, Template ONTWIKKELSTANDAARD, Crypto MOBILE-FIRST-DESIGN | native schermlezer/zoom/touch apart; app-eigen inhoud; geen gedwongen hernoeming van legacy API's/IDs/schema's |
| N18 | documentatie verleden/heden/toekomst, stabiele besluit- en W-ID's | Core D21/D22, Template D5, app DECISIONS en ROADMAP | link/alias ipv stil hernummeren; historische bewijsbron behouden |
| N19 | expliciete autorisatie per merge/release/Pages, no data/settings/delete | Core D3/D13, CLAUDE, Template D9, Crypto D64, VL D20, app AGENTS | exacte geaccepteerde head; afwijking vereist nieuw akkoord |
| N20 | domeincorrectheid eigen verantwoordelijkheid | acht app-architecturen, besluitregisters, fase-/validatiedossiers | Crypto financiële referenties; Energie meet-/tariefdata; VL rekenregels; Games/MW4 historie/catalogus; Films causaliteit; PT planning/CPM/EVM; Chemical eenheden/methodebron/toleranties |
| N21 | technische acceptatie onderscheiden van publicatie en werkelijke deployment | Improvement definitief voorstel, #74 akkoord, #71 T6, T6-joblogs | exacte main/tree/pin, publieke bytes en boot, Template Pages NVT |
| N22 | compact AI-instructiekader, toolneutraal, centrale bronverwijzing | bestaande CLAUDE/AGENTS en Governance-opdracht | geen veranderlijke pin/voortgang in permanente instructies; repo-instructies kunnen actuele fasegrenzen bevatten |

Alle 22 norm-ID's zijn **voorstelidentificaties**, geen vervanging van bestaande D-/W-/WP-ID's. Indien een beleidsregel nog niet centraal bestaat, volgt expliciete WP2-ontwerpkeuze. Bronnen met oude kandidaatstatus blijven historische bewijsbronnen. Per documentwijziging in WP3–5 moet een gedetailleerde vóór/na-trace inclusief niet-verplaatste unieke regels en eventuele afwijking worden gecontroleerd; geen verwijderingsautorisatie uit deze inventaris.

### 7. Projectinstructies, besluitvoorbereiding en voortgang

Opnieuw gezocht naar eerdere exacte ChatGPT-instructies. Eerdere afleveringen van drie compacte sets zijn bekend, maar geen volledige verifieerbare tekst van de actuele instellingen teruggevonden. Eerdere gemelde lengtes niet gebruiken als bewijs; WP6 meet de daadwerkelijk opgeleverde tekst. Geen instelling gewijzigd. Voor zover beschikbaar is de broninventaris gereed; live vergelijking met oude projectinstellingen blijft expliciete beperking. De huidige Governance-opdracht en de repositorybronnen zijn voldoende om WP2/3 inhoudelijk te ontwerpen; WP6 zal ontbrekende sets uit de geaccepteerde bronnen opstellen en eventuele nog aangeleverde oude tekst vergelijken.

Voorlopig WP1 A/C/D gereed volgens eerder voorgestelde vijf gelijke deelcriteria; B op norm-/documentniveau uitgewerkt inclusief release- en acceptatiereconciliatie, nog finale volledigheidscontrole op bronsecties en expliciete restlijst; E onafhankelijke review open. Conservatief blijft 3/5 = 60% WP1 voorlopige werkoplevering, 9% programma; geen formeel geaccepteerde voortgang. Niet verhogen op basis van aantal gelezen documenten. GOV-P01–P06 blijven voorstel. Volgende poort: finale bron-/tracecontrole, onafhankelijke documentreview op exacte governancehead en voorstel WP1/WP2. Geen CI-workflow gestart, geen PR/merge/publicatie, geen wijziging aan actieve app-/Core-PR's, geen productiegegevens of SyncData-inhoud benaderd.


## WP1 — finale broncontrole en acceptatiekandidaat (4 december 2026)

Status: inhoudelijke nulmeting gereed voor afzonderlijke review; WP1 nog niet onafhankelijk inhoudelijk gevalideerd of formeel geaccepteerd. Deze sectie vervangt eerdere *actuele status* en voortgangspercentages, niet historische momentopnamen. Basis Core-main 5feed396cb7c96a2afdd6268599d7e39b72c26d2 blijft ongewijzigd.

### Laatste herpeiling en bronregister

Core-main en officiële immutable v1.8.0, Core PR #78 en issue #68, Template-main en vijf bestaande app-main refs ongewijzigd sinds vorige peiling. Drie nieuwe apps hebben nog steeds concept-PR #1; hun main-refs zijn ongewijzigd en ontwikkelheads zijn doorgeschoven:

| Repo | Actuele ontwikkelhead bij finale peiling | Core-lock | README-status | Onafhankelijke runconclusie |
|---|---|---|---|---|
| Films-Series-Backlog | 31b2d15fab32124267bd9629b5f7f8a630657b66 | 1.8.0 | 0.17.0, fase 4 gestart, fase 0–3 formeel geaccepteerd | 47320171986 success |
| Project-Tracker | 5f326a7df7e446832d5fac38d65c2e40b26b32fd | 1.8.0 | 0.1.0, fase 0 geaccepteerd, fase 1 kandidaat, pairing-validatie nog vereist volgens README | 47319408297 success |
| Chemical-Engineering-Toolbox | 4521f55eabe023c8c089599e9e0bd6c7557cac96 | 1.8.0 | 0.2.2, fase 0–1 geaccepteerd (20%), fase 2 kandidaat, geen formeel vrijgegeven methoden | 47320354904 success |

Runconclusies zijn metadata op genoemde heads, geen nieuwe appacceptatie of garantie dat iedere step is uitgevoerd. Core-lockverdeling zes op 1.6.0 en drie op 1.8.0. Geen actuele appwijziging door Governance. Herpeil vóór elke toekomstige wijziging, bevries nulmeting op de hier genoemde refs.

Geautomatiseerde bronbestandscontrole: voor tien exacte Git-trees (niet afgekapt) is een vooraf geselecteerde set van 119 norm-, domein-, beleid-, status- en workflowbronpaden gecontroleerd op blob-aanwezigheid; 119/119 aanwezig, 0 ontbrekend. Dit is directe GitHub API verificatie, niet een algehele linkcrawl of onafhankelijk semantisch oordeel. Bronregister hieronder; elk pad hoort bij de expliciete hoofd-/ontwikkelref hierboven of eerder in deze nulmeting. Gebruik repo + volledige SHA + pad voor stabiele verwijzing; geen afhankelijkheid van een bewegende ontwikkelbranch.

| Repo | Aantal | Gecontroleerde bronpaden |
|---|---:|---|
| PWA-Core | 26 | README.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, CLAUDE.md; docs/ARCHITECTURE.md, CONTRACTS.md, RELEASING.md, PLATFORM-ACCEPTANCE.md, APP-ACCEPTANCE-MATRIX.md, APP-PAYLOAD-VALIDATION.md, HISTORY-RECONCILIATION.md, MERGE-RESTORE.md, MULTI-VAULT-DESIGN.md, STORAGE-WRITE-QUEUE-DESIGN.md; docs/improvement-program/{ACCEPTATIE-EN-RISICOS,FASE-1,FASE-2,WP9-AUDIT-INTEGRITEIT,WP9-PRESTATIES-DOCUMENTATIE,WP9-HERSTEL-COMPATIBILITEIT,DEFINITIEF-ACCEPTATIEVOORSTEL,VRIJGAVE-ZONDER-VOORAFGAANDE-PRAKTIJKTEST}.md; tests/acceptance/README.md, tests/browser-pairing/README.md; .github/workflows/test.yml |
| PWA-Template | 11 | README.md, CLAUDE.md, DECISIONS.md, CHANGELOG.md; docs/{ONTWIKKELSTANDAARD,PWA-CORE-CONTRACTS,PWA-CORE-ARCHITECTUUR,SHARED-CORE,STARTPROMPT,CLAUDE-INSTRUCTIES}.md; .github/workflows/test.yml |
| Cryptotracker | 11 | README.md, ARCHITECTUUR.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, CLAUDE.md, tests/README.md; docs/{MOBILE-FIRST-DESIGN,FINANCIAL-REFERENCE-CASES,PWA-FASE-8}.md; .github/workflows/tests.yml |
| Energieverbruik | 8 | README.md, ARCHITECTUUR.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, CLAUDE.md, docs/PWA-FASE-5.md, .github/workflows/test.yml |
| Vaste-Lasten | 9 | README.md, ARCHITECTUUR.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, CLAUDE.md, docs/PWA-PILOT-FASE-4.md, tests/README.md, .github/workflows/tests.yml |
| Games-Backlog | 9 | README.md, ARCHITECTUUR.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, CLAUDE.md, docs/PWA-FASE-6.md, docs/WP6.10-HISTORIE-ONTWERP.md, .github/workflows/test.yml |
| MW4-CAMO | 9 | README.md, ARCHITECTUUR.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, CLAUDE.md, docs/PWA-FASE-7.md, docs/CAMO-AUDIT.md, .github/workflows/tests.yml |
| Films-Series-Backlog | 12 | README.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, AGENTS.md; docs/phase-0/{DECISIONS,PROGRESS,VALIDATION}.md; docs/{phase-2,phase-3,phase-4}.md; .github/workflows/test.yml |
| Project-Tracker | 12 | README.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, AGENTS.md; docs/phase-0/{DECISIONS,PROGRESS,VALIDATION,HISTORY,PLANNING-ANALYTICS}.md; docs/phase-1.md; .github/workflows/test.yml |
| Chemical-Engineering-Toolbox | 12 | README.md, DECISIONS.md, ROADMAP.md, CHANGELOG.md, CLAUDE.md; docs/phase-0/{DECISIONS,PROGRESS,VALIDATION,SOURCES}.md; docs/phase-1/PROGRESS.md, docs/phase-2/PROGRESS.md; .github/workflows/test.yml |

Padnotatie met accolades is een compacte opsomming, niet een letterlijk pad; alle paden afzonderlijk gecontroleerd. De expliciete primaire bronrefs en exacte boomfilterdefinitie staan in R04 hieronder; die zijn leidend voor reproductie van deze 119 bronpaden. SyncData buiten inhoudelijke scan gehouden. Bronindex is geselecteerd op governance-relevantie; volledige Git-documentbomen zijn eerder geïnventariseerd. Niet ieder historisch document, iedere appfunctie of elke testregel opnieuw geaudit.

### Nadere traceerbaarheid van overlap en unieke regels

Directe inhoudsvergelijking Core CONTRACTS (388 regels) versus Template PWA-CORE-CONTRACTS (257 regels): 158 verschillende niet-lege, getrimde regels uit beide bestanden komen exact overeen. Template mist Core-secties 3.1.1 schrijfrevisies/tabbladexclusiviteit, 4.3 optionele syncdetails, multi-vault, apparaatkoppeling v2/v3 en optionele reconciliatie. Het oude document beschrijft release-extractie en pinning als nog niet ingericht. Core ARCHITECTURE (91 regels) en Template PWA-CORE-ARCHITECTUUR (79 regels) zijn geen byte-identieke documenten; laatstgenoemde bevat oude v1.0.0- en niet-gepinde setupstatus. Ook Core CONTRACTS bevat historische momentopnamen en een oude kandidaatstatus; normindex moet exacte release-/contracttoepasselijkheid scheiden van historisch bewijs. Geen blind verwijderen of nieuwste main-contract aan oudere afnemer opleggen. Behoud eventuele unieke Template-setupcriteria en historische bewijsstatus via bronpin en expliciete voor/na-trace in WP3/4. G01/G02/G03 en G18 bevestigd. Zeven exacte blobduplicaten en 14 extra exemplaren eerder vastgesteld; aantallen zijn momentopname, opnieuw meten vóór appintegratie.

Aanvullende domeintrace op relevante bronsecties:
- Crypto docs/FINANCIAL-REFERENCE-CASES.md F01–F12 e.a.: onafhankelijke fictieve referenties, ontbrekende koersen/onbekende waarde, FIFO per portefeuille, kasstromen en historische BTC-factor; het documentkopje testontwerp is historisch, uitvoering via gekoppelde tests/acceptatie. D3/D70–D74/D90 behouden; geen financiële uitkomst uit CI-status afleiden.
- Energie ARCHITECTUUR, D2–D10/D18/D29–D31/D37–D46, PWA-FASE-5: bronprioriteit, vaste IDs, negatieve meting niet automatisch ongeldig, kalender-/tariefgrenzen en bestaande kwaliteitsmeldingen. D3-beperking uit Improvement behouden.
- VL ARCHITECTUUR, D1/D2/D6–D16/D21, PWA-PILOT-FASE-4: kluisscheiding, prijs-/perioderekenregels, DATA_NEEDS en oudere client schrijfblokkade. D4 uit Improvement expliciet behouden.
- Games docs/WP6.10-HISTORIE-ONTWERP.md secties 1–6: alleen ontwerp, schema-10 niet geautoriseerd; geen nul of gereconstrueerde historie vóór betrouwbare observatie. D2 uit Improvement uitstel behouden.
- MW4 docs/CAMO-AUDIT.md Resultaten/Open/Controlelijst: bronconflicten niet automatisch overschrijven, onafhankelijke in-game bevestiging afzonderlijk, stabiele catalogus-ID's en D15/D16 vrijspeelregels behouden.
- Films hoofd-DECISIONS D11–D15 en fase-0 D01–D10: immutable events, optionele bronprovider/licentie/BYOK, bekende vs onbekende observaties, causale collectie-identiteit, geen stil terugrollen, privacybeperking D14 (volledige gegevensverzameling bewust wissen; geen per-record permanente erasure in deze release). Geaccepteerde fase-3 status volgens actuele README; fase-4 niet geaccepteerd.
- PT fase-0 DECISIONS PT-D01–12, HISTORY en PLANNING-ANALYTICS: fase-0 acceptatie vastgelegd in PROGRESS op fed524b32a1abc102ddf8d9b11246f44ddc3cb10; causaliteit/atomaire commandogrens, bevroren baseline, geplande/werkelijke/formele voortgang apart, onbekend niet nul, expliciete CPM/EVM/portabiliteit/privacygrenzen, geen teamserver of GitHub write. Geen impliciete nieuwe faseacceptatie.
- Chemical fase-0 ET-D01–10, SOURCES/VALIDATION en fase-2 PROGRESS: geaccepteerd ontwerp, pure SI dimension/quantityKind engine, affine/contextuele eenheden en expliciete invoer, bron/editie/licentie en modelbereik per methode, onafhankelijke referentiegevallen/toleranties, immutable opgeslagen methodeversies, geen stille herberekening, geen impliciete eigenschappen of veiligheidskritische certificering. Fase 2 kandidaat, geen methodevrijgave op basis van groen CI. Domeinbesluiten blijven lokaal.

G23 middel: PT en Chemical fase-0 DECISIONS-koppen/intro's noemen voorstellen of niet geaccepteerd ondanks latere formele fase-0 acceptatie in PROGRESS. Historische voorstellen behouden en actuele status expliciet verwijzen naar acceptatierecord; geen concurrerende correctie in actieve app-PR. De eerdere inventaris heeft nu G01–G23, deels verklaard/gereconcilieerd, geen geautomatiseerde sluiting van risico's.

### WP1 bronvolledigheid en overgangscriteria

Voor WP1 is het vereiste detailniveau een inventarisatie op norm-, document- en domeinbesluitniveau; een volledige paragraaf-voor-paragraaf vóór/na-trace is pas uitvoerbaar zodra in WP3–5 concrete wijzigingen worden voorgesteld. Elke kandidaat moet dan aantonen dat alle geaccepteerde regels van elk geraakt bronbestand behouden blijven, inclusief lokale afwijkingen; onbekende bronstatus of ontbrekende unieke regel blokkeert verwijdering. Dit is fasering van bewijs, geen versoepeling van acceptatie- of veiligheidscriteria. Alle WP1 hoofdthema's uit de opdracht gedekt in N01–N22. Verdere detailinventaris indien reviewer lacune vindt.

Projectinstructies: persoonlijke-contextzoekopdracht op eerdere sets leverde geen volledige exacte teksten op; actuele instellingen niet toegankelijk aangetoond. Governance-projectinstructies zelf beschikbaar; broninventaris van de repo-instructies en domeinregels is gereed. Geen exacte oude instructielengtes claimen. WP6 stelt 11 nieuwe sets op uit geaccepteerde bronnen, programmatisch gemeten; opdrachtgever vergelijkt desgewenst met actuele instellingen. Eventuele nog niet zichtbare lokale harde eis expliciet meenemen vóór definitieve acceptatie van die set. Geen instelling gewijzigd.

| WP1-criterium | Status | Bewijs / beperking |
|---|---|---|
| A Repository-/release-/branch-/PR-/issue-/CI-/pin-inventaris | Gereed op genoemde momentopnamen | 10 technische repos, SyncData alleen beleid; historische T6 en actuele refcontrole |
| B Document- en besluittrace | Inventarisatielevering gereed | 119/119 geselecteerde bronpaden aanwezig, 22 normcategorieën, acht domeintraces, oude/actuele bronstatus gescheiden; concrete migratietrace per gewijzigd bestand volgt in WP3–5 |
| C Duplicatie/conflicten/risico's | Gereed voor review | G01–G23, zeven byte-identieke documenten; status en maatregelen, geen risico als opgelost boeken zonder bewijs |
| D ChatGPT-instructie-inventaris voor zover beschikbaar | Gereed met beperking | repo-instructies en drie eerdere concepten bekend, exacte live tekst niet beschikbaar; WP6 bewaart geaccepteerde domeinregels |
| E Onafhankelijke documentreview en acceptatievoorstel | Open | voorstel hieronder gereed; geautomatiseerde bron-/diffchecks uitgevoerd; afzonderlijke inhoudelijke reviewer niet beschikbaar binnen uitvoerende chat |

Gewichten voorstel ongewijzigd 15/15/20/10/20/15/5. Voorlopig 4/5 WP1 deelcriteria als werkoplevering = 80% WP1 = 12 procentpunten totaal; formeel 0%. Geen onafhankelijk gevalideerd WP1-PASS. E blijft open, WP2 niet formeel gestart. WP1 15% pas na afzonderlijke review en expliciet akkoord. Bij reviewbevinding aanvullen vóór acceptatie.

### Eerste ontwerp- en acceptatievoorstel — klaar voor onafhankelijke review

Verzoek reviewer: toets onafhankelijk aan de oorspronkelijke Governance Program-opdracht WP1 en bevoegdheden, niet aan de eigen conclusies van de auteur. Lees dit document op exacte kandidaat-SHA (na commit doorgegeven), Core-main basis 5feed396cb7c96a2afdd6268599d7e39b72c26d2 en bronrefs. Controleer:
1. Scope en actualiteit: tien technische repos, drie actieve app-PR's en Core #78; SyncData alleen beleidsmatig, MES uitgesloten; snapshots niet als huidige status presenteren zonder herpeiling.
2. Brontrace: N01–N22 alle thema's, steekproeven plus risicogerichte volledige vergelijking van bronnen met hoge impact (pin, data/credentials/restore, CI, acceptatie, domeinwetenschap). G01–G23 onderbouwd, geen nieuwe norm als geaccepteerd voorgesteld. Ontbrekende bron of wezenlijke afspraak expliciet benoemen.
3. Bewijs: #74 akkoord, #71 T6, run/job 47217726115/144651546996 (404/404, 5/5, scopebeperking), D29 #77 officiële tag en code, #78 afwijking, WP6.10 en T5/WP9.6/WP9.10 open. Geen testbewijs fabriceren.
4. Ontwerpvoorstellen GOV-P01–P06: eigenaarschap, centraal normregister en lokale afwijkingen, releasegebonden contractreferentie versus actueel beleidsregister, doc-only controle zonder verplichte checks te verzwakken, projectindeling en integratievolgorde. Toets gewichten en exitcriteria op volledigheid, expliciete bevoegdheden en kostenefficiëntie.
5. Exacte diff Core-main versus kandidaat: uitsluitend governancedocumentatie toegevoegd; geen gewijzigde runtime/workflows, bestaande documenten, tags, instellingen of productiegegevens. Verifieer exacte kandidaat, tree en base; geen tests/merge/PR/publicatie door reviewer. Geef PASS/FAIL per criterium, bevindingen met bronpad/ref/impact en restbeperkingen. Geen heruitvoering van reeds exact aangetoond runtimebewijs nodig.

Na onafhankelijke positieve review: opdrachtgever accepteert WP1 op exacte kandidaat-SHA inclusief nulmeting, 23 bevindingen, 22 normcategorieën, bronbeperkingen, gewichten en WP-exitcriteria; start WP2 voor uitwerking GOV-P01–P06 als voorstellen. Niet tegelijk WP2-ontwerp formeel accepteren zonder diens volledige uitwerking. Geen merge, tag/release, Pages, repository-instellingen, runtimewijziging, branch-/PR-opruiming of SyncData-mutatie geautoriseerd. Geen nieuwe CI of PR gestart vanwege huidige Core PR-workflow; onafhankelijke read-only review kan op commit/tree plaatsvinden. Reviewresultaat afzonderlijk vastleggen met referentie naar beoordeelde commit; nieuwe inhoudelijke wijzigingen opnieuw beoordelen.


## Onafhankelijke review WP1 — gerichte correctieronde R01–R04 (4 december 2026)

Opdrachtgever heeft de onafhankelijke reviewconclusie en vier bevindingen aangeleverd. Advies: kandidaat c4c391290478dc003970c0de4b8726f4fe99ed71 (tree 2d9b19643fe5c57a311841b4e1f97697a813eb5e) nog niet accepteren; beperkte doccorrectie en gerichte herbeoordeling. Deze sectie documenteert de verwerking, niet een nieuw onafhankelijk reviewresultaat of formele acceptatie. Gewichten en WP-exitcriteria ongewijzigd. Geen volledige nulmeting of runtimevalidatie herhaald.

### R01 — expliciete ecosysteemeisen

N01, N11 en N17 hierboven inhoudelijk aangevuld; vaste projectvereisten offline-first, Nederlandse UI en Engelse technische namen zijn verplicht, niet slechts aanbeveling. Primaire bronnen: Governance-projectinstructies § Architectuur en kwaliteitsstandaarden (door opdrachtgever gegeven projectinstructie, niet als afzonderlijk GitHub-bestand aangetroffen); [Template CLAUDE-INSTRUCTIES.md regel 21](https://github.com/Gertjun/PWA-Template/blob/c6d93cad24d894a5bc231c58e0b11c262bac7922/docs/CLAUDE-INSTRUCTIES.md#L21); [Films AGENTS.md regel 2](https://github.com/Gertjun/Films-Series-Backlog/blob/31b2d15fab32124267bd9629b5f7f8a630657b66/AGENTS.md#L2); [PT AGENTS.md regel 2](https://github.com/Gertjun/Project-Tracker/blob/5f326a7df7e446832d5fac38d65c2e40b26b32fd/AGENTS.md#L2); [Chemical README.md](https://github.com/Gertjun/Chemical-Engineering-Toolbox/blob/4521f55eabe023c8c089599e9e0bd6c7557cac96/README.md#L3); Core docs/ARCHITECTURE.md regels 49/61 en ROADMAP.md #4 (primaire Core-ref). Offline-first geldt voor normale lokale functionaliteit na geslaagde installatie; sync en externe bronnen vereisen waar nodig netwerk en veilige offlineafhandeling. Geen automatische vertaling/hernoeming van bestaande technische identificaties, datacontracten of schema's. WP3 normindex, WP4 Template, WP5 apps, WP6 permanente instructies. Correctie geïmplementeerd; onafhankelijke herbeoordeling open.

### R02 — expliciet overnameregister bestaande restrisico's

Gemeenschappelijke bron voor alle onderstaande regels: [definitief Improvement-acceptatievoorstel, Restscope, regel 22](https://github.com/Gertjun/PWA-Core/blob/5feed396cb7c96a2afdd6268599d7e39b72c26d2/docs/improvement-program/DEFINITIEF-ACCEPTATIEVOORSTEL.md#L22), met [expliciet akkoord #74](https://github.com/Gertjun/PWA-Core/pull/74#issuecomment-7393900730). Dit register neemt bestaande risico's over, geen nieuwe acceptatie of automatische sluiting. De Core #2/#6 hieronder zijn ROADMAP-nummers, geen claim over GitHub-issue #2/#6. Verificatie op de primaire refs in R04, tenzij expliciet als live metadata/historisch bewijs aangeduid.

| Overname-ID | Bestaand restrisico en aanvullende bron | Verificatiestatus bij correctieronde | Eigenaar | Bestemming en sluitingsvoorwaarde |
|---|---|---|---|---|
| IR01 | Core ROADMAP #2 F08, regel 26: legacy-opruiming op apparaten bevestigen | ROADMAP op Core-main herlezen; codefix vermeld uitgevoerd, apparaatbevestiging niet aangetoond. Open volgens bron; geen toegang tot apparaten of echte gegevens | Core + opdrachtgever | Core ROADMAP #2 blijft gezaghebbend; WP7 fysieke restpunten. Sluiting pas na geverifieerde migratie en expliciete bevestiging veilige opruiming, geen automatische wisactie |
| IR02 | Core ROADMAP #6, regel 27: Crypto aanvullende read-only audit, legacy plaintext-opruiming | ROADMAP herlezen; auditafsluiting/gebruikershandeling niet aangetoond. Open volgens bron; geen productiegegevens gelezen | Core + Crypto + opdrachtgever | Core ROADMAP #6 en Crypto lokale audit; WP5/WP7. Afzonderlijke read-only review en expliciete gebruikershandeling na geverifieerde migratie |
| IR03 | Crypto ROADMAP W52, regels 76–77: versleutelwachtwoord wijzigen | Op primaire main nog als wens geregistreerd; bestaande korte wachtwoorden blijven werken. Geen nieuwe functionaliteits- of veiligheidstest | Crypto + Core | Crypto ROADMAP W52, WP5 overdracht; apart ontwerp/acceptatie voordat wachtwoord- of sleutelcontract wijzigt, geen lokale cryptografie |
| IR04 | VL ROADMAP W47 regels 12–18: stijlen/fonts/CSP en fysieke verificatie | Gedeeltelijk technisch afgerond volgens ROADMAP en WP9-AUDIT-INTEGRITEIT laatste sectie: scripts self-only, lokale SheetJS 0.20.3, offline XLSX bewezen; inline-stijlen, Google Fonts en fysieke verificatie nog geregistreerd. Geen nieuwe CSP-runtimeaudit | Vaste Lasten | VL ROADMAP W47, WP5; behoud bestaande functionaliteit en CSP-grenzen, afzonderlijk runtime-akkoord en passend bewijs vóór sluiting |
| IR05 | Python wheel-hashlock: Core WP9-AUDIT-INTEGRITEIT regels 93/157, VL .github/workflows/tests.yml regel 63 | Actuele VL-workflow op main direct gelezen: pip install playwright==1.63.0; volledige wheel-hashlock niet aangetoond. Historische Python dry-run/OSV 4 pakketten zonder gemelde advisories is beperkt bewijs, geen transitive hashlock | Vaste Lasten + Governance CI-eigenaar | WP3 dependencybeleid, WP5 VL; sluiting na gecontroleerde reproduceerbare lock/wheelhashes en geaccepteerde CI-verificatie, geen verzonnen hash |
| IR06 | Runner-OS, browserbinaries en CVE-scope: Core WP9-AUDIT-INTEGRITEIT regels 93–97/157 | Historisch 5 npm audits, 4 OSV-pakketten, containerdigest; niet alle runner-OS/binaries en eerdere transitieve Python-wheels gereconstrueerd. Geen actuele brede CVE-scan uitgevoerd; actuele volledige dekking niet aangetoond, niet als actuele kwetsbaarheid of CVE-vrijheid claimen | Governance CI/security + betrokken repo-eigenaren | WP3 security/CI-scope en WP7 restregister; gecontroleerde actuele scope en risicoafweging, bewijs per omgeving; geen universele vrijclaim |
| IR07 | Template-main-beveiliging: Core WP9-AUDIT-INTEGRITEIT regels 37/157 | Historische onbeschermde main opnieuw bevestigd via GET /repos/Gertjun/PWA-Template/branches/main: protected=false, protection.enabled=false, geen required contexts; GET /rulesets: []; /rules/branches/main niet toegestaan door connector. Geen claim over onzichtbare organisatie-instellingen. Main exact c6d93cad24d894a5bc231c58e0b11c262bac7922. Geen instellingen gewijzigd | Template + opdrachtgever | WP4 voorstel branchbeveiliging, WP7 restregister; expliciete toestemming voor instellingenwijziging, daarna effectieve bescherming en vereiste checks aantonen |
| IR08 | Externe Claude-projectkopieën: Core WP9-PRESTATIES-DOCUMENTATIE regel 31 en vervolgregistraties | Historische bron meldt niet in zes Git-trees en geen geautoriseerde toegang; actuele externe inhoud/synchronisatie niet verifieerbaar, geen sluitingsbewijs. GitHub-documentatie is leidend, niet een externe kopie | Governance + opdrachtgever | WP6 instructies/overdrachtsinventaris en WP7; per externe kopie status/bron/versie verifiëren of expliciet buiten gebruik verklaren met opdrachtgever, geen ongevraagde externe mutatie |

IR01–IR08 zijn overname-identificaties, geen nieuwe G-bevindingen of dubbele takenlijst. Onderliggende ROADMAP-items blijven lokaal leidend; centrale register volgt eigenaarschap en bewijs. T5, WP6.10, WP9.6/WP9.10 en D1–D5 inclusief specifieke beperkingen blijven daarnaast ongewijzigd geregistreerd. Risico's mogen alleen met passend bewijs en vereiste acceptatie worden gesloten; een oncontroleerbare status is geen PASS. Correctie geïmplementeerd; onafhankelijke herbeoordeling open.

### R03 — harde bescherming bestaande CI-dekking

GOV-P04, N14 en G20 hierboven aangescherpt. Gezaghebbende concrete bron [Crypto DECISIONS.md D75/D85](https://github.com/Gertjun/Cryptotracker/blob/1850281b1072d0a03e99284b5a5a847d2e58207b/DECISIONS.md#L431) (D75 regels 431–434, D85 regels 496–497): concept alleen lichte checks; ready for review/dispatch volledige jobs tests en validate-core-pin aantoonbaar uitgevoerd en geslaagd op actuele head, geen quick-only/skipped job, main-vangnet en Pages-verificatie behouden. D85 bundelt definitieve code, versie, cache en documentatie vóór volledige regressie; herhaal bij falen of relevante wijziging conform D75/D85, geen acceptatie op oude commit. Geen impactselectie als vervanging voor bestaande verplichte checks, ook niet via doc-only classificatie, oude branchnamen, shadowmodus of groen aggregaat. Alle bestaande verplichte releasechecks, main-vangnetten, deploymentcontroles en overige geaccepteerde acceptatiepoorten blijven ongewijzigd totdat een gelijkwaardig alternatief onafhankelijk bewezen én formeel geaccepteerd is; geen afzonderlijke autorisatie voor instellingen of runtimewijziging impliciet afleiden. WP3 kan alternatieven ontwerpen en in shadowmodus toetsen zonder bestaande checks te vervangen. Historisch exact bewijs hergebruiken uitsluitend conform bestaande geaccepteerde regels; nieuwe releasehead moet aan de bestaande release-eisen voldoen. Geen CI/workflow of testsuite gewijzigd. Correctie geïmplementeerd; onafhankelijke herbeoordeling open.

### R04 — reproduceerbare primaire bronrefs en historische uitzonderingen

Bevroren primaire nulmetingsrefs voor het 119-padenregister en finale norm-/domeinbroninventaris. Dit zijn expliciete commits, geen bewegende branches; de onderstaande tabel vervangt de eerdere impliciete referentie naar 'hierboven'. Alle tien bomen zijn bij finale broncontrole niet afgekapt en 119/119 geselecteerde paden aanwezig.

| Bronrepository | Primaire nulmetingsref | Branch bij inventarisatie | Aantal geselecteerde paden |
|---|---|---|---:|
| Gertjun/PWA-Core | 5feed396cb7c96a2afdd6268599d7e39b72c26d2 | main / v1.8.0 | 26 |
| Gertjun/PWA-Template | c6d93cad24d894a5bc231c58e0b11c262bac7922 | main | 11 |
| Gertjun/Cryptotracker | 1850281b1072d0a03e99284b5a5a847d2e58207b | main | 11 |
| Gertjun/Energieverbruik | a10c65d7336bea7bc1991982aff0c3cfdea33057 | main | 8 |
| Gertjun/Vaste-Lasten | cf106a2dd3c7ea85a0705d651dfc095d560fe345 | main | 9 |
| Gertjun/Games-Backlog | 0609437d8f52fd6a06bb222e5892480b2265dd93 | main | 9 |
| Gertjun/MW4-CAMO | e4960d5d2569ce35cf0651ead1280456334abd9e | main | 9 |
| Gertjun/Films-Series-Backlog | 31b2d15fab32124267bd9629b5f7f8a630657b66 | feature/phase-0-design | 12 |
| Gertjun/Project-Tracker | 5f326a7df7e446832d5fac38d65c2e40b26b32fd | feature/phase-0-design | 12 |
| Gertjun/Chemical-Engineering-Toolbox | 4521f55eabe023c8c089599e9e0bd6c7557cac96 | feature/phase-0-design | 12 |

SyncData: beleidsmatige scope, private/default main metadata gelezen, geen technische nulmetingsref of bronpad wegens verbod op inhoudelijke inspectie. MES buiten scope. Governance-projectinstructies als opdrachtgeverbron expliciet niet-GitHub. Live repo-instellingen, PR-/runmetadata en commentaren zijn tijdgebonden API-bronnen, niet Git-blobgegevens.

Historische afwijkende refs (niet gebruiken als primaire ref voor de 119 paden):

| Bevinding / brongebruik | Repository en exacte afwijkende ref |
|---|---|
| Eerste document-, lock-, CI- en besluitinventaris van nieuwe apps | Films f51db1160f8e8880cf190491d197cd1053a53018; PT 0a58061994724874bb6bb7ca88475e023ad9dd89; Chemical a2167d6d17226b658fafffd0d1d1d582a456021f |
| Tweede herpeiling, workflows, documentboomverschillen en zeven identieke blobs | Films 5507c6c1e3c247de54d4ed007a7fac116912651d; PT 0642f8e2e9f788905af48d1be7c3a818604369fc; Chemical 0f8fbc6d152f1798473be3ac2110cea95cb4a248; Template primaire ref |
| Main-bomen ter vergelijking met tweede ontwikkelpeiling | Films a9079e7b975f20f3c7ec24f7ace99c672a64d089; PT 724f33c1b86cb7b7172a4739c395bb639ec769a4; Chemical e01c5e2377e1242733ad58a8d892a564b5b7ad14 |
| Core D29 alternatieve kandidaat en contractverschil | Core #78 0bd74f0242ae6cddb2baad4b5767cd71ee859710; base ae50b0827de2b474084a824dc7107e8eaf515b57; officiële #77 releasehead 833f3182913cad633c1eb6ffebe6713de1ace299 en technische kandidaat f74e42715d427130e6f9c208b437ec35c3ee3fea |
| Improvement formeel akkoord en oorspronkelijke kandidaatheads | Core documentatiehead cc9376736478d2133cbc55da4f58c682efc7f183 (#74); exacte zeven technische kandidaatheads en bases uit DEFINITIEF-ACCEPTATIEVOORSTEL.md op primaire Core-ref, merge-SHA's en T6-registratie hierboven; geen verwarring met latere main |
| Historische T6 publieke asset- en bootcontrole | Core b75868452a43b118220d9dd21b8ac77836b2f610, run 47217726115/job 144651546996; vijf app-main SHA's gelijk aan primaire refs; Template Pages NVT |
| Historische dependency-audit (IR05/IR06) | Core 9ccc85379b3e9d7158f5d4071fa90f1ee7c7661e, run 47197111424/job 144578171318 volgens WP9-AUDIT-INTEGRITEIT; in deze correctie bronregistratie gelezen, geen nieuwe audit-run |
| Geaccepteerde ontwerp-/fasebesluiten en eerder CI-bewijs | Exacte historische acceptatiecommits en run-ID's vermeld in het lokale PROGRESS/DECISIONS op primaire ref en eerdere tabellen; bronstatus onderscheiden van huidige kandidaat; geen nieuw bewijs aan een andere head toeschrijven |

Reproductie boomvergelijking: GET /repos/{owner}/{repo}/git/trees/{volledige SHA}?recursive=1; controleer truncated=false. Voor de drie nieuwe apps main-versus-tweede-ontwikkelhead vergelijking was de exacte documentpaddefinitie: type === "blob" EN (pad eindigt hoofdletterongevoelig op ".md" OF pad begint exact met ".github/workflows/"). Vergelijk per pad Git-blob-SHA; added = alleen in ontwikkelboom, removed = alleen in main-boom, changed = zelfde pad andere blob-SHA. Geen folder-/symlinkinterpretatie, geen semantische gelijkheid, geen runtimeclassificatie. Eerste brede inventaris gebruikte bovendien uitsluiting van paden beginnend met vendor/ of node_modules/ en workflowprefix ".github/workflows" (zonder vereiste slash); dit was een afzonderlijke eerste inventaris, niet de latere hoofdboomvergelijking. De 119-padencontrole gebruikt uitsluitend de expliciet opgesomde paden per repo uit het bronregister: type blob, exacte padmatch, geen algemene documentfilter; accolades uitvouwen tot individuele paden. De zeven byte-identieke documenten zijn op hun expliciete paden en historische refs via blob-SHA vergeleken. Uitvoerbare docs, illustraties, fixtures of andere niet-Markdown-bestanden kunnen buiten deze documentfilter vallen; filter is geen grond voor doc-only CI-vrijstelling.

Herpeiling bij R01–R04: Core-main en Template/vijf bestaande app-main refs nog gelijk aan primaire refs. Core heeft naast #78 nu ook concept-PR #79, feature/restore-preview, head 2bdd8162d466f8293003568a06e572aac42ac230, base 5feed396cb7c96a2afdd6268599d7e39b72c26d2, D30/PT-D13 optionele herstelpreview. Drie nieuwe app-PR's #1 nog open, actuele ontwikkelheads bij herpeiling: Films aacb1deecea74f2f9025a4340720f6cc7bf67c06, PT 393a0f72c7ce23424ecfae1ca68069438107a032, Chemical c62049b4fb1bbe2a9c71ab1a8c509b6829b5f3fb. Dit is uitsluitend branch-/PR-metadata; geen nieuwe inhoudelijke broninventaris of CI-/acceptatieclaim op die heads. Nulmeting blijft bevroren, WP2/WP5 herpeilen en afstemmen vóór concrete wijzigingen; #79 niet wijzigen. Correctie geïmplementeerd; onafhankelijke herbeoordeling open.

### Gerichte herbeoordeling en voortgang

| Bevinding | Gecorrigeerde locatie | Status |
|---|---|---|
| R01 | N01/N11/N17 en R01-bronverwijzingen | verwerkt, review open |
| R02 | IR01–IR08 overnameregister, bronnen, verificatiestatus, eigenaar en bestemming | verwerkt, review open |
| R03 | GOV-P04, N14, G20 en R03-bescherming | verwerkt, review open |
| R04 | bronregisterverwijzing, primaire refs, historische uitzonderingen, boomfilter | verwerkt, review open |

Reviewer: beoordeel uitsluitend R01–R04, de betreffende gewijzigde passages, bronverwijzingen en de exacte nieuwe kandidaatcommit/tree tegenover c4c391290478dc003970c0de4b8726f4fe99ed71 en Core-main. Controleer expliciete ecosysteemeisen, alle acht overnameregels (zes door reviewer genoemde groepen), behouden CI-poorten en reproduceerbaarheid. Controleer dat eerdere 23 G-bevindingen, 22 N-categorieën, WP-gewichten en beperkingen behouden zijn. Rapporteer per R01–R04 PASS/FAIL en resterende blokkades; geen herhaling van gehele nulmeting/runtimevalidatie. Afzonderlijke review en opdrachtgeveracceptatie blijven vereist; WP1 E open, 80% voorlopige WP1-werkoplevering = 12% programma, formeel 0%. Geen nieuwe CI, PR, merge, publicatie of instellingenwijziging, geen SyncData-inhoud of productiegegevens benaderd. Alleen governancebestand aangepast.

## GOV-P05 — opdrachtgeverbesluit 8 december 2026
Opdrachtgever heeft expliciet akkoord gegeven op negen ChatGPT-projecten: PWA Ecosystem Governance voor centrale regie, standaarden en afzonderlijk geautoriseerde Core-/Template-uitvoering; acht afzonderlijke applicatieprojecten (Cryptotracker, Energieverbruik, Vaste Lasten, Games Backlog, MW4 CAMO, Films & Series Backlog, Project Tracker, Chemical Engineering Toolbox). Games is inmiddels aangemaakt. Geen aparte Core- of Template-projecten nu; beide zelfstandige instructiesets blijven beschikbaar voor later expliciet besluit. Elf sets blijven deliverable van WP6. Dit sluit uitsluitend de organisatorische keuze GOV-P05; geen algemene runtimeautorisatie, installatie, formele WP6/WP-C-acceptatie, merge, release, publicatie of normaanwijzing. Bron: expliciet opdrachtgeverakkoord in Governance-chat op 8 december. Eerdere voorstelpassages zijn historische ontwerpstatus; dit besluit is leidend.
