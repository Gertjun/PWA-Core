# G-MIX-MATRIX · synthetische acceptatieproeven

Zie de actuele [aanvulling voor cyclus 13](#cyclus-13). De onderstaande historische regels blijven op hun oorspronkelijke SHA staan.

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

## Cyclus 13

[Work op c3a6dc1](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7716717556) corrigeert de historische claims in cyclus 12. [Ontwerp A–D](H1-GROUP-CONTRACT.md#9526-g-mix-matrix-r2--ontwerp-ter-toetsing) en onderstaande proeven zijn afzonderlijk te beoordelen. Geen integrale MIX-acceptatie. De kolom met de eerste grens is de verwachte testuitkomst. Werkelijke tellingen en exacte CI staan bij de overdracht op #83.

| MX | Proef en eerste grens | Intacte controle en beperking |
|---|---|---|
| T01 | Technisch PASS behouden binnen Work A | Geen heropening of mislukte DB-CAS verondersteld |
| T02 | retired en retiredGate op één en twee kluizen. Iedere historische variant, consistente vervanging en G4.5 afzonderlijk op gepensioneerde projectie, echte volgende prepare en na eigen readback. De aangeboden afwijkende keten faalt bij origineelvergelijking E38 op elk punt. | Intact geverifieerd, tijdens prepare incomplete. Vergelijk host, volledige eigen scan en vreemde fysieke beelden. Losse structurele replay op pensioen onderscheidt corrupt, incomplete suffix en geldige vervanging. Interne admitPlan en auditHistory accepteren geen vrije ledgers. Geen latere regelfout afleiden uit E38, geen verlies van privaat origineel. |
| T03 | F1 in auditCases. A→C→A, bij laatste witness fork naar A of null op v2, herberekende progress en alle drie eindankers. Vereis stack van check op mix-history.js regel 58. | Juiste C-ouder via dezelfde opbouw exact gelijk en audit slaagt. Oude varianten bewijzen alleen inconsistentie, zelfcyclus alleen decoder. Bronregelpinnen bij verplaatsing opnieuw toetsen. |
| T04 | M13 inventory per positie. Iedere aanwezige eigen en vreemde index afzonderlijk verwijderd en verkeerd ingevuld, beide rollen. Vóór admission ontbreekt eigen index legitiem. | Intacte scan beide handles, na ingreep weigering matchInventory vóór plan. Hoofdketen voert de ongewijzigde stap uit. |
| T05/T08 | M13 T05 T08 per positie met groeps- of bronlezer. Na commit en verlies één B-index fysiek verwijderd. Vereis settled blocked, exacte geattesteerde lezing, geen tweede resolve, inspectie, ACK of A/B-dispatch. | Vergelijk met bestaande intacte loss, revoke en withhold. Dit is geen verdwenen privaat ledger, heronderzoek of bewijs van L. |
| T06 | Technisch PASS binnen §85.3, eerste exacte herstel-ACK en stop, aparte tweede rollback | Doorstart buiten opdracht, ook na B |
| T07 | M13 inventory met twee gearchiveerde annuleringen en een voltooide bron. Per positie ontbrekende en vervangen cursor, receipt en elk archief, bij twee rijen ook beide waarden verwisseld in één transactie. Registry en eigen fysieke stores falen op matchInventory, vreemde fysieke afwijking bij foreign. | Eén en twee kluizen, aparte overlappende scope na vrijgave. Bij elke bron-prepare ontbreken marker en bewezen publicatieafwezigheid afzonderlijk, bij admission ook preview, bij registratie een echte eerdere vreemde registratiefrontier. Host weigert voor prepare, intacte stap slaagt. Frontier is hostbewijs, geen IDB-store. |
| T09 | M13 extra store in registry of elk van drie vaults bij open, exacte vooraf en achteraf gelezen betrokken DB. Concurrerende hostreserveringen in beide volgordes, tweede eerst busy, daarna botsing bij replay. | Correcte open en verse revisie slagen. Geen productieconcurrentie, authentieke volle log of F2-garantie. |

### Uitvoering en telling

[Generator](../tests/h1/mix-r2.mjs) en [native controller](../tests/browser-h1/mix-native.mjs). Iedere M13 inventory-positie volgt een echt geverifieerd origineel. Elke destructieve variant krijgt een eigen browsercontext met opnieuw aangelegde exacte inventaris en eigen handles. Test alleen de bestaande readonly preflight op deze fysieke replica. Geen doorschrijven in de replica. Vergelijk vóór, exact beoogde wijziging, volledige scans achteraf en onveranderde hostbytes. De positieve native keten gaat apart verder zonder terugzetten. Een synthetisch setup-paar telt één mutatietransactie, bij swap twee puts. Genesisinrichting en extra store bij creatie afzonderlijk. De M13 T05 T08-ingreep gebeurt in de oorspronkelijke context na verlies. Applicatiedispatches tellen uitsluitend dispatch-events. Leesvierlingen, geweigerde prepares, controle op aangeboden kopieën en setup zijn geen applicatiedispatches. Kostenmetingen blijven lokale intervallen, zonder vooraf bewezen restdekking. Geen wijziging aan bestaande sporen of limieten.

### Resterende acceptatiematrix

De generator levert 77 posities met eigen fase, herhalingsnummer via positie, domein en aanloop. Per positie drie uitkomsten maal veertien uitdagingen, 3234 planningsrijen. De enumeratietest bewijst alleen de omvang. Pas na aparte toestemming eerst D en diagnose C, vervolgens A en uitsluitend aanvaarde B-cellen. Gebruik de volgende expansie bij beoordeling en latere uitvoering.

* Voor elke groepspositie (27 en 16), bronpositie (14 changed en 6 unchanged) en abandonpositie (2 prepared per uitkomst en 5 per ahead/staged) native abort met verlies, commit met verlies en onbesliste waarneming. Bewaar origineel, goedgekeurde delta, doel, H0/H1, A- en aparte B-scan, settlement, ticket, checks en alle frontiers. Intact verwacht respectievelijk prior, successor, blocked. Eigen, vreemde en gemengde drift, verkeerd doel, ontbrekend of onterecht behouden artifact en eigen of vreemde indexafwijking blokkeren. Per index ontbrekend en verkeerd, per artifact iedere toepasselijke stage en receipt. Bij admission H0 geen eigen index, bij retire H1 geen eigen index. Test daar onterecht aanwezige rij. No-change en prepared zonder stage kennen geen stageverwijdering. Test onverwachte aanwezigheid. Alleen de tweekluisketen heeft een tweede domein.
* Per rij ook origineel echt afwezig versus kopie, attestatieveld afzonderlijk weg of verwisseld, vervallen eigenaar, epoch, gate of frontier. Verwacht weigering vóór append of blocked met volledige vierling indien authentiek maar onbewezen. Nooit stil herstel. De eenkluisgroep heeft in de huidige fixture geen eigen gebonden groepsopvolger. Geen bevoegdheid uit de bronlezer afleiden. Overlap uitsluitend na vrijgave, gelijktijdige overlap weigert vóór toegang.
* Na iedere classificatie nul impliciete writes en afzonderlijk P per §85.2, ieder onderdeel ook eenmaal weglaten. Kruis met A-pogingsreeksen, B-volgordes, C-fasen en D-grenzen van §95.2.6. Behoud negatieve bron-ACK, T06-stop en aparte rollback. Rapporteer per tak vooraf geboekte kosten, werkelijke piek, restschuld, fixturetransacties, hostlezingen, kopieën, dispatches en volledige DB-diff. Onbereikbare takken expliciet motiveren. Privaat verlies, volledige fysieke foutcombinaties, heronderzoek, inhoudelijke A1 na prior en integrale capaciteit blijven open.


## Cyclus 14 — D1 tussenstand

[Opdracht](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7726586370), [R2-review](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7725233169), [schrijfoverdracht](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7728862917). Basis R2, geen verandering aan §§85–86.2 of §95.2.6. D1 is een afgebakende bouwstap, geen acceptatie van F2 of T09.

- [Kostencomponent](../tests/h1/mix-r3.mjs): concrete geserialiseerde capture, log en vaste private stringarray; UTF-8, buitenste escaping, objectrijen en uitgegeven intenties. Tijdelijke gelijktijdige beelden tellen als afzonderlijke behouden kopieën in de private array. Meet iedere aangeleverde toestand, neem per dimensie het maximum van concrete paden en bereken boeking en resterende kosten per toestand. Geen toestemming uit de uitkomst. Een padrest mag pas na een afzonderlijk bewezen duurzame keuze in de plaats komen van de eerdere boeking.
- [Gerichte tests](../tests/h1-mix-r3.test.js): lokaal Node 22.16.0, vier geslaagd, nul fail/skip/todo. Exact en +1 op de vier numerieke limieten afzonderlijk en gezamenlijk, kleine concrete routes met een strakkere toetsgrens, UTF-8/escaping, kopieën, afwijzing ontbrekende invoer, A/B-beeld en stale-observe als synthetische strings. Geen authentieke volle ledger of native log, geen replay- of bronattestatie. De component bewijst niet dat aangeleverde routes exhaustief of authentiek zijn. De host moet dit afzonderlijk bewijzen; de bestaande fixturemarge is nog niet vervangen.
- Resterend D: onafhankelijke host levert gesloten concrete/bovengrensroutes per overgang, alle werkelijke simultane beelden en volledige native log; bind boeking aan gate/frontier/delta, hercontroleer na await, boek atomaire append en restschuld, bewijs tekort vóór verplichting, werkelijke grensgevallen en interleaving in beide volgordes. C, A, B en 3234 matrixrijen blijven nog uit te voeren; geen nieuwe PASS uit enumeratie of uit deze rekencomponent. Bundel-CI bij samenkomst en afzonderlijke onafhankelijke beoordeling open.

T01/T06 behouden eerdere begrensde technische PASS. F2 open, MIX NO-GO, H1-R01 FAIL (108/38), H1-AC 0 PASS / 1 FAIL / 7 NOT RUN, PT 22%, R08, beide R09, G4/G5, D33 M5, capaciteit, migratie/regressie, fysieke en formele poorten ongewijzigd.


## Cyclus 14 — D2a en D2b tussenstand

[Opdracht](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7726586370), [D1-checkpoint](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7728937277). D1 [CI 49500121174/job 152388157077](https://github.com/Gertjun/PWA-Core/actions/runs/49500121174/job/152388157077) groen op 976e482de2da39ddced8fcd889552d10712469f2: 17/17 stappen, 1092/1092 Node, nul fail/cancel/skip/todo, 408 native MIX-regels en drie afzonderlijke markers PASS. Geen nieuwe acceptatie van F2.

- D2a: [boekingsmodel](../tests/h1/mix-r3.mjs) voor eindige vooraf volledig opgegeven paden met één append per stap. Bewaar alle gedeelde vervolgkeuzes totdat een exacte modelovergang ze onderscheidt. Controleer run/intentie/poging/frontier en de aangeboden gate/delta-binding; exact eerdere frame en binding opnieuw toetsen bij commit na await. Log, events, objecten, private records en bestaande sessies/checks blijven behouden. Boek gezamenlijk maximum incl. geserialiseerde routebeschrijving, vaste boekingsvelden en gelijktijdige oude/nieuwe modelbeelden. Opaque modeltickets worden na commit ongeldig; geen echte gate, authenticatie, hashverificatie, settlement of schrijfmacht. Model-publicatie is geen atomaire native append en de routeprovider levert nog geen exhaustiviteitsbewijs. Werkelijke ticket-/private bewijsregistratie, vier-eventappend, kostentabel per overgang en native integratie blijven afzonderlijke open verplichtingen.
- [Tests](../tests/h1-mix-r3.test.js): Node 22.16.0 lokaal acht geselecteerde proeven geslaagd (vier D1, vier D2a). Beide A/B-volgordes en gedeelde vervolgkeuzes, exact en één tekort per aanwezige dimensie, stale recheck, concurrerende modeltickets, onvoorziene bytes en behoud van bewijs. D2b: aanvullende test op de bestaande Node-fixture via de bestaande beforeReserve-hook voor een inspectie-allocatie; testvoorstel vergelijkt een exacte gemodelleerde tekortgrens met intacte positieve controle, hostcapture/prefix en fixture-DB. D2b lokaal NOT RUN (repo-afhankelijkheden niet in lokale testomgeving), nieuwe CI vereist. De modelboekhouding wordt in die proef pas na de echte fixtureappend vergeleken; niet atomair met de host. Geen browserdispatch of echte native gate.
- Geen wijziging aan bestaande browsercontroller, runtime, manifests, workflow of normen. Bestaande fixturemarge behouden. Volgende stap: onafhankelijke gesloten route-/bovengrensprovider voor echte prepare/dispatch/observe en viervoudige herstelappend, private bewijsregistratie, boeking onder werkelijk gecontroleerde gate en atomair met hostcapture, native log, beide hypothesen en actuele B. Daarna volledige exacte grenzen en +1, alle interleavings en resterend D-bewijs. Geen C/A/B-uitvoering of matrixacceptatie op grond van dit checkpoint.

F2 open, MIX NO-GO. H1-R01 FAIL (108/38), H1-AC 0 PASS / 1 FAIL / 7 NOT RUN, PT 22%, R08, beide R09, G4/G5, M5, migratie/regressie, fysieke en formele poorten blijven ongewijzigd.


## Cyclus 14 — D3a tussenstand

[Opdracht](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7726586370), [D2-checkpoint](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7735901071). D2a/b [CI 49546642503/job 152549556087](https://github.com/Gertjun/PWA-Core/actions/runs/49546642503/job/152549556087) success op b4202f120317132a8768e6b7c5fc3a02501a324b: 1097/1097 Node, nul fail/cancel/skip/todo, 17/17 stappen, 408 H1_MIX_NATIVE-regels en drie afzonderlijke markers PASS. D2b inspectieproef PASS in die CI, niet atomair met de host.

- [D3a host](../tests/h1/mix-transition-host.js) en [fixture](../tests/h1/mix-source-fixture.js): afzonderlijke opt-in voor uitsluitend de eerste tweekluizige gewijzigde groepsopname in Node. Bereken vóór allocatie de volledige concrete event-/objectketens voor not-dispatched, abort en complete, op basis van de werkelijke allocatie- en preparebytes. Replay elk eindpad via bestaande verifier; gezamenlijk modelmaximum vooraf toetsen. De private modelboekhouding behoudt alle nog mogelijke paden. Na bestaande verificatie en hercontrole van de originele capture onder de Node-busy-guard, modelboek en hostcapture zonder await ertussen publiceren. Eventdigest bindt volledige eventbytes inclusief delta. De gewone browser- en Node-routes behouden hun bestaande autorisaties en controles.
- [Zes nieuwe tests](../tests/h1-mix-r3.test.js): drie positieve eindpaden, tekort van één eenheid in elk van vier dimensies, weigering niet-geboekte bron/onzekere route en afwijkende terugmelding, ontbrekende budgetgrens. Beoogde vergelijking van hostcapture, modelrestschuld en fixture-DB. Tests lokaal NOT RUN (repo niet beschikbaar als complete lokale checkout), nieuwe CI vereist.
- Beperking: uitsluitend gesloten synthetisch Node-model. Geen echte native transactie/gate/log, geen toestemming voor een mutatorretry, geen onzekere uitkomst binnen deze opt-in en geen automatische hervatting. De modelboekhouding is geen bewijs van crash-atomische opslag; de fixture-DB blijft afzonderlijk gemodelleerd. De huidige kostentelling is geen onafhankelijke fysieke piekmeting en bewijst niet de volledige private ticketadministratie. Geen F2-sluiting, geen wijziging aan bestaande browsercontroller, runtime, manifest, workflow, schema of pin. Bestaande fixturemarge behouden.
- Volgende D-stap: uitbreiden van de gesloten routeconstructie naar overige groep-/bron-/annuleringsovergangen, expliciete verlies-/herstelroutes en vier-eventappend; echte native log, beide hypothesen en actuele B, private bewijsrecords, gatebinding, atomaire boeking, exact/+1 en verweving. Geen C/A/B-uitvoering of integrale matrixacceptatie op grond van dit checkpoint.

F2 open, MIX NO-GO. H1-R01 FAIL (108/38), H1-AC 0 PASS / 1 FAIL / 7 NOT RUN, PT 22%, R08, beide R09, G4/G5, M5, migratie/regressie, fysieke en formele poorten blijven ongewijzigd.


## Cyclus 14 — D3b tussenstand

[Opdracht](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7726586370), [D3a-checkpoint](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7740443465). D3a [CI 49578409726/job 152662753344](https://github.com/Gertjun/PWA-Core/actions/runs/49578409726/job/152662753344) success op ba71c53bf7c3dbf89d7b2dfacaa7c01dd55a027c: 1103/1103 Node, nul fail/cancel/skip/todo, 17/17 stappen, 408 H1_MIX_NATIVE-regels en drie afzonderlijke markers PASS. Zes D3a-tests expliciet PASS.

- [D3b host](../tests/h1/mix-transition-host.js), [fixture](../tests/h1/mix-source-fixture.js) en [boekingsmodel](../tests/h1/mix-r3.mjs): afzonderlijke opt-in voor opeenvolgende tweekluizige gewijzigde groepsstappen, niet voor bron of native. Voor iedere nieuwe overgang vooraf concrete weigering-, abort- en succesketen tegen bestaande replayverifier toetsen, vóór allocatie of vóór prepare als geen allocatie nodig is. Alleen na compleet geverifieerde vorige modelovergang met dezelfde scope, owner, intentie en vaultset een nieuwe boeking openen. Eerdere routebeschrijvingen en eindboekingsrecords inclusief vaste-breedte grenzen behouden en opnieuw in de bewijsomvang meetellen. Geen vrijval bij afgebroken/geweigerde overgang, geen automatische mutatorretry. Oude en nieuwe modelbeelden worden binnen de boeking als afzonderlijke serialisaties berekend; geen heapmeting. D3a-opt-in en normale routes behouden hun oorspronkelijke afbakening.
- [Zes nieuwe tests](../tests/h1-mix-r3.test.js): eerdere boekingsrecords blijven meetellen, complete synthetische groepsketen van 27 overgangen inclusief vier fysieke artifactverwijderingen, tekort bij een fysieke stage en bij stage-ACK zonder wijziging van eerdere capture/boek/fixture-DB, terminale weigering en abort van stage blokkeren vervolg. Tests lokaal NOT RUN (complete lokale checkout ontbreekt), CI vereist. De 27 overgangen zijn het beoogde testpad, geen uitgevoerde PASS-claim.
- Beperking: boeking per overgang, geen bewijs dat een hele groepsoperatie of alle gelijktijdige A/B-verplichtingen vóór de eerste verplichting passen. Bij tekort vóór een volgende stap blijft vorige geverifieerde toestand bewaard; volledige veilige herstelruimte blijft te bewijzen. Geen echte gate, native log, crash-atomiciteit, onzekere uitkomsten, bron-/annuleringsovergangen, vier-eventherstelappend of onafhankelijke fysieke piekmeting. De private modelarchieven bevatten routes, geselecteerd pad, positie en grensvector; dit is nog geen volledige private ticketadministratie. Geen wijziging runtime/browsercontroller/manifest/workflow/schema/pin. Bestaande fixturemarge behouden.
- Volgende stap: bron- en annuleringsovergangen met onafhankelijke bronchecks; daarna begrensde verlies-/herstelroutes en vier-eventappend, echte native log, volledige private bewijsregistratie, beide hypotheses en actuele B, gatebinding, atomaire boeking, exacte grenzen en gezamenlijke verweving. Geen C/A/B-uitvoering of integrale matrixacceptatie op grond van dit checkpoint.

F2 open, MIX NO-GO. H1-R01 FAIL (108/38), H1-AC 0 PASS / 1 FAIL / 7 NOT RUN, PT 22%, R08, beide R09, G4/G5, M5, migratie/regressie, fysieke en formele poorten blijven ongewijzigd.

## Cyclus 14 — D3c en C

[Opdracht](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7803379711) en [reservering](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7803815654). D3b op abe0ebcc heeft [groene CI](https://github.com/Gertjun/PWA-Core/actions/runs/49609464263/job/152774468005). De onderstaande uitbreiding betreft het Node-model.

- D3c gebruikt de opt-in `mixed`. De host berekent bij een allocatie de nog ongepubliceerde poging en frontier voor opname en annulering. Hij leest de bronfeiten voor de kandidaat en herhaalt de toepasselijke checks bij prepare, dispatch en observe. Per overgang worden deny, abort, complete en een geobserveerde unknown vooraf tegen replay getoetst. Unknown sluit de route. De prijs van onveranderlijke archiefstrings omvat de buitenste JSON-escaping en één komma per string naast het vaste boekingsrecord.
- Lokale positieve ketens met de nieuwe boeking omvatten groep 1 (16), bron changed (14), unchanged (6), prepared met en zonder wijziging (elk 3), ahead (7) en staged (8), inclusief aanloop. Groep 2 (27) blijft afzonderlijk onder D3b. Bij ontbrekende kopie, bewijs, marker, publicatieafwezigheid of één byte tekort vóór abandon-register zijn boek, host en model-DB vergeleken met de voorganger. De intacte tegenproef bereikt registratie.
- C leest het hostorigineel onafhankelijk van de aangeboden kopie. Dispatch en waargenomen fase hebben eigen eventgrenzen. Huidige observatiefouten krijgen de gecontroleerde eindfrontier. Tests betreffen beide bronuitkomsten, abort bij enter-committing, committing, promote-abort, afgekapt suffix, vervangen events en ontbrekende checks. Geen bevoegdheid. Voor verlies met readback-classificatie blijft de diagnose onvolledig. Geen volledig bewijs van private uitval, actuele inventaris, eigenaar, gate of publicatiehistorie.
- Lokaal Node 24.22.3, 34 tests in h1-mix-r3 plus drie aansluitende tests voor inventaris en vervangen historie geslaagd. De 3234 native combinaties blijven elk NOT RUN. De volgende opdracht levert één JSON-regel per sleutel. Null betekent ongemeten, ook bij dispatches. Aanvullende native foutvarianten uit cyclus 13 en §95.2.6 zijn nog niet afzonderlijk uitgevoerd of volledig geïnventariseerd.

```sh
node --input-type=module -e "import {pendingNativeCases} from './tests/h1/mix-r3.mjs'; for await (const row of pendingNativeCases()) console.log(JSON.stringify(row))"
```

D1–D3c boeken afzonderlijke modelovergangen. De routes dekken geen gezamenlijk vervolg vóór de eerste verplichting, verloren antwoorden, atomaire herstelvierling, volledige private administratie, authentieke native log of werkelijke A/B-piek. D4, A en B blijven open. Geen nieuwe native PASS, eerdere R2-grenzen behouden. F2 open, MIX NO-GO. Geen deelvrijgave.

## Cyclus 14 — herstel en heronderzoek

[Work](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7832683864) en [reservering](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7832769236). Basis 2e56af86, [CI 50039709725](https://github.com/Gertjun/PWA-Core/actions/runs/50039709725/job/154258376132). Eerdere R2-grenzen blijven gelden.

### Node-model

- M14-01 op basis gereproduceerd bij admission en abandon-register. Verandering na hashing installeerde nul indexrijen, intact één. De fixture bewaart nu privé de planbytes, journal, frontier en integrale prestate, past de delta ter vergelijking apart toe en controleert het aanbod na de verifier vóór het publiceren van boek, model en capture. Een afzonderlijke kandidaat voorkomt aliasing. Proeven bestrijken ook fysieke stage, delta, journal, prestate, uitvoering tijdens await, bewijsverlies, behoud van eerdere boekbytes en nameting van de eindserialisatie. Na fout na dispatch blijft de dispatch open en het model geblokkeerd.
- M14-02 op basis gereproduceerd voor changed en no-change met badCopy en badProof. De diagnose controleert nu beide lezingen en verificaties, actuele modelinventaris, eigenaar, gate, marker en publicatie. Eerste actuele grens op event 5 na admission. Positieve publicatie krijgt een eigen veld. Een verboden dispatch blijft zichtbaar bij inventarisdrift naast disjuncte B. De uitvalschakelaars simuleren ontbrekende feiten. Geen bewijs voor werkelijk verlies van alle private originelen of een volledige native C-diagnose op de aparte A-keten.
- B toetst de producttabel voor 77 posities en drie classificaties met beide frontierordes. Alleen een celberekening. Geen volledige P, native L-CAS, nieuwe S/K-binding of extra toestemming. Bestaande T06-stop en afzonderlijke rollback behouden.

### Afzonderlijke native proef

In een eigen browsercontext per geval laat de controller de eerste echte vierling met onbewezen settlement door de bestaande verifier controleren. Alleen na die blocked-uitkomst volgt een afzonderlijke readonly-waarnemer op de oorspronkelijke DB. Een nieuwe volledige transactie onder gate controleert DB-naam, versie, stores, generatie en complete. Twee A-scans en twee afzonderlijke B-scans moeten overeenkomen. De append behoudt D in prepare en gebruikt F voor de werkelijke volgende positie en vorige hash. De aparte replay vergelijkt de hele kandidaat met het geverifieerde origineel en de gereconstrueerde vierling. De oorspronkelijke host blijft gesloten voor writes.

Lokaal Chromium via Playwright. H1_M14_REEXAMINE afzonderlijk van de historische 408 labels. Bij groepsstage en no-change enter-committing zijn na commit en abort respectievelijk successor en prior verkregen. Per geval budgettekort, twee lezers, consumptie, afgeknotte append, gewijzigd origineel en stale link getoetst. H1_M14_REVOKED 1–7 toetst intrekking na barrière, beide paren scans, finish en herverificatie op groepsstage. Geen bewezen intrekking bij iedere interne await. Meerdere eerdere blocked-vierlingen, alle tegenstrijdigheden en alle posities blijven open.

De kostenproef boekt vóór dit heronderzoek beide concrete oorspronkelijke beelden met native log, ticket, record en tijdelijke kopieën. Zij vergelijkt een exacte grens met één eenheid tekort per dimensie en gecombineerd. De gemelde piek betreft de gekozen serialisaties. Geen bewijs van alle tijdelijke beelden, eerdere integrale boeking bij de oorspronkelijke verplichting of gelijktijdige A/B-restschuld. Geen F2-sluiting.

### Inventaris

3234 integrale sleutels en apart 9009 aanvullende controles (39 per positie en uitkomst) elk NOT RUN voor de volledige samenkomst. Geen gevolgtrekking uit deelproeven over bereikbaarheid, writes of positieve afwezigheid. Verdere kruisproducten van §95.2.6 blijven open. Reproduceerbaar als JSON-regels met

```sh
node --input-type=module -e "import {pendingNativeCases,pendingControls} from './tests/h1/mix-r3.mjs'; for (const list of [pendingNativeCases,pendingControls]) for await (const row of list()) console.log(JSON.stringify(row))"
```

MIX NO-GO. Geen deelvrijgave, kandidaatpin of formele acceptatie.

## Cyclus 14 — private controle en kosten van heronderzoek

[Basis 9077b72](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7835218543) en [reservering](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7840388996). Afzonderlijke synthetische route na één onbewezen blocked-vierling. De oorspronkelijke verifier blijft beslissend voor het eerste pad.

- A vergelijkt nu alle twaalf private recordvelden met de apart bewaarde feiten. De nacontrole toetst het voorgaande bewijs, de exacte eerste vierling, native transactiedoel, oorspronkelijk beeld, aantal geslaagde requests, terminale uitkomst, D/F, B-sessie en epoch, de volledige barrière, beide scans, leesidentiteiten, ticket en verbruik. Elk veld afzonderlijk vervangen door null moet falen. Aanvullende tegenproeven betreffen tegenspraak, oude identiteit, onvolledige stores, andere B-epoch, verlies van het oorspronkelijke dispatchbeeld en ontbrekend verbruiksbewijs. Publicatie pas na hercontrole onder gate.
- D meet voor de twee concrete hypothesen en de echte herlezing reservering, ticket, barrière, A1/B1, A2/B2, kandidaat, audit en publicatie. De tien meetregels bevatten verbruik en ruimte tot het gezamenlijke maximum van deze twee routes. Vaste breedte inclusief ongebruikte regels. Per meting volledige UTF-8-nameting na invulling. De ruimtemarge is geen vrijvalbesluit. De eindmeting omvat het nieuw behouden private bewijs. De Node-proef vergelijkt de exacte piek met één eenheid tekort per dimensie en gecombineerd. Bij overschrijding blijft het boek dicht.
- C leest de onafhankelijk gecontroleerde verlenging bij no-change enter-committing. Bij prior en successor blijft de eerste verboden dispatch zichtbaar. Alleen bij successor ligt de fasefout op de terminale resolve. Controle met volledig aanbod, alleen dispatchprefix en alleen eerste vierling. Na sluiting van de lezers blijven eigenaar en gate onbewezen. Geen annuleringsrecht.

Lokale Chromium-proeven op de oorspronkelijke context met Playwright Core 1.56.1. De vier H1_M14_REEXAMINE-uitkomsten en zeven H1_M14_REVOKED-punten staan apart van de historische labelset.

| Stap | Uitkomst | Gemeten piek in bytes | Eindbeeld in bytes |
|---|---|---:|---:|
| Groepsstage | successor | 2355229 | 1065349 |
| Groepsstage | prior | 2338320 | 1059936 |
| Bron enter-committing | successor | 2375146 | 1074196 |
| Bron enter-committing | prior | 2375013 | 1074147 |

De pieken gelden voor de beschreven serialisaties van deze herlezing. Onbewezen blijven alle tijdelijke kopieën over de hele operatie, voorboeking vanaf de oorspronkelijke verplichting, volle log en gezamenlijke A/B-restschuld, meerdere historische blocked-pogingen, alle intrekkingspunten en de native vervolgbevoegdheid. De 3234 integrale sleutels en 9009 aanvullende controles behouden NOT RUN voor de volledige samenkomst. F2 open, MIX NO-GO.

### Afzonderlijke D33-offlinecontrole

[Scopeaanvulling](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7840993661) na [CI 50296746432](https://github.com/Gertjun/PWA-Core/actions/runs/50296746432). Beide pogingen op d03d481 falen op de extra /sw.js-aanvraag tijdens de capaciteitsproef. De exacte aanleiding in de browser is niet vastgesteld. De synthetische server staat nu alleen voor het vaste serviceworkerscript met Service-Worker: script een private HTTP-cache toe. De online voorbereiding zet updateViaCache op all en controleert dat de actieve worker en controller identiek blijven, zonder installatie of wachtende versie. Applicatiebestanden houden no-store. Geen wijziging in de runtime of distributie.

De server blijft beschikbaar, telt iedere aanvraag inclusief /sw.js en behoudt de oorspronkelijke nulmetingen. In alle drie de contexten controleert de proef bovendien aanroepen van register en update door offline documenten, ook bij een cachetreffer. De lokale Chromium-proef slaagde inclusief grote capaciteit en herstel. Dit bewijs geldt voor de ingestelde synthetische cache en zegt niets over productiegedrag bij een verlopen worker-cache. De afzonderlijke updateproef blijft verplicht.
