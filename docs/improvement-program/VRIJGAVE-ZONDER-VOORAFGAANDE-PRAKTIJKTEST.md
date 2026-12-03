# Gewijzigde acceptatieroute – praktijk na publicatie

Opdrachtgever, 3 december 2026: "We gaan geen praktijktest doen, we publiceren de apps en ik ga ze zelf uit proberen".

Interpretatie: geen afzonderlijke voorafgaande fysieke pilot T5; opdrachtgever probeert de gepubliceerde apps zelf uit. Geen fysieke PASS registreren. Technische eisen T0–T4, behoud kluizen/paden/record-ID's/tombstones, schema- en veiligheidsbesluiten, prestaties (>10% en extra requests verklaren en beslissen), expliciete acceptatie op exacte HEAD, afzonderlijke merge-/releaseautorisatie en deploymentcontrole T6 blijven behouden. De uitspraak is geen acceptatie van afzonderlijke, nog niet besproken risico's of van nog ongeteste toekomstige commits. Geen verdere Codespace-inrichting. Eerder geaccepteerd masterplan blijft historisch intact.

## Actuele bewijsstand

| App | PR | HEAD | Core | Laatste CI |
|---|---:|---|---|---|
| Template | 6 | a274fee5985642b944708761f21dc1fa78557220 | 1.6.0 | #37 47117111660 groen |
| Vaste Lasten | 50 | f0d69da7355372a0357afaa53d801d4956b022b0 | 1.6.0 | #909 47109429249 groen; 3 bekende legacyafwijkingen |
| Energieverbruik | 24 | 9c8f966c39db9035bb50dba367d93ce8dbb1f579 | 1.4.0 | #102 47114659055 groen |
| Games Backlog | 18 | 9faaa20b58cb831c24b5c406210194f776bf2947 | 1.4.0 | #59 47079852945 groen |
| MW4-CAMO | 30 | 5d3840357cb5f4596d367cecb40da9ee59e77ad9 | 1.4.0 | #125 47091274668 groen |
| Cryptotracker | 105 | 5f306fa3db1f5ae850bf6f120a76b241b872b37e | 1.5.0 | #1214 47102494099 en #1062 47102494062 groen |

PR-heads, bases, lockfiles en CI direct opnieuw gecontroleerd. De vier latere apps zijn geen finale kandidaten: oude Core-pins en nog open werkpakketten. Geen productiepublicatie van gedeeltelijk afgeronde kandidaten. Template/Vaste Lasten hebben technische pilotbasis op 1.6.0; prestatieafwijkingen en expliciet risico-oordeel blijven open. Vaste Lasten heeft schema 3/4 voor kopiëren en maandafsluiting; een oude client moet veilig stoppen als nieuwe gegevens niet ondersteund worden. Bekend risico in gepubliceerde oude Vaste Lasten-worker: verwijderen andere origin-caches; kandidaatcorrectie groen. Geen schade vastgesteld. Niet terugzetten naar oude code na schemawijziging zonder compatibiliteitsbewijs.

## Voorgestelde volgorde

1. Technische pilotpoort 3/4 vervangen door expliciete technische acceptatie met uitgestelde fysieke verificatie, op exacte kandidaten en met geregistreerde afwijkingen. Geen claim T5 geslaagd. Voor verdere pilotafhankelijke adoptie expliciet besluit dat dit vervangende poortbewijs volstaat. Template is startbasis; publicatie Vaste Lasten afzonderlijk, prioriteit voor cachecorrectie.
2. Resterende werkpakketten 5–8 afmaken op officiële Core 1.6.0; behoud appsemantiek en gegevensidentiteit. Games WP6.10 historieontwerp vereist afzonderlijke toestemming; niet automatisch implementeren. Bundel CI-hardening/docreconciliatie en eindversies. Nieuwe app/cacheversies gelijk; geen herpublicatie van gelijk versienummer bij gewijzigde runtime.
3. Per kandidaat actuele releasecheck, T0–T4, volledige onafhankelijke CI, equivalente gegevens/rekenresultaten, relevante prestaties en herstelmatrix; expliciet resterende risico's vastleggen. Fase 9 technisch afsluiten voor zover mogelijk, fysieke scope uitgesteld in register.
4. Afzonderlijke vrijgave per exacte PR-head met expliciet akkoord; merge/publiceer alleen toegestane commits; T6 Pages-run en daadwerkelijk geserveerde app-/cacheversie controleren. Niet alle apps tegelijk als dat herstel/triage bemoeilijkt.
5. Praktijkgebruik door opdrachtgever na publicatie. Bevindingen en fixes per app registreren. Bij gegevensverlies, scopevermenging of ongeldige opslag direct stoppen; geen destructieve downgrade, bestaande back-up behouden. Geen SyncData-toegang door assistent.

Technische telling blijft 95/127 (77,75%), formeel 35%. Geen merge/publicatie, instellingenwijziging of gegevensmutatie uitgevoerd bij registratie.

## Besluit opdrachtgever – 3 december 2026

Op voorstel om de fysieke pilotpoort te vervangen door een technische acceptatiepoort, met geregistreerde risico's van uitgestelde praktijktests: **Akkoord, ga verder.** Daarmee mag de technische voorbereiding en pilotafhankelijke Core-adoptie worden voortgezet op basis van het vervangende technische bewijs. Geen T5-PASS, geen acceptatie van individuele prestatieafwijkingen of nieuwe schemaontwerpen, geen formele fase-3/4-acceptatie op exacte head en geen merge/publicatieautorisatie voor specifieke kandidaten. Technische veiligheids-/integratiepoorten blijven. Codespace vervalt. Voorafgaand aan vrijgave per app expliciete beoordeling van restpunten en actuele exacte SHA. Template #37 en Vaste Lasten #909 dienen als technische pilotbasis; aanvullende geautomatiseerde update/herstelproeven waar nodig. 95/127, 77,75% technisch; 35% formeel.

## Actuele vrijgavepoort

De eerdere kandidaatset is historisch. Alle exacte eindkandidaten en CI zijn nu geconsolideerd in [DEFINITIEF-ACCEPTATIEVOORSTEL.md](DEFINITIEF-ACCEPTATIEVOORSTEL.md). T0–T4 technisch afgerond; D5 en technische kandidaatacceptatie ter beslissing, T5 na publicatie, T6 daarna per app. Geen toestemming voor merge/publicatie geregistreerd.
