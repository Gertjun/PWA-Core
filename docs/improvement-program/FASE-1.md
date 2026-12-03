# PWA Improvement Program · Fase 1

Fase 0 is op 2 december 2026 geaccepteerd op commit `8a976bc492ba54e4d3dc6f15b25905e35d8711b1` van [PWA-Core PR #71](https://github.com/Gertjun/PWA-Core/pull/71). Fase 1 loopt via `feature/pwa-improvement-phase-1` vanaf de gepubliceerde v1.5.0-bron `25706c975e82766f9e91d6627a750aca8a125cde`. De kandidaatversie is v1.6.0.

## Resultaten per werkpakket

| Pakket | Resultaat en bewijs |
|---|---|
| WP1.1 | Optionele dialoog vanuit de synchronisatieknop. Handmatig synchroniseren is een eigen actie. De bestaande knopbediening blijft actief zonder opt-in. De browsertest controleert beide paden en focusherstel met Esc. |
| WP1.2 | Laatst bevestigd komt uitsluitend uit `lastSyncAt`. Een mislukking, lopende poging of onbekende waarde krijgt een afzonderlijke status. Wijziging van verbindingsdoel verliest de oude bevestiging. |
| WP1.3 | Een app kan via `getMutationTimestamp` de laatste bekende domeinmutatie opgeven. Een ongeldige, ontbrekende of onbepaalbare waarde is onbekend. |
| WP1.4 | Dirty, wachtende opslag en opslagfout krijgen afzonderlijke betekenis. Als een nieuwere wijziging de bevestigde upload voorbijloopt, blijft dirty behouden. |
| WP1.5 | De app bepaalt welke wijzigingen gedeeld zijn. `ctx.update` hoort bij de versleutelde payload. `ctx.setDeviceSettings` blijft lokaal en veroorzaakt zelf geen netwerkactie. De browserfixture controleert deze grens. |
| WP1.6 | Upload vereist exact de gereconcilieerde en duurzaam opgeslagen revisie. Bij een afwijking wordt de sync opnieuw gepland binnen het bestaande retrybudget. De GET-regressie legt een lokale wijziging tussen lezen en upload. |
| WP1.7 | App-merge en verwijderledger blijven leidend. Het restore-onderzoek voegde regressie toe op een ingehaalde uploadbevestiging. Bestaande tests dekken merge, SHA-conflict, verwijderledger en onafhankelijke kluizen. |
| WP1.8 | UI geeft status voor offline, synchroniseren, wachten, opslagfout, mislukking en update vereist. De bevestigde tijd blijft beschikbaar bij een mislukking. De fouttekst is beperkt tot Core-meldingen, zonder ruwe serverdetails. |
| WP1.9 | EA-06 blijft de validatie- en recoverygrens. Bestaande tests voor import, ongeldige payloads en versleuteld herstel blijven van toepassing. De nieuwe race-regressie bewaart het herstelvoornemen wanneer een eerdere PUT bevestigt. |
| WP1.10 | Browserfixture controleert offline-indicatie, terugkeer online, mislukte verbinding en opnieuw synchroniseren. De bestaande Core-fixture heeft geen service worker. Geïnstalleerd offline starten en cache-updates worden in de apps getoetst. |
| WP1.11 | Het opt-in contract is additief. De publieke sync-uitkomsten en bestaande envelope, app-schema, passkey-context, opslagprefix en synchronisatiepaden blijven beschikbaar. De compatibiliteitsbewijzen zijn legacy-/validatorcontracttests op synthetische data. Nieuwe appversies met eigen shell gebruiken hun eigen aansluiting. |
| WP1.12 | Bestaande workflow test syntax, 21 distributiechecksums, Node-contracten en de uitgebreide Chrome-fixture. De exacte PR-HEAD en run staan bij de PR. Kandidatenmanifest is `unreleased`. |

## Voortgang en acceptatie

WP1.12 en fase 1 zijn technisch gereed zodra de checks op de actuele PR-HEAD slagen. De goedgekeurde weging van fase 1 is 16%. Met de geaccepteerde 8% uit fase 0 komt het programma daarmee op 24% technisch en 8% formeel. Na formele acceptatie is 24% ook formeel geaccepteerd.

- T0 en T1 controleren de contracten, beperkte diff, synthetische gegevens en de grens tussen bestaande en optionele bediening.
- T2 is de bestaande Chrome-fixture, uitgebreid met de dialoog, handmatige actie, mislukking, retry, offline/online, oude knopbediening en lokale voorkeuren.
- T3 gebruikt één bestaande Core-workflow. Het bewijs wordt aan de volledige HEAD gekoppeld.
- T4 verifieert het kandidatenmanifest, 21 files en distributie-inhoud. De allowlist blijft identiek aan v1.5.0, zodat de afnemers dezelfde 21 Core-paden in de precache kunnen behouden. Een definitieve release-tag en app-pin worden bij distributie getoetst.
- T5 volgt op de relevante iPhone/iPad Safari/PWA- en Windows Chrome/Edge-routes. Vereist voor de gewijzigde UI in de latere pilot en voor toepasselijke fysieke releasecontroles volgens het releasebeleid. T6 hoort bij het afzonderlijke publicatiebesluit.

De eerstvolgende ontwikkelstap is fase 2 voor gedeelde ontwerpstandaarden. De pilot bewijst daarna app-specifieke verwerking van mutatietijden, geïnstalleerd offline gedrag en workspace-isolatie. Een ontwikkelfase kan worden geaccepteerd met deze praktijkpunten open. De merge, releasevoorbereiding naar een publiceerbaar manifest en publicatie hebben hun eigen besluit.
