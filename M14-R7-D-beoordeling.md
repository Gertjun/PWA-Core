# M14-R7-D · onafhankelijke beoordeling van het D-bewijs

HEAD `dfc96d906aa38cc5f452be0c72c96f3c0d8a3eb1` · basis `17743c74` · 24 december 2026

## 1 · Advies: NO-GO voor D

**Doorslaggevend:** de host bewaart bewijs dat niet wordt gemeten en niet is geboekt. Vanaf de tweede boeking gaat het om het vervangen kostenboek, in mijn proeven 106.736 bytes. Tel ik het mee, dan weigert de host zijn eigen stap. Dat is een onderschatting volgens L1248 en L1271 en raakt besluit W-2.

Daarnaast ontbreekt de scan op het tussenpunt `ticket consumed` (N-2) en mist de getuige het wegvallen van scans in de vensters (N-3).

Er is veel hersteld: rijgrens, `pending.unproved`, verplichte tussenbeelden, genesis en binding. Alle claims over aantallen geslaagde proeven die ik naliep, kloppen. De gezamenlijke beginpiek werd in mijn proeven niet overschreden. Wel overschreden zijn de kosten per punt en tak, en de verlaagde restgrens.

## 2 · Identiteit

| Controle | Uitkomst |
|---|---|
| HEAD, tree `e62d4db8…`, enige ouder `17743c74…` | klopt, na afloop opnieuw gecontroleerd |
| Diff | precies zes testpaden, +1188/−398. `js/`, `docs/`, `.github/`, `tools/`, manifest, schema en apps ongewijzigd |
| CI 51463840684 / job 159035727255 | success op de jobpagina. Archieflog: EXPECTED_SHA is HEAD, Node 1155/1155 |
| Archief | SHA-256 klopt, alle 45 regels van SHA256SUMS kloppen |

CI draait zonder boeking en telt niet als bewijs voor D of O4.

### Uitgevoerde proeven

| Proef | Herkomst | Uitkomst |
|---|---|---|
| Node r2 + r3 | zelf, Node 22 en 24 | 70/70 |
| `--d7` | zelf, Node 22 | 38/38 |
| `--pressure` | zelf | 30/30, bytegelijk aan het archief |
| `--recheck`, `--diagnose` | zelf | bytegelijk aan het archief |
| `--mutations` | zelf, volledig | 78/78 ontdekt, controle groen |
| `--coverage` | zelf, 71 sleutels: late stappen, order stale, verloren antwoorden, drie inhaaltypen | 65 uitgevoerd, 6 N/A, zelfde status en vectoren als het archief |
| N/A-sleutels | zelf, alle 97, met extra controle van het kostenboek | 94 geldig, 3 niet (N-4) |
| `--proof` met groei, AB/BA/stale | zelf | 18/18 |
| `mix-r6.mjs` | zelf | 32768 events en 134217728 bytes passen, +1 geweigerd |
| Volledige dekking (1413 sleutels) | alleen archief | 1316 uitgevoerd, 97 N/A |

## 3 · Oordeel per criterium

"Gevolg" betekent: het mechanisme werkt, maar de getelde omvang is onvolledig.

| ID | Oordeel | Bewijs | Zelf |
|---|---|---|---|
| D-01 | PASS | `--pressure`, `mix-r6.mjs` | ja |
| D-02 | PASS | Node r2+r3 | ja |
| D-03 | **FAIL** | N-1, N-2, N-5 | ja |
| D-04 | **FAIL** | N-2: tussenpunt zonder behouden scan. Naam en volgorde van de punten zijn wel in orde | ja |
| D-05 | PASS binnen de proefhost | `rows-exact`, `rows-over`, eigen proef `mix-max` | ja |
| D-06 | PASS | appendverschil per punt vooraf verzegeld en vergeleken | ja |
| D-07 | **FAIL** | gevolg van N-1: de boeking mist een behouden component | ja |
| D-08 | **FAIL** | gevolg van N-1. De rij genesis en binding heeft nu wel een meting | ja |
| D-09 | **FAIL** | N-4: drie N/A-sleutels zonder geldig bewijs. Binding en rest zijn hersteld | ja |
| D-10 | PASS op het mechanisme | `late-*`, mutaties op de restgrens | ja |
| D-11 | PASS | `debt`, `timeout`, `revoke` | ja |
| D-12 a | **FAIL** | gevolg van N-1 | ja |
| D-12 b | PASS | `--pressure` 30/30 | ja |
| D-12 c, d | PASS | Node; c ook `scan-*-quotes` en `mix-max` | ja |
| D-12 e | PASS | `mix-r6.mjs` | ja |
| D-12 f | PASS | Node, `--pressure` masker 8 | ja |
| D-12 g | PASS | groei in AB en BA | ja |
| D-12 h | PASS | `no-allocate` | ja |
| D-12 i, j | PASS | `deny`, `abort`, steekproef | ja |
| D-12 k | PASS | `timeout`, `revoke` | ja |
| D-12 l | PASS | `--recheck` | ja |
| D-12 m | **FAIL** | gevolg van N-1: rest nul terwijl het oude boek nog wordt bewaard | ja |
| D-13 | **FAIL** | N-1 en N-2 worden niet gestopt | ja |
| D-14 | PASS | `--recheck` | ja |
| D-15 | NOT RUN | `--boundary` niet uitgevoerd, code gelezen | nee |
| D-16 | NOT RUN | native reeks niet zelf gedraaid, alleen CI-log | nee |

