# Fysieke pilotacceptatie – uitvoeringsprotocol

Peildatum 3 december 2026. **Klaar voor voorbereiding; geen fysieke PASS, geen publicatie en geen nieuwe faseacceptatie.** Volg het geaccepteerde masterplan, T5, de oorspronkelijke fasepoorten en afzonderlijke merge-/release-akkoorden. Dit protocol concretiseert de bestaande criteria; het versoepelt ze niet. De gebruiker stelde de fysieke pilots eerder uit.

## Exacte kandidaat- en referentieset

| App | Oorspronkelijke HEAD | Te toetsen kandidaat | Onafhankelijk CI-bewijs |
|---|---|---|---|
| PWA-Template | 4ff0a30b7b7e5d8cb52440a5a7d38113a850dfb6 (app 1.6.0/Core 1.4.0) | a274fee5985642b944708761f21dc1fa78557220; tree 74861cd52d2a8891d0f7828c951f39a5d8ab4e4e (app 1.6.1/Core 1.6.0) | [#37](https://github.com/Gertjun/PWA-Template/actions/runs/47117111660), 11/11 Node, demo en 40 samples |
| Vaste Lasten | 6f4c0b229162afa47cad2f72167301d5edf96b5f (app 3.10.1/Core 1.4.0) | f0d69da7355372a0357afaa53d801d4956b022b0; tree 9c4bf74a8a9010487f9ad4ef7f5d1c3acfaca8a4 (app 3.10.2/Core 1.6.0) | [#909](https://github.com/Gertjun/vaste-lasten/actions/runs/47109429249), 168/168 Node, 1097 browsercontroles, 3 bekende W44/W45, 40 samples |

Officiële Core 1.6.0 commit 3cddf39ff1e145e9b6134449ab55f199d6a1c259. Controleer bij start opnieuw exacte PR-head, lockfile, precache, appversie en CI. Bij gewijzigde runtime: nieuw bewijs en toets de geraakte routes opnieuw. Fase 3 eerdere technische demoacceptatie geldt voor haar eigen commit; finale kandidaat nog niet formeel geaccepteerd. Geen schemawijziging voor Template; Vaste Lasten pilot behoudt gedocumenteerde migratie-/compatibiliteitsbarrières, schema 3/4 voor nieuwe kopie-/afsluitingsfuncties.

## Veilige testomgeving

1. Gebruik uitsluitend synthetische gegevens, unieke testwachtwoorden, geïsoleerde browserprofielen of testapparaatcontext en een afzonderlijke testorigin (schema + host + poort). Geen productiekluizen, SyncData, echte partnergegevens, bestaande persoonlijke passkeys of echte productie-token gebruiken. Nooit bestaande PWA verwijderen of browseropslag wissen voor deze proef.
2. Voorgestelde testdistributie: twee exacte statische bronsets (baseline en kandidaat) per app; geen runtimepatch, geen gewijzigde opslagprefix, geen serverinjectie, geen CDN-proxy. Windows kan lokaal op een aparte localhostpoort draaien. Voor iPhone/iPad en multi-device is een vertrouwde, geïsoleerde HTTPS-testorigin nodig met dezelfde origin en scope voor baseline→kandidaat, niet alleen andere paden onder bestaande productieorigin. Kies/autoriseer die testvoorziening expliciet vóór deployment. Deze is nog niet ingericht of gepubliceerd. Geen GitHub Pages branch- of repository-instellingen wijzigen zonder akkoord.
3. Indien echte sync nodig: opdrachtgever maakt/gebruikt een afzonderlijke private synthetische testrepository met minimaal vereiste Contents-rechten, alleen toegankelijk voor testidentiteiten. Token uitsluitend in de testapp invullen; nooit in chat/log/issue. Geen toegang door de ontwikkelassistent. Testdata en remote paden blijven geïsoleerd. Zonder testremote krijgen sync/QR/convergentie status NIET UITGEVOERD, niet PASS.
4. Maak baseline-kluis en synthetische back-up op testorigin. Leg app/cacheversie en zichtbare waarden vast, wijzig daarna statische bestanden op dezelfde testorigin naar exacte kandidaat, voer normale updateflow uit. Houd de baseline bronset en testback-up beschikbaar; terugzetten oude code alleen als oude client de huidige data veilig kan openen. Bij toekomstig schema of ongeldige payload stop; geen downgrade of herschrijven van kluis. Herstel alleen in geïsoleerde testcontext met vooraf gecontroleerde back-up.
5. Registreer per geval platform/OS/browser-versie, installatiemodus, baseline/kandidaat SHA en runtime-/cacheversie, datum, PASS/FAIL/NIET UITGEVOERD/NVT met reden. Screenshots alleen synthetische waarden, geen QR, wachtwoord, token, kluissleutel of herstelcode. FAIL op R01–R07 veiligheidsroute blokkeert pilot en verdere Core-adoptie; bekende afwijking alleen via expliciete scopebeoordeling, nooit automatisch accepteren.

## Platformmatrix

| Route | Template | Vaste Lasten |
|---|---|---|
| iPhone Safari | open | open |
| iPhone geïnstalleerde PWA | open | open |
| iPad Safari | open | open |
| iPad geïnstalleerde PWA | open | open |
| Windows 11 Chrome | open | open |
| Windows 11 Edge | open | open |

Windows geïnstalleerde modus aanvullend waar gebruikt; iPad split-view waar relevant. Wachtwoord, PRF/passkey (indien ondersteund) en annuleren/terugval per relevante route apart registreren. Native browserzoom 200%, toetsenbord/focus, touch en schermlezer waar relevant. 320 CSS-px en contrastgrenzen 4,5:1 gewone tekst / 3:1 grote tekst en essentiële besturing blijven conform T2.

## Template – praktische demo (T5)

| ID | Uitvoering | Verwacht |
|---|---|---|
| TP01 | Baseline synthetische kluis met 3 taken (2 open, 1 klaar); wijzig één taak, herstart; update naar kandidaat op dezelfde testorigin | Bestaande kluis, schema 1, ID's en status behouden; juiste kandidaat/cacheversie; geen nieuwe setup |
| TP02 | Juist en verkeerd wachtwoord; lock/reopen; Face ID/Windows Hello waar beschikbaar; annuleer prompt | Onjuiste toegang geweigerd, wachtwoordterugval werkt, bestaande kluis behouden |
| TP03 | Voeg taak toe, wijzig status, filter Open/Klaar/Alles, detail open/dicht, leeg filter/reset, verwijder één testtaak | Juiste telling, focus terug, voorkeur lokaal onthouden, geen dubbele of verdwenen taak |
| TP04 | Overzicht, thema's, grafiekvergroting, sluiten via Escape/aanraakbediening, zoom en 320px | Juiste open/klaar-telling, bruikbare bediening, geen afgekapte kernactie |
| TP05 | Na succesvolle cache-installatie netwerk werkelijk uit; sluit/heropen browser/PWA, ontgrendel, maak offline taak | App start offline, wijziging blijft bewaard, wachtwoordroute werkt |
| TP06 | Herstel synthetische geldige oude back-up, ongeldige payload en toekomstige schema-test uitsluitend via voorbereide fixture | Geldige herstelroute correct; ongeldige afwijzing vóór opslag; herstelroute beschikbaar, geen vals succes |
| TP07 | Tweede tabblad / tweede testapparaat; sync/QR uitsluitend testremote; offline wijziging + reconnect | Lock, correcte scope, bevestigde synchronisatiestatus en convergentie zonder resurrectie |

TP01–TP05 op alle zes relevante routes. TP06/07 op representatieve Windows- en iOS-routes plus specifieke passkey/QR-combinaties; noteer feitelijke dekking. Bestaande Node/browserbewijs is aanvullend, vervangt geen fysieke controle.

## Vaste Lasten – pilot (T5/W43/W46/W48)

| ID | Uitvoering | Verwacht |
|---|---|---|
| VL01 | Baseline twee synthetische werkruimten A/B, personen 1/2, onderscheiden gezamenlijke/persoonlijke lasten; update met behoud testkluizen | Zelfde correcte kluis, versie en gegevens; geen ongewenste migratie van standaardworkspace |
| VL02 | Vergrendel, heropen met wachtwoord en passkey waar beschikbaar; persoons-/workspacewissel en tweede tabblad | Geen toegang tot andere privékluis, geen status/saldo-overdracht, wachtwoordterugval |
| VL03 | Instellingen → Synchronisatie → Status per kluis; lokaal, wijzigingen, geslaagde sync en netwerkfout | Uitsluitend gezamenlijke plus actieve persoonlijke status; onbekend niet als geslaagd; poging en bevestigde synctijd onderscheiden |
| VL04 | QR/tekst koppeling tweede testapparaat, verkeerde domeincode en mislukte tweede QR-import (W48) | Verkeerde scope geweigerd, geen onbedoelde gedeeltelijke adoptie; expliciete herstelroute |
| VL05 | Twee apparaten offline wijzigen; zelfde last/conflict, verwijderen, oude backup en reconnect; W43/W46 en CR06 | Geen dataverlies of herleving, conflict zichtbaar, juiste kluis en convergentie na keuze |
| VL06 | Maand sluiten, prijs in live administratie aanpassen, heropenen/corrigeren/opnieuw sluiten; gelijktijdige afsluitversies | Snapshot onveranderd, revisies traceerbaar, conflict vraagt keuze, privéafsluiting niet gedeeld |
| VL07 | Last dupliceren, categorie-/periodefilter, jaargrens, prijsverschil en scenario | Nieuwe ID zonder historische afvinkstatus; juiste bedragen, persoonlijk scenario blijft privé |
| VL08 | Privacy aan/uit; grafiek, tooltip, export/bedieningsgrenzen en toegang met actieve persoon | Bedragen verborgen in bedoelde privacyweergave en toegankelijkheid, geen privégegevens in gezamenlijke context |
| VL09 | JSON-back-up, herstel oudere versie, CSV en XLSX online/offline, iOS delen (waar ondersteund) | Juiste scope/invoer, afsluitingen behouden volgens contract; XLSX-fout duidelijk, CSV offline beschikbaar |
| VL10 | Normale update, echte offline koude herstart, gecontroleerde testcache van andere app op dezelfde testorigin | Nieuwe worker laat andere cache bestaan; eigen shell en kluis offline bruikbaar; oude worker-risico apart beoordelen |
| VL11 | Touch, focus, schermlezer waar relevant, zoom en 320px; donkere/lichte thema's | Alle kernhandelingen bereikbaar; contrast volgens T2 |

VL01–03/07–11 naar toepasselijke platformroute; VL04–06 met echte twee-apparaat testremote en beide personen. Fysieke cacheproef uitsluitend op testorigin met synthetische tweede cache: nooit testen door productiecache te laten verdwijnen. Legacy W44/W45 blijven 3 bekende afwijkingen in #909; niet verbergen en afzonderlijk beoordelen. Geen regressie op bestaande ondersteunde Core-mode.

## Volgorde en beslispoorten

- Eerst testomgeving autoriseren en kandidaatbewijzen controleren; Template TP01–07 uitvoeren.
- Fase 3 formeel oordeel (exacte head en afwijkingen), daarna Vaste Lasten VL01–11 en formeel fase-4-oordeel. Eerdere technische toestemming voor voorbereiding is geen fysieke acceptatie.
- Voorafgaande prestatiebeoordeling: Template #37 resterende kleine tijdsignalen/overzicht en +2 lokale requests; Vaste Lasten #909 +1ms filter bij 100 en +2 lokale requests. Artifact met URL-paden bij Template beschikbaar; bij Vaste Lasten nog ontbrekend. Verklaring, waar nodig gerichte herhaling, en expliciet besluit conform T2/T3 en prestatiecriterium. Geen stilzwijgende acceptatie.
- Pas na pilotpoort, formele acceptatie en afgesproken prestatiebesluiten: pilotafhankelijke Core-adoptie per app, resterende sync-/privacy-/grafiek-/compatibiliteitsroutes, definitieve CI en prestatiemeting. WP6.10 historieontwerp vereist afzonderlijk akkoord, geen schemawijziging vooraf. Fase 9 matrices actualiseren op finale heads. T6/deployment en merge apart autoriseren.
- Geen release, merge, repository-instellingen of echte data veranderd. Technische telling blijft 95/127 (77,75%), formeel 35%. Fysieke uitvoering vereist opdrachtgever en veilige testomgeving; alle bovenstaande gevallen staan open.
