# WP5b — uitvoering, voorafgaande migratietrace en afstemming

4 december 2026. WP5a technisch geaccepteerd door opdrachtgever; zie PROGRAMMA-STATUS. WP5b documentatie-uitvoering geautoriseerd; geen merge, release, publicatie, runtime-, test-, workflow- of instellingenwijziging. WP5 blijft formeel open (programma 60%). Geaccepteerde WP3-basis 4a420711543878e7d41659a43d876c12d4c52b9a en WP4 Template 87ee0708079bfc874ae05448eff2536af7ed35e9 uitsluitend voor geautoriseerde governancevoorbereiding/review; officiële app-pin bepaalt technische contracten. WP5A-R01–R06 en alle bestaande open punten/criteria behouden. 

## Keuze uitvoeringsbasis (vóór wijzigingen vastgelegd)

De actieve eigenaars van Films/PT hebben in PR #1 nog geen governancehandoff bevestigd; bestaande PR's bevatten alleen verdere applicatieontwikkeling. Daarom geen write op feature/phase-0-design. Maak voor alle drie apps een aparte governance/wp5b-apps-docs branch vanaf de laatst gelezen exacte actuele apphead (Toolbox vanaf main). Dit zijn concrete documentatiekandidaten, niet toegepast op actieve ontwikkelbranches of main. Geen concurrerende writes, geen automatische cherry-pick/rebase/merge/PR of dispatch. Actieve eigenaar moet bij overdracht de nieuwe basis controleren, padconflicten oplossen onder bestaande autorisatie en expliciete integratietoestemming afwachten. Bij gewijzigde actieve head blijft de snapshot historisch; hercontrole vóór verdere integratie. Geen aanname van instemming uit geplaatste commentaren. 

| App | Exacte basis / tree | Lokale status / bewijs |
|---|---|---|
| Films-Series-Backlog | 757f1c6699a3196c332c003f56123cd350355e36 / 157af925ae7413983939af7a0bd8518286a1fee5 | PR #1 concept; fase 7 geaccepteerd, fase 8 in uitvoering, 0.28.0 CI 47352945870 success; 1.10.0; providerpoort gesloten. |
| Project-Tracker | b467fb652cbd9f25ef66b41241be58b5f29e7e82 / d9084da055f8bc1976a46a081700b29f1efb3c5a | PR #1 concept; fase 2 in uitvoering, CI 47352901400 success; 1.11.0, schema 1; PT-D15 geaccepteerd als ontwikkelbesluit, Core D33 #83 draft, geen nieuwe pin. |
| Chemical-Engineering-Toolbox | 9688264ba21b0af82a8d0689fb88a1050bbd0c79 / 8d25c710dbbbe9792a77720d65caedd86f4cc5fa | PR #1 gemerged; officiële apprelease v0.8.2, Tests 47348641305 en handmatige Pages 47349554018 success; Core 1.8.0. ET-D13/fase 8 geaccepteerd, releasecontrole PR #1 comments 7413571062, 7414030931, 7414138697; fase 9 niet geautoriseerd. |

Core-main 373d9587cb36ff03c7bde0dd0182d989de860904, immutable v1.11.0. Nieuwe actieve PR #83 op 3591dae8bd198d53921eaf9725b2c13d5a0f5d55 voor PT-D15/D33 (v1.12.0 kandidaat, niet officieel), #78/#80 nog open. Geen Core-werk vanuit WP5b. Oude WP5B-OVERDRACHT is historisch voorstel, niet letterlijk toepassen op doorgeschoven heads. Alle tien branch/PR/releasepeilingen uitgevoerd. 

## Voorafgaande trace per bron/pad/sectie

De oude AGENTS van Films en PT worden woordelijk in een herkenbare lokale bronsectie behouden, met expliciete historische fasegrens en actuele beslisvolgorde; toevoegingen vanuit eerdere handoff en WP5A-R01–R06. Films CLAUDE-alias ongewijzigd. PT CLAUDE algemene instructies en Toolbox CLAUDE: alle secties (sessiestart 1–5, Tijdens, Versies/documentatie, PWA-Core/Template, Veiligheid/repositorybeheer, Afronding 1–5) overbrengen naar AGENTS: behoud harde en unieke regels, expliciet alleen historische pilotgroep/versie en ongepubliceerde integratieroute als historie; volledige originele tekst bereikbaar op exacte base. CLAUDE alias met conflictstop en harde grenzen. Geen dubbele actieve instructieregisters; PT oorspronkelijke AGENTS leest CLAUDE, nieuwe ingang maakt duidelijk dat dit alias is. 

