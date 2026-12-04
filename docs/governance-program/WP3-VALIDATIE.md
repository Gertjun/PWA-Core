# WP3 — bron-, scope- en CI-shadowvalidatie

Status: kandidaatbewijs van uitvoerende auteur, geen onafhankelijke inhoudelijke review of runtimevalidatie. 4 december 2026. Basis geaccepteerd WP2 84732383ea8d3fde18ef52b8afa7f6140066c310, tree 637f1fbaad5700f2e536ac8cac8b8601e27fa4a1; WP1 05e3f6d03662ed407e9b42a4ddc22eeb19b311cb ongewijzigd. [Status/acceptaties/R04.1](PROGRAMMA-STATUS.md), [INDEX](../governance/INDEX.md), [WORKFLOW](../governance/WORKFLOW.md), [EXCEPTIONS](../governance/EXCEPTIONS.md). Geen runtime, CI-workflows of repository-instellingen gewijzigd.

## 1. Herpeiling en bronbinding

Historische WP3-startpeiling hieronder; de actuele releasebron bij de correctieronde WP3-R01–R03 staat in §5. Bewaar alle historische refs en shadowinput; geen terugwerkende wijziging van test- of acceptatiebewijs.

Actuele Core-main bij WP3-start 88cb5dfe5d67844640a5ac64c32c0e3ef7768376, officiële immutable v1.9.0, CI-runs 47326027839 en 47326674925 completed/success (metadata). Open #68, #78 0bd74f0242ae6cddb2baad4b5767cd71ee859710, #80 0007ad4849316eaa2d4402f554fd10b3a21aba1e op oude base v1.8.0, #81 ffd98c9d9776b72cb3eeaeb655239687c3e6fab7 op v1.9.0 (beide D31; #81 titel v1.10.0, kandidaat, geen nieuwe officiële release bij peiling). Geen PR wijzigen of sluiten. D30 op actuele main direct gelezen; nieuwe opt-in contractbron geïndexeerd in N09. D31 niet als geaccepteerd/geldend contract opnemen. WP2-basis blijft bevroren; actuele Core-main liep al vooruit. Voor latere integratie exacte samengestelde tree controleren; compare vanaf merge-base is geen bewijs dat volledige trees identiek zijn.

| Repo | Actuele bronref bij WP3-start | Lock op ref |
|---|---|---|
| PWA-Core | 88cb5dfe5d67844640a5ac64c32c0e3ef7768376 | bron v1.9.0 |
| PWA-Template | c6d93cad24d894a5bc231c58e0b11c262bac7922 | 1.6.0 |
| Cryptotracker | 1850281b1072d0a03e99284b5a5a847d2e58207b | 1.6.0 |
| Energieverbruik | a10c65d7336bea7bc1991982aff0c3cfdea33057 | 1.6.0 |
| Vaste-Lasten | cf106a2dd3c7ea85a0705d651dfc095d560fe345 | 1.6.0 |
| Games-Backlog | 0609437d8f52fd6a06bb222e5892480b2265dd93 | 1.6.0 |
| MW4-CAMO | e4960d5d2569ce35cf0651ead1280456334abd9e | 1.6.0 |
| Films-Series-Backlog | 3ae2f8f6a9a797dc758a70d6586ece3377a5ca07 | 1.8.0 |
| Project-Tracker | 642c005764268f5ecc56e5adf61ea788fac6f36a | 1.9.0 |
| Chemical-Engineering-Toolbox | 87882186c9c424587da51a274ad45cdf8d2ab258 | 1.8.0 |

