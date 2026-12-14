# G-MIX-MATRIX · synthetische acceptatieproeven

Zie de actuele [aanvulling voor cyclus 12](#cyclus-12). De onderstaande historische regels blijven op hun oorspronkelijke SHA staan.

## Bewijsbasis cyclus 11 op 8a5dbbb005e91289affaa75f24400f046fc90075

PT-HARM-CODEX-20261214-11 · [Work-beoordeling](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7712945251). [Opdracht](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7711353581) en [G-MIX-NATIVE-4](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7708030253). De norm blijft [§85.3, regels 950–958](https://github.com/Gertjun/PWA-Core/blob/9be3c2ff178a1c4fad19b0bf5ef1ced691f1b395/docs/H1-GROUP-CONTRACT.md#L950-L958), inclusief §§85–86.2. Elke rij hieronder verwijst naar de normregel in de eerste kolom. Een open deel houdt het integrale criterium op NOT RUN.

N verwijst naar [tests/browser-h1/mix-native.mjs](../tests/browser-h1/mix-native.mjs) op de hierboven vastgelegde basiscommit, gevolgd door regelnummers. De laatste kolom geeft het label of labelprefix na H1_MIX_NATIVE in de H1-stap van Core checks. De velden checks, phases, events, dispatches, bytes en frontier specificeren de proef. M verwijst naar een Node-model in tests/ met TAP-naam op de aangegeven regel. PASS betreft uitsluitend de genoemde uitgevoerde proef. Voor nieuw gegenereerde combinaties geldt de exacte CI-aanvulling in het eindrapport van [PR 83](https://github.com/Gertjun/PWA-Core/pull/83). Een ontbrekend record is NOT RUN. De 270 eerdere records en de drie afzonderlijke ACK- en gatemarkers blijven zelfstandig vereist.

| MX / regel | Proef en grens | Status | Bewijs en marker |
|---|---|---|---|
| T01 / 950 | Eén en twee kluizen, volledige pensionering, witness aanwezig, journal en index leeg, uitgegeven inspectie-ID en ongebruikte revisie | PASS | N798–856,1334 M11 T01 T02 retired |
| T01 / 950 | Iedere aangetroffen allocatie inclusief prepared, operation, stage, commit, tussen-ACK, ankers en progress geweigerd in bron-CAS 1. Zelfde slot met verse revisie slaagt. Exacte host en fysieke scans | PASS | N962–988,1334 M11 T01 T02 retired, checks F2 |
| T01 / 950 | Geweigerde allocatie blijft uitgesloten in model | PASS | M h1-mix-interleaved-allocations.test.js:61 en h1-mix-source-evidence.test.js:47 |
| T01 / 950 | Afzonderlijk geweigerde planuitgifte in beide native pensioenketens | NOT RUN | N798 reserveert ongebruikt, zonder expliciet geweigerde goedkeuring |
| T02 / 951 | Per stage-, commit-, domain-ACK, delete-intent en verwijder-ACK weglaten, vervangen en dupliceren. Origineel en actuele DB blijven gelijk | PASS | N814–849 M11 T01 T02 retired, retained denial |
| T02 / 951 | Volgorde, suffix, alleen terminale staart, scope, owner, attempt, vault, domain en onbekende soort. Nieuwe eventketen en frontier geweigerd, intact origineel geverifieerd | PASS | N814–849 zelfde marker. De vergelijking met het hostorigineel gaat vooraf aan structurele replay |
| T02 / 951 | Geldige vreemde domeinrij, werkelijk oud terminal-only formaat en afzonderlijke manipulatie op iedere projectie-, toelatings- en leesgrens | NOT RUN | N841–846 gebruikt een ongeldige vreemde rij en ingekorte historie |
| T03 / 952 | A(v1,v2) → C(v2) → A, andere domainRef, nieuwe onafhankelijke sessies, beide fysieke ouders en scope-ouder van slotwitness, v1 onveranderd bij C | PASS | N737–797,1335 M11 T03 A C A independent heads, tests/h1/mix-source-fixture.js:14–42 |
| T03 / 952 | Ontbrekende scope of v2-kop, verwisselde koppen, verkeerde digest, revisie en pre-snapshot bij prepare, vervolgens correct voorstel | PASS | N770–796 zelfde marker, graph denied |
| T03 / 952 | Zelfstandige fork, cyclus, los knooppunt, geldige oude koppen en cross-kind ID-hergebruik binnen deze exacte keten | NOT RUN | M h1-mix-history.test.js:46,74 dekt alleen aanverwante gevallen. De derde kluis wordt uitsluitend door de disjuncte eigenaar gelezen |
| T04 / 953 | Groep en bron in beide rollen, B vóór staging, B stage tijdens committing, originele B na pensioen. Afzonderlijke annulering met levende groep | PASS | N57–85,1127–1139,1317–1324,1336–1342 T01/02/04/05/07 en M11 T04 |
| T04 / 953 | Zelfde scope en gedeelde kluis bij lockaanvraag geweigerd, B-index ontbreekt bij stage en retirement | PASS | N743–755,627–682,1328 M11 T04 reverse en M11 T04 T05 T08 |
| T04 / 953 | Alle vreemde en ontbrekende indexvarianten bij gewone toelating en elke vervolggrens | NOT RUN | N627 betreft resolver. M h1-mix-history.test.js:46 is modelbewijs |
| T05 / 954 | B-ACK maakt A-goedkeuring ongeldig, nieuw expliciet A-voorstel, busy tijdens live transactie, B daarna expliciet verder | PASS | N106–146,1203–1211 T05 disjoint source ACK |
| T05 / 954 | Intrekking, verlies, kopie, prior/successor/blocked, freeze, volledige P, geen automatische vrijgave. Verwijderde B-intent en B-index | PASS | N218–520,1163–1197,1328 T05/08 en M11 T04 T05 T08 |
| T05 / 954 | Alle onbekende B-ledger- en metadatavormen en expliciete B-mutatie na toegestane classificatie | NOT RUN | N492–521 en js/core/h1/mix-transition-evidence.js:135–150 beperken de vervolgactie |
| T06 / 955 | Eerste promotie, verse readonly preview, aparte journal-CAS, kopie en herhaling geweigerd, geen volgende automatische promotie | PASS | N492–626,1058–1099,1243 T06/08 group promote loss |
| T06 / 955 | Ontbrekende eerste en tweede receipt en te ver gevorderd eerste journal na allocatie vóór prepare | PASS | N559–598,1256,1343–1346 M11 T06 en T08 missing second promotion receipt |
| T06 / 955 | Eerste domein bevestigd, tweede promotie afgebroken met stage, beide indexrijen, oorspronkelijke historie en B behouden | PASS | N130–173,1153–1161 T06 second promotion rollback |
| T06 / 955 | Eén doorlopende proef die na herstelde eerste ACK ook de tweede promotie bereikt | NOT RUN | N521 en N1153 zijn gescheiden scenario’s |
| T07 / 956 | Bron → groep → bron, prepared, stage-ahead en staged annulering met archief, beide uitkomsten en overlappende profielen | PASS | N874–935,1330–1332 M11 T07 same en overlap. Lokale steekproef, exacte combinaties volgens CI |
| T07 / 956 | Groep → eerste bron → groep → bron, cursor en receipt afwezig vóór eerste bron, lokale proef overlap unchanged naar changed | PASS | N874–935,1314–1316 M11 T07 group first. Volledige reeks te bevestigen in CI |
| T07 / 956 | Verkeerde kopie, proof, frontier, binding, marker, ontbrekende preview en onbewezen publicatieafwezigheid vóór prepare | PASS | N882–902 M11 T07, checks denied |
| T07 / 956 | Committing, onbekende of afgebroken promotie voor beide uitkomsten, ontbrekende of ingekorte dispatch | PASS | N693–736,1253 T07 forbidden |
| T07 / 956 | Alle verkeerde, vreemde of ontbrekende cursors en receipts, archiefwissel op alle ketens | NOT RUN | M h1-mix-source-evidence.test.js:24 en h1-mix-source-abandon.test.js:27,49 zijn deelbewijs |
| T08 / 957 | Alle 27 groepsposities en bron- en annuleringspaden met revoke, loss en withhold. H0/H1, eigen en vreemde bytes, originele dispatch, geen resolverwrite, token of herhaling | PASS | N218–520,1058–1099,1242–1309 T06/08 group en T07/08. Zie G-MIX-NATIVE-4 |
| T08 / 957 | Gemengde promotie, verdwenen retained stage, verkeerde inventaris en ontbrekende index. Eén afzonderlijke fixturewijziging per proef | PASS | N627–682,1328,1349–1352 M11 T04 T05 T08. M h1-mix-resolution.test.js:204–210 telt writes |
| T08 / 957 | Promotie werkelijk dispatched, prior, volledige P en annulering geweigerd bij allocatie voor beide bronuitkomsten | PASS | N936–959,1326 M11 T08 prior cancellation. M h1-mix-resolution.test.js:212 |
| T08 / 957 | Inhoudelijke A1-weigering na prior voorbij de eigenaarstoets, alle afwijkingen op alle posities, ontbrekend origineel, heronderzoek na blocked, verse bron-ACK | NOT RUN | Zie onder. N936 bereikt de eigenaarstoets |
| T09 / 958 | Twee gereserveerde plannen voor commit, botsing tussen plannen en binnen batch, onbekende klasse en lege lijst, vers alternatief | PASS | N857–873,1333 M11 T09 concurrent reservations |
| T09 / 958 | Model voor ontbrekende objecten, extra store, eventgrens en 257 intenties | PASS | M h1-mix-evidence-prefix.test.js:92,107,115,120 |
| T09 / 958 | Native exacte grenzen 256 intents, 32768 events en 128 MiB plus overschrijding, alle extra stores, ontbrekende bewijzen en geweigerde plannen | NOT RUN | N126–129 bewaakt capaciteit per dispatch. Geen fysieke quotaproef |

## Open grenzen voor de beoordelaar

De bestaande onafhankelijke sessies worden vóór de eerste allocatie vastgelegd. Alleen een nieuw intent na pensionering krijgt een nieuwe eigenaar. De oorspronkelijke operatie wisselt nergens van scope. De groeps-ACK na herstel gebruikt uitsluitend het eerder beoordeelde pad.

- §86.2 stap 5 laat nieuw onderzoek bij nieuw authentiek bewijs toe. tests/h1/mix-transition-host.js:19–24 en js/core/h1/mix-transition-evidence.js:145–150 verwachten de oorspronkelijke dispatch direct aan de actuele frontier. Een tweede gekoppelde vier-eventlezing met behoud van de eerste blocked-lezing ontbreekt. Geen terugspoelen of herschrijven.
- §86.2 stap 6 verleent geen nieuwe bronbevoegdheid. tests/h1/mix-transition-host.js:102–114 weigert source en js/core/h1/mix-transition-evidence.js:149 zet de bron-ACK op null. Beslis afzonderlijk of een nieuwe exacte eigenaar na volledige P één expliciete CAS op de oorspronkelijke bronintentie mag uitvoeren en welk onafhankelijk bewijs dat bindt. Geen algemene herbinding of automatisch vervolg.
- Alle fysieke platform-, duurzaamheid-, procescrash- en providerproeven blijven NOT RUN binnen dit bewijs. H1-R01 FAIL (108/38), H1-AC 0 PASS / 1 FAIL / 7 NOT RUN, PT 22%, R08, beide R09, G5, D33 M5, capaciteit en formele poorten blijven ongewijzigd.

## Cyclus 12

PT-HARM-CODEX-20261214-12 · [reservering](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7714042629) · [ontwerpvoorstellen](H1-GROUP-CONTRACT.md#9525-g-mix-matrix-r1--vier-afzonderlijke-toetsvoorstellen). Deze aanvulling vervangt de open status uitsluitend per genoemde deelproef. N verwijst hier naar mix-native.mjs op de huidige kandidaat. PASS vereist het bijbehorende succesvolle record in het eindrapport op exact deze tree. Een ontbrekend record is NOT RUN en een mislukte assertie FAIL. Onafhankelijke acceptatie blijft open.

| §85.3 | Status | Proef, eerste grens en controle | Bewijs |
|---|---|---|---|
| T01 950 | PASS | Eén en twee kluizen. Na pensionering ontbrekende scope geweigerd vóór prepare, origineel voorbereid, approval deny en not-dispatched zonder DB-delta. Alle klassen inclusief deze uitgifte geweigerd bij reserve, verse CAS in hetzelfde slot slaagt. | N902 retired, M12 retired 1/2, issued plan denied, retired allocations, F2 |
| T02 951 | PASS | Elke eerdere manipulatie opnieuw tegen de onafhankelijke kopie en afzonderlijk als synthetisch origineel. Suffix zonder laatste denial-observatie is structureel incomplete. Intacte replay en preflight slagen. | N902 deny, retained denial, structural replay denied, incomplete prefix |
| T02 951 | PASS | Geldige tweede domeinrij in eerste positie bij twee kluizen, ontbrekende genesis en objectreferentie. G4.5-achtstoreprojectie slaagt bij verifyRetiredInventory en faalt als MIX-origineel. | M12 retired, G4.5 |
| T02 951 | PASS | Consistente stage-ACK-vervanging inclusief objecten en keten is structureel geldig met gelijke terminale digests. Alleen het bewaarde origineel sluit die vervanging uit. | N1668 substitute |
| T02 951 | NOT RUN | Iedere manipulatie afzonderlijk door alle projectie-, admission- en readbackfuncties. Een vroege weigering levert geen bewijs voor een latere grens. | §§85–86 |
| T03 952 | PASS | Oude echte fysieke kop bij prepare, oude scope bij audit, fork en losse node bij historische vergelijking, zelfcyclus bij witness-decodering. Inspectie weigert tussenrevisies uit A en C, vers ID slaagt. | N820 graph, N879 auditCases, M12 graph |
| T04 953 | PASS | Echte ontbrekende of verkeerde B-index bij admission en A/B-index bij stage. Preflight weigert vóór allocatie, gewijzigde fixture blijft exact staan. Positieve keten met beide eigenaars. | N1195 ordinaryIndex, M12 T04 |
| T04 953 | PASS | Per reguliere stap de exacte inventarisvergelijker op kopieën van de beginscan na prepare. Ontbrekende rij, verkeerde sleutel en waar beschikbaar andere waarde. Intacte stap slaagt. | N109, N1645 variations, M12 preflight copies |
| T04 953 | NOT RUN | Afzonderlijke fysieke indexingrepen op iedere vervolgpositie en in beide richtingen. | Kopieproeven zijn geen fixturewrites |
| T05 954 | PASS | Onbekende B-cursor, ongeldige B-intentie en verkeerde eigen/vreemde index na stage. Eén fixturewrite, settled blocked, geen herstelwrite. | N674, M12 T05 T08 en vier M12 modeltests |
| T05 954 | NOT RUN | Expliciete B-voortzetting na classificatie en P. | R1-B |
| T06 955 | PASS | Bestaande eerste ACK met stop en afzonderlijke tweede rollback blijven vereist. | M11 T06 en T06 second promotion rollback |
| T06 955 | NOT RUN | Doorlopende tweede promotie na herstel. | R1-B |
| T07 956 | PASS | Alle 32 M11-ketens met vervanging door echte vreemde cursor-, receipt- en archiefrijen, weglaten en verkeerde sleutel waar aanwezig. Geldige eerdere binding of oude frontier bij prepare. Elke bronobservatie afzonderlijk weggelaten bij origineelvergelijking en replay. Intacte keten slaagt. | N1086 chain, N1645, M12 stale valid en missing source check positions |
| T07 956 | NOT RUN | Alle verwisselingen als fysieke ingreep met gelijktijdig levende meerdere archieven. | Vergelijker op kopieën |
| T08 957 | PASS | Per beschikbare scan en rij ontbrekende rij, verkeerde sleutel en waar beschikbaar verwisselde waarde in eigen of vreemde lezing tegen onveranderd readbewijs. Intact origineel slaagt. Ontbrekende aangeboden kopie geweigerd. | N256 resolve, M12 read proof mismatches |
| T08 957 | FAIL | Heronderzoek na blocked is niet beschikbaar. | R1-A, veilige freeze behouden |
| T08 957 | NOT RUN | Heronderzoek uitvoeren, verdwenen privaat origineel, alle fysieke combinaties en inhoudelijke A1 na prior. Verse bron-ACK blijft uitgesloten. | R1-A/C, priorCancel stopt bij owner |
| T09 958 | PASS | 256/257 en 32768/32769 in pure replay vanaf native genesis. Byte- en eventbudget exact en +1 inclusief synthetische UTF-8-vervolgkosten bij beide marges. Host en DB intact. | N1030 M12 T09 capacity |
| T09 958 | PASS | Native abort bij admission, geen doorstart. Zuivere replay weigert hergebruik van elke klasse en accepteert vers. Extra store apart in registry en drie fysieke genesisbeelden. | N1006 M12 T09 aborted plan, vier M12 exact genesis Node-tests |
| T09 958 | NOT RUN | Volledig gevuld authentiek native log op 128 MiB en bewijs van worst-case kosten voor alle takken. | R1-D |

Het veld costs bevat per meetpunt fase, actuele bytes inclusief log, events, byte- en eventmarge en gemeten bytegroei tot het volgende meetpunt of rapport. Dat interval kan ook de volgende allocatie omvatten. De controle bewijst geen universele bovengrens. De synthetische setup vermeldt één fixture-ingreep met voor- en nahash. De vier modelproeven tellen writes onafhankelijk. De scanvarianten gebruiken geen fixturewrites. De sleutel in hun label is registry of het unieke viercijferige kluissuffix binnen deze fixture.