Films AGENTS: leesbronnen, NL/EN, goedgekeurde fase, verboden, Core-context/writes en fase-2-grens, exacte testcommando's, doc-only, afwijkingen/fysiek allemaal behouden; expliciet D11–D17, fase 6/7/8 inclusief causale historie, privacy, import/portabiliteit en providerlicentie; nieuwe fase uitsluitend na akkoord. 

PT AGENTS: leesbronnen/phase progress, fase 0/1/2, PT-D01–12, D13/D14/D15, schema 1, revisiegebonden commits, causale conflicten/checkpoints, actoridentiteit, grote kluisopslag en capaciteitdiagnose; D33 niet gepind/niet officieel, geen historiecompactie of automatische fallback. Geen project-UI of productiegebruik. 

Toolbox CLAUDE: actuele release v0.8.2; oude feature/phase-0-design als historische integratiebasis; toekomstige werkbranch vanaf actuele main. Wetenschappelijke methoden, bron-/licentiegrenzen, ET-D01–13, immutable snapshots, schema 2, tolerantiebeleid, expliciete ongeldige invoer, geen stil herrekenen/certificeren. Bewaar specifieke praktijkroute en restbeperking, 7/7 pre-update P8-08A en 4/4 gebruikers-live-smoke onderscheiden, geen volledige native PASS. Handmatige Pages exact goedgekeurde SHA/confirmation, 71-bestanden-allowlist, repo privé; geen algemene licentie. README/DECISIONS uitsluitend feitelijke releaseactualisatie op kandidaat, originele historische status en acceptatiecommentaren behouden. NOTES append doc-only registratie. 

PT/Toolbox geërfde bestanden (beide identieke bronblobs gecontroleerd op bovengenoemde exacte basissen): docs/CLAUDE-INSTRUCTIES.md c1856d3c674a7fb205016bc9f7a0bbade18fa41c, ONTWIKKELSTANDAARD 5145f313f919d6f2d49f5f1b3a122f3e2e62f62b, PWA-CORE-ARCHITECTUUR addb68eccc4a25848774e8bd5602f10d9c556e3a, PWA-CORE-CONTRACTS 9deacdf2c8543662c44c999d9d7de50ae589b1cd, SHARED-CORE 631cda70dcbe5c3ff3254b6b5ea7448276d8bbc0, STARTPROMPT e67fa095901e7c571ee3ae3e40960fe9898473bc, WISHLIST 5a1eaede26611f756b0c822140c33910dce4e0c1. Zelfde bron als geaccepteerde WP4-migratie. Behoud originele volledige bodies achter expliciete historische kop, verwijzing naar AGENTS, toepasselijke officiële contractref en geaccepteerde WP4-toepassingsdocs. Geen actuele tweede normbron, geen oude setupworkflow/Pages-herstel of pilotgroep als opdracht. Behoud 29 criteria, historische twee-apparatenbewijzen, domein-/setup-/API-grenzen; WISHLIST geërfde sleuteloverdrachtwens niet automatisch sluiten; ROADMAP is lokale planning. Expliciete reden om bodies nu niet te verwijderen: behoud unieke broninhoud, vermijden van nieuwe duplicatie van actieve normen en concurrerende grootschalige herschrijving. Resterende fysieke duplicatie niet opgelost; eventueel later na onafhankelijke beoordeling en trace vervangen door verwijzing. NOTES oude lokale geschiedenis integraal bewaren en doc-only toevoeging. Geen overige domeindocs wijzigen.

Alle oude bronnen exact op de bovenstaande ref. Nieuwe bestemming per pad: dezelfde padnaam of AGENTS/CLAUDE; precieze kandidaatref/tree na uitvoering. Auteurscontrole volledige Git-bomen, pin/manifest, 29 criteria, links en lokale test/acceptatiebehoud. Onafhankelijke WP5b-review nodig; geen claim van volledige integratie in actieve PR of formele acceptatie. 

