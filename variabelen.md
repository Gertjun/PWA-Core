# M14-R7-E · variabelen die een native antwoord of stap overleven

Nagelopen: `mix-transition-host.js` (host en meter), `mix-evidence-host.js` (allocatiehost) en de controller in `mix-native.mjs`, alleen op de geboekte route. Ook lokale variabelen en waarden die een functie vasthoudt.
"Gedeeld" betekent: dezelfde tekst of hetzelfde object, geen tweede exemplaar. "Nieuw" is nieuw of anders ten opzichte van R7-D.

## Host

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `original` | `capture` | |
| `prefix` | `prefix` | telt apart mee, ook zolang hij gelijk is aan het eerste origineel |
| `genesis`, `sessions`, `profiles` | `catalog` | **nieuw:** `genesis` en `profiles` zijn dezelfde objecten als in de allocatiehost |
| `readProof` | `proof` | |
| `contradiction` | `conflict` | `pending.contradiction` van de controller is dezelfde tekst |
| `investigation` / `retained`: `identity` | `identity` | **nieuw:** controller en `bindReader` gebruiken hetzelfde object |
| idem: `d` | `dispatch` | |
| idem: `index`, `physical`, `source`, `lease`, `result`, `binding` | `reader` | **nieuw:** de controller maakt geen tweede binding meer |
| idem: `subject`, `scan`, `events` | `subject`, `scan`, `events` | **nieuw:** `scan` telt vanaf ontstaan, ook op `ticket consumed` |
| idem: `held` | `ticket` | **nieuw:** de tekst en het ticket die `readAuthority` in zijn functies vasthoudt, vanaf het ontstaan |
| idem: `before` | | gedeeld met `capture`, na de publicatie met `pending.original`. **Nieuw:** losgelaten na een besliste lezing |
| idem: `ticket` | | hetzelfde object als `held` |
| idem: `nextOwner`, `reader`, `live`, `authority` | | paginahandles en functies |
| `successor`: `binding`, `inspected`, `credential` | `successor` | **nieuw:** `credential`, de identiteit van de nieuwe eigenaar met één extra ID |
| `successor.s`, `successor.live` | | paginahandles |
| `flight` | `flight` | **nieuw:** één lijst van host en controller samen |
| `next` en `before` in `record`, `reserve`, `integrate` tijdens de laatste poortcontrole | `capture`, `previous`, `candidate` | **nieuw:** die controle meet het nog niet gepubliceerde beeld exact |
| `lease` | | poortnummer |
| `c`, `events`, `objects`, `bytes`, `body`, `proposal`, `e` in dezelfde functies | | werkkopieën waaruit `next` is gemaakt, losgelaten bij terugkeer (O1) |
| `payload`, `values`, `admission` | | verwijzing naar het voorstel in de bronfixture, zie onderaan |
| voorspelde beelden in `nativePlan` | `plan` | **nieuw:** er komt geen native antwoord meer tussen ontstaan en boeking |
| `proof`, `checked` | | uitkomst van de verifier, opnieuw te berekenen uit `capture` |
| `owners` | | sessietabel. Scope is hetzelfde object als in `sessions`, vaultnamen komen uit `profiles` |
| `reserved` | | zoekindex van ID's, afgeleid uit genesis, alleen gebruikt bij het binden |
| `recheck`, `recheckReader` | eigen boek | het heronderzoek heeft tien eigen punten, de eerste meter staat dan stil |
| `capacityBook` | | altijd leeg op deze route |
| `inputs` | | **nieuw:** alleen functies, run-ID en instellingen. Register, databases, vaste ID's en profielen worden niet meer vastgehouden |

## Kostenboek (meter)

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `book`: binding, prognose, zegel, piek, grens, `near`, stand, namen, `fixed` | `book` | **nieuw:** `near` bevat de prijs per tussenruimte, `fixed` de twee bewaarde lengtes |
| `book.ledger`, `book.open` | `ledger`, `open` | `open` is het grootboek van de wachtende A |
| `book.plan`, `book.stale.plan` | `plan` | **nieuw:** bevroren en bij iedere meting opnieuw gelezen, geen bewaarde kopie |
| `book.stale` | `book` | het wachtende boek |
| vervangen boek (`replaced`) | `replacement` op `swap` | **nieuw:** daarna weg, alleen de lengte staat in `fixed` |
| vroegere functie `again` | | **vervallen.** Hield op R7-D het vervangen boek, de oude notities en alle eerdere boeken vast |
| vroegere caches `kept` en `seen` | | **vervallen** |
| `staged` | `capture`, `previous`, `candidate`, `replacement` | gemeten zolang de append niet is gepubliceerd |
| `serial`, `frozen` | | teller en vlag |
| `book.trace` | | getallen, namen en hashes voor de uitvoer naar de proef |
| `options`, `initial`, `row` in `charge` | | getallen uit de verzegelde prognose. **Nieuw:** de twee geparste beelden worden niet meer vastgehouden |
| `texts` | | alleen met getuige, hoort bij de opname van de proef |

