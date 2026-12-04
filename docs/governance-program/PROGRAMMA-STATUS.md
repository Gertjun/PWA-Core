# PWA Ecosystem Governance — programmastatus en acceptatieregister

Peildatum 4 december 2026. Deze statusindex is gezaghebbend voor de actuele programmafase op de governancebranch; historische momentopnamen in PROGRAMMA-EN-NULMETING.md blijven ongewijzigd.

## Formele acceptatie WP1 — 4 december 2026

Opdrachtgever accepteert WP1 – Nulmeting op commit 05e3f6d03662ed407e9b42a4ddc22eeb19b311cb, tree e2821d6c101cdefa17c48c4546183aac4d8b9473, inclusief 22 normcategorieën, 23 governancebevindingen, IR01–IR08, onafhankelijke eindbeoordeling en geslaagde herbeoordeling R01–R04, niet-blokkerende R04.1 en overige vastgelegde beperkingen, programmagewichten en acceptatiecriteria. Bron: expliciete opdrachtgeversverklaring in Governance-chat op 4 december 2026. Exacte commit/tree en onveranderde branchhead onafhankelijk van de verklaring via GitHub API gecontroleerd. De volledige tekst van de onafhankelijke herbeoordeling en specifiek R04.1 is niet beschikbaar in deze uitvoeringschat na gerichte zoekpogingen; de positieve herbeoordeling is door opdrachtgever bevestigd, niet zelfstandig opnieuw bewezen. R04.1 wordt als open niet-blokkerende restbevinding meegenomen; inhoud en sluitingscriteria moeten uit het exacte reviewverslag worden overgenomen vóór relevante documentmigratie, zonder te raden. Geen sluiting of nieuwe norm afgeleid.

