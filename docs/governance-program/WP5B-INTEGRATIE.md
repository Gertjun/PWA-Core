# WP5b — vervolg actieve applicatie-integratie

4 december 2026. Opdrachtgeversacceptatie geregistreerd in PROGRAMMA-STATUS.md; oorspronkelijke WP5-criteria ongewijzigd. Acht gecontroleerde per-app voorstellen, bescherming actieve branches, trace van lokale besluiten/domeincriteria, afwijkingen geregistreerd, geen ongeautoriseerde runtimewijziging. WP5a en WP5b historische kandidaten bevroren. Geen formele WP5-acceptatie. WP6 niet gestart.

## Herpeiling

Alle tien main-refs gelijk aan voorafgaand dossier; Core main 373d9587cb36ff03c7bde0dd0182d989de860904; Template main c6d93cad24d894a5bc231c58e0b11c262bac7922, WP4-kandidaat 87ee0708079bfc874ae05448eff2536af7ed35e9. Alle acht kandidaatbranchheads gelijk aan acceptatie. GitHub compare oorspronkelijke appbasis naar actuele head en oorspronkelijke basis naar docs-kandidaat: Films 23 gewijzigde paden vs 1 docs-pad, overlap 0; PT 4 vs 10, overlap 0; Toolbox 41 vs 12, overlap README.md, DECISIONS.md, NOTES.md. Geen volledige nieuwe Git-boomvergelijking of nieuwe CI. Drie actieve PR's open/draft; gesprekken gelezen, geen expliciete schrijfeigenaarsovername aangetroffen.

| App | Actieve branch/PR | Gelezen head | CI op head |
|---|---|---|---|
| Films | feature/phase-0-design #1 | 4b7cbb3c0bea160b7b7278d134a843df5dc4b11e | 47355273328 completed failure (eerdere positieve testjob niet gelijk aan volledige workflow) |
| PT | feature/phase-0-design #1 | e8f93c369c9c5d9690ccde57f49baff8ad23f53e | 47365373918 in_progress, M2.6q |
| Toolbox | feature/phase-8-5-ux #2 | 6281944d2db22f14873370d2a7285ea6bbfc2294 | 47359233238 completed success |

Toolbox ET-D15 voorstel in PR #2 comment 7416111508, nog niet aanvaard. ET-D14 en 106/115, 12/15 fase 8.5 formeel, v0.8.2 gepubliceerde basis 71 runtimebestanden versus v0.9.2 kandidaat 72 behouden; geen automatische toepassing ET-D12/15, geen fase 9. Voor PT behoud PT-D15/D33 afzonderlijke Core #83, schema 1 en officiële pin 1.11.0, geen backendactivering. Films providerpoort gesloten.

## Overnamevoorbereiding en poort

- Films: AGENTS-only; actieve eigenaar kiest stabiele fase-8-mijlpaal na beoordeling mislukte workflow. Exacte nieuwe head opnieuw controleren; inhoudelijk AGENTS-diff toepassen, behoud D11–D17, actuele fase-/UX-/prestatie-, privacy-, historie-, portabiliteits- en providerpoorten. CLAUDE-alias intact.
- PT: tien Markdownpaden volgens exacte geaccepteerde diff; stabiele M2.6-mijlpaal na afronding lopende CI, geen parallelle writes. R04: oorspronkelijke CLAUDE versioneringsregel en alle releasepinvelden letterlijk/inhoudelijk terugbrengen in AGENTS; PT-D15, D30–D33, revisiegebonden mutaties, causale historie, opslagbeperkingen, officiële versus kandidaatpin behouden; geen runtime/schema/lock wijziging. Historische bodies integraal behouden.
- Toolbox: actieve eigenaar harmoniseert drie overlappende paden per sectie, niet historische README/DECISIONS/NOTES vervangen. README actuele release en kandidaat afzonderlijk; DECISIONS behoud ET-D11–14 en eventuele later formeel aanvaarde ET-D15 afzonderlijk; NOTES append-only governanceherkomst naast actuele UX-registraties. Overige negen Markdownpaden inhoudelijk toepassen na recheck; R04 schemaVersion/releasepinregels expliciet. Bewaar alle wetenschappelijke normen, snapshots, praktijkbeperkingen, releasegates. Geen wijziging van de exact geaccepteerde UX-kandidaat zonder nieuw afzonderlijk bewijs en actieve eigenaar. Veilige mijlpaal bij releasebeoordeling of na afzonderlijk geautoriseerde release; geen merge/publicatie vanuit Governance.

R01/R02 blijven open. Geen akkoord afleiden uit commentaarplaatsing. Per nieuwe integratiekandidaat exacte base/head/tree, volledig pad/type/mode/blob-diff, migratietrace per bron/sectie, behoud niet-Markdown/Core-pin/29 criteria/14 bodies, relevante CI en beperkingen; historische CI niet als nieuw headbewijs presenteren. Verplichte checks behouden; geen onnodige runtime-CI dispatch. Onafhankelijke eindreview pas op nieuwe exacte kandidaten plus resterende oorspronkelijke WP5-exitcriteria. R03 blijft open; R04 bij overname; R05 tabel gecorrigeerd, review open. Alle eerdere afwijkingen/restrisico's blijven. Geen nieuwe interne gewichten.


## Opvolgende herpeiling en concrete overdracht — 4 december 2026

De vorige paragraaf is een historische peiling. Via GET git/commits/{sha} alle drie geaccepteerde WP5b-trees en centrale geaccepteerde tree rechtstreeks bevestigd, alle exact gelijk. De centrale registratiecommit 7f76c6fd76bb8462ef9936c8048c3d5794bccd6b tree accdef00c45937df300481646096e14a2340c298 heeft als enige wijzigingen PROGRAMMA-STATUS.md en dit nieuwe Markdownbestand; parent exact geaccepteerd dossier. Alle tien branchcollecties, open PR's, open issues en releaseobjecten herlezen: Core #78/#80 ongewijzigd, #83 draft op c5b896a92bacf75fad4f4b4150db6a4b3bb048c6, CI 47365372923 success; #68 enige open issue. Officiële Core v1.11.0 immutable, D33 1.12.0 geen officiële release. Vijf bestaande apps en Template geen open PR/issue, alle kandidaat- en mainrefs gelijk; Crypto Release V5.0.0, Toolbox v0.8.2, andere apps/Template geen releaseobject. Geen settings- of releasewijziging. De drie actieve app-PR's blijven draft. Toolbox oude feature/phase-0-design branch 1adbda1dc01745cdf6ca6c928680b67fe011b884 blijft ongemoeid.

| App | Laatste gelezen head | Tree | CI | Overlap |
|---|---|---|---|---|
| Films | de576646b1243ef591e65819fcc154468dc0c220 | 81e25345111236036fcb0999befba7060edd0f1c | 47366832656 in_progress | 0 van 1 governancepad, compare 23 actieve paden |
| PT | e8f93c369c9c5d9690ccde57f49baff8ad23f53e | 78ed0f5e76a21760f2d9e07d8332c8855fe5294d | 47365373918 in_progress | 0 van 10, compare 4 actieve paden |
| Toolbox | 6281944d2db22f14873370d2a7285ea6bbfc2294 | 088e54eddf16b957426ab52a44e330a74fa6df3c | 47359233238 completed success | 3 van 12, compare 41 actieve paden |

Films CI #44 op vorige head: volgens [app-eigen beoordeling](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7416176717) testjob success, performancejob failure; 0.30.0 vervolghead en nieuwe CI nog open. Behoud nieuwe opslag-, transport- en portabiliteitsbeperkingen, geen Core-ontwerpautorisatie of runtimewerk vanuit Governance. PT D33 blijft apart; geen Core-activering. Geen nieuwe CI vanuit Governance. Status van historische runs niet gewijzigd.

