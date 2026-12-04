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