Runmetadata op de exacte drie nieuwe app-bronrefs: Films 47326652178 success, PT 47328205686 success, Chemical 47327327566 success. Alle drie PR #1 draft; bij vervolgpeiling zijn PT en Chemical doorgeschoven naar respectievelijk 79f73e63b0cb811fca3b0a933cdcbf13be0f734b en b31298cf9e7670d7b37da4d44ff4cbe08f87645c; Films onveranderd op genoemde ref. Geen CI-/acceptatieclaim op nieuwe heads. Zes ontvangers main op WP1 primaire refs; drie nieuwe apps actieve feature/phase-0-design, main nog WP1 snapshot. De negen lockbestanden direct gelezen; 1.6.0 commit 3cddf39ff1e145e9b6134449ab55f199d6a1c259 / manifesthash 5205b2f36bb260bb325ce8b7cbef102f75970954fccb4fea7c1c850a859fc7f8; 1.8.0 5feed396cb7c96a2afdd6268599d7e39b72c26d2 / 3f3813556467b2274f66e9947f8bd4ee1a5faf7c692c2cfb94e6a70919742f41; 1.9.0 88cb5dfe5d67844640a5ac64c32c0e3ef7768376 / e77d3212eb3c6175eb6f0a444fa90190e8aa8634586a0a652a561fe6a8d863fd. Lockwaarden gelezen, geen herberekening ZIP of bestandshashes en geen appupgrade. Core v1.7.0 release afzonderlijk gecontroleerd: immutable, ae50b0827de2b474084a824dc7107e8eaf515b57, HISTORY-RECONCILIATION.md blob 279b834bc3246a087cecf88cfa8c4de0be5a0d78; oude kandidaatkoptekst historisch. D28 vanaf v1.7, D29 vanaf v1.8, D30 vanaf v1.9; D31 niet officieel bij peiling. Historische WP1 119-padenrefset niet vervangen. SyncData geen inhoud, MES uitgesloten.

## 2. Bestaande workflow- en ruleset-inventaris (read-only)

Alle tien exacte Git-trees niet afgekapt, dertien workflowbestanden rechtstreeks gelezen op refs hierboven. Job-ID's hieronder zijn YAML-IDs, required contextnamen afzonderlijk uit actieve repository-rulesets. Bron: GET /repos/Gertjun/{repo}/branches/main, /rulesets en /rulesets/{id}; legacy protection.enabled=false zegt niet dat rulesets niet gelden. Geen claims over niet-zichtbare org-/bypassrechten. Pages-workflows van apphosting kunnen platformgegenereerd zijn, ontbreken in Git-tree betekent niet geen deploymentpoort.