## Allocatiehost

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `original`, `ps` | `catalog` | **nieuw:** dezelfde objecten als in de host. Na de overdracht weigert de allocatiehost nieuwe reserveringen en een tweede overdracht |
| `objects` | | tabel op hash; de teksten zijn dezelfde als in `original.objects` |
| `owners`, `sessionIds` | | sessietabel en zoekindex |

## Controller

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `log`, `checks`, `samples`, `tickets` | gelijknamig | `groupGenesis` en `pending.read` zijn teksten uit `log` |
| `temporary`, `draft` | gelijknamig | `subject`, `events` en `objects` van `resolve` zitten in `draft` |
| `active.before`, `active.current`, `active.readback` | `before`, `current`, `readback` | ook een wachtende eigenaar (`outer`) |
| `active.after` | `target` | **nieuw (W-4).** Tijdens het wachten gedeeld met `debt.after` |
| `debt` | `debt` | blijft staan als A na een mislukte inhaalstap stopt, en telt dan door |
| `pending`: `original`, `event`, `prior`, `successor`, `link`, `terminal`, `classification`, `unproved`, `subject` | `pending` | |
| `pending.audit` | | **nieuw:** een losse functie die alleen al getelde teksten vasthoudt, niet meer het hele bereik van `resolve` |
| `pending.changed`, `started`, `ready`, `s`, `observer` | | vlaggen en handles |
| `pending.drift` | | ingreep van de proef, alleen gebruikt door het heronderzoek |
| `state`, `image`, `actual`, `initial`, `again` (scans) | `flight` | **nieuw:** vanaf aankomst tot overname, vergelijking of weigering |
| antwoord van `write` | `flight`, daarna `log` | **nieuw:** alleen de uitkomst blijft over |
| `evidence` in `foreign` | `flight` | delen van dezelfde scan. Er volgt geen antwoord meer voordat hij is gebruikt |
| `scan` in `resolve` | `scan` | dezelfde tekst als in de host, later ook in `log` |
| `external` | | dezelfde tekst als `subject.foreign` |
| `event`, `delta`, `prep`, `approval` in `commit` | `pending` of `debt` | daarvoor een geparste werkkopie van de laatste gebeurtenis |
| verwachte gebeurtenissen in `currentRead` | | **nieuw:** per controle opgebouwd, niet meer bewaard |
| `proof` in `resolve` | | uitkomst van de verifier |
| `altered`, `forged`, `fake`, `invented`, `partial`, `bad` | | vervalste aanbiedingen van de proef, geen waarneming |
| `sessions` | | handles met hun sessie-ID |
| `spent`, `extension`, `readBook`, `settlementWitness`, `consumedRead` | eigen boek | heronderzoek |
| `f.profiles` | | invoer van de bronfixture |
| `f.reg()`, `f.db` | `model` | |
| `f.retainedSource()` | `source` | `installed`, `copies`, `observations` |

## Bronfixture: niet besloten, niet gewijzigd, niet geteld

Gemeten als bytes van de tekst binnen de private array, over 52 stappen van een groep met twee vaults en van een bron, tot en met `retire`.

| Variabele | Inhoud | Groep | Bron |
|---|---|---:|---:|
| `prepared` | het eerste journaal van de operatie | 1.082 | 1.065 |
| `candidates` | de voorgestelde nieuwe momentopname per vault | 235 | 119 |
| `records` | kopie van de vaultrij bij het begin | 533 | 268 |
| `ds` | domeinregels van het journaal | 733 | 368 |
| `alloc`, `index`, `anchors` | uitgegeven ID's, indexregels, ankers | 1.351 | 822 |
| `binding`, `marker`, `preview`, `copy` | bronbinding, markering, voorvertoning, herstelkopie | n.v.t. | 2.106 |
| voorstel van de lopende stap (`proposal`) | payload, waarden, delta, doelbeeld en register | 10.944 – 32.470 | 9.880 – 26.193 |

`prepared` en `candidates` blijven bestaan zolang de operatie bestaat. Het voorstel bestaat van het plannen tot het einde van de stap. Het bevat hetzelfde doelbeeld dat de controller vanaf `commit` als `target` telt, maar ook payload en waarden die pas na de append in `capture` staan. Tussen het plannen en `commit` komen native antwoorden binnen. **Dit voorstel stond niet in de vraag aan de opdrachtgever en is verreweg het grootste deel.**