[Geaccepteerde nulmeting op exacte commit](https://github.com/Gertjun/PWA-Core/blob/05e3f6d03662ed407e9b42a4ddc22eeb19b311cb/docs/governance-program/PROGRAMMA-EN-NULMETING.md). Branch governance/wp1-baseline blijft bevroren. governance/wp2-design is vanaf de exacte geaccepteerde commit aangemaakt; geen merge. De historische WP1-status (80% en review open) is hiermee opgevolgd, niet retroactief herschreven.

## Voortgang

| WP | Gewicht | Werkoplevering | Formeel | Status |
|---|---:|---:|---:|---|
| WP1 | 15% | 100% | 100% | formeel geaccepteerd |
| WP2 | 15% | 100% | 100% | formeel geaccepteerd |
| WP3 | 20% | 80% | 0% | centrale standaarden en beperkte shadowproef opgeleverd; onafhankelijke review open |
| WP4 | 10% | 0% | 0% | niet gestart |
| WP5 | 20% | 0% | 0% | niet gestart |
| WP6 | 15% | 0% | 0% | niet gestart |
| WP7 | 5% | 0% | 0% | niet gestart |

Totaal bij WP3-start: 30% werkoplevering, 30% formeel. Actuele stand: 46% voorlopige werkoplevering (WP1+WP2 30 + WP3 16), 30% formeel. [WP3-VALIDATIE.md](WP3-VALIDATIE.md) bevat kandidaatbewijs en reviewpoort. Geen WP4-start. WP3 wordt voorlopig geteld in vijf gelijke deelcriteria: A normenindex en bronclassificatie; B gedeelde werk-/kwaliteitsafspraken; C afwijkingen en restregister; D CI-shadowonderzoek, trace en scopecontrole; E onafhankelijke beoordeling en formeel akkoord. Geen runtime- of workflowwijzigingen, merges, releases, publicaties of instellingenwijzigingen zonder expliciete toestemming.

## Behoud van open punten

G01–G23, IR01–IR08, N01–N22 en alle WP1-beperkingen blijven brongebonden in de geaccepteerde nulmeting. R04.1 als hierboven. T5, WP6.10, WP9.6/WP9.10 en D1–D5 uit Improvement ongewijzigd. Geen dubbele takenlijst; toekomstige ontwerpen verwijzen naar dit register en lokale bronnen, statuswijzigingen alleen met bewijs.


## Formele acceptatie WP2 — 4 december 2026

Opdrachtgever accepteert WP2 op commit 84732383ea8d3fde18ef52b8afa7f6140066c310, tree 637f1fbaad5700f2e536ac8cac8b8601e27fa4a1, inclusief GOV-P01–P06, onafhankelijke beoordeling A–E, behoud WP1 en bestaande afspraken, actualisatie Core v1.9.0, niet-blokkerende restbevindingen/beperkingen en ongewijzigde gewichten. Bron: expliciete opdrachtgeversverklaring in Governance-chat; exact commit/tree via GitHub API bevestigd. Volledige onafhankelijke WP2-reviewtekst niet teruggevonden; acceptatie en beoordeling bevestigd door opdrachtgever. Geen eigen onafhankelijk reviewbewijs claimen. [Geaccepteerd WP2-ontwerp](https://github.com/Gertjun/PWA-Core/blob/84732383ea8d3fde18ef52b8afa7f6140066c310/docs/governance-program/WP2-GOVERNANCEONTWERP.md). Branch wp2-design bevroren; wp3-standards vanaf deze exacte commit, geen merge. WP1/WP2 historische tekst ongewijzigd.

## R04.1 — erratum oorspronkelijke onafhankelijke WP1-herbeoordeling

Teruggevonden inhoud uit reviewchat 4 december 2026, sectie R04: R04.1 — Administratief telverschil: oorspronkelijke nulmeting meldt voor Chemical Engineering Toolbox 12 toegevoegde documentpaden; exacte historische commit 0f8fbc6d152f1798473be3ac2110cea95cb4a248 heeft er volgens de filterdefinitie 11; latere primaire nulmetingsref 13. Niet-blokkerend; geen invloed op 119 bronpaden, duplicatiebevindingen, geaccepteerde besluiten, contracten of veiligheidscriteria. Bron is teruggevonden samenvatting van onafhankelijke review, geen claim letterlijke volledige reviewtekst.

Onafhankelijk van telling herberekend via GET git/trees/{sha}?recursive=1, truncated=false voor alle drie: type blob EN (pad eindigt hoofdletterongevoelig .md OF begint exact .github/workflows/). Chemical main e01c5e2377e1242733ad58a8d892a564b5b7ad14: 13 paden; historische head 0f8fbc6d152f1798473be3ac2110cea95cb4a248: 24 paden, +11/−0; primaire head 4521f55eabe023c8c089599e9e0bd6c7557cac96: 26 paden, +13/−0. Historische +11: ROADMAP.md; docs/phase-0/{ARCHITECTURE,BASELINE,DECISIONS,MODULES,PROGRESS,RISKS,SOURCES,UI,VALIDATION}.md; docs/phase-1/PROGRESS.md. Primaire +2 extra: docs/phase-2/{PROGRESS,UNITS}.md. Erratum geregistreerd en reproduceerbaar; niet de oorspronkelijke snapshot wijzigen. R04.1 administratieve correctie geleverd, afzonderlijke review in WP3. Dit telt niet als nieuw risico of gewijzigde norm.

Overige teruggevonden reviewaandachtspunten: CI-impactselectie uitsluitend aanvullend/shadow; onbekend → volledige toepasselijke controles; verplichte suites, main-vangnetten, deployment en releasepoorten behouden; gelijkwaardigheid onafhankelijk bewijzen en formeel accepteren vóór enige toekomstige vervanging. Volledige WP2-reviewtekst/overige eventuele exacte IDs niet beschikbaar ondanks gerichte zoekopdrachten; geen ontbrekende bevinding verzinnen. WP3-reviewer toetst aan oorspronkelijke WP2-review en meldt eventueel ontbrekende punten vóór WP3-acceptatie.