## 4 · De zes herstelpunten

| Punt | Oordeel | Reden |
|---|---|---|
| 1 Scanrijen | **hersteld** | Eigen proef `mix-max`: een rij verwijderd in de eigen kluis, 256 verschillende rijen in `completion-progress` (langste winkelnaam) en precies 300000 bytes groei. Past. Eén byte of één rij meer wordt vooraf geweigerd. |
| 2 `pending.unproved` en overige velden | **deels** | Het veld zelf is hersteld. Er bestaan andere ongetelde opslagplaatsen: N-1, N-2, N-5. |
| 3 Tussenbeelden | **hersteld** | Weglaten, verouderen en verwisselen geven FAIL, ook als host en prognose samen worden aangepast. De inhoud van één punt klopt niet, zie N-2. |
| 4 `validate()` | **deels** | Beide vensters worden gemeten. Scans kunnen daar uit de meting verdwijnen (N-3), en een derde scan ontstaat en verdwijnt zonder meting (N-6). |
| 5 Genesis en binding | **hersteld** | De boeking staat vóór de eerste sessie (`mix-native.mjs` L157), met twee punten en rest nul. |
| 6 Getuige | **deels** | Binding, rest, grens en boek berekent hij zelf. Hij toetst niet of de meting binnen de verzegelde kosten past (N-7). |

**Besluiten.** W-1 en W-3 zijn uitgevoerd. W-2 is deels uitgevoerd: het vervangen boek telt alleen op `swap`. Ik vond geen besluit dat strijdig is met de norm.

## 5 · Nieuwe bevindingen, op ernst

### N-1 · Vervangen kostenboek blijft ongeteld bewaard (hoog)
- **Plaats:** `tests/h1/mix-transition-host.js` L922, L937-953. **Norm:** L1248 (kostenboek), L1271, W-2.
- `forecast()` legt het oude boek vast in `old.replaced`. De functie `book.trace.again` houdt die tekst vast tot de volgende boeking, en `admit('dispatch')` heeft hem nodig voor de tweede berekening. De meter telt hem alleen op `swap`.
- **Omvang:** 1882 bytes na genesis, daarna 106.736 bytes.

| Punt van een groepsstage | Gemeten | Met oud boek | Verlaagde grens |
|---|---:|---:|---:|
| `observe`, complete | 315.404 | 422.140 | 315.404 |
| `integrate`, complete/read | 970.029 | 1.076.765 | 970.029 |
| `integrate`, scan vol aanhalingstekens | 9.975.108 | 10.081.844 | 9.975.108 |

- De beginpiek van die laatste boeking is 10.162.593 en wordt dus niet overschreden.
- **Reproductie:** mutatie E2. Uitkomst: `underestimated reserve … replacement 1882 / 188` in alle vier gekozen proeven.

### N-2 · Scan ontbreekt op `ticket consumed` (hoog)
- **Plaats:** `mix-transition-host.js` L73-75 en L1366; `tests/h1/mix-r6.mjs` L596. **Norm:** L1250 (elk tussenbeeld), L1271 (alle gelijktijdig behouden componenten).
- `settle()` bewaart de scan in een lokale variabele terwijl `authority.finish` loopt. Dezelfde tekst telt mee op `scan`, `repeat` en `settle`, maar niet op het punt ertussen. Meting, prognose en getuige hebben dezelfde fout.
- **Reproductie:** mutatie E1. `loss`: `retained scan 6606 / 6`. `scan-foreign-growth`: `681807 / 6`.

### N-3 · Getuige accepteert ontbrekende scans in de vensters (hoog)
- **Plaats:** `mix-r6.mjs` L635-636. **Norm:** L1250.
- Voor `before`, `current`, `readback` en `pending` is `null` altijd toegestaan, ook als de host dat bewijs op dat moment vasthoudt. De getuige eist ook niet dát er venstermetingen zijn.
- **Reproductie:** M1 (alle vier leeg in het venster) en M11 (vensters niet gemeld). Beide slagen 38/38.

