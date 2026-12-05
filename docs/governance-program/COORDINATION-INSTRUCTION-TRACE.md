# WP6 samenwerking — brontrace van de elf concepten
Auteurscontrole op de conceptteksten op 8bb74fbf696b8863d11fbdb3d6ef71f0a075d9b0. De trace is per thema en bronsectie, geen bewijs van volledige regel-voor-regel-gelijkheid of actuele live ChatGPT-instellingen. Alle oorspronkelijke lokale instructies blijven intact en leidend; geen migratie/verwijdering. De concepten zijn zelfstandig als rol-/proceskader, niet een vervanging van repositorycontracten. Onafhankelijke reviewer toetst ontbrekende harde regels en eventuele normconflicten. Bronstatus volgens PROGRAMMA-STATUS, niet enkel documentkop.

| Conceptsectie | Bron en scope | Verwerking |
|---|---|---|
| Rol / doel | opdracht 5 dec; WP2 GOV-P01/P05 (84732383ea8d3fde18ef52b8afa7f6140066c310) | per project aparte eigenaar; Core/Template zelfstandig inzetbaar, geen extra projectinstelling |
| Bronnen en regie | INDEX regels 5–12, N18/N20/N22; WORKFLOW §1/2; GOV-P01–03 | bronhiërarchie, actuele refs, behoud geaccepteerde/strengere regels, conflictstop; registerbranch is kandidaatverwijzing |
| Samenwerking | WORKFLOW §1/5; GOV-P05/06; nieuwe opdracht §3–6; PARALLEL-DEVELOPMENT | één schrijver, paden én contracten, exacte overdracht, aanvraag Core, geen fork of automatische overname |
| Architectuur / data | INDEX N01–N11/N17; WORKFLOW §2/3; toepasselijke officiële contracten | PWA-identiteit, offline, beveiliging, schil/koppeling, data-/schema-/historiegrenzen; details uitsluitend in normbron |
| Voorafgaande toestemming | WORKFLOW §1/2; lokale AGENTS; INDEX N19 | ontwerp/bestaande data/schema/migratie/afwijking/onomkeerbare actie vooraf akkoord; generieke runtime apart; geen wijziging oude besluiten |
| CI / release / bewijs | INDEX N12–N16/N21; WORKFLOW §4/5; GOV-P04; EXCEPTIONS | exacte officiële pin, verplichte checks, toepasselijke fysieke poorten; skipped/NOT RUN geen PASS; doc-only, versie/cache volgens lokale regels; afzonderlijke acceptatie/merge/release/publicatie |
| Permanente instructies | GOV-P03/P05, WP1 oorspronkelijke WP6-criteria | 11 sets zonder veranderlijke status/versies/commits; precieze meting; live tekst niet geverifieerd |

Centrale INDEX/WORKFLOW/EXCEPTIONS op geaccepteerde WP3-ref 4a420711543878e7d41659a43d876c12d4c52b9a. De nieuwe procesuitwerking is uitsluitend een kandidaat. Niet-herhaalde normdetails, D1–D5 specifieke beperkingen, IR01–IR08, T5, WP5-AF01/02 en lokale tests blijven ongewijzigd.

## Domeintrace per set
Hieronder exacte historische acceptatiebronnen, relevante regels/secties in die bronnen, en actuele aanvullende bronnen waar materieel gewijzigd. Historische fase-/versiestatus niet naar permanente instructies gekopieerd.

