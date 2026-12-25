# M14-R7-F · variabelen die een native antwoord of stap overleven

Nagelopen: `mix-transition-host.js` (host en meter), `mix-evidence-host.js` (allocatiehost) en de controller in `mix-native.mjs`, en nu ook de bronfixture `mix-source-fixture.js` en de pagina `mix-realm.mjs`, alleen op de geboekte route. Ook lokale variabelen en waarden die een functie vasthoudt.
"Gedeeld" betekent: dezelfde tekst of hetzelfde object, geen tweede exemplaar. **F** is nieuw of anders ten opzichte van R7-E. Maatstaf is W-5: een waarde telt als zij na een antwoord nog wordt gebruikt, of bereikbaar is via een object of functie die blijft bestaan.

## Host

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `original` | `capture` | |
| `prefix` | `prefix` | telt apart mee, ook zolang hij gelijk is aan het eerste origineel |
| `genesis`, `sessions`, `profiles` | `catalog` | `genesis` en `profiles` zijn dezelfde objecten als in de allocatiehost |
| `readProof` | `proof` | |
| `contradiction` | `conflict` | `pending.contradiction` van de controller is dezelfde tekst |
| `investigation` / `retained`: `identity` | `identity` | **F:** telt vóór het eerste antwoord van de lezer |
| idem: `d` | `dispatch` | **F:** idem |
| idem: `index`, `physical`, `source`, `lease`, `result`, `binding` | `reader` | **F:** `physical` telt idem, `binding` zodra hij bestaat |
| idem: `subject`, `scan`, `events` | `subject`, `scan`, `events` | **F:** `subject` telt vanaf `ticket prepared` |
| idem: `held` | `ticket` | de tekst en het ticket die `readAuthority` in zijn functies vasthoudt, vanaf het ontstaan |
| idem: `before` | | gedeeld met `capture`, na de publicatie met `pending.original`. losgelaten na een besliste lezing |
| idem: `ticket` | | hetzelfde object als `held` |
| idem: `nextOwner`, `reader`, `live`, `authority` | | paginahandles en functies |
| `successor`: `binding`, `inspected`, `credential` | `successor` | **F:** telt vóór het eerste antwoord van de nieuwe eigenaar |
| `successor.s`, `successor.live` | | paginahandles |
| `flight` | `flight` | één lijst van host en controller samen |
| `next` en `before` in `record`, `reserve`, `integrate` tijdens de laatste poortcontrole | `capture`, `previous`, `candidate` | die controle meet het nog niet gepubliceerde beeld exact |
| `lease` | | poortnummer |
| `c`, `events`, `objects`, `bytes`, `body`, `proposal`, `e`, `extension` in dezelfde functies | | werkkopieën waaruit `next` is gemaakt. **F:** ook in `integrate` pas na het laatste antwoord gemaakt, na de meting niet meer gebruikt |
| `payload`, `values`, `admission` | | dezelfde objecten als het voorstel in de bronfixture (`proposal`) |
| voorspelde beelden in `nativePlan` | `plan` | **F:** het eerstvolgende antwoord is de poort binnen `swap`, en dan tellen ze al |
| `proof`, `checked`, `verified` | | **F:** uitkomst van de verifier wordt niet bewaard. `verified` is een functie over `next` |
| `granted` | | **F:** eigenaar, poortnummer en het laatste origineel. Bestaat alleen van `begin` tot de boeking, zonder antwoord ertussen |
| aanbod in `inspectCurrent` | | **F:** functie, wordt pas bij de vergelijking gebouwd |
| `owners` | | sessietabel. Scope is hetzelfde object als in `sessions`, vaultnamen komen uit `profiles` |
| `reserved` | | zoekindex van ID's, afgeleid uit genesis, alleen gebruikt bij het binden |
| `recheck`, `recheckReader` | eigen boek | het heronderzoek heeft tien eigen punten, de eerste meter staat dan stil |
| `capacityBook` | | altijd leeg op deze route |
| `inputs` | | alleen functies, run-ID en instellingen. Register, databases, vaste ID's en profielen worden niet meer vastgehouden |

## Kostenboek (meter)

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `book`: binding, prognose, zegel, piek, grens, `near`, stand, namen, `fixed`, `staged` | `book` | **F:** `fixed` bevat ook de vier begingetallen, `staged` de gemeten lengtes van een append die nog wacht |
| `book.ledger`, `book.open` | `ledger`, `open` | `open` is het grootboek van de wachtende A |
| `book.plan`, `book.stale.plan` | `plan` | bevroren en bij iedere meting opnieuw gelezen, geen bewaarde kopie |
| `book.stale` | `book` | het wachtende boek |
| vorig boek (`previous`, `replacing`) | `replacement` op `swap` | **F:** het boek zelf, met laatste grootboekregel, tot de poort de boeking bevestigt. Er is geen aparte tekst meer |
| `trace.booking` | | **F: vervallen.** De takken worden bij dispatch opnieuw uit het verzegelde boek gelezen |
| `commit` van `charge` | | **F:** functie over `before`, `next` en getallen. Zij leest de prognose opnieuw en bewaart geen geopende kopie |
| `staged` | `capture`, `previous`, `candidate`, `replacement` | gemeten zolang de append niet is gepubliceerd |
| `serial`, `frozen` | | teller en vlag |
| `book.trace` | | punten, tussenbeelden en vensters: uitvoer naar de proef, geen invoer van een beslissing |
| `row` in `forecast` en `charge` | | dezelfde uitvoer. **F:** pas naar de proef als de boeking telt |
| `texts` | | alleen met getuige, hoort bij de opname van de proef |

