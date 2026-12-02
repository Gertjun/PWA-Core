# PWA Improvement Program
Akkoord gebruiker 2 december 2026. Referentie Cryptotracker 5.7.0. Geen merge/publicatie zonder expliciete toestemming. Scope: Core, Template en vijf apps; SyncData buiten scope. Geen echte data of geheimen in tests. Behoud kluizen, passkeys, paden, schema's tenzij afzonderlijk goedgekeurd.

## Werkpakketten
IDs WP<fase>.<volgnummer> volgen onderstaande volgorde. De lijst telt 127 werkpakketten. De oorspronkelijke IDs blijven staan. De nulmeting maakt per pakket zichtbaar waar het werk verschuift naar behoud, adoptie of gerichte verificatie.
| Fase | Werkpakketten in volgorde | Gewicht |
|---|---|---:|
| 0 | Main/CI; Crypto referentie; Core; Template; Vaste Lasten; Energie; Games; MW4; security/dependencies; gap-analyse | 8 |
| 1 | Syncdialoog; laatste sync; mutatietijd; dirty; cache/lokaal/gedeeld; stale writes; merge; fouten; import/herstel; offline; compatibiliteit; regressie/release | 16 |
| 2 | Tokens; zes thema's; contrast; semantische kleuren; kaarten; formulieren; uitleg; privacy; grafiekstijlen; zoom/responsief; toegankelijkheid; regressie | 11 |
| 3 | Core-pin; architectuur; domeinscheiding; mobile-first; rustig/volledig; filters/details; kaarten; validatie; Node; Playwright; CI; documentatie; demoacceptatie | 8 |
| 4 | Core; sync per kluis; kluisscheiding; rekenkern; validatie; mobiel; privacy; grafieken; perioden; prijsontwikkeling; categorieën; afsluiting; scenario's; dupliceren; overzicht; export; prestaties; acceptatie | 17 |
| 5 | Core; sync; rekenkern; meterstanden; datakwaliteit; mobiel; privacy; grafieken; perioden; verbruik/kosten; tarieven; prognoses; signalen; scenario's; rapportages; overzicht; prestaties; acceptatie | 12 |
| 6 | Core; sync; duplicaten; mobiel; rustig/volledig; filters; detail; snelle status; statistiek; historie; overzicht; prestaties; acceptatie | 7 |
| 7 | Core; sync; catalogusbehoud; mobiel; registratie; filters; rustig/volledig; detail; voortgang; historie; prestaties; acceptatie | 7 |
| 8 | Core; sync UI; thema/UI; privacy/uitleg; grafieken; duplicatie; financiële equivalentie; prestaties; acceptatie | 6 |
| 9 | Architectuur; security; herstel; compatibiliteit; regressie; fysieke tests; prestaties; documentatie; branches; afsluiting | 8 |

Volgorde 0→1→2→3→4→(5,6,7)→8→9. Core optionele generieke modules; app-specifieke regels in apps; Template geen runtime-afhankelijkheid. Vaste Lasten pilot, inclusief multi-vault isolatie. Bestaande voorzieningen niet herbouwen. Historie niet fabriceren. Privacy geen vervanging van encryptie. Geen nieuwe afhankelijkheden zonder afweging.

## Acceptatie en beheer
T0 statisch, T1 unit, T2 gerichte browser, T3 volledige regressie bij acceptatie, T4 pin/manifest/precache, T5 fysiek iPhone/iPad Safari/PWA en Windows Chrome/Edge met passkey, T6 deployment. Exacte HEAD verifiëren. Lege statuslijsten geven geen testbewijs. Bundel wijzigingen in bestaande workflows. Fase 0 alleen documentatie, bronanalyse en bestaande CI-bewijzen; geen productiecode. Elke fase formeel accepteren; merge/release apart akkoord. Behoud bestaande ROADMAP als takenbron; centrale programma-index verwijst naar lokale W-nummers in plaats van parallelle lijsten. De herziene fasegewichten liggen ter acceptatie voor.

## Audit en besluiten · 2 december 2026

- [Broncodeaudit en nulmeting](FASE-0-AUDIT.md) bevat de zeven hoofdbranchcommits, releases, pins, geverifieerde GitHub Actions en bronbevindingen.
- [Werkpakketmatrix](WERKPAKKETTEN.md) koppelt alle 127 IDs aan de aanwezige functionaliteit, resterende werkzaamheden, lokale roadmaps en issues.
- [Acceptatie, compatibiliteit en risico's](ACCEPTATIE-EN-RISICOS.md) bevat de testmatrix, fasepoorten, eisen voor bestaande kluizen en resterende risico's.

Het zwaartepunt verschuift naar betrouwbaarheid, pilot en eindacceptatie. De kolom Gewicht telt op tot 100%. Voorstel oud → nieuw: fase 1 15→16, fase 2 12→11, fase 4 15→17, fase 5 14→12, fase 6 8→7, fase 9 7→8. De overige gewichten blijven gelijk. De Vaste Lasten-pilot heeft extra werk door Core-mode-browsertests, regressie op kluisscheiding en CSP. Energie en Games hergebruiken bestaande domeinfuncties. Core 1.5.0 EA-06 blijft de basis voor payloadvalidatie en recovery. Voor historie gebruiken apps alleen vastgelegde gebeurtenissen. De roadmap-ID's blijven behouden en de scope is aangepast per rij in de werkpakketmatrix.

## Voortgang

| Niveau | Stand | Berekening |
|---|---|---|
| Actief pakket WP0.10 | 100% technisch | Gap-analyse, matrices, risico's, gewichten en toetsbare poort klaar. |
| Fase 0 | 10/10 technisch, formeel akkoord open | Alle auditpakketten gedocumenteerd. |
| Programma | 8,0% technisch, 0,0% formeel binnen dit programma | Gewicht 8 × 100% voor fase 0. De uitvoeringsfasen starten op 0%. Bestaande functionaliteit is de nulmeting. |

Bij volgende fasen telt een afgerond pakket mee op basis van zijn aanvaarde resultaat. Bij ontbreken van aparte pakketgewichten worden de pakketten binnen de fase gelijk gewogen. Publicatie en merge houden eigen akkoordmomenten.

## Acceptatievoorstel fase 0

Concept-PR [PWA-Core #71](https://github.com/Gertjun/PWA-Core/pull/71), branch `docs/pwa-improvement-program`. Gebruik de volledige, na de laatste documentatiecommit geverifieerde HEAD uit de acceptatierapportage. Criteria staan onder fasepoort 0 in het acceptatiedocument. Nieuwe fysieke tests, prestatiemetingen en volledige applicatieregressie horen bij de relevante implementatiefasen. Vervolg na akkoord: fase 1, beginnend met WP1.1–1.5 voor het optionele synchronisatiecontract, op een afzonderlijke ontwikkelbranch.

> Ik accepteer fase 0 van het PWA Improvement Program op de vermelde volledige HEAD van PWA-Core PR #71, inclusief de nulmeting, de openstaande verificaties en risico's, de aangepaste werkpakketten en de voorgestelde fasegewichten. Ik geef toestemming om fase 1 te starten. Deze verklaring geeft geen toestemming voor een merge of publicatie.