| Repo | Workflowbestand(en) onder .github/workflows | Jobs / trigger en bijzonderheid | Actieve main-ruleset en vereiste contexts |
|---|---|---|---|
| Core | test.yml, release.yml, deploy-acceptance.yml | test PR/push main, exacte HEAD-check; release dispatch main, manifest/syntax/contracts/archive/tag; fixture dispatch build/deploy | 27131371: test; tag 27130659 refs/tags/v* delete/non-fast-forward/update beschermd |
| Template | test.yml | test PR/push main; upgrade/performance op feature/pwa-improvement-phase-3 | geen, protected=false |
| Crypto | tests.yml, pwa-core-validation.yml | quick draft; tests + validate-core-pin ready/dispatch/main; extra upgrade/performance feature/pwa-improvement-phase-8 (head_ref/ref_name) | 27573173: tests, validate-core-pin |
| Energie | test.yml | unit, e2e; PR main/test/**, main push/dispatch; upgrade/benchmark feature/pwa-improvement-phase-5 | 27149185: Unit tests, Playwright E2E |
| VL | tests.yml | sync-tests, ui-tests; PR/push main; upgrade/performance feature/pwa-improvement-phase-4-pilot; pip install playwright==1.63.0 | 27573372: Synchronisatietests |
| Games | test.yml | unit, e2e; PR main, push main/test/**, dispatch; extra upgrade/performance claude/pwa-improvement-phase-6 | 27572793: Unit, contract and release-pin tests; Playwright browser smoke tests |
| MW4 | tests.yml | test, browser; PR main, push main/stability/**; extra upgrade/performance claude/pwa-improvement-phase-7 | 27571842: Unit tests |
| Films | test.yml | test PR/push main; paths-ignore **/*.md en docs/**; foundation en echte oudere browser/update | geen, protected=false |
| PT | test.yml | test PR/push main; paths-ignore **/*.md en docs/**; exacte head, officiële 1.9.0-distributie, Node/Chromium | geen, protected=false |
| Chemical | test.yml | test PR/push main; exacte head, pin/precache, domein/register/sync en Chromium/offline | geen, protected=false |

Alle zes genoemde main-rulesets actief, scope refs/heads/main, PR-verplichting, strict_required_status_checks_policy=true, deletion/non_fast_forward; 0 vereiste approving reviews in ruleset is geen toestemming om formele opdrachtgeveracceptatie over te slaan. GitHub-required context is minimum platformpoort, niet complete contractuele releasechecklijst: VL UI en MW4 browser blijven verplicht volgens toepasselijke lokale afspraken ondanks beperkter ruleset. Vier onbeschermde main-branches (IR07 Template eerder bekend; drie nieuwe apps aanvullende aandacht bij WP5/7, geen stilzwijgende instellingenwijziging). Nieuwe voorgestelde aandacht V03: leg beschermingsontwerp per nieuwe app voor, afstemmen actieve ontwikkeling; geen uitbreiding geaccepteerde G-ID's of IR-ID's. 
Historische branchvoorwaarden G20 zes repos bevestigd; G22 brede docfilter Films/PT bevestigd. Core en Chemical PR-trigger geen doc-only filter, geen omzeiling. Shadow mag geen triggers/required contexts/skip-condities wijzigen. Bestaande main-vangnetten, deployment en app-eigen releasepoort expliciet behouden, ook wanneer branch/ruleset geen test afdwingt. Geen runtime-CI gestart.

## 3. Beperkte read-only shadowproef — geen implementatie in CI

Doel: verkennend toetsen van conservatieve impactclassificatie, uitsluitend als advies voor mogelijk later ontwerp. Geen claim equivalentie, bespaarde minuten, gereed voor productie of toestemming tot jobselectie. Geaccepteerde verplichte controles worden altijd ongewijzigd uitgevoerd volgens huidige workflow en afspraken; shadow-uitvoer heeft geen effect op GitHub. Onbekend/gemengd/risicovol → FULL (volledige toepasselijke controles). DOC_REVIEW betekent uitsluitend kandidaat voor docreview, geen CI-skip. 
Proefregel: volledige diff aanwezig, niet leeg, handmatig bron/scope bevestigd; alle gewijzigde paden exact op beperkte allowlist (drie reeds geaccepteerde governancedocumenten), status added/modified, geen previous_filename/rename/delete. Anders FULL. Geen algemene .md/docs/** vrijstelling. Scopebevestiging voor WP1/WP2 is gebaseerd op bekende geaccepteerde doc-only wijziging en diff; in een toekomstig systeem moet menselijke scopebevestiging aan exacte tree en inputs zijn gekoppeld, niet een ongemotiveerde boolean. In deze proef API compare status ahead, minder dan 300 file entries, alle zichtbare paden direct beoordeeld; dat alleen is onvoldoende garantie van volledige diff in toekomstige implementatie. Volledige treecontrole bij candidate, ontbrekende/onvolledige metadata → FULL.

### Reproduceerbare proef (pseudocode, niet aan workflow gekoppeld)
```js
function shadow(files, complete, reviewed) {
  const allow = new Set([
    "docs/governance-program/PROGRAMMA-EN-NULMETING.md",
    "docs/governance-program/PROGRAMMA-STATUS.md",
    "docs/governance-program/WP2-GOVERNANCEONTWERP.md"
  ]);
  if (!complete || !files.length || !reviewed) return "FULL";
  return files.every(f =>
    ["added","modified"].includes(f.status) &&
    !f.previous_filename && allow.has(f.filename)
  ) ? "DOC_REVIEW" : "FULL";
}
```
Proef daadwerkelijk uitgevoerd in leesgerichte JavaScript-omgeving op vijf opgehaalde GitHub-diffs en 13 zelfopgestelde synthetische fixtures. Geen codebestand in repo, geen uitvoering van app/runtime/Actions. Dit is auteursonderzoek, niet onafhankelijk bewijs.

| Historische diff | Base → head (repo) | Aantal paden | Scope bevestiging | Shadowadvies |
|---|---|---:|---|---|
| WP1 R01–R04 | c4c391290478dc003970c0de4b8726f4fe99ed71 → 05e3f6d03662ed407e9b42a4ddc22eeb19b311cb (Core) | 1 | doc-only | DOC_REVIEW |
| WP2 | 05e3f6d03662ed407e9b42a4ddc22eeb19b311cb → 84732383ea8d3fde18ef52b8afa7f6140066c310 (Core) | 2 | doc-only | DOC_REVIEW |
| D30 | 5feed396cb7c96a2afdd6268599d7e39b72c26d2 → 88cb5dfe5d67844640a5ac64c32c0e3ef7768376 (Core) | 12 | runtime+CI | FULL |
| D31 kandidaat | 88cb5dfe5d67844640a5ac64c32c0e3ef7768376 → ffd98c9d9776b72cb3eeaeb655239687c3e6fab7 (Core) | 12 | runtime | FULL |
| Chemical fase 2 | 0f8fbc6d152f1798473be3ac2110cea95cb4a248 → 4521f55eabe023c8c089599e9e0bd6c7557cac96 (Chemical-Engineering-Toolbox) | 20 | wetenschappelijk/runtime | FULL |

Fixtures (expected en werkelijk gelijk 13/13): gecontroleerde doc-edit en doc-add → DOC_REVIEW; niet-gereviewde doc, docs/demo.js, tests/example.md executable fixture, .github/workflows/test.yml, rename js/core/vault.js naar allowlistdoc, delete allowlistdoc, mixed doc+sw.js, incomplete diff, leeg, onbekende status, onbekend docpad → FULL. 0 gemiste FULL binnen deze beperkte zelfgekozen set, geen statistische of onafhankelijke gelijkwaardigheidsclaim. Bestaande uitvoering nergens aangepast; geen gemeten besparing. 

### Voorwaarden vervolgonderzoek (geen autorisatie)
- Volledige betrouwbare base/head/merge-tree-diff, beide renamezijdes, deletes, complete tree en alle relevante inputs (workflow, precache, manifest, executable docs, tests, scripts, Pages); unknown fail-closed. Verifieer event/PR draft/ready/dispatch/push/merge-ref/stale head. Test bestaande vereiste checknamen, daadwerkelijke job/step en deployment per repo; een ontbrekende job is niet PASS.
- Eerst uitgebreid onafhankelijk shadowonderzoek met representatieve historische diffs, synthetische randgevallen, vergelijking actuele workflowvoorwaarden, false negatives 0 in overeengekomen toetsset en review van false positives, effect op CI-minuten/doorlooptijd. Classifierwijziging zelf risico. Gezien huidige 13/13 zelftest en vijf diffs is alleen ontwerp/haalbaarheid aangetoond, niet voldoende voor vervanging.
- Bestaande suites, releasechecks, main-vangnetten, deployment en fysieke poorten ongewijzigd; pas na afzonderlijke onafhankelijke gelijkwaardigheidsbeoordeling, formeel besluit én expliciete autorisatie eventuele workflow/instelling/runtimewijziging. WP3 beperkt zich tot ontwerp en read-only shadowproef. Geen runtime-CI.
 
## 4. Trace en bewijs van oplevering

| Deelcriterium | Artefact | Auteurscontrole / resterend |
|---|---|---|
| A normenindex | INDEX.md | N01–N22, V/A/O per scope, eigenaar, bron, versie, alias, D30 en D31-status; bestaande bronnen niet verplaatst of gewijzigd |
| B gedeelde standaarden | WORKFLOW.md | GOV-P01–P06, NL/EN/offline-first, privacy/security, UX, performance, domein, AI, CI/acceptatie; lokale procedures blijven |
| C afwijkingen en restregister | EXCEPTIONS.md en PROGRAMMA-STATUS.md | IMP-D1–D5/T5, IR01–IR08, G01–G23 verwijzingen, R04.1 exact telbewijs; geen sluiting van restrisico's |
| D bron-/CI-shadow-/trace-/scopecontrole | dit dossier | exacte refs, dertien workflows, rulesets, vijf echte diffs en 13 fixtures; geen CI-vervanging, onafhankelijke controle vereist |
| E onafhankelijke beoordeling en formeel akkoord | reviewopdracht hieronder | open |

Bronmigratie: geen bestaand technisch, lokaal of historisch contract vervangen; WP1/WP2 geaccepteerde blobs blijven identiek. PROGRAMMA-STATUS.md als levende index krijgt WP2-akkoord, R04.1 erratum en actuele voortgang. Nieuwe normenindex bevat verwijzingen op vastgelegde bronrefs, nieuwe werkafspraken operationaliseren geaccepteerd WP2 zonder afzwakking; EXCEPTIONS indexeert eerdere besluiten, geen nieuwe acceptatie. Bij WP4/5 echte migratie per geraakt pad/sectie vóór/na-trace vereist. Geen nieuw normatief main-document zonder afzonderlijk akkoord. G01–G23, IR01–IR08, N01–N22 en alle acht lokale domeintraces uit WP1 blijven brongebonden. Oorspronkelijke R04.1-passage en WP2-R01–R03 teruggevonden en verwerkt in PROGRAMMA-STATUS.md en INDEX.md; volledige reviewtranscriptie niet beschikbaar. De eerdere WP2-review vermeldt GOV-P01–P06 PASS, A–E PASS en nul blokkerende bevindingen; opdrachtgever heeft WP2 formeel geaccepteerd. De WP3-reviewer toetst de verwerking onafhankelijk; geen zelfverklaarde PASS. 
Gewicht WP3 20%, A–D voorlopige werkoplevering 80% = 16 procentpunten; programma 46% werkoplevering en 30% formeel. E open, geen WP3 formeel akkoord. De interne deelwegingen van WP2 en WP3 zijn uitsluitend voorgestelde werkopleveringsmaatstaven, niet afzonderlijk formeel vastgestelde gewichten of deelacceptaties (WP2-R02). De zeven geaccepteerde programmagewichten en acceptatiecriteria blijven ongewijzigd.

### Gerichte aanvulling na terugvinden oorspronkelijke reviewaandachtspunten

Eerdere WP3-kandidaat 8b6017dce912179e67b4dedb4be5e3a09036ca0c, tree 5ab9a524da5bbe52a1a1304708c761eb59ed6e70, nog niet formeel geaccepteerd. Aanvullende doc-only verwerking op dezelfde WP3-branch; geen herhaling van de gehele nulmeting of shadowproef. R04.1: exacte teruggevonden passage en reeds geverifieerde telling 11/13 in statusregister. WP2-R01: INDEX expliciteert afzonderlijke status formele acceptatie, formele aanwijzing, merge, release/publicatie, geen automatisch normgezag door merge. WP2-R02: statusregister maakt geaccepteerde programmagewichten versus interne voorlopige deelgewichten expliciet. WP2-R03: oorspronkelijke preflight §1 opnieuw bevestigd op 4 december 2026: Core-main 88cb5dfe5d67844640a5ac64c32c0e3ef7768376, immutable v1.9.0; #78 0bd74f0242ae6cddb2baad4b5767cd71ee859710, #80 0007ad4849316eaa2d4402f554fd10b3a21aba1e, #81 ffd98c9d9776b72cb3eeaeb655239687c3e6fab7 en issue #68 onveranderd bij herpeiling. D31 blijft kandidaat; geen wijziging aan officiële Core-release. Exacte geaccepteerde WP1/WP2-blobs behouden. Geen CI-/runtime-/instellingwijziging en geen wijziging van programmavoortgang door dit erratum. Gerichte verwerking is auteursbewijs, onafhankelijke WP3-beoordeling blijft vereist. 

Reviewer: verifieer zelfstandig kandidaatcommit/tree en diff tegen exacte geaccepteerde WP2; lees INDEX/WORKFLOW/EXCEPTIONS, dit dossier en statusregister. Beoordeel per A–E bronjuistheid/toepasbaarheid, V/A/O-classificatie en D30/versiegrenzen, geen scope-/veiligheids-/wetenschappelijke-/CI-versoepeling, D1–D5/T5/IR behoud, R04.1 telbewijs en oorspronkelijke WP2-reviewaandachtspunten, regels en shadowproef met beperkingen. Controleer alle 22 norm-ID's, bronrefs en links, exacte doc-only diff en ongewijzigde WP1/WP2-blobs. Geen nieuwe runtime-CI, wijziging, merge, release, publicatie of instelling. Advies PASS/FAIL per criterium en acceptatie exact head; geen claim gelijkwaardigheid CI. Bij positieve review en expliciete acceptatie WP3 pas WP4 starten.

## 5. Gerichte verwerking onafhankelijke WP3-review — 4 december 2026

Opdrachtgever heeft WP3-R01–R03 ter correctie aangeleverd. Exacte uitgangskandidaat f3db6b961fcf26ad0613b82cee1b74feec7844a1, branch governance/wp3-standards vooraf geverifieerd. Eerdere positieve reviewresultaten en bevindingen blijven van kracht binnen hun beoordeelde scope; geen nieuwe algemene PASS geclaimd. WP2-R01–R03, R04.1, A–E, norm-ID's, IR01–IR08, G01–G23, IMP-D1–D5/T5 en programmagewichten behouden. Geen herhaling van nulmeting of shadowproef. Gerichte onafhankelijke herbeoordeling van deze correcties vereist vóór formeel WP3-akkoord.

| Reviewpunt | Correctie en exacte bron | Gerichte toets |
|---|---|---|
| WP3-R01 | INDEX N06 en N06-checklist; WORKFLOW apparaatkoppeling. Core D20/D24/D25, DECISIONS regels 124–161; CONTRACTS tweede §6 regels 336–381 op 2134cc632d3e8c7f7ada8794d785607040f49c05. Verplichte gedeelde koppelflow, v3 standaard/v2 compatibiliteit, volledige toepasselijke beveiligings-/acceptatiegrenzen, geen eigen pairingvariant. | Behoud D24-eigendom en D25-supersession, beperkte payload/keys, warning/expiry/replay/legacy/storage/locks/multi-vault, appmigratie en fysieke testpoorten. Geen verplichte nieuwe runtimewijziging. |
| WP3-R02 | INDEX N17 en WORKFLOW UX: Core D23, DECISIONS regels 143–146 op dezelfde release. Werkelijk gebruik base.css/nav.js, cascadelaag en createNav voor eigen gegevensschil, geen nagebouwde schil, per-app acceptatiematrix. | Verplichte schil niet als voorkeur formuleren; behoud app-eigen inhoud/styling en eerder geaccepteerde criteria, geen ongevraagde herbouw. |
| WP3-R03 | INDEX actuele C-bronref v1.10.0, N09/N10 en D31-contractgrenzen; WORKFLOW opt-in, EXCEPTIONS actuele statusverwijzing. D31 DECISIONS regels 192–196, APP-DEVICE-SETTINGS.md en CONTRACTS regels 389–390 op dezelfde release. | Exact officiële release en D31-opt-in, namespace/settings-/sessie-/abort-/secret-/restoregrenzen, geen terugwerkende toepassing, geen wijziging oude contracten/pins. |

### Actuele bronpeiling (vervangt uitsluitend actuele C-bronstatus)

Core-main 2134cc632d3e8c7f7ada8794d785607040f49c05, tree 916d939ca13d32e187349c20386d4dd841b4a86d. GitHub API GET releases en git/refs/tags/v1.10.0 bevestigen immutable v1.10.0 op dezelfde commit, gepubliceerd 2026-12-04 12:41:43 UTC. PR #81 merged, mergecommit dezelfde, head ffd98c9d9776b72cb3eeaeb655239687c3e6fab7, base 88cb5dfe5d67844640a5ac64c32c0e3ef7768376. Mergeboodschap accepted D31 release candidate. Core checks 47336322861 en PWA-Core release 47336578042 completed/success op nieuwe main (runmetadata, geen nieuwe uitvoering); technische acceptatie D31 op 9619f4a86699f3028d752c6cc18651550d6dbead met CI 47327369747 en 238/238 Node + Chromium volgens DECISIONS. Historische kandidaatteksten in releasecontract niet als actuele release-status lezen. Fysieke D31, appintegratie en providerpoort niet als afgerond claimen. Open #78 0bd74f0242ae6cddb2baad4b5767cd71ee859710, #80 0007ad4849316eaa2d4402f554fd10b3a21aba1e (oude D31-branch, geen geldende bron), issue #68. Geen sluiting of wijziging.

WP3-startpeiling v1.9.0, WP2-R03-herpeiling in §4 en historische D31-shadowdiff blijven exact behouden; #81 was toen kandidaat. Nu officiële v1.10.0; oudere officiële refs v1.6.0/v1.7.0/v1.8.0/v1.9.0 blijven toepasbaar volgens concrete app-pin. Geen app-pin of contractbestand gewijzigd; geen nieuwe uitspraak over actuele app-heads/pins op grond van oude peiling. WP3-normgezag WP2-R01 blijft afzonderlijk van merge/publicatie. Voor latere integratie herpeilen en samengestelde tree toetsen, geen rebase/merge. 

Review uitsluitend WP3-R01–R03: vergelijk nieuwe kandidaat met f3db6b961fcf26ad0613b82cee1b74feec7844a1; controleer exacte commit/tree, doc-only diff, toepasselijke actuele bronpaden, behoud eerdere positieve reviewresultaten en WP2-R01–R03/R04.1, geen afzwakking van verplichte controles of gewijzigde oude releasecontracten/pins. Meld per correctie PASS/FAIL en resterende blokkades, geen herhaling van volledige eerdere beoordeling/shadowonderzoek. WP3-acceptatie E open; werkoplevering blijft voorlopig 80% WP3/46% programma, formeel 30%. WP4 pas na expliciete WP3-acceptatie. Geen runtimewijzigingen, CI-starts, merges, releases, publicaties of instellingenwijzigingen.
