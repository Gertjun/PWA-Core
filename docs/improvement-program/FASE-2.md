# Fase 2 · Gedeelde grafische standaard

Basis: de technisch geaccepteerde fase 1 op PR #72, commit `b42a65013025dd42b764a2f5aa93379a86d3fe10`. Deze fase voegt presentatiekeuzes toe aan dezelfde ontwikkelkandidaat v1.6.0.

| Werkpakket | Contract en bewijs |
|---|---|
| WP2.1 Tokens | `base.css` biedt afstands- en grafiektokens onder `.pwa-visual`, met bestaande kleurvariabelen en app-overrides. |
| WP2.2 Zes thema's | Optionele `data-pwa-theme` op de documentroot met `light`, `dark`, `black`, `navy`, `soft` en `contrast`. De app kiest per apparaat en vertaalt bestaande voorkeuren alleen bij adoptie. Automatisch volgt bestaande systeem- of appmodus. |
| WP2.3 Contrast | De fixture meet tekst, hulptekst, accent, semantische kleuren en knoptekst tegen hun gebruikte vlakken op minimaal 4,5:1. De essentiële rand haalt minimaal 3:1. |
| WP2.4 Semantiek | Combineer positief, negatief en waarschuwing met naam, waarde of tekststatus. Kleur kan de betekenis ondersteunen. |
| WP2.5 Kaarten | Bestaande `card()` met optionele `.pwa-visual`, leesbare kop en flexibele inhoud. |
| WP2.6 Formulieren | Gebruik bestaande `.field` met gekoppeld label. Koppel hulp en fout via `aria-describedby` en markeer fouten met `aria-invalid` waar toepasselijk. Controleer focus en 44px-bediening. |
| WP2.7 Uitleg | `contentStatus(state, text)` voor leeg, laden, offline en fout. Geef bij grafieken eenheid, periode, bron en ontbrekende waarden in leesbare tekst waar relevant. |
| WP2.8 Privacy | `chartCard.setPrivate(true)` sluit vergroting en verwijdert grafiekinhoud, inclusief toegankelijke tekst. Voor app-eigen legenda's, caches, exports of tooltips blijft de app verantwoordelijk. |
| WP2.9 Grafiek | Gedeelde hoogte, stijlen voor as, raster, primaire en semantische lijnen. Gebruik doorlopende lijnen. Onderscheid reeksen ook in legenda en toegankelijke beschrijving. Berekening, eenheden en tekenwijze blijven app-eigendom. |
| WP2.10 Vergroting | `chartCard({ title, render, privateMode })` gebruikt een native dialoog. De renderer krijgt een verse host en `{ expanded }`. Fixture controleert openen per toetsenbord, sluiten met Escape, focusterugkeer, smalle layout en bediening bij 320 CSS-px met vergrote tekst. |
| WP2.11 Toegankelijkheid | Benoem het diagram en geef waarden of equivalent in tekst als ze voor de bediening nodig zijn. Voorkom verborgen betekenis in tooltips. Test focus, label en vergrote tekst bij adoptie. |
| WP2.12 Regressie | Bestaande Chrome-workflow uitgebreid met synthetische themacontrast-, responsiviteits-, toetsenbord- en privacychecks. Manifest behoudt 21 distributiepaden. |

## Gebruik in Template en apps

Zet het attribuut pas bij expliciete adoptie en ontwerp per app hoe bestaande voorkeuren worden ingelezen. Gebruik bestaande navigatie, kaart- en formuliercomponenten. Een grafiekrenderer kan SVG, canvas of bestaande appcode gebruiken. De callback moet synchroon renderen en dient gevoelige inhoud binnen zijn host te houden, zodat de kaart die bij het aanzetten van privacy kan verwijderen. Laat nooit bedragen terugkomen via een eigen tooltip buiten de kaart. `contentStatus` gebruikt een leesbare tekst met statusrol en bij fout een alertrol. De app kan voor opeenvolgende statuswijzigingen de inhoud van een blijvend status-element bijwerken.

## Acceptatie en voortgang

WP2.1–WP2.12 wegen samen 11 procentpunten. Bij groene CI op de actuele PR-HEAD staat het programma op 35% technisch en 24% formeel. Open voor adoptie zijn echte iPhone/iPad/Windows-controles, aanraakbediening, browserzoom, contrast van app-specifieke overrides en visuele equivalentie in de vijf apps. De synthetische fixture bewijst Core-presentatie op Chrome. Fase 3 werkt deze standaard uit in PWA-Template.