## Uitgevoerde documentatiebundels

Alle drie op governance/wp5b-apps-docs, één commit per app vanaf de exacte basis hierboven. Geen wijzigingen in actieve featurebranches, main of WP5a-kandidaten. 

| App | Kandidaatcommit | Tree | Diff |
|---|---|---|---|
| Films-Series-Backlog | 9883e6f59b8b3dd444b580900291802007cd2882 | e76d28edcc8534b6ff68e09755663a4d4a8d8a5f | [AGENTS gewijzigd](https://github.com/Gertjun/Films-Series-Backlog/compare/757f1c6699a3196c332c003f56123cd350355e36...9883e6f59b8b3dd444b580900291802007cd2882) |
| Project-Tracker | 4558ce1869caea5980c51630bae10f76f70d3ff4 | e45780bb0c1d960f94e43817f5798b8cf6c5b615 | [10 Markdown gewijzigd](https://github.com/Gertjun/Project-Tracker/compare/b467fb652cbd9f25ef66b41241be58b5f29e7e82...4558ce1869caea5980c51630bae10f76f70d3ff4) |
| Chemical-Engineering-Toolbox | d8c38da3241d85bf0f769d48b15dc14d1d6d5944 | 0d8d05f1c4779e1e1a7f67dd6c850047ca2fa73b | [1 Markdown toegevoegd, 11 gewijzigd](https://github.com/Gertjun/Chemical-Engineering-Toolbox/compare/9688264ba21b0af82a8d0689fb88a1050bbd0c79...d8c38da3241d85bf0f769d48b15dc14d1d6d5944) |

Auteurscontrole op volledige recursieve bomen (geen truncation): Films 154→154 bestanden, 118/118 niet-Markdown; PT 118→118, 87/87; Toolbox 139→140, 98/98. Totaal 303/303 niet-Markdown gelijk (pad, modus, type, blob-SHA). Geen verwijderingen, 22 gewijzigde en 1 toegevoegd Markdownbestand. Oorspronkelijke AGENTS Films/PT woordelijk teruggevonden; CLAUDE-alias Films ongewijzigd, PT/Toolbox vervangen door alias met exacte historische bronlink en inhoudelijke trace. Zeven geërfde bestanden per PT/Toolbox: 14/14 oorspronkelijke bodies integraal teruggelezen en suffix exact gelijk. Toolbox README historische body, DECISIONS en NOTES behouden; uitsluitend statusactualisatie en documentatieverwijzing. PT NOTES oude tekst behouden via append. Geen wijziging lokale domeincriteria, acceptatiegewichten, identiteit, schema, app/cacheversie, tests, workflow, lock of runtime. 

22/22 Core-distributiebestanden incl. manifest per app exact gelijk aan officiële pin-tree, totaal 66/66. Core CONTRACTS §7 op v1.6.0/v1.8.0/v1.10.0/v1.11.0: 29/29 genummerde criteria woordelijk identiek in volgorde, opnieuw gelezen. Geen nieuwe ZIP-hashverificatie of runtimevalidatie. AGENTS links: 29 Films, 25 PT, 31 Toolbox; alle lokale/vaste bronpaden gecontroleerd tegen exacte bomen (D30 RESTORE-PREVIEW op 88cb5dfe... apart rechtstreeks gelezen), drie Toolbox-releasecommentaren rechtstreeks gelezen. Headerlinks geërfde bronnen verwijzen naar bestaande AGENTS, oorspronkelijke exacte padref, Core CONTRACTS en WP4 AGENTS; bodies en oude historische links niet volledig opnieuw geaudit. Geen claim universele linkcontrole. Huidige AGENTS tekens 8922/9963/9437; niet de permanente WP6-instructies, 8000-grens daarop niet toepassen. Fysieke duplicatie 14 geërfde documenten bewust behouden (alleen als historie, geen tweede actuele norm); verdere reductie alleen met inhoudelijke trace en afzonderlijke beoordeling. 

### Historisch onafhankelijk CI-bewijs (niet nieuw)

| App | Run/job op exacte basis | Werkelijk uitgevoerde stappen |
|---|---|---|
| Films | 47352945870 / 145109891740 | syntax, officiële pin/precache, sync, fundament, echte oudere browserversie/veilige update success |
| PT | 47352901400 / 145109736910 | exacte kandidaat, syntax, officiële v1.11.0 distributie, pin/precache, Node, Chromium success |
| Toolbox | 47348641305 / 145094898535 | exacte kandidaat/syntax, pin/precache, domein/register/sync, shell/kluis/offlineherstart success |
| Toolbox Pages | 47349554018 / package 145098064634, deploy 145098209157 | expliciete releasegate, package allowlist en artifact, deployment success |

Job-/stepmetadata rechtstreeks gelezen; geen skips in genoemde relevante stappen. Geteste basis en nieuwe kandidaat verschillen alleen in Markdown. Geen nieuwe checkoutlogreconstructie of fysieke PASS; daadwerkelijke PR checkout-SHA niet buiten de metadata en geregistreerde exacte-kandidaatcontrole afleiden. 0 Actions-runs op alle drie governancekandidaten; bestaande verplichte checks blijven bij latere integratie gelden. Toolbox tag v0.8.2 opnieuw exact 9688264ba21b0af82a8d0689fb88a1050bbd0c79, release/publicatie ongewijzigd. 

### Actieve schrijfeigenaren — teruggelezen afstemming

Tijdens uitvoering ontstond Toolbox feature/phase-8-5-ux met PR #2 (ET-D14), actuele head 4e5d9f3987cefaebade07cb0beee5931a6d97700 bij overdracht; niet geraakt. De nieuwe docs-kandidaat blijft gebaseerd op de gepubliceerde v0.8.2-main; geen conflict met eigen schrijfactie op UX-branch, maar README/DECISIONS/NOTES kunnen bij overname overlappen. Niet blind toepassen; actuele ET-D14/fase-8.5-status behouden. Films/PT actieve heads ongewijzigd bij overdracht. 

| Actieve PR | Exacte overdrachtcomment | Actieve head bij overdracht |
|---|---|---|
| Films #1 | [7414476922](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7414476922) | 757f1c6699a3196c332c003f56123cd350355e36 |
| PT #1 | [7414474776](https://github.com/Gertjun/Project-Tracker/pull/1#issuecomment-7414474776) | b467fb652cbd9f25ef66b41241be58b5f29e7e82 |
| Toolbox #2 | [7414478144](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7414478144) | 4e5d9f3987cefaebade07cb0beee5931a6d97700 |

Alle drie commentaren geplaatst en rechtstreeks teruggelezen, geen latere reactie bij controle. Geen akkoord schrijfeigenaar of toepassing op actieve branch claimen. Verzoek om bevestiging veilige uitvoeringsmijlpaal en eventuele aangepaste basis; bij latere integratie recheck exacte head/PR en lokale wijzigingen, conflictstop bij overlap, geen automatische merge/cherry-pick, geen nieuwe CI-dispatch of publicatie. Oorspronkelijke handoff § WP5B-OVERDRACHT blijft historische bron. 

## Reviewpoort WP5b

Drie concrete geïmplementeerde documentatiekandidaten op afzonderlijke branches, 0/3 toegepast op actieve branches, 0/3 technisch geaccepteerd. Geen formele WP5-acceptatie. Onafhankelijke leesreview kan nu plaatsvinden op exacte snapshots; controleer oorspronkelijke WP5-exitcriteria, inhoudelijke trace (incl. oorspronkelijke CLAUDE, geërfde docs, historische bronnen), WP5A-R01–R06, D23–D25, alle domein-/wetenschaps-/veiligheids- en acceptatiegrenzen, release-/testpoorten, 303/303, 66/66, 29/29 en actuele branchafstemming. Beoordeel per app PASS/FAIL voor doc-kandidaat en afzonderlijk overdracht/integratierisico. Geen review-PASS uit auteurscontrole, geen formele WP5-acceptatieadvies vóór resterende uitvoering/afstemming is beoordeeld. Geen nieuwe runtime-CI, wijziging, merge, release, publicatie of instellingenwijziging. WP5a technisch geaccepteerd, formele voortgang 60%, geen interne gewichten, WP6 niet gestart.
