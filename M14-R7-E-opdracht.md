# M14-R7-E · herstel van het D-bewijs na de R7-D-beoordeling

Repo: Gertjun/PWA-Core, draft-PR #83, branch `feature/indexeddb-vault-storage`
Basis: `dfc96d906aa38cc5f452be0c72c96f3c0d8a3eb1` (R7-D)
Tree: `e62d4db8cc5f2546323b7a4f6eda84d8b8c3d58f`

Jij bent de uitvoerder. Herstel de punten uit de onafhankelijke beoordeling en stop daarna voor een nieuwe beoordeling. Je keurt je eigen werk niet goed. Communiceer in het Nederlands.

## Eerst lezen
1. `CLAUDE.md`
2. `docs/H1-GROUP-CONTRACT.md` §95.2.6 D: L1248, L1250, L1252-1269, L1271 en L1273
3. In #83: de R7-D-beoordeling (issuecomment-8025618792) en de besluiten W-1 t/m W-3 (issuecomment-8005408218)
4. `tests/browser-h1/M14.md`, secties R7-D en R7-C
5. De scripts van de beoordelaar op branch `opdracht/m14-r7-e`: `R7-D-eigen-mutaties.mjs` en `R7-D-mix-max.mjs`. Pas de paden bovenin aan. Neem ze niet op in de featurebranch; verwerk alleen de proeven.

## Besluit van de opdrachtgever, 24 december 2026
**W-4.** Het berekende doelbeeld dat de controller vóór dispatch vasthoudt, telt mee als niet-geïntegreerde kandidaat (L1248), ook in een gewone stap.

Nog niet besloten: de voorstellen in de bronfixture (`prepared`, `candidates`). Wijzig daar niets aan. Meld in je rapport wat ze bevatten en hoe groot ze zijn.

## Vóór de eerste wijziging
Controleer HEAD, tree, lopende CI-runs, latere schrijvers en padoverlap met andere open PR's. Wijkt HEAD af of is er een andere schrijver: stop en meld dat. Plaats anders een reservering in #83.

Je mag alleen deze zeven testpaden wijzigen:
- `tests/browser-h1/mix-m14.mjs`
- `tests/browser-h1/mix-native.mjs`
- `tests/browser-h1/M14.md`
- `tests/h1/mix-transition-host.js`
- `tests/h1/mix-r6.mjs`
- `tests/h1/mix-evidence-host.js` (nieuw ten opzichte van R7-D, voor N-5)
- `tests/h1-mix-r3.test.js`

## Te herstellen
Regelnummers gelden voor de basis.

| Punt | Probleem | Klaar als |
|---|---|---|
| **N-1** | `mix-transition-host.js` L922, L937-953: het vervangen kostenboek blijft bewaard in `book.trace.again`, maar telt alleen op `swap`. | De tekst is na `swap` echt weg (bijvoorbeeld alleen de lengte bewaren), of telt mee en is geprijsd op ieder punt tot hij weg is. |
| **N-2** | `mix-transition-host.js` L73-75, L1366 en `mix-r6.mjs` L596: de scan ontbreekt op `ticket consumed`. | Host, prognose en getuige tellen hem daar alle drie mee, ook bij een afwijkende scan. |
| **N-3** | `mix-r6.mjs` L635-636: de getuige accepteert in een venster altijd `null` voor `before`, `current`, `readback` en `pending`. | De getuige bepaalt zelf welke inhoud er op dat moment moet zijn en welke venstermetingen verplicht zijn. |
| **N-4** | `mix-transition-host.js` L929 en `mix-m14.mjs` L772, L805: bij `step\|source\|stage\|stale` (AB, BA, stale) wordt eerst geboekt en daarna geweigerd. | De host weigert vóór de boeking als de wachtende stage niet van een groep is. Iedere N/A vergelijkt ook het kostenboek vóór en na. |
| **N-5** | `mix-evidence-host.js` L14, L25: een extra exemplaar van genesis telt niet mee. | Het telt mee en is geprijsd, of het wordt niet meer dubbel bewaard. |
| **N-6** | `mix-native.mjs` L174, L238, L273: scans tijdens `preflight()` en na een weigering of stale verdwijnen zonder meting. | Iedere vastgehouden scan is gemeten en vooraf geprijsd vóór hij wordt losgelaten. |
| **N-7** | `mix-r6.mjs` L435 en verder: de getuige vergelijkt de meting niet met de verzegelde kosten. | De getuige geeft zelf FAIL als een punt of tussenbeeld boven zijn verzegelde kosten komt, ook als de hostcontrole uit staat. |
| **W-4** | Het doelbeeld telt alleen mee als schuld van een wachtende A. | Het telt mee en is geprijsd van het moment van ontstaan tot het is overgenomen of losgelaten. |
| **N-8** | `mix-transition-host.js` L852, L1172, L1267, L1382: `ledger`, `book` en `plan` hebben binnen een verplichting geen eigen grens. De marges 512, 4096 en 8192 zijn niet onderbouwd. | Iedere categorie heeft een eigen grens. Iedere marge is berekend uit benoemde inhoud, of vervalt. |