## Allocatiehost

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `original`, `ps` | `catalog` | dezelfde objecten als in de host. Na de overdracht weigert de allocatiehost nieuwe reserveringen en een tweede overdracht |
| `objects` | | tabel op hash; de teksten zijn dezelfde als in `original.objects` |
| `owners`, `sessionIds` | | sessietabel en zoekindex |

## Controller

| Variabele | Categorie | Gedeeld met, of waarom geen bewijs |
|---|---|---|
| `log`, `checks`, `samples`, `tickets` | gelijknamig | `groupGenesis` en `pending.read` zijn teksten uit `log` |
| `temporary`, `draft` | gelijknamig | `subject`, `events` en `objects` van `resolve` zitten in `draft` |
| `active.before`, `active.current`, `active.readback` | `before`, `current`, `readback` | ook een wachtende eigenaar (`outer`) |
| `active.after` | `target` | tijdens het wachten gedeeld met `debt.after` |
| `debt` | `debt` | blijft staan als A na een mislukte inhaalstap stopt, en telt dan door |
| `pending`: `original`, `event`, `prior`, `successor`, `link`, `terminal`, `classification`, `unproved`, `subject` | `pending` | |
| `pending.audit` | | een losse functie die alleen al getelde teksten vasthoudt, niet meer het hele bereik van `resolve` |
| `pending.changed`, `started`, `ready`, `s`, `observer` | | vlaggen en handles |
| `pending.drift` | | ingreep van de proef, alleen gebruikt door het heronderzoek |
| `state`, `image`, `actual`, `initial`, `again` (scans) | `flight` | vanaf aankomst tot overname, vergelijking of weigering |
| antwoord van `write` | `flight`, daarna `log` | alleen de uitkomst blijft over |
| `evidence` in `foreign` | `flight` | delen van dezelfde scan. Er volgt geen antwoord meer voordat hij is gebruikt |
| `scan` in `resolve` | `scan` | dezelfde tekst als in de host, later ook in `log` |
| `external` | | dezelfde tekst als `subject.foreign` |
| `event`, `prep`, `approval` in `commit` | | **F:** functies die het gepubliceerde origineel lezen. Alleen `at`, een volgnummer, blijft over |
| `delta`, `image`, `registry` in `commit` | | dezelfde objecten als in `proposal` |
| verwachte gebeurtenissen in `currentRead` | | per controle opgebouwd, niet meer bewaard |
| `proof` in `resolve`, `same` in `acknowledge` | | **F:** functies die de uitkomst opnieuw maken uit `original` |
| `altered`, `forged`, `fake`, `invented`, `partial`, `bad`, `copy` in `denied` | | vervalste aanbiedingen van de proef, geen waarneming |
| `sessions` | | handles met hun sessie-ID |
| `spent`, `extension`, `readBook`, `settlementWitness`, `consumedRead` | eigen boek | heronderzoek |
| `f.profiles` | | dezelfde inhoud als `catalog`, invoer van de proef |
| `f.reg()`, `f.db` | `model` | |
| `f.retainedSource()` | `source` | `installed`, `copies`, `observations` |
| `f.retainedProposals()` | `proposal` | **F (W-5)** |
| losse ID's en hashes (`link`, `prepare`, `id`) | | staan letterlijk in een getelde tekst en dienen als sleutel |
| attest in `binding.check` | | **F:** direct vergeleken, leeft niet over een volgend antwoord heen |

## Bronfixture (categorie `proposal`, F)

| Variabele | Inhoud | Wanneer |
|---|---|---|
| `prepared`, `candidates`, `records`, `ds`, `alloc`, `index`, `anchors`, `refs` | eerste journaal, voorgestelde momentopnamen, vaultrijen, domeinregels, ID's, indexregels, ankers | vanaf het eerste plan van de operatie tot het einde van de proef |
| `binding`, `marker`, `preview`, `copy` | bronbinding, markering, voorvertoning, herstelkopie | idem, alleen bron |
| `running`: stap, `payload`, `values`, `attempt`, `registry`, `target` | voorstel van een lopende stap | van het plannen tot het einde van de stap |
| `delta`, `after`, `image`, `next` | | dezelfde objecten als in `payload` en `values` |
| `current`, `prior` | | dezelfde teksten als in `model` |
| `id`, `revision`, `serial`, `origin` | | ID of teller |

Wordt een stap geweigerd voordat zijn boeking telt, dan vergeet de fixture een net begonnen operatie weer.

## Pagina

| Variabele | Inhoud | Reden |
|---|---|---|
| `seed` in `realm` | beginbeelden van de databases, 1.129 en 447 bytes | **niet geteld, open punt.** Volgens W-5 hoort dit mee te tellen of te vervallen. Dat vraagt een wijziging van `mix-realm.mjs`, buiten de opdracht |
| `connections`, `gate`, `owner` | | handles van de browser |