Toolbox **opvolgende formele acceptatie** [7416138404](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7416138404): ET-D15 en WP8.5.6/7 en fase 8.5 op ongewijzigde exacte head formeel aanvaard; 109/115 = 94,8%, fase 8.5 15/15 onder ET-D15, U85-01–08 resterende fysieke/handmatige onderdelen NOT RUN/DEFERRED; AC10/11/13/15 restbewijs open. Geen volledige fysieke, WCAG, wetenschappelijke of native PASS. Gepubliceerde v0.8.2 en exact geaccepteerde v0.9.2 releasekandidaat onderscheiden. Geen merge/tag/publicatie/fase9 toegestaan. Deze status volgt de vorige 106/115 op; geen oude registratie herschrijven.

### R01 inhoudelijke harmonisatievoorbereiding (voorstel, niet toegepast)

Actieve README, DECISIONS en NOTES op 6281944d... gelezen; huidige README bevat nog eerdere 96/115 en eind-CI vereist, DECISIONS eindigt bij ET-D14 implementatiestart, NOTES bij UX-eerste implementatie. AGENTS op governancekandidaat bevat historische 94/100 en 71 runtimebestanden. Niet vervangen door historische docs. Voorgestelde secties door actieve eigenaar op overeengekomen basis:

- README: bestaande v0.8.2-basisrelease, 69 geaccepteerde methoden, schema 2 en ET-D11–13 ongewijzigd; actuele fase 8.5: ET-D14 baseline 115, ET-D15 fase 8.5 15/15 en 109/115 formeel onder uitzondering op exacte 6281944d... / CI 47359233238; link naar 7416138404. U85-01–08 restdelen uitgesteld, niet PASS; AC10/11/13/15 open. v0.9.2 kandidaat 72 runtimebestanden versus gepubliceerde v0.8.2 71; geen publicatie/fase9. Vroege mijlpalen en CI als historie behouden.
- DECISIONS: behoud ET-D01–14 en opeenvolgende voorstel-/acceptatieregistraties; voeg ET-D15 met exacte bron/commit/tree/CI en bovenstaande uitzonderingsgrenzen toe, geen afzwakking van wetenschappelijke/security/tolerantie/range-criteria. Governanceacceptatie afzonderlijk, geen impliciete releaseautorisatie.
- NOTES: append-only verwijzing naar exacte WP5b-acceptatie en overnametrace; behoud alle historische en actuele UX-registraties. Niet overnemen van de historische status als actuele status.
- AGENTS: onderscheid oude feature/phase-0-design/PR #1, huidige feature/phase-8-5-ux/PR #2 en toekomstige geautoriseerde werkbranch; bewaar historische 94/100 als oude baseline, actuele voortgang uitsluitend uit lokale bron; behoud 71/72 afzonderlijke release-allowlists, ET-D11–15 en alle wetenschappelijke/veiligheids-/historiepoorten. Geen wijziging van de exact geaccepteerde UX-releasekandidaat zonder aparte beoordeling. Voorkeur overname na afzonderlijk geautoriseerde release om de reeds geaccepteerde head te behouden; alternatief nieuwe doc-only kandidaat voor release uitsluitend bij bevestigde eigenaar en herbeoordeling.

### R04 oorspronkelijke regels exact herlezen

PT CLAUDE op b467fb652cbd9f25ef66b41241be58b5f29e7e82 en Toolbox CLAUDE op 9688264ba21b0af82a8d0689fb88a1050bbd0c79 bevatten beide woordelijk:

- Bij datamodelwijzigingen: verhoog `schemaVersion`, schrijf een migratie en behoud onbekende velden en compatibiliteit.
- Een formele releasepin bestaat uit `core-manifest.json` en `pwa-core.lock.json`, inclusief versie, tag, volledige commit-SHA en manifestchecksum. Als pinbestanden ontbreken, meld dat als integratiegat.

Beide kandidaat-AGENTS gelezen: algemene schema/migratie en lock/manifestregels aanwezig maar bovenstaande expliciete velden/versie-increment ontbreken. Invoegen door actieve schrijver tijdens integratie, geen toestemming voor datamodel- of pinwijziging. R04 niet als gesloten boeken. Voor Films/PT AGENTS-kop 'niet toegepast' bij overname vervangen door exacte trace en actuele status, niet eerdere brontrace wissen. Behoud R03 (14 bodies), alle lokale criteria en eerder aanvaarde restricties.

### Overdrachtregistratie