Loop daarna opnieuw alle variabelen van host, allocatiehost en controller na die een native antwoord of stap overleven, ook lokale variabelen en waarden die een functie vasthoudt. Lever die lijst op met per variabele: categorie, gedeeld met welke tekst, of waarom hij geen bewijs is.

Een ruimere marge is geen herstel. Pas geen norm, besluit of bestaande proef aan om een uitkomst groen te krijgen. Kan een punt niet zonder wijziging van norm, verifier of `js/`: stop met dat punt en meld het.

## Bewijs
1. Voeg voor ieder punt een proef of mutatie toe aan de vaste lijst. Laat zien dat hij op de basis het probleem toont en na herstel niet meer.
2. Neem de mutaties van de beoordelaar over. De brontekst verandert door je herstel, dus maak waar nodig een gelijkwaardige versie en vermeld dat.
   - E1, E2, E3, E4 en R5: de vollere telling wordt niet meer geweigerd.
   - M1, M5, M11, R2, R3 en R4: worden ontdekt. Vermeld de ontdekkende proef.
   - M6 (gedeelde profielmodule): laat de getuige de slotnamen zelf afleiden, zonder `js/` te wijzigen.
3. Neem `mix-max` op in `--d7`: 256 rijen en 300000 bytes tegelijk past, één rij of byte meer wordt vooraf geweigerd.
4. Draai op een schone kloon van de eind-HEAD: Node r2 + r3 (Node 22 en 24), `--d7`, `--mutations`, `--pressure`, `--recheck`, `--diagnose`, `--boundary`, `mix-r6.mjs`, `--proof` met groei in AB, BA en stale, en de acht eindposities in BA.
5. Draai de volledige dekking van 1413 sleutels. Verklaar iedere wijziging in het aantal N/A.
6. Vergelijk de 408 `H1_MIX_NATIVE`-regels met de vorige CI-job.

Gebruik `--max-old-space-size=2000` en kleine delen bij 8 GB geheugen. Wat niet is uitgevoerd, blijft NOT RUN.

## Grenzen
- Alleen synthetische testcode en synthetische gegevens.
- Geen wijziging van `js/`, `docs/`, rootdocumentatie, `.github/`, `tools/`, manifest, schema, pin of apps.
- Geen merge, tag, release, handmatige CI-dispatch, B-ontwerp of volledige O4-run.
- Push alleen als gecontroleerde fast-forward naar de featurebranch, en lees daarna terug.
- Groene CI is geen bewijs voor D of O4; CI draait zonder boeking.

## Oplevering
1. Werk `M14.md` bij en corrigeer de te sterke zinnen op L64, L69 en L177.
2. Zet het archief met `SHA256SUMS` op een losse branch `evidence/m14-r7-e`.
3. Plaats een eindrapport in #83 met: identiteit en CI, per punt het herstel en de proef, de lijst met variabelen, de mutaties, de dekking, NOT RUN en aandachtspunten voor de beoordelaar.
4. Zet bovenaan het rapport vijf zinnen in gewone taal voor de opdrachtgever.
5. Geef de reservering vrij, bevries HEAD en stop.

D blijft open tot een nieuwe onafhankelijke beoordeling. MIX en F2 blijven NO-GO, B blijft gestopt.
