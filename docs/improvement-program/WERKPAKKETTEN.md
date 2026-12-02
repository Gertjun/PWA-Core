# Werkpakketmatrix

De 127 IDs uit het masterplan blijven stabiel. **A** = de bestaande voorziening is aantoonbaar aanwezig voor deze scope. Behoud en verifieer bij integratie. **G** = gedeeltelijk aanwezig of acceptatiebewijs onvolledig. **O** = werk of bewijs voor het beoogde resultaat ontbreekt. De labels zijn de nulmeting, geen acceptatie van toekomstige fasen. Bestanden en repositories zijn herleidbaar naar de commits in de [broncodeaudit](FASE-0-AUDIT.md). Testcodes en meetcriteria staan in [Acceptatie en risico's](ACCEPTATIE-EN-RISICOS.md).

| WP | Onderwerp | Stand | Bewijs en resterend resultaat |
|---|---|---|---|
| WP0.1 | Main/CI | A | Zeven heads, refs, releases, pins en Actions-jobs vastgelegd in de audit. |
| WP0.2 | Crypto-referentie | A | PR #104, bron, Pages, Node/Chromium en acht door Geert bevestigde praktijktests vastgelegd. |
| WP0.3 | Core | A | Shell, factories, EA-06, testcontracten en roadmap onderzocht. |
| WP0.4 | Template | A | Demo, setup, precache, WISHLIST en CI onderzocht. |
| WP0.5 | Vaste Lasten | A | Kluizen, domeinpaden, UI, herstel en W43–W48 onderzocht. |
| WP0.6 | Energieverbruik | A | Model, imports, grafiek, tarieven en tests onderzocht. |
| WP0.7 | Games Backlog | A | Data, filters, analyse, historie en tests onderzocht. |
| WP0.8 | MW4 | A | Catalogus, registratie, voortgang, merge en tests onderzocht. |
| WP0.9 | Beveiliging/afhankelijkheden | A | CSP, kluisgrens, isolatie, pins en testafhankelijkheden geïnventariseerd. |
| WP0.10 | Gap-analyse | A | Matrix, risico's, gewichten, acceptatiecriteria en besluittekst vastgelegd. Formele akkoordstatus staat in het masterplan. |
| WP1.1 | Syncdialoog | G | Crypto `openSyncDetails`/KT-tests als referentie. Voeg optionele generieke details met aparte actie toe aan Core-shell, inclusief toetsenbord en focus. |
| WP1.2 | Laatste sync | G | `lastSyncAt` en shelllabel bestaan. Toon bevestigd tijdstip en onbekend apart van poging/fout. |
| WP1.3 | Mutatietijd | G | Crypto `administrativeTimestamp`/optioneel `adminUpdated`. Definieer optionele resolver voor domeintijd. Onbekend blijft onbekend. |
| WP1.4 | Dirty | G | Core `revision`, `persistedRevision`, `markSynced` en Crypto save-volgorde. Test zichtbaarheid tijdens late wijzigingen, flushfout en herstel. |
| WP1.5 | Cache/lokaal/gedeeld | G | Crypto instellingen/koerscache/administratie gescheiden. Documenteer het contract voor Core-afnemers en laat lokale updates geen gedeelde write doen. |
| WP1.6 | Verouderde writes | G | Core revisie/SHA/409-retry en Crypto KT01–KT06. Karakteriseer adaptergrens en sluit resterende routes met synthetische concurrentie. |
| WP1.7 | Merge | G | Core records en tombstones, app-specifieke merge. Test twee apparaten inclusief herstart en oude offline client. MW4 W1 blijft afzonderlijk ontwerp. |
| WP1.8 | Fouten | G | Onder andere UpdateRequiredError, netwerk- en opslagconflict. Voeg consistente gebruikersstatus en herstelactie toe voor relevante foutklassen. |
| WP1.9 | Import/herstel | G | EA-06 generieke validatie/recovery aanwezig, Core #13 / issue #68. Beperk werk tot contract, regressie en gecontroleerde opt-in. |
| WP1.10 | Offline | G | Core lock/dirty, app-service-workers bestaan. Core #4; apps testen daadwerkelijke offline start, muteren en hervatten. |
| WP1.11 | Compatibiliteit | G | Optionele hooks en legacy route bestaan. Actuele oud/nieuw-matrix testen inclusief passkeys, paden en schemaversies. Core #2/#5/#6/#9–#12. |
| WP1.12 | Regressie/release | G | Core jobs, manifest en bestaande releaseflow. Bewijs op nieuw kandidaat-HEAD, T0–T4 en fysieke scope waar nodig. |
| WP2.1 | Tokens | G | Core `base.css`, Crypto `design-tokens.css`. Documenteer gedeelde tokens en app-overrides. |
| WP2.2 | Zes thema's | G | Crypto zes thema's, Energie zes paletten met aparte modi. Beschrijf gedeelde themakeuze en compatibiliteit met bestaande voorkeuren. |
| WP2.3 | Contrast | G | Core `--accent-text`, MW4 donkere goudtekst. Core #8, Energie W38, Games W20. Meet de actieve UI per thema. |
| WP2.4 | Semantische kleuren | G | Crypto positief/negatief/waarschuwing aanwezig. Leg gedeelde tokens en aanvullende tekst/iconen vast. |
| WP2.5 | Kaarten | G | Basisklassen en `ui.card` bestaan. Leg afstand, focus, kop en responsive gedrag vast. |
| WP2.6 | Formulieren | G | Core formulieren en dialooghulpen bestaan. Meet labels, foutlocatie, toetsenbord, tikdoelen en aanraakgedrag. |
| WP2.7 | Uitleg | G | Crypto bron-, periode- en hulptekst aanwezig. Standaardiseer zichtbare uitleg bij lege, lade-, offline- en fouttoestanden. |
| WP2.8 | Privacy | G | Core lock-cover en Crypto bedragenmaskering zijn verschillende functies. Specificeer optionele schermmaskering inclusief grafiektips en aria-inhoud. |
| WP2.9 | Grafiekstijlen | G | Crypto SVG tokens/lijnen/nullijn en Energie eigen grafiek. Deel stijlen en contract. |
| WP2.10 | Zoom/responsief | G | Crypto vergrote grafiek en breekpunten. Reproduceer keyboard/touch, focus, 320 CSS-px en 200%. |
| WP2.11 | Toegankelijkheid | G | Core focushelpers; Crypto `a11y.spec.mjs`. Definieer toetsing text/controls, vaardigheid zonder kleur en bereikbare bediening. |
| WP2.12 | Regressie | O | Synthetische gedeelde visuele fixture en regressiematrix moeten de beoogde standaard nog bewijzen. |
| WP3.1 | Core-pin | G | Template pin/verify op 1.4.0. Werk bij naar geaccepteerde Core-release na fase 1–2. |
| WP3.2 | Architectuur | A | Setup, shell, config en appmodel bestaan. Toon bestaande uitbreidingspunten in demo. |
| WP3.3 | Domeinscheiding | G | `app.js` bevat demo-merge, migratie en rendering. Geef een kleine template-voorbeeldarchitectuur voor domeinregels en UI. |
| WP3.4 | Mobile-first | G | Gedeelde CSS/nav bestaat. Toets demo op smal scherm, brede layout, touch en tekstvergroting. |
| WP3.5 | Rustig/volledig | O | Geen expliciet demopatroon. Toon optionele progressieve onthulling met lokaal onthouden voorkeur. |
| WP3.6 | Filters/details | G | Filter en lege toestand aanwezig. Demonstreer geselecteerde filters, reset, detail en focusherstel. |
| WP3.7 | Kaarten | A | `card` uit Core gebruikt in demo. Behoud en toets de nieuwe tokens. |
| WP3.8 | Validatie | O | Demo-validator ontbreekt. Toon synthetische payloadcontrole en fout/herstelpad na pinupdate. |
| WP3.9 | Node | G | `tests/deletions.test.js` bestaat. Voeg contractgevallen voor demo-migratie en validator toe. |
| WP3.10 | Playwright | O | Geen browsertest in de repo. Voeg gerichte demo-smoke via bestaande CI toe. |
| WP3.11 | CI | G | Workflow met Node, syntax, pin/precache, tags voor actions. Hergebruik workflow en verifieer voorziening voor lichte/volle runs. |
| WP3.12 | Documentatie | G | WISHLIST, README en STARTPROMPT aanwezig. Leg test- en ontwerpstandaard en upgradepad daarin vast. |
| WP3.13 | Demoacceptatie | O | Gedefinieerde demo moet nog op nieuw geaccepteerd Core-profiel worden opgeleverd en getoetst. |
| WP4.1 | Core | G | 1.4.0 + eigen adapter. Upgrade met schemabehoud, behoud relevante W6/W48-tests. |
| WP4.2 | Sync per kluis | G | Per-domein sync en conflict-review aanwezig. Geef status per actieve kluis, geen statusoverdracht. W43/W44/W45/W46. |
| WP4.3 | Kluisscheiding | G | Factories per workspace/domein, QR en bundle-passkey bestaan. Bewijs bij tabblad, profielwissel, gedeeltelijk koppelen en herstel. Core #11, W6/W48. |
| WP4.4 | Rekenkern | G | Kosten, verdeling en scenario's in `js/app.js`. Karakteriseer en extraheer alleen waar pilotonderhoud dit vraagt. W47. |
| WP4.5 | Validatie | G | Domeincontrole/backupmerge aanwezig. Voeg app-validators per kluis toe na Core-upgrade en test ongewijzigde bestaande payloads. |
| WP4.6 | Mobiel | G | Responsive eigen shell. Core #7 / W47: harmoniseer stapsgewijs met behoud kluiskeuze, dialoogfocus en bestaande taken. |
| WP4.7 | Privacy | G | Versleuteling en eigen/gedeelde afbakening bestaan. Voor schermmaskering bedragen ook in tooltips/details/aria controleren. W11 alleen gedeeld logboek indien gepland. |
| WP4.8 | Grafieken | G | Jaargrafiek en categorieweergave zitten in app. Pas ontwerpstandaard toe en behoud uitkomsten. |
| WP4.9 | Perioden | A | Kalender-, jaar- en maandselecties bestaan. Verifieer grenzen, filters en totalen. |
| WP4.10 | Prijsontwikkeling | G | Historische bedragen/jaarvergelijking aanwezig. Toets expliciet prijsverloop met onderscheid tussen prijs en wijziging in lastenpakket. |
| WP4.11 | Categorieën | A | Filters, waarden, export per categorie en UI-beveiligingstest aanwezig. Behoud bestaande regels. |
| WP4.12 | Afsluiting | O | Afzonderlijk afsluitcontract met snapshot en heropenen niet aangetoond. Werk uit vóór wijziging van financiële status of data. |
| WP4.13 | Scenario's | A | Opgeslagen persoonlijke wat-als-scenario's aanwezig. Voorkom gedeelde lekkage bij herstel/export. |
| WP4.14 | Dupliceren | O | Expliciete generieke kopieerflow voor een bestaande last niet aangetoond. Nieuwe ID en geen gekopieerde afvinkhistorie. |
| WP4.15 | Overzicht | G | Bestaande filters, jaargrafiek en overzicht; verbeter taakvolgorde en mobiele leesbaarheid. W42 koppelen aan lokale documentatie. |
| WP4.16 | Export | A | CSV en XLSX met lokale dataverwerking bestaan. Behoud inhoud en scope; toets CSP en foutafhandeling bij niet-beschikbare externe XLSX-bron. |
| WP4.17 | Prestaties | O | Meetbasis voor renderen, filtering en nieuw kluisprofiel ontbreekt. Gebruik synthetische datasets. |
| WP4.18 | Acceptatie | G | S06/CR06 en eerdere fysieke bevestigingen hebben specifieke scope. Pilot vraagt T0–T5 incl. W43/W46/W48 en Core-routes. |
| WP5.1 | Core | G | 1.4.0 pin met prep/cache. Geaccepteerde versie invoeren na pilot. |
| WP5.2 | Sync | G | Shell, vaste IDs, merge- en contracttests. Voeg syncdetails en validator toe en test offline/herstel. W6, Core #4/#9. |
| WP5.3 | Rekenkern | A | Domeinmodules analyse, tarief, tijd en controle met Node-regressie. Behouden. |
| WP5.4 | Meterstanden | A | Vattenfall-, HomeWizard-, SolarEdge- en Excel-import en meterdeduplicatie. W33 blijft gericht formaatonderzoek; W1/W2 blijven lokale wensen. |
| WP5.5 | Datakwaliteit | G | Controle-engine, hiaten, afwijzingen, bronprioriteit en rapportage bestaan. Breid grensvalidatie en browserverificatie uit. W27/W33/W34. |
| WP5.6 | Mobiel | G | Responsive modules; praktijkvragen W9/W12/W15/W19/W22–W25 en UI-audit W38 doelgericht behandelen. |
| WP5.7 | Privacy | O | Optioneel maskeren van huishoudcijfers in scherm en grafiek ontbreekt. Houd bewerken en versleuteling gescheiden. |
| WP5.8 | Grafieken | G | Eigen renderer en meerdere eenheden beschikbaar. Pas grafiekcontract toe met bestaande data, toetsenbord en groter formaat. W13/W20/W23/W38. |
| WP5.9 | Perioden | A | Dag/week/maand/jaar, periodepijlen en uitgesloten perioden aanwezig. W9/W18: alleen verifiëren. |
| WP5.10 | Verbruik/kosten | A | Bronprioriteit en berekeningen per tijdvak aanwezig. Karakteriseer W21/W37 met synthetische referentiegevallen. |
| WP5.11 | Tarieven | A | Contracten met tijdvakken/geldigheid in `tarief.js`. W36/W37: aannames en historie apart toetsen. |
| WP5.12 | Prognoses | A | Jaar- en gasprognose aanwezig, W19/W31 behouden als controlepunten. |
| WP5.13 | Signalen | G | Datacontrole en afwijkingsmeldingen bestaan. Leg signalen, ernst en doorklik naar bron vast. |
| WP5.14 | Scenario's | A | Wat-als-modules en unitcases aanwezig. W3–W5 blijven aparte lokale uitbreidingen. |
| WP5.15 | Rapportages | G | Controle- en importregistratie, historie en vergelijkingen aanwezig. Completeer consistente weergave van onvolledige data. W27/W34. |
| WP5.16 | Overzicht | A | `scherm-overzicht.js` met perioden, kaarten en grafieken. Harmoniseer zonder functieduplicatie. |
| WP5.17 | Prestaties | O | Meet grote synthetische import en interactie met lange historie en aggregatie. |
| WP5.18 | Acceptatie | G | Unit en startup-smoke groen. Breid T2 uit naar ontgrendeld gebruik en rond relevante T5 met Geert af. |
| WP6.1 | Core | G | Pin 1.4.0; upgrade en behoud oude tombstones/schema. |
| WP6.2 | Sync | G | Core contracten en opslag, W17 koppeling. Voeg uniforme details en EA-06-adoptie toe. |
| WP6.3 | Duplicaten | O | Speciale waarschuwing titel/platform staat als W13 open. Onderscheid bewust verschillende edities/platforms. |
| WP6.4 | Mobiel | G | Responsive lijst/sidebar/boxart. W20 toetsen op 320 CSS-px, 200%, focus en statusknop. |
| WP6.5 | Rustig/volledig | G | Lijst, boxart en groepering bestaan. Gebruik bestaande voorkeuren, toets de minimale en volledige informatiedichtheid. |
| WP6.6 | Filters | A | Zoek/filter, tellers en per-device voorkeuren in `app.js`. Behoud gecombineerde filters, reset en oude voorkeuren. |
| WP6.7 | Detail | A | Appdetail en aparte gameinfo/verrijking aanwezig. Test offline en ontbrekende metadata. |
| WP6.8 | Snelle status | A | `cycleStatus` aanwezig. W2/W5 blijven afzonderlijke interfacewensen. |
| WP6.9 | Statistiek | G | Analyse/voortgang aanwezig (W6). W7 blijft jaaroverzicht op basis van bekende registraties. |
| WP6.10 | Historie | O | Volledig backlogverloop ontbreekt (W6). Begin bij toekomstige betrouwbare gebeurtenissen en label eerder onbekend. |
| WP6.11 | Overzicht | A | Gegroepeerde lijst, boxart en analyse aanwezig. Hergebruik bestaande schermen. |
| WP6.12 | Prestaties | O | Meet filter-, render- en verrijkingsbelasting op grote synthetische lijst. |
| WP6.13 | Acceptatie | G | Contract + startup-smoke groen. W16/W19 documentatie, W17 praktijktest en gerichte status/filter/browserregressie open. |
| WP7.1 | Core | G | Vendored 1.4.0; behoud prefix, schema en cache-inventaris bij upgrade. |
| WP7.2 | Sync | G | Core-merge en suite aanwezig. Syncdetails en payloadvalidatie toevoegen, W1 blijft veilige tombstone-nazorg. |
| WP7.3 | Catalogusbehoud | A | Catalogus en appdata/progressietests aanwezig. Leg baseline voor IDs, aantallen en challengevelden vast. W8 blijft afzonderlijke in-game verificatie. |
| WP7.4 | Mobiel | G | Responsive grid/lijst en vaste iconen bestaan. Browser- en apparaatcontrole op registratiestroom gaat nog volgen. |
| WP7.5 | Registratie | A | Bestaande camo-acties en progressieregels in `app.js`. Behoud acties, volgorde en status. |
| WP7.6 | Filters | A | Chips, klassefilters, sorteren en groeperen aanwezig. Controleer combinaties en reset. |
| WP7.7 | Rustig/volledig | G | Raster/lijst en inklapbare details bestaan. Definieer informatiedichtheid zonder routes te dupliceren. |
| WP7.8 | Detail | A | Camo-, vereisten- en loadoutdetails aanwezig. Test bereikbaar op mobiel en offline. |
| WP7.9 | Voortgang | A | Tellingen/pins/meest-nabij en voltooiingsvolgorde aanwezig. Behoud alle gekoppelde voortgangsrecords. |
| WP7.10 | Historie | G | `doneAt` legt behaalmoment vast. Toon alleen bewezen gebeurtenissen, geen reconstructie van oude standen. |
| WP7.11 | Prestaties | O | Meet grote lijst, detailrender en offline cache. Houd dynamische assets en de precachelijst in beeld. |
| WP7.12 | Acceptatie | G | Unit, pins/precache en Pages groen. Voeg gerichte browserdekking toe en plan W4 plus documentatieverificatie W5/W6. |
| WP8.1 | Core | G | Core 1.5.0 pin en validator actief. Vergelijk met de geaccepteerde gedeelde release. |
| WP8.2 | Sync UI | G | Crypto details en KT-races bestaan. Sluit aan op gedeelde contracten met behoud van administratiemoment en eigen aantallen. W60. |
| WP8.3 | Thema/UI | A | Zes thema's, app-tokens en mobiele UI (W63). Migreer waar equivalent, behoud voorkeuren en resultaatkleuren (W68). |
| WP8.4 | Privacy/uitleg | A | Bedragenmaskering en uitleg in grafiek, inzicht en meldingen aanwezig. Test regressie voor scherm en toegankelijkheidsweergave. |
| WP8.5 | Grafieken | A | v5.7.0 absolute winst/verlies, zoom en bestaande grafieken. Behoud alle modi, valuta, kleur, privacy en betekenis. |
| WP8.6 | Duplicatie | G | Eigen compatibele runtime, stijlen en UI rondom gelijke basis. Verwijder alleen dubbel werk waarvoor gedeelde equivalentie aantoonbaar is. |
| WP8.7 | Financiële equivalentie | G | Financiële modules, referentiecases, WV- en hersteltests bestaan. Vergelijk voor/na incl. kasstromen, incomplete historie en W57–W62/W69. |
| WP8.8 | Prestaties | G | W67/W50-index en cache-tests. Meet opnieuw met gelijkwaardige synthetische data na harmonisatie. |
| WP8.9 | Acceptatie | G | Acht bevestigde 5.7.0-tests zijn nulmeting. Nieuwe harmonisatie krijgt gerichte fysieke regressie waar gewijzigd (W49/W55) en documentatie-update. |
| WP9.1 | Architectuur | O | Eindvergelijking van Core/Template/apps volgt na appfasen. |
| WP9.2 | Beveiliging | O | Hercontrole CSP, isolatie, logs, afhankelijkheden en updatepaden op eindcommits. Core #2/#6 en Crypto W52 blijven afzonderlijke afwegingen. |
| WP9.3 | Herstel | O | Portfolioherstelscenario's op eindcommits inclusief verkeerd profiel, oude back-up, tombstones en afwijzing vóór opslag. |
| WP9.4 | Compatibiliteit | O | Definitieve pin-, schema- en cross-versionmatrix na integratie. |
| WP9.5 | Regressie | O | T0–T4 op alle relevante eindcommits, bestaande workflows en gebundeld bewijs. |
| WP9.6 | Fysieke tests | O | Geert bevestigt relevante iPhone/iPad Safari/PWA- en Windows Chrome/Edge-routes. Geen algemene PASS uit historische deeltests. |
| WP9.7 | Prestaties | O | Syntheserapport per app met nulmeting, kandidaat, apparaatprofiel en gelijkwaardige resultaten. |
| WP9.8 | Documentatie | G | README/changelog/roadmap/decisions verschillen per peildatum; reconcileer met bewijs en behoud historische registraties. |
| WP9.9 | Branches | G | Zes alleen main, Core heeft deze conceptbranch. Inventariseer eindstatus, verwijder of wijzig niets zonder autorisatie. |
| WP9.10 | Afsluiting | O | Leg faseakkoorden, resterende risico's, bewijs en afzonderlijke merge-/releasebesluiten vast. |