| App | Concrete overdracht | Opvolgende actualisatie |
|---|---|---|
| Films | [7416186904](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7416186904) | [7416222834](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7416222834) |
| PT | [7416187684](https://github.com/Gertjun/Project-Tracker/pull/1#issuecomment-7416187684) | n.v.t. |
| Toolbox | [7416188436](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7416188436) | [7416223592](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7416223592) |

Eerste drie commentaren rechtstreeks teruggelezen; twee actualisaties door API bevestigd. Geen instemming schrijfeigenaar of veilige basis bevestigd; R01/R02 blijven blokkerend. Geen actieve branch of historische kandidaat gewijzigd; geen integratiekandidaat, geen nieuw onafhankelijk bewijs of formele WP5-acceptatie. R05 tabel bijgewerkt, onafhankelijke controle open. WP5a 5/5, WP5b 3/3 technisch, 0/3 actieve integraties. 60% formeel, WP6 niet gestart. Volgende poort: bevestigde eigenaar plus exacte basis, doc-only integratie door die eigenaar, onafhankelijke herbeoordeling van alle oorspronkelijke WP5-exitcriteria.


### Laatste vervolgpeiling vóór stop op schrijfeigenaarschap

Beide actualisatiecommentaren rechtstreeks teruggelezen. Films heeft [7416254040](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7416254040) geplaatst: CI #45 Node 222/222, browserjob rood op generieke quotastatusmelding, upgrade overgeslagen en performancejob nog lopend volgens app-eigen registratie; geen volledige CI-PASS. Bewezen legacybeperking blijft open, geen Corefork; geen push tijdens lopende performancejob wegens cancel-in-progress. Dit is geen bevestiging overnamemijlpaal. PT geen latere reactie op handoff bij controle.

Toolbox heeft in eigen applicatietraject [7416226301](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7416226301) release-uitvoering geregistreerd. Via GitHub API rechtstreeks bevestigd: PR #2 gesloten/gemerged, main ba78eace4fe488ad3537d8947943110421de7215, tree exact 088e54eddf16b957426ab52a44e330a74fa6df3c, ouders exact 9688264ba21b0af82a8d0689fb88a1050bbd0c79 en 6281944d2db22f14873370d2a7285ea6bbfc2294. Main push-CI 47367324305 inmiddels completed success (aggregate, geen nieuwe volledige jobaudit). Geen publicatie/tag/release uitgevoerd vanuit Governance. Laatst gerapporteerde publicatiepoort nog open; geen nieuwe live controle. WP5b historische kandidaat ongemoeid. Veilige overname herplannen met actieve app-eigenaar na releaseafsluiting op dan opnieuw exact geverifieerde basis; geen wijziging van main of release-SHA tijdens publicatie. Overlap blijft drie Markdownpaden omdat merge-tree exact gelijk aan UX-head. Geen impliciet akkoord op governanceintegratie uit appmerge. R01/R02 open; geen formele WP5-acceptatie, 60% formeel programma. Hiermee stop op vereiste afstemming; geen onbevestigde actieve branchwrites.


## Overnamekaart: exacte blob-precondities (voorbereid, niet toegepast) — 4 december 2026

Doel: actieve eigenaar kan op gekozen veilige mijlpaal de gecontroleerde documentatiebundel in één commit verwerken zonder historische snapshots te wijzigen. Onderstaande kaart is een leesgerichte volledige Git-boomvergelijking, geen geïntegreerde kandidaat. Bij iedere headverandering opnieuw alle relevante path/type/mode/blob-precondities controleren; geen stale copy, cherry-pick, rebase of concurrerende write. De bronblobs zijn ongewijzigde historische WP5b-kandidaten, niet automatisch de eindblobs. Alle overige paden blijven identiek. De toepassing is voorbehouden aan bevestigde actieve schrijver.

### Films-Series-Backlog

Oorspronkelijke basis `757f1c6699a3196c332c003f56123cd350355e36`; actuele leesbasis `de576646b1243ef591e65819fcc154468dc0c220`; geaccepteerde docbron `9883e6f59b8b3dd444b580900291802007cd2882`. Volledige recursieve bomen niet afgekapt, respectievelijk 154/158/154 blobs. Actuele basis heeft 122 niet-Markdownblobs: allemaal bij overname onveranderd laten. core-manifest.json: 60ef386725531aa9b2a0f14974e6e800e0ffc894 (gelijk aan oorspronkelijke basis); pwa-core.lock.json: 04e33608449fb5082a59deedf15668821c06b4f2 (gelijk aan oorspronkelijke basis).

| Pad | Verwachte actuele blob | Geaccepteerde bronblob | Voorstel |
|---|---|---|---|
| AGENTS.md | ffcc4c6d55ba01bb20fe189321d60835f136896f | 7b3a25ffb1c82eb18e2896ec13f20f6a055328dc | Inhoud overnemen + actuele kop/regels |

### Project-Tracker

Oorspronkelijke basis `b467fb652cbd9f25ef66b41241be58b5f29e7e82`; actuele leesbasis `e8f93c369c9c5d9690ccde57f49baff8ad23f53e`; geaccepteerde docbron `4558ce1869caea5980c51630bae10f76f70d3ff4`. Volledige recursieve bomen niet afgekapt, respectievelijk 118/118/118 blobs. Actuele basis heeft 87 niet-Markdownblobs: allemaal bij overname onveranderd laten. core-manifest.json: a22d85dfbb84e10faf0a520b53e9968767d99bb5 (gelijk aan oorspronkelijke basis); pwa-core.lock.json: aeb8dbb22d3402857329c57a91c5a5968c700f81 (gelijk aan oorspronkelijke basis).

| Pad | Verwachte actuele blob | Geaccepteerde bronblob | Voorstel |
|---|---|---|---|
| AGENTS.md | bdb0f7f88867610249af9e61bfc18dd08e7c24d7 | a8cbece6f2d1aa0edc45e75674eac02df0e7c3a6 | Inhoud overnemen + actuele kop/regels |
| CLAUDE.md | bb3bb6c67ad7d2fce7752ecc0eb742d1271d8d4c | f21d959b33be28327ec879aeda1c6abed621a2e0 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| NOTES.md | f1a8d76df51de71909807ef160bae8b5eab14fd3 | 7fdafea76e1f875d0b468ecb90a6bba420fbd77d | Append + actuele trace |
| WISHLIST.md | 5a1eaede26611f756b0c822140c33910dce4e0c1 | 81f7ad5969ed5ee9a6e3ba91fdf048bcda79f051 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/CLAUDE-INSTRUCTIES.md | c1856d3c674a7fb205016bc9f7a0bbade18fa41c | 42c0278ef8cf8545305822a975c7fe3c26856799 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/ONTWIKKELSTANDAARD.md | 5145f313f919d6f2d49f5f1b3a122f3e2e62f62b | 304319bbcfd1e1bc9f940157cc7f9a90cb93db87 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/PWA-CORE-ARCHITECTUUR.md | addb68eccc4a25848774e8bd5602f10d9c556e3a | 2ac2085933e715dba53b980cf4149aa9a09eb3b0 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/PWA-CORE-CONTRACTS.md | 9deacdf2c8543662c44c999d9d7de50ae589b1cd | 9b9e775855f00549b7195a55010b7a1f579ab1f0 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/SHARED-CORE.md | 631cda70dcbe5c3ff3254b6b5ea7448276d8bbc0 | 9165b5e2b88b483bad900e5d36e391e1d0cd0e19 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/STARTPROMPT.md | e67fa095901e7c571ee3ae3e40960fe9898473bc | b9aacc6924cbcfd634033a9f8ab4830f8368bbbd | Exacte kandidaatblob behouden, na inhoudelijke controle |

### Chemical-Engineering-Toolbox

Oorspronkelijke basis `9688264ba21b0af82a8d0689fb88a1050bbd0c79`; actuele leesbasis `ba78eace4fe488ad3537d8947943110421de7215`; geaccepteerde docbron `d8c38da3241d85bf0f769d48b15dc14d1d6d5944`. Volledige recursieve bomen niet afgekapt, respectievelijk 139/156/140 blobs. Actuele basis heeft 108 niet-Markdownblobs: allemaal bij overname onveranderd laten. core-manifest.json: 30e6443cbe214d592498938ed651be85b3accf19 (gelijk aan oorspronkelijke basis); pwa-core.lock.json: 529adbf23cc1edfc255d32817a7b594cfaa2c390 (gelijk aan oorspronkelijke basis).

| Pad | Verwachte actuele blob | Geaccepteerde bronblob | Voorstel |
|---|---|---|---|
| AGENTS.md | afwezig | 9b93e4e8e549c4e5be6b03e5eadbee92e89b7737 | Inhoud overnemen + actuele kop/regels |
| CLAUDE.md | fd8f171d0fabe952a7d7880164d9669e980ae157 | 9491afb5212faec63da588f2877ef6a88d4fc7df | Exacte kandidaatblob behouden, na inhoudelijke controle |
| DECISIONS.md | f224df1cba0efe7e8c18bde7d8d422dc3a1b5f6b | 1c57ccc4f8ba5e421fe11304c571518c8181385e | Harmoniseer; behoud actuele body |
| NOTES.md | 1e2002cd1d5cc1603208f37879d7ace4a506deef | d01135a6fc41976926610b086d212191023c6aa8 | Harmoniseer; behoud actuele body |
| README.md | 9b7dd71075b938aaaa01c92ce9fd6ff82c724c88 | 86279dac74325c1efed928778904f57d18325661 | Harmoniseer; behoud actuele body |
| WISHLIST.md | 5a1eaede26611f756b0c822140c33910dce4e0c1 | 1f96d1416f15937e7d2313aa5ebe45a5ebcc34cb | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/CLAUDE-INSTRUCTIES.md | c1856d3c674a7fb205016bc9f7a0bbade18fa41c | a1cf2988181f999cf06a38071a266a6998240d2e | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/ONTWIKKELSTANDAARD.md | 5145f313f919d6f2d49f5f1b3a122f3e2e62f62b | d329b0fed654af2da108e72fa8156cf12c5108e3 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/PWA-CORE-ARCHITECTUUR.md | addb68eccc4a25848774e8bd5602f10d9c556e3a | 6ef7762645da86fda7fb5bf05f9e3f76897d5955 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/PWA-CORE-CONTRACTS.md | 9deacdf2c8543662c44c999d9d7de50ae589b1cd | 45408ea62924a9d7ecf34ec8546567ceb466b967 | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/SHARED-CORE.md | 631cda70dcbe5c3ff3254b6b5ea7448276d8bbc0 | c63c0f71842015babd092ba5adec7fdadf39b52a | Exacte kandidaatblob behouden, na inhoudelijke controle |
| docs/STARTPROMPT.md | e67fa095901e7c571ee3ae3e40960fe9898473bc | b1f701940dcb38496e3e5426b4174a2e1c7035e7 | Exacte kandidaatblob behouden, na inhoudelijke controle |

### Aanvullende concrete tekstverwerking

- Films en PT AGENTS: vervang uitsluitend de kandidaatkop 'Niet toegepast op actieve PR #1' door een feitelijk correcte overnameregistratie met exacte broncommit en actuele base; pas overige lokale status alleen aan na actuele broncontrole. Films behoud D11–17 en open quota-/transport-/portabiliteitscriteria. PT voeg R04-regels letterlijk toe aan schema-/releasepinparagrafen (zie vorige sectie); NOTES behoud actuele body en voeg exacte brontrace toe. De zeven geërfde bestanden integraal achter historische kop houden. Geen runtime-aanpassingen of automatische D33-integratie.
- Toolbox README: **niet** de historische kandidaatinleiding invoegen. Laat de actieve README en fase-8.5-sectie intact en plaats er een actuele, brongebonden status boven/naast: ET-D14/15, 109/115 formeel onder uitzondering, U85-01–08 NOT RUN/DEFERRED waar niet uitgevoerd, AC10/11/13/15 restbewijs open; exacte releasekandidaat 6281944d2db22f14873370d2a7285ea6bbfc2294 en merge ba78eace4fe488ad3537d8947943110421de7215. Status van publicatie en tag pas bij toepassing verifiëren. Historische README-snapshot op oorspronkelijke kandidaatbasis via exacte bronlink behouden. Verwijs naar AGENTS; behoud 71/72 runtimeverpakkingen afzonderlijk, geen claim volledige fysieke PASS. De reeds bestaande tekst over gepubliceerde v0.8.2 en eerdere fase-8.5-mijlpalen blijft traceerbaar.
- Toolbox DECISIONS: behoud actieve body, inclusief ET-D13 definitief en ET-D14. De historische kandidaat voegde ET-D13-status toe; behoud de daarin unieke bewijsdetails in een herkenbare historische aanvulling (exacte oude acceptatie 1adbda1dc01745cdf6ca6c928680b67fe011b884, main 9688264ba21b0af82a8d0689fb88a1050bbd0c79, CI 47348641305, Pages 47349554018, live-smoke 4/4, releasebewijs 7414138697; fysieke/HTTPS-byteproeven en menselijke reviews beperkt). Geen nieuwe ET-D13-acceptatie afleiden; verwijzing naar exacte docbron. Voeg ET-D15 op basis van 7416138404 toe met de geaccepteerde beperking, niet als onbewezen praktijk-PASS. Verifieer opvolgende release-/fasebesluiten vóór toepassing.
- Toolbox NOTES: bestaande body volledig bewaren; voeg WP5b-bron d8c38da3241d85bf0f769d48b15dc14d1d6d5944 en exacte nieuwe basis toe, met doc-only scope, geen nieuwe runtime/test-PASS, geen retroactieve release-/faseautorisatie. AGENTS: behoud de historische basisreleaseparagraaf als historie, beschrijf actuele branch/PR en releasepoort volgens herpeiling; voeg letterlijke R04-regels toe; houd wetenschappelijke methode-/bron-/tolerantie-/geldigheids-/snapshotcriteria en ET-D11–15 intact. CLAUDE-alias en zeven historische bodies behouden; geen automatische 94/100- of 71-bestandenstatus voor v0.9.2.

### Herpeiling CI en release vóór overdracht

PT CI 47365373918 op e8f93c369c9c5d9690ccde57f49baff8ad23f53e nu completed success, job 145153634527 alle relevante stappen success: exacte kandidaat, JS-syntaxis, officiële 1.11.0 distributie, pin/precache, Node regressies en Chromium foundation. Geen nieuwe kandidaat-CI of nieuw onafhankelijk domeinacceptatiebewijs. Dit is een gunstige veilige mijlpaal **mits** actieve eigenaar deze bevestigt. Films 47366832656 bij peiling nog in_progress; app-eigen registratie browser rood, upgrade skipped, geen push tijdens performancejob. Toolbox main-CI 47367324305 success, releaseobjecten alleen v0.8.2; geen nieuwe Pages-run in vijf recentste runs, v0.9.2-publicatie niet aangetoond. [App-eigen releaseopdracht 7416204163](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7416204163) bevestigt afzonderlijke releaseautorisatie; niet uitbreiden naar Governance. Geen nieuwe tags/publicatie of wijziging van release-SHA.

### Uitvoeringscontrole door actieve eigenaar

1. Bevestig schrijfeigenaarschap en exclusief schrijfmoment op exacte actuele head/tree; bij gewijzigde basis kaart herberekenen. Geen push die lopende CI annuleert.
2. Verwerk alleen toegestane Markdownpaden en bovenvermelde inhoudelijke trace. Geen historische body verwijderen; alle 14 behouden. Leg bronblob, actuele voorblob en nieuwe doelblob vast, inclusief afwijkende doeltekst en reden.
3. Controleer volledige niet-afgeknotte bomen voor/na: identieke niet-Markdown (path/type/mode/SHA), officiële pin/manifest en 22 distributiebestanden per app, 29 criteria, lokale besluiten en alle restrisico's. Geen nieuwe runtimewijziging, onnodige dispatch of verplichte check-bypass.
4. Leg exacte nieuwe head/tree/diff en daadwerkelijk uitgevoerde CI (incl. skips/fails) vast. Historische groene CI is niet automatisch bewijs op nieuwe head; afzonderlijke leesreview vereist. Geen formele WP5-acceptatie, merges of publicaties.

Geen bevestigde schrijverovername bij laatste peiling; R01/R02 blijven open; 0/3 actieve integraties. Kaart opgesteld door Governance, geen onafhankelijke PASS of nieuwe appcommit. WP5a 5/5 en WP5b 3/3 snapshots bevroren, formeel 60%, WP6 niet gestart.


## Herpeiling 5 december 2026 — vervolg WP5b

Core main 373d9587cb36ff03c7bde0dd0182d989de860904; officiële immutable v1.11.0 rechtstreeks via releaseobject bevestigd. Core #78/#80 nog open, #83 bd94d85041648ffcbf432026d855a501f0c72424 CI 47430717775 success, #84 687289e75fe8ea5d15bb80be79e4a9b034c01ec2 CI 47430481381 success. Geen runtime- of ontwerpacceptatie vanuit Governance. Core-main README/ROADMAP/CHANGELOG noemen v1.11.0 nog niet gepubliceerd, in strijd met releaseobject; administratieve bronstatusafwijking voor actieve Core-eigenaar, geen wijziging immutable release of main. AGENTS ontbreekt op centrale governancebranch; bestaande CLAUDE op main gelezen; WP3-normkandidaten niet productief verklaard. Template en vijf bestaande apps: main- en geaccepteerde kandidaatheads gelijk aan vorige peiling, geen open PR's. Drie nieuwe apps: geaccepteerde WP5b-heads onveranderd, actieve PR's opnieuw gelezen.

| App | Exacte leesbasis | Tree (compare) | CI / job | Overlap | Niet-Markdown op leesbasis |
|---|---|---|---|---|---:|
| Films #1 | 5d804391f7a737df4e502690a0c115492c6d6615 | 46e24f0ee1a84379f604e3086ef412e8e8bd4b56 | 47430349485 failure; test 145381674512 success, performance 145381675234 failure | 0/1 | 125 |
| PT #1 | e64a27cb3627b33d02b03c4b3c3a7f765ad33f01 | de8fc06d1d7496d09ccecdbef15baa98121af387 | 47430843858 success; job 145383408315 alle relevante stappen success | 0/10 | 87 |
| Toolbox #3 | ecb40f4a6769b0f7ee2e6b83d706d79935c71055 | 2896e5c88171907b20142ccb3323c1badbd59b14 | 47403733256 success; job 145288686156 alle relevante stappen success (F08 geïsoleerde fixture, geen echte F08-release/upgrade) | 3/12 | 114 |

Negen niet-afgeknotte recursieve bomen (oorspronkelijke basis, leesbasis, docbron per app) vergeleken op pad/type/modus/blob. Films 154/162/154, PT 118/118/118, Toolbox 139/171/140 bestanden. Films 1/1, PT 10/10 en Toolbox 9/12 voorblobs gelijk aan oorspronkelijke basis; Core-manifest en lock per app ongewijzigd. Toolbox overlap: DECISIONS.md 71d2bb9faa9368c45ce8f8b88b4eef4c93a0bf61, NOTES.md b116b29814ea7441c593ca655f24109ca65c20cd, README.md d549d07a9caa51b2520cdd2cd133594473253324 op gelezen head; overige voorblobs volgens vorige kaart. AGENTS nog afwezig in Toolbox, oorspronkelijke AGENTS in Films/PT. Geen integratie of nieuwe CI. Job-/stapmetadata gecontroleerd, niet alle logs opnieuw geaudit. Geen nieuw fysiek of onafhankelijk governancebewijs. Geen volledige nieuwe release-/issue-/CI-audit van zes ongewijzigde repos.

Films: behoud WP8.3, D11–17 en latere lokale besluiten, opslag-/transport-/recordgrenzen, provider- en performancepoorten; geen integratie tijdens actieve herstelcyclus. PT: M2.6t groene CI, voorstel veilig schrijfmoment na bevestiging eigenaar, behoud late-write/conflict/fail-closed regels, schema 1/Core 1.11.0 en D33 apart. Toolbox: fase-8.5-releaseafsluiting uit [7416754223](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7416754223); rechtstreeks bevestigd tag V0.9.2 wijst op ba78eace4fe488ad3537d8947943110421de7215 en specifiek releaseobject gepubliceerd 4 december 15:59:16 UTC, draft=false, prerelease=false, immutable=false. Releasecollectie met per_page=1 gaf v0.8.2, specifieke tagcontrole leidend; geen eigen live-byte/browser-smoke. Naamconventieafwijking blijft open, geen wijziging. Actieve #3 fase 9: ET-D16–20 en WP9.0 geaccepteerd op d957739d68bd71da4828732515bb711ff6b49328; 112/154 formeel bij gelezen acceptatie; F08 ter deelacceptatie volgens [7424911209](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7424911209), nog geen vrijgegeven methoderegistratie. README/DECISIONS/NOTES gelezen; historische voorstellen niet terugzetten als actuele status. R01 harmoniseren met actuele besluiten en bronpoorten; ET-D15 geen automatisch uitstel nieuwe tests. R04 beide oorspronkelijke regels letterlijk behouden. R03 14 bodies bewaren.

**Conflictstop daadwerkelijk geactiveerd:** bij opvolgende PR-headcontrole PT 44f200d1404f8844219ded39562201c0ee676825 en Toolbox 636148eb16a1bd2e754fd837eaffd2bbc0295b33; geen toepassing of nieuwe voorblobclaim op deze heads. Geen bevestigde exclusieve schrijfmomenten uit gelezen PR-conversaties. Nieuwe overdracht aan actieve Toolbox PR #3 [7434690672](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7434690672), PT #1 [7434693015](https://github.com/Gertjun/Project-Tracker/pull/1#issuecomment-7434693015), API bevestigd; nadrukkelijk herpeilen op door eigenaar gekozen stabiele head. Films bestaande overdracht blijft van kracht; geen duplicerend commentaar tijdens herstel. Geen appbranches gewijzigd. R01/R02 open; 0/3 actieve integraties aangetoond, WP5a 5/5 en WP5b 3/3 technische snapshots bevroren, formeel 60%. WP6 niet gestart. VL-REL-01/WP5-AF01/AF02, IR01–08, T-W02 en overige restrisico's ongewijzigd. Geen merge, tag/release, publicatie, instellingenwijziging, runtime-CI of productie/SyncData-toegang. Volgende poort: exclusief schrijfmoment actieve eigenaar, actuele integratie, afzonderlijk onafhankelijk bewijs en formele WP5-acceptatie.

## Uitvoerbare harmonisatiekaart — 5 december 2026, Chat-vervolg

Deze kaart is uitsluitend voorbereiding op de centrale correctiebranch; geen geïntegreerde appkandidaat, geen schrijverlease, geen nieuwe acceptatie. Negen volledige recursieve bomen opnieuw gelezen, truncated=false, vergelijking op pad/type/mode/blob. Zie bestaande kaart voor alle geaccepteerde bronblobs en oorspronkelijke voorblobs; die zijn opnieuw bevestigd. Alle Core-locks/manifests gelijk aan oorspronkelijke basis.

| App | Gelezen head | Exacte tree (commitmetadata) | Aantal bestanden basis/doc/actief | Gelijke voorblobs | Te behouden niet-Markdown op actieve basis |
|---|---|---|---|---|---:|
| Films | f992e4e6a7cd1eea0d0fac4af32e33c9b7633edf | 9098f171ea6bc2884db8c89ea9612de065c4952e | 154/154/165 | 1/1 | 127 |
| PT | 1cc5cb6dbb9cffb36c8f46fd3876f6979d723483 | 87e4a84a8c56f858a7afc502ca9c29129c6befa6 | 118/118/118 | 10/10 | 87 |
| Toolbox | 5c22cc628ea5c89b4f2c8899f6629cc6f123ceb9 | 2516a8af9a9918220151cd2c244186c2f2400527 | 139/140/185 | 9/12 | 125 |

Totaal 20/23 voorblobs gelijk; 339 niet-Markdownbestanden op de drie leesbases te behouden bij eventuele overname, geen voor/na bewijs van integratie. Films en PT alle voorblobs exact gelijk aan eerdere overnamekaart. Toolbox negen niet-conflicterende paden exact gelijk (AGENTS nog afwezig), gewijzigde voorblobs hieronder. Herpeil vóór iedere write, ook als vorige CI groen is.

| Toolbox-pad | Actieve voorblob | Bevroren WP5b bronblob | Verwerking |
|---|---|---|---|
| README.md | 1b63b2afc9416339002968ed7e82a9e9198acf68 | 86279dac74325c1efed928778904f57d18325661 | Historische releasegegevens met bronlink behouden; actuele status boven oude momentopnamen; AGENTS-verwijzing na toepassing |
| DECISIONS.md | 71d2bb9faa9368c45ce8f8b88b4eef4c93a0bf61 | 1c57ccc4f8ba5e421fe11304c571518c8181385e | Append unieke historische ET-D13-bewijsdetails en latere expliciete acceptaties; geen oude besluittekst vervangen |
| NOTES.md | 86652621d4ddb84dbceae8a5616f6a505db4a961 | d01135a6fc41976926610b086d212191023c6aa8 | Append exacte WP5b-herkomst en werkelijk uitgevoerd scopebewijs; bestaande body integraal bewaren |

Alle drie bron-/basis-/actieve documenten gelezen. De WP5b-delta is per document toevoegend (geen oorspronkelijke niet-lege regels verwijderd in de vergelijking). De actuele README bevat al een latere release-, F08- en 189-eenhedenstatus; de DECISIONS-body eindigt nog bij ET-D16–20 als voorstel, terwijl acceptatie aantoonbaar is. NOTES bevat latere S03-referenties. Geen van de drie historische kandidaatblobs blind kopiëren.

### Concrete invoegteksten (concept; actieve eigenaar actualiseert vóór toepassing)

**README** — voeg na titel en vóór oudere statusmomentopnamen een sectie toe; laat bestaande body intact. Voorstel:

> ## Actuele status en leeswijzer
>
> Officieel gepubliceerd: [v0.9.2](https://github.com/Gertjun/Chemical-Engineering-Toolbox/releases/tag/V0.9.2), main ba78eace4fe488ad3537d8947943110421de7215; tagnaam V0.9.2, naamafwijking blijft geregistreerd. [Releaseafsluiting](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/2#issuecomment-7416754223). ET-D15 restpraktijkproeven uitgesteld, niet PASS. Directe onafhankelijke live-bytecontrole en menselijke wetenschappelijke/juridische beoordelingen niet als uitgevoerd claimen.
>
> Ontwikkeling: fase 9 volgens [ET-D16–20](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7419814888), [F08-deelacceptatie](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7434707006) en [actuele voortgang](docs/phase-9/PROGRESS.md). Formele stand 112/189 (59,3%), fase 9 3/45, fase 10 0/35 op gelezen basis. F08 uitsluitend binnen begrensde deelacceptatie; menselijke wetenschappelijke beoordeling en volledige WP9.2b blijven open. [ET-D21–25](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/4#issuecomment-7435664465) voorbereidend standalone-ontwerp: volledig onafhankelijk van GitHub, internet, persoonlijke accounts en installatie; geen technologiekeuze of implementatie toegestaan.
>
> Oudere statuspassages hieronder zijn historische momentopnamen, geen actuele versie- of acceptatieclaim. Het [geaccepteerde WP5b-releasebewijs voor v0.8.2](https://github.com/Gertjun/Chemical-Engineering-Toolbox/blob/d8c38da3241d85bf0f769d48b15dc14d1d6d5944/README.md) blijft beschikbaar inclusief 71/71 runtimeverpakking, 4/4 gebruikers-live-smoke, 94/100 en beperkingen; deze cijfers niet toepassen op latere releases. Lees [AGENTS.md](AGENTS.md) na daadwerkelijke governanceovername.

**DECISIONS** — append eerst de letterlijke historische ET-D13-aanvulling uit [geaccepteerde bron](https://github.com/Gertjun/Chemical-Engineering-Toolbox/blob/d8c38da3241d85bf0f769d48b15dc14d1d6d5944/DECISIONS.md), inclusief expliciete scope app/Core/Template-runtime, private repo, CI 47348641305, Pages 47349554018, smoke en releasebewijs; label historisch, geen nieuw besluit. Daarna append de volgende statuscorrectie:

> ## ET-D16–20 en WP9.0 — geaccepteerd
>
> [Acceptatie en uitvoeringsmachtiging](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7419814888) op d957739d68bd71da4828732515bb711ff6b49328 / tree 48d8be98b942bdcb875f87390072d171a05143cd; CI 47384768011 success. Herijking naar 154, 112/154 formeel op dat moment. Gefaseerde uitvoering WP9.1a–9.5 binnen alle bronpoorten, wetenschappelijke validatie, beveiliging en afzonderlijke acceptatiemijlpalen. ET-D15 geen automatisch uitstel van nieuwe tests. Geen merge, release, publicatie of versoepeling.
>
> ## F08 — begrensde deelacceptatie
>
> [Opdrachtgeversbesluit](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7434707006) op ecb40f4a6769b0f7ee2e6b83d706d79935c71055 / tree 2896e5c88171907b20142ccb3323c1badbd59b14, CI 47403733256. Opname in ontwikkelkandidaat en onafhankelijke integrale validatie toegestaan; onafhankelijke menselijke wetenschappelijke beoordeling en volledige WP9.2b open. Geen nieuw deelgewicht, versoepeling, merge, release of publicatie.
>
> ## ET-D21–25 — voorbereidend standalone-ontwerp
>
> [Acceptatie](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/4#issuecomment-7435664465) op 5833d066d43738756b0711315a5c8209a8f011e4 / tree 002660813aa77db789611dc87f48b9d7a5787d91, CI 47504072686 success, geen desktopbewijs. Uitbreiding met 35 eenheden naar 189; formeel 112/189, fase 9 3/45, fase 10 0/35. Volledige onafhankelijkheid van installatie, GitHub, internet en persoonlijke accounts; fase 9 behoudt pure lokale rekenkern en bronrechten. Geen fase-10-implementatie, definitieve techniekkeuze, POC, nieuwe repo, merge, release of publicatie zonder apart akkoord. Geen volledige WP10.1-aftekening.

Controleer bij toepassing nieuwere besluiten; deze passages mogen geen latere geaccepteerde status terugzetten. Historische voorstellen blijven herkenbaar als voorstellen op hun oorspronkelijke peildatum.

**NOTES** — append bij werkelijke overname (plaatsaanduidingen invullen door actieve schrijver, geen fictieve commit):
> ## WP5b — governanceovername
>
> Geaccepteerde bron d8c38da3241d85bf0f769d48b15dc14d1d6d5944 / tree 0d8d05f1c4779e1e1a7f67dd6c850047ca2fa73b. Exacte actieve basis: [in te vullen head/tree]. Alleen twaalf vooraf gecontroleerde Markdownpaden; drie overlappende documenten per sectie geharmoniseerd, overige negen gecontroleerd. Behoud alle voorgaande lokale notities, historische Template-bodies, ET-D11–25, bron-/validatiepoorten en restbeperkingen. Werkelijke voor/na-boomcontrole, bewijsrefs en beperkingen: [in te vullen]. Geen nieuw runtime-/CI-/praktijkbewijs op grond van documentatieovername. Geen merge, release of publicatie.

**AGENTS / R04** — PT en Toolbox beide letterlijk toevoegen aan de relevante paragrafen:
- Bij datamodelwijzigingen: verhoog `schemaVersion`, schrijf een migratie en behoud onbekende velden en compatibiliteit.
- Een formele releasepin bestaat uit `core-manifest.json` en `pwa-core.lock.json`, inclusief versie, tag, volledige commit-SHA en manifestchecksum. Als pinbestanden ontbreken, meld dat als integratiegat.

Films/PT: eerdere kaart blijft inhoudelijk van toepassing; vervang kandidaatkop alleen bij feitelijke toepassing. Alle 14 historische Template-bodies fysiek behouden. Geen automatische aanwijzing van WP-C-normen of D33-activatie.

### Aftekenvolgorde
1. Actieve eigenaar stopt concurrerende writes en bevestigt exclusieve scope en exacte basis; controleer afgeronde CI, geen lopende cancel-in-progress run.
2. Herbereken volledige bomen/voorblobs; bij mismatch terug naar inhoudelijke harmonisatie. In Toolbox in het bijzonder nooit overlappende S03/IF97 SPEC/PROGRESS-bestanden meenemen (geen WP5b-paden).
3. Pas de kaart inhoudelijk toe, behoud alle actieve tekst en unieke brondetails, controleer R04, 29 criteria, 14 historische bodies en alle pin/manifest/distributieblobs. Leg werkelijke doelblobs en trace vast.
4. Afzonderlijke leesreview op exacte nieuwe head/tree; bewijsstatus en CI/skips eerlijk registreren. R01/R02 niet gesloten vóór feitelijke toepassing en review.

**Blokkade bevestigd:** [Toolbox PR #3 comment 7438004664](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7438004664) meldt daadwerkelijke concurrerende branchwijziging en afgebroken geplande write vóór tree/commit; geen bevestigd exclusief schrijvervenster. Dit bevestigt noodzaak van protocol, geen bewijs van volledige overdracht. Geen actieve appbranch gewijzigd; 0/3 actieve WP5b-overname bewezen. Geen nieuwe CI, formele acceptatie, herweging of publicatie.

## Opvolgende integratiepeiling — 6 december 2026
De eerdere 0/3 is een historische momentopname. Twee actieve integratiekandidaten aangetroffen; 0/3 definitieve centrale integratieacceptaties vastgesteld.
- Films: actieve branch feature/phase-0-design, WP5b toepassing d7f3320b044ac2a9707b3479e99f9f61f97123d9 (AGENTS.md); actuele gelezen head 9fd4cea9b60f553b1443b4ba6a151da0d72beeb2. Volledige recursieve bomen (niet afgekapt) vanaf a82d0640eedab698d72a3e91b2901250fe2e80d5 vergelijken: AGENTS.md en docs/phase-8/d33-integration.md verschillend; 127 niet-Markdownpaden identiek. AGENTS-blob wijkt af van geaccepteerde snapshot 9883e6f59b8b3dd444b580900291802007cd2882; inhoudelijke trace en eindbeoordeling open, geen automatische PASS. [Overdracht](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7455998317).
- Toolbox: kandidaat 74b7d3b9530866c4ba1b5ad6b82fc8066e4aedad vanaf e41a3e39f0c4d4b75bcf835a390139fd77bd2d5e; volledige recursieve bomen: exact twaalf Markdownpaden gewijzigd, 130 niet-Markdownpaden identiek. Zeven gewijzigde bestanden exact gelijk aan geaccepteerde snapshot d8c38da3241d85bf0f769d48b15dc14d1d6d5944; lokale melding noemt acht bronblobs (mogelijk inclusief ongewijzigd bestand), verschil in teldefinitie expliciet onafhankelijk vaststellen. Actieve head inmiddels c48d683485bac494213db37904f06e305516d018; opvolgende wijzigingen in dossier afzonderlijk controleren. [Kandidaat](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7454229709) en [overdracht](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/3#issuecomment-7455968451). R01/R02/R04 inhoudelijke eindreview open.
- PT: actieve head 8ecf85153f729dce5b6ee4e5edc46afc795ec7ea; AGENTS.md identiek aan oude basis b467fb652cbd9f25ef66b41241be58b5f29e7e82 en niet aan geaccepteerde WP5b 4558ce1869caea5980c51630bae10f76f70d3ff4. Actieve runtimeontwikkeling (9 niet-Markdownpaden gewijzigd), geen concurrerende write. Nieuwe scopevergelijking en bevestigde schrijver nodig; lokale eigenaar past documentatie toe.
Boomvergelijking op pad/type/mode/blob; connector tree-query op commitref retourneert in deze respons het commitref als top-level sha, dus geen tree-ID daaruit afgeleid. Exacte tree voor review via commitmetadata bevestigen. Geen integratieacceptatie op basis van uitsluitend bestandsvergelijking; geen appwrites, geen nieuwe CI.

## Gerichte vervolgcontrole en PT-overdracht — 6 december
PT: compares vanaf b467fb652cbd9f25ef66b41241be58b5f29e7e82 naar 4558ce1869caea5980c51630bae10f76f70d3ff4 en 8ecf85153f729dce5b6ee4e5edc46afc795ec7ea beide ahead; 10 kandidaatpaden, nul overlap met actieve wijzigingen. [Overdrachtscomment 7456104536](https://github.com/Gertjun/Project-Tracker/pull/1#issuecomment-7456104536) geplaatst na actuele headcontrole en teruggelezen. Exacte 10 paden, R04, exclusiviteit, volledige boomvergelijking en bestaande D33/R08/R09-poorten benoemd. Geen appbranchwrite. Ontvangst en toepassing nog onbewezen.

Films: AGENTS op 9fd4cea9b60f553b1443b4ba6a151da0d72beeb2 rechtstreeks vergeleken met geaccepteerde 9883e6f59b8b3dd444b580900291802007cd2882. Twee gewijzigde regels: feitelijke overname/brontrace en formulering 'actuele pin' in plaats van 'kandidaat'; overige regels als regels aanwezig, geen volledige semantische eindtoets. 127/127 niet-Markdown gelijk vanaf toepassingsbasis naar gelezen head. Definitieve integratiereview nog open; geen performance-PASS.

Toolbox: actuele gelezen c48d683485bac494213db37904f06e305516d018, tree b5b3b3bf6bd6282e922c7922be8b6c26086e5ebd. Alle vier bomen (basis, eerste kandidaat, actuele head, geaccepteerde snapshot) niet afgekapt. Acht van twaalf gewijzigde WP5b-paden sinds eerste kandidaat ongewijzigd en exact gelijk aan geaccepteerde snapshot: CLAUDE.md, WISHLIST.md, docs/CLAUDE-INSTRUCTIES.md, docs/ONTWIKKELSTANDAARD.md, docs/PWA-CORE-ARCHITECTUUR.md, docs/PWA-CORE-CONTRACTS.md, docs/SHARED-CORE.md, docs/STARTPROMPT.md. De eerder genoemde zeven is een telerratum (acht opgesomde en bevestigde paden), geen inhoudelijke afwijking. Vier geharmoniseerde paden AGENTS/README/NOTES/DECISIONS zijn verder gewijzigd; overige vier opvolgwijzigingen dev/phase-9/s03-bound-prototype.py en docs/phase-9/{PROGRESS,S03-SPEC,T08-SPEC}. AGENTS bevat de twee letterlijke R04-regels (schemaVersion en volledige releasepin), nieuwe fase 9/10-grenzen en historische v0.8.2-beperkingen. R04 tekstbewijs positief; volledige R01/R02, behoud andere geharmoniseerde secties, 29 criteria, historische bodies en wetenschappelijke normen afzonderlijk controleren. Geen definitieve integratieacceptatie.

### Preflight WP4 en WP5a — voorbereiding uiteindelijke integratie
Geen main-write of PR-opening/merge uitgevoerd. Geaccepteerde kandidaten en huidige main als volgt; alle compares ahead zonder behind, alleen Markdown. Geen open PR of issue op zes repos aangetroffen; CI op main push groen, historisch bewijs, geen nieuwe kandidaat-CI.

| Repo | Main | Geaccepteerde doc-kandidaat | Delta | Main CI |
|---|---|---|---|---|
| PWA-Template | c6d93cad24d894a5bc231c58e0b11c262bac7922 | 87ee0708079bfc874ae05448eff2536af7ed35e9 | 12 md | 47216229502 success |
| Cryptotracker | 1850281b1072d0a03e99284b5a5a847d2e58207b | 8e6af85ec8fa908da995db91d7dcf6e991732873 | AGENTS/CLAUDE | 47217366432, 47217366423 success |
| Energieverbruik | a10c65d7336bea7bc1991982aff0c3cfdea33057 | 9f9a21418c6220f7aafa63247fadac2546fbaec3 | AGENTS/CLAUDE | 47217294447 success |
| Vaste-Lasten | cf106a2dd3c7ea85a0705d651dfc095d560fe345 | 11f12d59a27e8df48dabc5cc0a0c0ae232705412 | AGENTS/CLAUDE | 47216755119 success |
| Games-Backlog | 0609437d8f52fd6a06bb222e5892480b2265dd93 | 230130541b365db556ab09436116da31989dfc6e | AGENTS/CLAUDE | 47217321629 success |
| MW4-CAMO | e4960d5d2569ce35cf0651ead1280456334abd9e | 115f6057aba917cc28f7f6fb04acf0aa006149b6 | AGENTS/CLAUDE | 47217349290 success |

Voor formele aanwijzing/publicatie: eerst centrale normreferentie aanwijzen en gecontroleerde doc-integratievolgorde accepteren, dan per repo actuele refs/diff en eventuele automatische deployment-impact verifiëren. Afzonderlijke expliciete toestemming voor merges/publicatie; geen impliciete start. T-W02 en alle geaccepteerde afwijkingen behouden. Geen massale runtime-upgrade.

## Actualisatie na onafhankelijke beoordeling — WP5B-R05
De eerdere 2/3 en 0/3 zijn historische peilingen. [Correctiedossier](COORDINATION-AUDIT-CORRECTIONS.md#werkelijke-wp5b-toepassingen) bevat volledige actuele toepassingsrefs, trees en herhaalde volledige boomvergelijking: Films d7f3320b044ac2a9707b3479e99f9f61f97123d9 vanaf a82d0640eedab698d72a3e91b2901250fe2e80d5 (127/127), PT a1ece68ee88bb956f84f7ed05763119e09e727b5 vanaf 8ecf85153f729dce5b6ee4e5edc46afc795ec7ea (88/88, 10 md, 7 bronblobs), Toolbox 74b7d3b9530866c4ba1b5ad6b82fc8066e4aedad vanaf e41a3e39f0c4d4b75bcf835a390139fd77bd2d5e (130/130, 12 md, 8 bronblobs). 345/345 niet-Markdown identiek, historische snapshots 303/303; alle acht historische WP5-branches ongewijzigd. Onafhankelijk R01–R04 positief reviewadvies; 29 criteria en 14 historische Template-bodies bevestigd door auditor. R05 correctie uitgevoerd ter onafhankelijke herreview. Geen formele acceptatie, geen appbranchwrites door Governance. PT [toepassing](https://github.com/Gertjun/Project-Tracker/pull/1#issuecomment-7458011620), exacte CI 47653867552/job 146095738891 success. Geen nieuwe runtimevrijgave, T-W02 en alle bestaande afwijkingen behouden.

## Vervolg preflight: historische publicaties gereconcilieerd
Zie [bronreconciliatie](COORDINATION-AUDIT-CORRECTIONS.md#reconciliatie-van-oorspronkelijke-improvement-acceptaties-en-publicatie). Alle zes main-refs uit preflighttabel zijn exacte gemergede Improvement-kandidaten volgens PR-metadata, #74 opdrachtgeverakkoord en #71 T6-record; vijf apps historisch gepubliceerd, Template Pages NVT. Geen nieuwe live controle of publicatie; overgeslagen CI-stappen en T5 niet als PASS. Alle historische WP4/WP5-kandidaatbranches nog exact ongewijzigd, WP5b 3/3 daadwerkelijk toegepast, R01–R04 positief onafhankelijk advies, R05 ter gerichte herreview. Geen nieuwe formele acceptatie of lokale branchwrites. Lokale verouderde README/ROADMAP-status uitsluitend gesignaleerd.

## Doelgerichte afronding — 8 december 2026
Hergebruik exacte toepassingsrefs, 345/345 niet-Markdown gelijk en onafhankelijk positief R01–R04 advies; R05 herreview open. Eerdere 6-repo preflight opnieuw compare gecontroleerd in de voorgaande sessie op 8 december: alle kandidaten ahead, 0 behind, alleen Markdown (Template 12, vijf apps elk 2). Geen nieuwe applicatie- of Template-write, geen merge of release. Vóór uiteindelijke integratie opnieuw actuele ref, overlap, normaanwijzing, automatische deployment-impact en toestemming toetsen. [Afrondingsroute](PROGRAMMA-AFRONDING.md).

## Gerichte controle van de drie werkelijke toepassingen — 8 december
Compare toepassingsbasis naar toepassing opnieuw gelezen: Films 1 Markdownpad, PT 10, Toolbox 12, geen andere paden. Eerdere volledige 345/345 niet-Markdown boomcontrole blijft bewijs voor de exacte toepassingsrefs. Compare toepassing naar actuele head uit [actuele PR-peiling](COORDINATION-AUDIT-CORRECTIONS.md#gerichte-actuele-pr-peiling--8-december-2026): alle drie ahead, 0 behind. Alleen de volgende toepassingspaden zijn sindsdien verder gewijzigd; de overige toepassingspaden zijn ongewijzigd volgens compare. Gerichte readback van de zes gewijzigde paden:
- Films AGENTS: niet-lege regels inhoudelijk gelijk op gelezen refs, alleen opmaakverschil aangetroffen in bronregel; blob ececa8afd1c0adfcef07e8dc29898330114bf8f4. Geen nieuw runtimebewijs.
- PT NOTES: één nieuwe acceptatieregel WP2.4, geen niet-lege regel verloren; blob 4f5f867ce24440aeb84ca59884a72401651e5d26. Eerdere schema-/pin-/praktijkgrenzen behouden.
- Toolbox AGENTS: historische 94/100 en fase-9-stand expliciet als historische snapshot gekwalificeerd, latere ET-D16–20 behouden; blob 99e34537f432dd9e29db3260be6e37e5a0fe1e4c. DECISIONS (9b613d76250a44a11925ebcf9385622d1c3607bd), NOTES (765de999795d2aa57bfb7d7c7742f6a34f02fcd3) en README (f7db9b72270dbcd3a8e3d2f912c018a32900ce76): geen niet-lege oorspronkelijke regels verloren volgens regelvergelijking; historische ET-D13-bron, leeswijzer en actuele fasegrenzen toegevoegd. Latere ontwikkelproeven niet als WP5b-bewijs geteld.
Dit is gerichte auteurscontrole (geen volledige semantische onafhankelijkheid); laat de onafhankelijke reviewer de opvolgwijzigingen en R05 toetsen op exacte refs. Geen nieuwe lokale write, CI-dispatch, formele integratieacceptatie of heropening zonder concrete regressie. WP5 acceptatievoorstel blijft afhankelijk van onafhankelijke beoordeling en opdrachtgever.

## Precisering bronvergelijking Films
De eerdere kwalificatie "alleen opmaakverschil" bij AGENTS is onvoldoende precies: [lokale broncorrectie](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7497691583) bevestigt correctie van foutieve tree-verwijzing naar exacte geaccepteerde WP5b-brontree e76d28edcc8534b6ff68e09755663a4d4a8d8a5f. Geen runtimewijziging; laat onafhankelijke R05-review de exacte inhoudelijke broncorrectie en behoud van overige regels toetsen. Eerdere historische tekst behouden, geen nieuwe PASS.

## Formele WP5-acceptatie — 8 december 2026

Onafhankelijke centrale eindbeoordeling op 6c866cf7e967a6fa4db00d633e1d1978c0087caf / 68ce696c89e86fa11cdd908700262fdf3ff78172: R01–R04 behouden, R05 PASS, drie daadwerkelijke toepassingen bevestigd inclusief gerichte opvolgcontrole (Films bron-tree correctie, PT WP2.4, Toolbox historische status en fasegrenzen). 345/345 niet-Markdown gelijk op toepassingsrefs, 1395/1395 op acht historische kandidaatvergelijkingen. Opdrachtgever accepteert WP5 formeel op exacte genoemde centrale basis inclusief R05. Eerdere open R05 en acceptatiestand zijn historisch; zie [actuele status](PROGRAMMA-STATUS.md#formele-acceptatie-wp5-en-actuele-stand--8-december-2026). Geen automatische merge van vijf stabiele appvoorstellen of Template, geen normaanwijzing of publicatie; herpeil en afzonderlijke toestemming blijven vereist. Geen nieuwe lokale writes of runtimevrijgave.
