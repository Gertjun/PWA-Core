# WP2 — Governanceontwerp PWA Ecosystem Governance

Status: ontwerpvoorstel GOV-P01–P06, niet formeel geaccepteerd. Datum 4 december 2026. Geaccepteerde basis: [WP1 nulmeting](https://github.com/Gertjun/PWA-Core/blob/05e3f6d03662ed407e9b42a4ddc22eeb19b311cb/docs/governance-program/PROGRAMMA-EN-NULMETING.md), tree e2821d6c101cdefa17c48c4546183aac4d8b9473. Formele WP1-acceptatie en actuele programmastatus: [PROGRAMMA-STATUS.md](PROGRAMMA-STATUS.md). De voorstellen hieronder operationaliseren de zes eerdere voorstellen; zij vervangen geen geaccepteerde besluiten, technische contracten, afwijkingen of release-/acceptatiepoorten. N01–N22, G01–G23, IR01–IR08 en R01–R04 blijven integraal van toepassing; R04.1 open zoals in statusregister. Geen runtimewijziging, merge, release, publicatie of instellingwijziging toegestaan vanuit deze ontwerpopdracht.

## 1. GOV-P01 — gezag, eigenaarschap en conflictbehandeling

**Voorstel:** drie repositorylagen, twee soorten gezag (beleid versus technisch contract), aparte historische bewijslaag. GitHub is bron van waarheid, opdrachtgever is de formele acceptant; een document op een ontwikkelbranch is niet automatisch van kracht.

| Laag | Eigenaar/onderhoud | Gezaghebbende inhoud | Niet verantwoordelijk voor |
|---|---|---|---|
| PWA-Core | Governance voor centrale procesnormen, Core-ontwikkeltraject voor runtimecontracten | gemeenschappelijke architectuur, security/privacy, technische API/compatibiliteit, distributie, centrale normenindex, acceptatiebeleid, risico- en afwijkingsregister | appdomein, lokale schema's of app-vrijgave |
| PWA-Template | Template-ontwikkeltraject | standaardimplementatie en startbare demo, afnemerssetup, lokale configuratie-instructies, documentatiestructuur en verwijzingen | tweede centrale normbron of alternatieve Core |
| Apprepo | eigen applicatietraject | domeinarchitectuur, UI-inhoud, schema, validatie/geschiedenis, lokale keuzes, roadmap, voortgang, acceptatiebewijs en lokale afwijkingsdetails | eigen generieke Core-fork of verzwakking van centrale of geaccepteerde domeincriteria |
| Historische bronnen | eigenaar oorspronkelijke beslissing of bewijs | besluiten, acceptaties, exacte commits/trees, releases, CI-runs, historische voorstellen | actuele voorschriften zonder status/versiebereik |

Projectinstructies zijn toegangspoort voor rol, doel, verwijzingen, werkwijze, bevoegdheden en harde domeineisen, geen tweede normregister. SyncData alleen beleidsmatig; geen inhoud, tokens, kluizen of productiegegevens benaderen. MES buiten scope. NL UI, EN technische naamgeving, offline-first verplicht; behoud bestaande identiteit en backwards compatibility, geen stille schema-/ID-hernoeming. N01–N22 blijven baseline, de term 'centraal' mag domeincorrectheid niet overrulen.

### Beslissingsvolgorde
1. Lees toepasselijke expliciet geaccepteerde besluiten, projectbevoegdheden, centrale normen, vastgepind Core-contract en lokale domeincontracten; controleer status en scope. Geen nieuw voorstel of kandidaat-PR behandelen als norm.
2. Bij technische vraag: officiële releasepin van de concrete app bepaalt welke Core API/implementatie daadwerkelijk beschikbaar is; actuele veiligheidseisen en geaccepteerde compatibiliteitsgrenzen blijven gelden. Een nieuw centraal contract maakt oudere officiële pins niet automatisch ongeldig. Nieuwe veiligheidsbevinding: stoppen bij onveilige route, risico registreren, afzonderlijk migratie-/mitigatievoorstel; geen automatische runtime-ingreep.
3. Bij domeinvraag: toepasselijk geaccepteerd lokaal besluit blijft leidend binnen centrale veiligheidseisen. Strengere lokale eis blijft gelden. Expliciete geaccepteerde afwijking geldt uitsluitend voor de gedocumenteerde scope en periode; geen precedent.
4. Bij echte tegenspraak, ontbrekende bron, onbekende status of afwijkende head: stop het getroffen werk, meld beide bronrefs en risico, laat opdrachtgever besluiten op een traceerbaar voorstel. Onafhankelijke niet-getroffen werkzaamheden mogen doorlopen. Geen stilzwijgende overschrijving of keuze op basis van jongste datum alleen.
5. Bij nieuwe algemene afspraak: centraal besluit en index aanpassen volgens GOV-P02/03; bij nieuwe lokale afspraak: appregister, centrale index alleen als generiek effect of afwijking. Oude besluit-ID's blijven als historische verwijzing/alias bestaan.

### Rollen en bevoegdheden (functie, niet extra personen of accounts)

| Activiteit | Uitvoering/eigenaar | Onafhankelijke controle | Besluit |
|---|---|---|---|
| Centrale beleidsstandaard en architectuur | Governance (Chat/Work) | aparte review op bronnen en exacte diff | opdrachtgever |
| Core-runtimecontract en release | Core-ontwikkeltraject (Codex/Chat) na aparte autorisatie | exacte tests, onafhankelijke review, platformpoorten volgens bestaande afspraken | opdrachtgever per technische acceptatie, merge en release |
| Template/app-implementatie en domeinbesluiten | betreffend project | domeinproeven en onafhankelijke review/CI | opdrachtgever per mijlpaal, merge/publicatie apart |
| CI/deploymentbewijs | Actions en geautoriseerde testuitvoering | reviewer leest head/run/job/steps | geen automatische formele acceptatie |
| Fysieke praktijkvalidatie | opdrachtgever op ondersteunde apparaten | registratie van werkelijk uitgevoerde stappen, geen persoonsgegevens | opdrachtgever |
| Governance voortgang, trace, risico/afwijking | Governance onderhoudt index; lokale eigenaar onderhoudt bron | aparte inhoudelijke reviewer | opdrachtgever accepteert wijzigingen/uitzonderingen |
| Beveiligingsinstellingen, publicatie, destructieve acties | uitsluitend na expliciete toestemming binnen afgebakende scope | actuele toestand en bewijs gecontroleerd | opdrachtgever |

Chat = ontwerp/uitvoering waar geschikt; Work = coördinatie en audits; Codex = afgebakende implementatie; Actions = onafhankelijk machinebewijs; geen tool mag eigen formele acceptatie of toestemming genereren. Onafhankelijke beoordeling door afzonderlijke reviewer/context, niet de eigen uitvoeringscontrole herlabelen. De opdrachtgever kan een reviewresultaat bevestigen; registreer bron en beperkingen eerlijk.

## 2. GOV-P02 — normenindex, besluiten en afwijkingen

**Voorstel:** in WP3 een centrale index in Core naast bestaande contracten; geen nieuwe concurrerende kopieën van CONTRACTS, ARCHITECTURE, RELEASING, PLATFORM-ACCEPTANCE of andere goedgekeurde contracten. N01–N22 als stabiele navigatie-/trace-ID's, niet als vervanging voor D-/W-/WP-ID's. Eén norm kan naar meerdere gezaghebbende passages verwijzen; tegenstrijdigheid expliciet. Documenteigenaar en bronstatus moeten duidelijk zijn.

### Beoogd bestandseigenaarschap (ontwerp, nog niet aanmaken/verplaatsen)
- Core root README: actuele status en navigatie; DECISIONS: besluiten; ROADMAP: open werkzaamheden; CHANGELOG: historie. Zelfde rol voor Template/apps, lokale conventies en historische bronnen behouden.
- Core bestaande technische docs: gezaghebbende technische inhoud, per release/pin toepasbaar. docs/governance/INDEX.md: index van norm-ID's en bronverwijzingen; docs/governance/WORKFLOW.md: uitsluitend nog ontbrekende gedeelde ontwikkel-/acceptatieregels, met links naar bestaande release- en platformcontracten; docs/governance/EXCEPTIONS.md: index naar geaccepteerde afwijkingen en restregister (geen tweede roadmap). Werkelijke bestandsnamen in WP3 na overlapcontrole; houd zo weinig mogelijk documenten. docs/governance-program/ blijft ontwikkelprogramma, acceptatiebewijs, nulmeting, migratietrace; geen tweede normatief register.
- Template root AGENTS/CLAUDE, docs/ONTWIKKELSTANDAARD en startdocumentatie: toepassing, setup, demo en pointers; oude kopieën pas vervangen na behoudbewijs. App root AGENTS/CLAUDE, ARCHITECTUUR of eigen domeindocs, DECISIONS, ROADMAP, CHANGELOG, PROGRESS/acceptatie: lokale inhoud. Geen afdwingen van bestandsnaam als bestaande equivalente indeling werkt.
- Ontwerp-/bewijspassages met oude status worden als historisch herkenbaar gehouden; actuele index verwijst naar de geldige versie. Niet stil herschrijven of verwijderen van historische acceptatie.

### Normrecord (minimale velden)

| Veld | Betekenis |
|---|---|
| normId, title, owner | stabiel N-ID, korte titel, verantwoordelijke laag |
| level | verplicht / aanbevolen / optioneel |
| scope, applicability | repo/app/platform/fase, expliciete voorwaarde |
| source | repo + pad + sectie/ID; voor bewijs exacte commit/tree en zo nodig regelbereik |
| versionBasis | governancebesluit + effectieve ref of officieel Core-contract en versie-/compatibiliteitsbereik |
| status | voorgesteld, geaccepteerd, vervangen, historisch; niet verwarren met implementatie/validatie |
| decision, evidence, exceptions | geaccepteerd besluit, bewijsref, toepasselijke afwijkings-ID's |
| successor/alias | expliciete opvolger, oude ID blijft vindbaar |

Verplicht = bestaande geaccepteerde eis of later expliciet geaccepteerde nieuwe eis; aanbevolen = niet verplicht en geen afwijkingsplicht tenzij een bestaand besluit dat vereist; optioneel = alleen toepassen bij geldige opt-in/voorwaarden (bijv. Core D28/D29). Classificatie van bronregels in WP3; een normcategorie met gemengde regels krijgt aparte scope/recordregels, niet één nivellering naar optioneel. Ontbrekende classificatie geeft geen toestemming om criteria te laten vervallen.

### Afwijking en risico zijn verschillende objecten
Afwijkingsrecord: exceptionId, normId/bronbesluit, exact scope (app/versie/platform/duur), reden, effect/risico, compensatie en beperkingen, bewijsrefs, acceptant + acceptatiedatum/commit, ingangs-/herbeoordelingsmoment of trigger, status (voorgesteld/geaccepteerd/verlopen/ingetrokken/opgevolgd), sluitingsbewijs en opvolger. Voorstel is geen afwijkingstoestemming. Bij verlopen/gewijzigde scope opnieuw beoordelen, niet stil verlengen. Beveiligings-, wetenschappelijke en acceptatiecriteria niet versoepelen zonder expliciete toestemming; risicoacceptatie nooit als geslaagde test boeken. Restpunten blijven in lokale roadmap en centrale verwijzing met bron/eigenaar/verificatiestatus; niet automatisch omzetten naar geaccepteerde uitzonderingen. IR01–IR08 blijven alle acht traceerbaar; R04.1 exact reviewverslag nog niet beschikbaar, geen inhoud raden, meenemen vóór relevante migratie.

Voorbeeld (geen nieuwe afwijking): Improvement D4 Vaste Lasten op geaccepteerde versie 3.10.2. Bron WP1 en [akkoord #74](https://github.com/Gertjun/PWA-Core/pull/74#issuecomment-7393900730); specifieke tweede normale updateklik en beide apparaten vóór schema-3/4-gebruik bijwerken, oude cliënt veilig blokkeren; T5 fysieke controle open. Geen algemene vrijstelling van update-/gegevensbehoudnorm of toekomstige versies. D1/D3/D5 specifieke performancebeperkingen, 10%-reviewgrens blijft; D2 WP6.10 uitstel is uitgestelde scope, geen test-PASS. Niet fictief een vervaldatum bedenken: herbeoordelen bij relevante update/migratie, toekomstige tijd expliciet afspreken.

### Wijzigingsprocedure
- Intake: doel, actuele refs, betrokken normen/contracten, impact (docs/proces/runtime/instellingen), bestaande uitzonderingen, lokale eigenaars, risico's, beoogde criteria.
- Ontwerp: apart voorstel-ID, alternatieven, brontrace, compatibiliteits-/migratie-impact, stopcondities en bewijs. Bij generieke runtimewijziging vooraf afzonderlijke autorisatie. Bestaande geaccepteerde regels niet wijzigen totdat opdrachtgever dat expliciet accepteert; alle nieuwe normen eerst voorstel.
- Implementatie: afgebakende branch, geen conflicterende edits, commit/diff en lokale plus onafhankelijke controle; kandidaatstatus en formele acceptatie afzonderlijk. Bij gewijzigde head opnieuw impact en relevante verplichte bewijsregels toetsen.
- Acceptatie: exacte head/tree/base, AC en resultaten, beperkingen/afwijkingen, expliciete opdrachtgeversverklaring. Daarna afzonderlijke merge-/release-/publicatieautorisatie. Alleen gemergede/expliciet geaccepteerde en aangewezen bron mag als normatief worden ingezet; niet-publieke branchkandidaat alleen voor review of geautoriseerde voorbereidende toepassing.
- Publicatie: effectieve refs en bronstatus registreren; beleidswijziging vereist geen nieuwe Core-runtimeversie als geen distributie-impact; bestaande releaseartefacten immutable, geen tagwijziging. Normverwijzingen in apps bij volgende gecontroleerde integratie; geen automatische implementatie of upgrade. Bij rollback van docwijziging alleen nieuwe expliciete correctie, oude besluit- en bewijsrefs behouden.

## 3. GOV-P03 — versiegebonden contracten en toolneutrale instructies

**Voorstel:** twee verwijzingsroutes. Actueel centraal beleidsregister via aangewezen Core-index (na expliciete acceptatie/integratie); technische API's uitsluitend via officieel releasecontract van concrete app-pin, inclusief SemVer, volledige SHA, manifestchecksum en allowlist. Ontwerpbranchverwijzing alleen voor review en expliciet gelabeld. Indien huidige normbron nog niet in main geïntegreerd is, pin de geaccepteerde governancecommit in voorbereidende documenten en label 'nog niet gemerged'; pas effectieve verwijzing wijzigen na aparte toestemming. Niet één mutable main-link voor versiegebonden API. WP1 heeft zes ontvangers op 1.6.0 en drie ontwikkelapps op 1.8.0; geen verplichte upgrade, geen claim dat D29 beschikbaar is in 1.6.0. Voor Core-contractwijziging: centrale aparte PR, officiële release, ontvangst per app aparte autorisatie en compatibiliteitstest. Core-release publicatie wijzigt geen afnemers vanzelf.

AGENTS.md is toolneutrale lokale ingang. CLAUDE.md blijft compatibele ingang en verwijst naar dezelfde bron, niet een tweede algemene regelslijst. Zolang een tool verwijzingen niet betrouwbaar kan volgen, behoud lokale minimale veiligheids-/bevoegdheidsgrenzen en stop bij ontbrekende bron; geen blind verwijderen. Tool-specifieke opdrachten alleen lokaal indien nodig (testcommando's, release.py, fasegrenzen, domein). Geen verzonnen toegang tot Claude-projectkopieën; IR08 blijft. ChatGPT-instructies zijn compacte vaste rol/scope/bron/werkwijze/bevoegdheden/domeingrenzen, geen veranderlijke commit-hashes, versie, voortgang, CI-resultaten. WP6 levert elf zelfstandig kopieerbare sets, exacte lengte inclusief Markdown en regeleinden programmatisch gemeten (max 8000, streef 2500–4500), ook opgeslagen in GitHub; wijziging instellingen uitsluitend door gebruiker/geautoriseerde route. Live oude tekst niet volledig beschikbaar; vergelijking per aangeleverde set, geen claim vervangen. Centrale documentatie eenmaal normatief; verwijzingen en minimale stopregels mogen noodzakelijke compatibiliteitsinformatie bevatten.

AI-overdracht per ontwikkelopdracht: repo, doel/fase/WP, base/head/tree/PR, toepasselijke besluiten en pin, scope/verboden, acceptatiecriteria, tests/bewijs, resterende risico's, verantwoordelijke en eerstvolgende poort. Lees actuele AGENTS/CLAUDE/README/ROADMAP/DECISIONS/CHANGELOG en relevante fase-/architectuur-/contractdocs; geen werk uit alleen oude chatstatus. Bij ontbrekende connector/CI of onduidelijke autorisatie: eerlijk registreren, geen testresultaat verzinnen, stop alleen geraakt werk. Geen automatische sync van externe projectkopieën of inzet van productiegegevens. Verwijder verouderde fase-/pin-informatie uit permanente instructie pas na brontrace; repo-instructie kan actuele fasegrenzen bevatten. Voorbeeld PT: AGENTS bevat fase-2-grens, niet overhevelen naar vaste projectinstructie; blijft lokaal actuele bron.

## 4. GOV-P04 — CI-efficiëntie zonder dekkingverlies

**Voorstel:** bestaande verplichte releasechecks, volledige testsuites, main-vangnetten, deploymentcontroles en overige geaccepteerde acceptatiepoorten blijven ongewijzigd totdat een gelijkwaardig alternatief onafhankelijk bewezen én formeel geaccepteerd is. Aparte autorisatie voor workflow-/instellingen- of runtimewijziging waar vereist. WP2 verandert niets in .github/workflows, tests, scripts, branchprotectie of runtime. WP3 ontwerpt, eventueel shadowonderzoek afzonderlijk afgebakend, geen wegselectie. D75/D85: Crypto volledige jobs tests en validate-core-pin daadwerkelijk uitgevoerd en groen op actuele releasehead; geen quick-only, skipped job of oude head; main-push en Pages behouden. Geaccepteerde bestaande lokale releaseprocedures blijven gelden totdat eventuele harmonisatie expliciet geaccepteerd is (Crypto D85 versus VL/andere huidige werkwijze; niet automatisch D85 op alle apps leggen). Ongewijzigde runtime is geen vrijstelling van een reeds verplichte check.

| Wijzigingsklasse | Voorgestelde voorbereidende controle | Release-/acceptatiepoort |
|---|---|---|
| Uitsluitend doc, geen uitvoerbare/deployment-/precache-/testimpact | diff/tree, links, Markdown, brontrace, onafhankelijke review; geen app/cachebump | bestaande required checks behouden; geen runtime-CI nieuw starten als beleid dit toestaat, geen bypass; bij verplichte trigger niet stil omzeilen |
| Test/CI/dependency/manifest/config/build/serviceworker | als risico-/runtime-relevant behandelen tot bewezen anders; impactanalyse, gerichte controles plus bestaande verplichte suite | geen verzwakking; equivalentie en autorisatie vóór workflow- of checkwijziging |
| App runtime, schema, security, Core-pin | synthetische domein-/contractproeven, pin/allowlist/precache, relevante regressie, compatibiliteit, browser/offline/upgrade | alle bestaande verplichte checks op exacte kandidaat; fysieke en deploymentpoorten apart |
| Onbekend/gemengd/rename/delete/uitvoerbare docs | fail-closed, volledige toepasselijke controles; menselijke beoordeling | nooit doc-only door suffix of mapnaam alleen |

Doc-only geen wijziging aan runtime, code, lock, manifest, appversie, worker/precache, executable docs/testfixtures/workflow of deploymentgedrag. Controleer actual tree/affected paths, niet alleen bestandsextensie. Core huidige PR-trigger start volledige CI; tot geaccepteerde oplossing documentatie op aparte branch voorbereiden en reviews bundelen; bij latere PR vereiste controles respecteren. Geen onnodige runs starten, maar geen misbruik van skip markers/paths-ignore/branchlabels om bestaande check te omzeilen. Geen claim dat een required check die niet start 'PASS' is.

### Ontwerp voor later WP3 CI-onderzoek (niet geïmplementeerd)
1. Per repo huidige workflows, verplichte checks/trigger, exacte job/step, historische upgrade/performancebranchvoorwaarden, main/deployvangnet, tests/pin/fixtures, bestaande uitzonderingen en effectieve beschermingsmetadata vastleggen. Onleesbare settings als beperking. G09/G20/G22/IR05–IR07.
2. Maak onafhankelijke impactclassificatie met expliciete base/head/merge-ref, beide zijden rename, deletes, onbekende paden, executable docs, workflow_dispatch/ready_for_review/push/PR, precache/Pages-effect; alle onzekere paden fail-closed. Geen runner-/wheelhash verzinnen. Stabiele required-checknaam/aanwezigheid en uitkomst; geen onzichtbare skipped required jobs. Classifier zelf behandelen als risico-/CI-wijziging.
3. Eerst read-only/shadow vergelijking tegen huidige selectie en exacte historische diffs, geen bestaande job vervangen. Meet false negatives (verplichte check gemist = nul toegestaan), false positives, minuten/doorlooptijd, trigger- en branchrandgevallen; adversariële synthetische diffs en test van stale/merge-ref. Nieuwe CI-executie alleen binnen afzonderlijke toestemming/beleid; resultaat niet vooruit claimen.
4. Onafhankelijk bewijs equivalentie, per repo akkoord, geen globaal groen aggregaat als vervanging van jobbewijs. Alleen expliciet goedgekeurde migratie van workflow/selectie en eventuele instellingen; bestaande main/deployment/acceptatiepoorten behouden tot die gelijkwaardigheid is geaccepteerd. Reversibele rollout, stop bij afwijking, terug naar vorige selectieregels met autorisatie. Oude branchvoorwaarden pas verwijderen na aantoonbaar behoud van upgrade-/herstel-/performanceproeven en besluit. Geen volledige suite op iedere doccommit als bestaande afspraken een veilige lichtere route toelaten.
5. Per release: preflight exacte refs, toepasselijke normen en geaccepteerde afwijkingen; noodzakelijke run/job/step bewijs (head vs geteste SHA/merge tree expliciet, fail/skip/flaky apart), onafhankelijke technische beoordeling; opdrachtgever accepteert exacte kandidaat, daarna aparte merge/publicatietoestemming. Main-vangnet, bij publicatie echte deploymentcontrole/asset- en bootbewijs waar toepasselijk. T0–T6 uit Improvement niet stil herdefiniëren; fysieke T5 uitstel alleen expliciet per scope, geen algemene vrijstelling; Template Pages NVT. Bij nieuwe commit of relevante wijziging bestaande hervalidatiebeleid volgen. Geen automatisch nieuwe runtime-CI voor uitsluitend beleidsdocument.

### Statusmodel en bewijsrecord
Afzonderlijke dimensies: voorstelbesluit / implementatie / technische validatie / formele acceptatie / merge / release (artefact) / publicatie (deployment) / praktijkacceptatie. Niet één status die groen CI gelijkstelt aan publicatie. Per bewijs: repo, kandidaat-SHA/tree/base, geteste SHA/merge-ref, run/job/step of reviewref, vereiste criteria, werkelijk PASS/FAIL/SKIPPED/NOT RUN/NVT met motivering, exacte scope, beperkingen en expliciet acceptant/akkoordref. Bewijs kan alleen naar nieuwe head worden overgedragen binnen geaccepteerde regels met aantoonbare relevante gelijkheid; geen automatisch PASS. Bij runtime- of distributiefout stoppen, niet destructief resetten of productiegegevens wijzigen. WP7 rapporteert technische en formele gewogen voortgang apart, open fysieke en domeinpoorten blijven zichtbaar.

## 5. GOV-P05 — projectindeling en samenwerking

**Voorstel:** negen actieve ChatGPT-projecten: Governance inclusief Core/Template-coördinatie + acht appprojecten. Core en Template blijven aparte GitHub-repositories en eigen ontwikkeltrajecten; beheer vanuit Governance is geen runtimeautorisatie. WP6 levert elf instructiesets (Governance, Core, Template, acht apps) ook als zelfstandig inzetbare Core/Template-projectinstructies. Geen nieuwe ChatGPT-projecten of instellingen wijzigen vanuit dit ontwerp. Splits Core of Template in afzonderlijk ChatGPT-project als er structureel zelfstandig ontwikkelwerk, eigen acceptatiecyclus of veel parallelle runtime-PR's ontstaat; voorstel aan opdrachtgever, geen automatische splitsing. Actuele #79/#80 illustreren reden om bij volgende evaluatie de keuze opnieuw te toetsen; voorstel voor nu handhaven zolang coördinatie werkbaar blijft. Apps behouden domein-/fase-eigen context; centrale tekortkoming via Core-voorstel, niet lokale fork.

Samenwerking: één actieve schrijfeigenaar per repo/padset; leg opdracht/branch/PR en kandidaatref vast; parallel per onafhankelijke repo/padset. Chat ontwerpt en kan beperkte geautoriseerde wijzigingen uitvoeren, Codex implementeert afgebakende technische opdracht, Work kan audits/coördinatie uitvoeren, Actions levert onafhankelijk machinebewijs, opdrachtgever accepteert. Bij overname eerst exacte actuele status en diff; geen dubbele uitvoering of dubbele CI. Bij budgetlimiet afgerond bewijs en open werk registreren; geen achtergrondwerk beloven. Als aparte reviewer niet beschikbaar, zet status 'review open', lever gerichte leesopdracht; eigen controle is geen onafhankelijke reviewer. Geen merges/releases/publicaties, settings, verwijderingen, productie-/SyncData-mutaties of versoepeling zonder expliciet akkoord. Ontwerpbesluit, technische acceptatie en merge/publicatie apart.

## 6. GOV-P06 — integratievolgorde en traceerbaarheid

**Voorstel:** één geaccepteerd centraal ontwerp eerst; vervolgens WP3 centrale normen, WP4 Template, WP5 appintegratie, WP6 instructies, WP7 eindcontrole. Parallelle voorbereiding alleen waar bron en scope onafhankelijk zijn; geen formele volgende WP-acceptatie uit eerdere fase afleiden. Geen gedwongen Core-upgrade of runtimeontwikkeling. Gewichten 15/15/20/10/20/15/5 behouden.

| Bundel | Scope / startvoorwaarde | Beoogd resultaat |
|---|---|---|
| WP3 | WP2 formeel akkoord; actuele Core-main, #78/#79/#80 en nieuwe PR's herpeilen | centrale index, ontbrekende procesnormen, uitzonderingen, exacte brontrace; geen concurrerende technische contractedit |
| WP4 | geaccepteerde centrale normbron met exacte ref | Template AGENTS/CLAUDE en setupverwijzingen; unieke setup/versiegrenzen blijven; geen runtime of instellingen wijzigen |
| WP5a | WP3/4 normbron geaccepteerd; vijf bestaande apps met stabiele main opnieuw preflight | Crypto/VL/Energie/Games/MW4 parallel aparte governancebranches, lokaal domein/CI/acceptatie behouden; bronlinks gecontroleerd |
| WP5b | drie nieuwe apps; afstemming actieve app-eigenaar en exacte apphead | Films/PT/Chemical; voorkeur afzonderlijke docbundel vanaf overeengekomen basis of overdracht aan actieve eigenaar; geen concurrerende wijzigingen, geen merge; per-app trace |
| WP6 | geaccepteerde centrale normbron en lokale domeincriteria; parallel concepten waar onafhankelijk | elf sets, programmatische lengtemeting, GitHub-kopie, vergelijking bekende oude instructies; IR08/R04.1 bewaken |
| WP7 | alle voorgaande geaccepteerde kandidaten en reviewbewijs beschikbaar | integrale trace-, link-, scope-, lengte-, afwijkingen- en acceptatiecontrole; voorstel voor afzonderlijk geautoriseerde integratie; geen automatische merge/publicatie |

**Integratie zonder mergeautorisatie:** kandidaten mogen op branches staan en normrefs exact pinnen voor review. Geen app naar ongeaccepteerde bewegende governancebranch laten verwijzen als effectief beleid. Definitieve integratie pas na expliciete toestemming en controle van de samengestelde tree tegen actuele main en actieve branches. Core main kan inmiddels nieuwe officiële releases bevatten; docs nooit terugzetten over nieuwe contracten. Vóór integratie per repo check op auto-Pages bij merge (ook doc-only), release/CI-triggers, vereiste checks, bevoegdheid en impact; indien merge publiceert, zowel merge- als publicatieakkoord nodig. Indien basis/head verschoof, stop en beoordeel nieuwe diff; niet rebase/force push of sluiten/verwijderen zonder toestemming. Historische #78, #68, D30/D31 niet sluiten of samenvoegen door Governance. PR #79 en #80 kunnen overlappende Core-bestanden/versieclaim hebben: centrale runtime-eigenaar coördineert onder aparte opdracht; WP2 neemt geen besluit over versie of runtime. 

### Verplichte trace per concrete migratie
Maak vóór wijziging een voor/na-register per geraakt document/sectie: repo, exacte oude ref + pad + sectie/besluit-ID, bronstatus en toepasbaarheid, norm-ID/afwijking, unieke lokale regel, bestemming exacte kandidaatref/pad/sectie, handeling (behoud/verwijzing/verplaatsing/historisch archief/opvolger), reden en onafhankelijk reviewbewijs, status. Verwijder alleen aantoonbare duplicatie of achterhaalde informatie met behoud van unieke regels en historische bron; besluit-ID-alias als dubbel nummer, geen stil hernummeren. Geen migratie voor ontbrekende bron/trace of niet herleidbare R04.1 waar geraakt. Linkcheck op exacte ref en anchor/sectie, geen ongeteste mutable link voor technisch contract. Controleer ongewijzigde runtime/tree en domeincriteria op iedere kandidaat; eventuele uitvoerbare docs buiten eenvoudige Markdownfilter als risico beoordelen. R04 bevroren primaire refs en historische uitzonderingen zijn vertrekpunt; aanvullende latere refs afzonderlijk vastleggen, niet nulmeting overschrijven.

### Trace naar geaccepteerde WP1-normen (volledige ID-dekking, geen nieuwe normtekst)
| WP1 norm-ID's | GOV-voorstel / latere bestemming | Behoudscontrole |
|---|---|---|
| N01,N02,N07,N17,N18,N19,N20 | P01/P02/P03/P06 → WP3/4/5/6 | architectuur, unieke identiteit, origin-grens, NL/EN/offline-first, UX, documentatie, bevoegdheden, domein |
| N03,N04,N05,N06,N08,N09,N10 | P01/P02/P03/P06 → WP3/5 | encryptie/passkeys, opslagrevisies, kluisscheiding, QR, data-/schema-/historie-/synccontract; releasepin en lokale proeven |
| N11,N12 | P01/P03/P04/P06 → WP3/4/5 | offline/cache/update, immutable release en pin/manifest; geen stille upgrade |
| N13,N14,N15,N16,N21 | P02/P04/P06 → WP3/5/7 | synthetische data, minimale rechten, bestaande verplichte jobs, fysieke/deploymentpoorten en performanceafwijkingen |
| N22 | P03/P05/P06 → WP3/4/5/6 | compacte toolneutrale samenwerking en instructies, lokale fasegrenzen |

### Trace naar WP1-bevindingen en restpunten
G01/G02/G03/G04/G07/G08/G15/G17/G18/G21/G23 → P01/P02/P03/P06, WP3–6 (historische status, kopieën/alias, unieke bronregels en acceptaties); G05/G06/G11 → P03/P05, WP3–6 (toolinstructies, onbeschikbare oude teksten); G09/G12/G20/G22 → P04, WP3/7 (CI/acceptatie); G10/G13/G14/G16/G19 → P01/P03/P06, WP3/5/7 (actieve branches, pincontract, identiteit, D29 en issue #68). Exacte bevindingen en ernst in WP1 blijven bron; geen sluiting door ontwerp. IR01–IR02 Core/Crypto en fysieke restpunten → P02/P04/P06, WP5/7; IR03–IR04 lokale W52/W47 → P02/P06, WP5; IR05–IR06 CI/dependency/OS scope → P04, WP3/5/7; IR07 Template-main onbeschermd → P02/P04/P06, WP4/7 (instelling apart); IR08 externe Claude-kopieën → P03/P05, WP6/7. R01 verplicht in P01/P03; R02 P02; R03 P04; R04 P06; R04.1 open volgens status, exacte tekst nodig voor relevante migratie. Improvement D1–D5, T5, WP6.10, WP9.6/WP9.10 blijven open/beperkt volgens geaccepteerde WP1, T6 historisch bewijs niet opnieuw genereren.

### Actuele afstemming bij WP2-start (geen nieuwe nulmeting)
Core-main nog 5feed396cb7c96a2afdd6268599d7e39b72c26d2 / immutable v1.8.0; test 47294841091 en release 47295223571 success. #78 0bd74f0242ae6cddb2baad4b5767cd71ee859710; #79 D30/PT-D13 68dae01d90c118a56119b7dac60c6fac07e42f81; #80 D31/Films D17 254b72dab9daff88b466f58c81d36fbfe21a57a6. #79/#80 base main; #78 oudere base; open #68. Template/vijf bestaande app-main refs nog exact WP1 primaire refs; geen andere branches in die zes repos. Nieuwe apps #1 draft:
| Repo | Actuele head bij start | Runmetadata (geen nieuwe acceptatie) |
|---|---|---|
| Films-Series-Backlog | aacb1deecea74f2f9025a4340720f6cc7bf67c06 | 47324482875 success |
| Project-Tracker | bd2ce98b9fefdbfc709dbfe52982fe3cf8e1e680 | 47325565151 success |
| Chemical-Engineering-Toolbox | 2a5a27cac7ef70796612497bbce9bcad8317ba6d | 47325431901 success |

Deze refs alleen afstemming, niet nieuwe primaire WP1-ref. Actuele AGENTS/CLAUDE op genoemde heads gelezen: Films/PT behouden NL/EN, fasegrens en Core-context; Chemical heeft lokale integratiebranchregel en officiële pin. Core RELEASING/CLAUDE, Template CLAUDE, Crypto CLAUDE/D75/D85 en VL CLAUDE bevestigen verschillende lokale procedure- en bevoegdheidsgrenzen. Geaccepteerde docs op primaire refs blijven leidend. Geen nieuwe app- of Core-runtime-PR gewijzigd.

## 7. WP2 acceptatiecriteria en reviewpoort

| Deelcriterium (gelijke voorgestelde 20% van WP2) | Ontwerplevering | Voorwaarde voor PASS door onafhankelijke reviewer |
|---|---|---|
| A hiërarchie en eigenaarschap | P01 en rollenmatrix | gezag/versie/scope/conflict en bevoegdheden eenduidig; harde domein- en securitycriteria behouden |
| B normen-/afwijkingenregister en wijzigingsprocedure | P02, P03 | normrecord, afwijking, versie, bron, status en wijzigingspoort reproduceerbaar; geen dubbele normbron, geen autoacceptatie |
| C AI/CI/acceptatiebeleid | P03–P05 | R01/R03, D75/D85, alle bestaande checks en fysieke/deploygrenzen beschermd; toolbevoegdheden gescheiden |
| D migratie en traceerbaarheid | P06 | alle N01–N22/G01–G23/IR01–IR08, R04/R04.1 en Improvement restgrenzen behouden; actieve PR's beschermd, concrete trace vereist vóór verwijdering |
| E onafhankelijke review en formeel voorstel | reviewopdracht hieronder | onafhankelijke inhoudelijke beoordeling exact head/tree/base, bevindingen verwerkt, opdrachtgever accepteert expliciet |

Voorlopig A–D ontwerpstukken gereed voor review; E open. WP2 werkoplevering 80%, gewicht 15% → 12 procentpunten; programma 27% werkoplevering (WP1 15 + WP2 12), 15% formeel. Geen runtimevalidatie of formeel WP2-akkoord. Ontwerpgewichten blijven voorstel; geen herweging zonder opdrachtgeverbesluit.

Revieweropdracht: lees geaccepteerde WP1 nulmeting en PROGRAMMA-STATUS.md, deze WP2-kandidaat en exacte diff vanaf geaccepteerde WP1-head. Controleer A–E, GOV-P01–P06 en bronpassages, in het bijzonder norm-/contractversie, geaccepteerde lokale uitzonderingen, R01–R04, R04.1 open zonder inhoud te raden, alle N/G/IR ID's, CI-verplichte checks en fysieke/deploypoorten, geen concurrerende wijzigingen en geen dubbele normbronnen. Beoordeel haalbaarheid van negen actieve projecten/elf instructiesets, doelmatige WP3–7-volgorde en voorstelstatus. Meld PASS/FAIL met onderbouwing/bronrefs per criterium en besluit; onafhankelijke docreview geen runtime-CI of volledige WP1-audit. Verifieer exacte kandidaat, tree, base en doc-only diff; geen wijzigingen, merges, publicaties of settings. E wordt pas gesloten bij positief onafhankelijk oordeel en expliciet akkoord. Na acceptatie WP2 kan WP3 starten; WP2-acceptatie is geen toestemming om bestaande geaccepteerde standaarden te versoepelen, runtime te wijzigen, te mergen of te publiceren.