### N-4 · Drie N/A-sleutels wijzigen het kostenboek (middel)
- **Plaats:** `tests/browser-h1/mix-m14.mjs` L772 en L805; `mix-transition-host.js` L929. **Norm:** L1273 (onveranderde eerdere boekingen); M14.md L177.
- Bij `step|source|stage|stale` in AB, BA en stale boekt de host eerst de inhaalstap van B. Pas daarna weigert de verifier. Er volgt geen append, maar het kostenboek is vervangen en er is één boeking bij. Het resultaat meldt toch "database and ledger unchanged".
- De controle vergelijkt database, aantal dispatches en aantal events, niet het kostenboek. De host controleert ook niet dat de wachtende stage van een groep is.
- **Reproductie:** vergelijk `h.state()[1]` vóór en na de weigering. Bij de andere 94 blijft hij gelijk.

### N-5 · Derde exemplaar van genesis (middel)
- **Plaats:** `tests/h1/mix-evidence-host.js` L14 en L25. **Norm:** L1248 ("elke andere bewaarde kopie telt opnieuw").
- De allocatiehost bewaart de hele run een eigen `original`. `snapshot()` geeft een kopie, en alleen die kopie telt mee in `catalog`. Ongeteld: 6715 bytes.
- **Herkomst:** code gelezen en omvang gemeten, geen weigerproef.

### N-6 · Extra scan na weigering of stale wordt niet gemeten (middel)
- **Plaats:** `mix-native.mjs` L238 en L273. **Norm:** L1250, naar analogie van W-1.
- Na de laatste observatie wordt de database nogmaals volledig gelezen, vergeleken en losgelaten. Hetzelfde geldt voor scans zolang `preflight()` loopt.
- **Reproductie:** R5: `window not-dispatched temporary 1129 / 6`. E3 toont dit voor `preflight()`. L273 is alleen gelezen.

### N-7 · Getuige toetst de prognose niet (middel)
- **Plaats:** `mix-r6.mjs` L435 en verder. **Norm:** L1271 (onderschatting is FAIL).
- Hij vergelijkt inhoud en vectoren, maar nergens meting tegen verzegelde kosten per tussenpunt. Alleen de host doet dat.
- **Reproductie:** R4: `quartet` geprijsd op 4 bytes en hostcontrole uit. 38/38 slaagt.

### N-8 · Zwakke plekken in `validate()` en marges (laag)
- `ledger`, `book` en `plan` zijn uitgezonderd van de grens per categorie (L852). 1 MB groei in `plan` valt niet op zolang het plafond boven 6 MB ligt (R2). Die groei blijft wel binnen de boeking.
- De marges 8192 (`source`) en 4096 (`proof`) zijn niet onderbouwd. Zonder die marges slagen `--d7` en 49 dekkingssleutels. Ze verbergen in mijn proeven geen onderschatting.
- De marge 512 is deels nodig: de notitie over een verlopen goedkeuring kost 206 bytes. De rest laat juist `idle-small` en `wait-small` door. Zonder marge weigert de host die zelf.

**`idle-small` en `wait-small`.** Voor de bytegrens is dit genoeg, want de toevoeging wordt gemeten en past in de boeking. Als bewijs dat niets ontbreekt is het niet genoeg, zolang N-3 openstaat.

**Caches.** `tried` slaat alleen een zelftest over en maskeert niets (M7). `kept` en `planned` vergelijken op verwijzing. Een plan dat ter plekke groeit en krimpt, valt daardoor niet op (R3).

## 6 · Eigen mutaties

E = de meting vollediger gemaakt; de host hoort dan te slagen als zijn boeking klopt. M en R = fout ingebracht; die hoort ontdekt te worden.

