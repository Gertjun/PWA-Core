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