| Set | Bronlocatie | Inhoud behouden via samenvatting/verwijzing |
|---|---|---|
| Governance | oorspronkelijke projectinstructies en opdracht 5 dec; WP2 GOV-P01/P05/06; PROGRAMMA-STATUS | tien repos, SyncData beleid, MES budget, rol en scope, aparte bevoegdheden, geen herweging zonder akkoord |
| Core | [CLAUDE](https://github.com/Gertjun/PWA-Core/blob/373d9587cb36ff03c7bde0dd0182d989de860904/CLAUDE.md) regels 5–38 en DECISIONS D28–D32; actuele #83/#84 contracten in CORE-INTEGRATION-PLAN | generieke runtime/opt-in, release, legacy/default, fail-closed, D23–25, D33/transportblokkades, geen appdomein |
| Template | [AGENTS](https://github.com/Gertjun/PWA-Template/blob/87ee0708079bfc874ae05448eff2536af7ed35e9/AGENTS.md#L9-L14) | startbasis, setup/demo, DOM, Core-context, geen lokale fork, lokale versie-/testregels, T-W02 open volgens status |
| Crypto | [AGENTS](https://github.com/Gertjun/Cryptotracker/blob/8e6af85ec8fa908da995db91d7dcf6e991732873/AGENTS.md#L11-L50) | FIFO/referenties, onvolledige historie, D75/D85 exacte volledige CI, release.py, syntax, legacy-/praktijkgrenzen |
| Energie | [AGENTS](https://github.com/Gertjun/Energieverbruik/blob/9f9a21418c6220f7aafa63247fadac2546fbaec3/AGENTS.md#L13-L63) | meet/tariefhistorie, bronprioriteit, import, D1/D3, DNS geen vrijstelling, lokale unit/e2e/pin/precache, versiecommit |
| VL | [AGENTS](https://github.com/Gertjun/Vaste-Lasten/blob/11f12d59a27e8df48dabc5cc0a0c0ae232705412/AGENTS.md#L13-L61) | kluizen, werkruimte, codes, DATA_NEEDS, maandafsluiting, D4, XLSX, AF01/02/VL-REL-01 geblokkeerde route, lokale tests |
| Games | [AGENTS](https://github.com/Gertjun/Games-Backlog/blob/230130541b365db556ab09436116da31989dfc6e/AGENTS.md#L13-L63) | stabiele IDs, gameInfo, tombstones, bronkwaliteit/seedtijd, WP6.10 uitstel, lokale tests/UX |
| MW4 | [AGENTS](https://github.com/Gertjun/MW4-CAMO/blob/115f6057aba917cc28f7f6fb04acf0aa006149b6/AGENTS.md#L13-L61) | catalogus/ID/mastery per modus, bewezen doneAt, onzekerheid, W8 geen automatische fix, tests |
| Films | [AGENTS](https://github.com/Gertjun/Films-Series-Backlog/blob/9883e6f59b8b3dd444b580900291802007cd2882/AGENTS.md#L5-L22); actuele README 299177c9368d46a50fc2227d41e7ac635bda5ad9 en Core #84 | causale historie/merge, privacy/providerpoort, bekende/onbekende duur, fase/portabiliteit/capaciteit, geen in-place multipart |
| PT | [AGENTS](https://github.com/Gertjun/Project-Tracker/blob/4558ce1869caea5980c51630bae10f76f70d3ff4/AGENTS.md#L5-L27); actuele README b8ca250afef63cbec8c7cf5a7b34b92cc756a42c | causaliteit/checkpoints, CPM/EVM, D30/D32, capaciteit/PT-D15, geen stille compactie/activering; lokale actor- en fail-closed details blijven in bron |
| Toolbox | [AGENTS](https://github.com/Gertjun/Chemical-Engineering-Toolbox/blob/d8c38da3241d85bf0f769d48b15dc14d1d6d5944/AGENTS.md#L5-L20); [ET-D21–25 akkoord](https://github.com/Gertjun/Chemical-Engineering-Toolbox/pull/4#issuecomment-7435664465), [actuele fase9](https://github.com/Gertjun/Chemical-Engineering-Toolbox/blob/faf22f9511175bf1fb86d881a85b0ef69249040e/docs/phase-9/PROGRESS.md) | methodebewijs/SI/bron/validity, geen certificering of versoepeling, immutable snapshots, menselijk bewijs open, standalone geen installatie/GitHub/internet/account/sync; geen techniekkeuze of implementatie |

## Auteursbevindingen
Bij herlezing ontbrak een expliciete algemene voorafgaande ontwerp-/data-/schema-/afwijkingsstop in de concepten. Toegevoegd in twee commits b1a99bd135028db4dcaf33c3f9e54b9c8b5793ad en 8bb74fbf696b8863d11fbdb3d6ef71f0a075d9b0, geen nieuwe bevoegdheid. Toolbox expliciet geen GitHub-sync in standalone; PWA-grenzen blijven toepasselijk op webvariant. Alle instructies volgens generatiemeting 3921–4477 tekens; definitieve readback nog controleren. Brontrace per thema/sectie gereed als kandidaat; exacte actuele live oude prompts niet beschikbaar, volledige lokale eigenaarreview en onafhankelijke inhoudelijke review open. R04 bij WP5b-overname blijft afzonderlijk; niet opgelost door een nieuwe ChatGPT-prompt. Geen bronbestanden in apps gewijzigd.