| Mutatie | Verwacht | Uitkomst | Ontdekkende proef |
|---|---|---|---|
| E1 scan meetellen na `repeat` | slaagt | **host weigert** | `loss`, `abort`, `scan-foreign-growth` |
| E2 vervangen boek meetellen | slaagt | **host weigert** | `no-allocate`, `deny`, `overtake`, `loss` |
| E3 scan tijdens `preflight()` meetellen | slaagt | **host weigert** | `no-allocate`, `deny`, `overtake` |
| E4 berekende opvolger vóór dispatch meetellen | besluit achteraf, zie §8 | host weigert | `no-allocate`, `deny`, `overtake` |
| R5 derde scan na weigering meetellen | slaagt | **host weigert** | `deny` |
| M1 vensters zonder scans | ontdekt | **niet ontdekt** | geen |
| M11 vensters niet gemeld, behalve `bound` en de proefnotitie | ontdekt | **niet ontdekt** | geen |
| R4 `quartet` te laag geprijsd, hostcontrole uit | getuige ontdekt | **niet ontdekt** | geen |
| M5 4 kB extra in `pending` binnen de speling | ontdekt | **niet ontdekt** | geen |
| R2 `plan` tijdelijk 1 MB groter | ontdekt | **niet ontdekt** | geen |
| R3 `plan` groeit ter plekke, tot `approve` | ontdekt | **alleen bij afbreken** | `timeout`, `revoke` |
| M6 extra slot in de gedeelde profielmodule | ontdekt | **niet ontdekt in `--d7`** | geen; andere tests niet gedraaid |
| M8 marge 8192 naar 0 | faalt als de marge nodig is | slaagt | geen |
| M10 marge 4096 naar 0 | faalt als de marge nodig is | slaagt | geen |
| M9 marge 512 naar 0 | faalt als de marge nodig is | faalt | `idle-small`, `wait-small`, 15 stale-sleutels |
| M7 `source` leeg bij tweede `approve` | ontdekt | ontdekt | `exact` |
| M12 binding zonder volgnummer | ontdekt | ontdekt | alle proeven |
| R6 `book` leeg in het venster | ontdekt | ontdekt | alle proeven |
| R7 tweede scan (W-1) weg uit meting en prognose | ontdekt | ontdekt | 35 van 38, niet `deny`, `timeout` of `revoke` |

Niet meegeteld: mijn eerste versies van M2, M3, M4 en M7. Die waren te grof of hadden geen effect, en zijn vervangen door R2, R3, R4 en de M7 hierboven.

## 7 · Claims die onjuist of te sterk zijn

| Claim | Oordeel |
|---|---|
| D-13: "0 onderschattingen" | Onjuist: N-1 en N-2. De teller ziet alleen wat wordt gemeten. |
| "Alle velden van host en controller nagelopen" | Onjuist: N-1, N-2, N-5. |
| 97 N/A met ongewijzigd kostenboek | Onjuist voor 3 sleutels. |
| D-12 m: iedere verplichting precies verbruikt | Te sterk: het oude boek blijft bestaan. |
| M14.md L64: `validate()` loopt na ieder native antwoord | Te sterk: niet na `scanPage`, `binding.check` en `leave`. |
| M14.md L69: getuige accepteert alleen de precieze vensterinhoud | Te sterk: `null` mag altijd bij vier categorieën. |
| D-09: "getuige rekent zelf" | Klopt voor binding, rest en grens, niet voor de toets aan de prognose. |

## 8 · Hiaten en NOT RUN

- Volledige O4-run, positieve L, interne verifieronderbreking, fysieke proeven: NOT RUN.
- Eén positie per staptype is geen volledige O4-run. Overige posities met boeking: NOT RUN.
- Volledige dekking en de acht eindposities in BA: alleen archief.
- `--boundary` en de vergelijking van 408 `H1_MIX_NATIVE`-regels: NOT RUN.
- Node 24: alleen r2 + r3 zelf uitgevoerd.
- Een schrijver buiten de proefhost blijft onbegrensd, zoals het eindrapport meldt.

**Besluit van de opdrachtgever, 24 december 2026.** Het berekende doelbeeld dat de controller vóór dispatch vasthoudt (E4), telt mee als niet-geïntegreerde kandidaat (L1248). Nu telt het alleen mee als schuld van een wachtende A, niet in een gewone stap. Dit besluit kwam na de beoordeelde HEAD en is geen grond voor de NO-GO. Over de voorstellen in de bronfixture (`prepared`, `candidates`) is nog niet besloten.

## 9 · Kleinste herstel per punt

| Punt | Herstel |
|---|---|
| N-1 | Bewaar van het vervangen boek alleen de lengte, of tel en prijs de tekst op ieder punt tot hij echt weg is. |
| N-2 | Tel en prijs de scan op `ticket consumed`, in host, prognose en getuige. |
| N-3 | Laat de getuige per venster bepalen welke scan er moet zijn, en eis de venstermetingen zelf. |
| N-4 | Weiger vóór de boeking als de wachtende stage niet van een groep is. Vergelijk bij N/A ook het kostenboek. |
| N-5 | Tel `original` van de allocatiehost mee, of bewaar het niet dubbel. |
| N-6 | Meet de extra scan als tussenbeeld, of hergebruik een al getelde scan. |
| N-7 | Laat de getuige op ieder punt de meting met de verzegelde kosten vergelijken. |
| E4 | Tel en prijs het doelbeeld vóór dispatch ook in een gewone stap (besluit in §8). |
| N-8 | Onderbouw de drie marges. Begrens `book`, `plan` en `ledger` ook afzonderlijk. |

Dit is een advies; het besluit over D is aan de opdrachtgever. MIX en F2 blijven NO-GO en B blijft gestopt. Alleen gelezen: geen commit, push, CI-dispatch of PR-wijziging. Mutaties draaiden in losse kopieën met synthetische gegevens.
