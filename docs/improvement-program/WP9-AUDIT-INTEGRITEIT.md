# WP9.1/9.2/9.4 – onafhankelijke integriteits- en CI-audit

Peildatum 3 december 2026. Broncontrole op exacte kandidaten; geen volledige fase-9-acceptatie of wijzigingen in gedeelde runtime, productiegegevens, settings, tags of branches.

## Gedeelde distributie – directe Git-blobvergelijking

Per app volledige niet-afgekorte Git-tree gelezen en alle 21 allowlistpaden uit de officiële Core-manifesten vergeleken met de exacte gepinde releasecommit, inclusief manifestblob. Geen vergelijking enkel op bestandsnaam of versie.

| Repo | Kandidaat HEAD | Core | Gelijke blobs | Manifest identiek | Extra js/core-bestanden |
|---|---|---|---|---|---|
| PWA-Template | 0dd78d9784ff2bf9de9ba972c8e75b12f9389196 | 1.6.0 | 21/21 | ja | geen |
| vaste-lasten | 55b8d570944913f6f995f0b6080d081e15aeff8b | 1.6.0 | 21/21 | ja | geen |
| Energieverbruik | 918fe5175899bc9f9acc937c352683da2a2a2af8 | 1.4.0 | 21/21 | ja | geen |
| Games-Backlog | 9faaa20b58cb831c24b5c406210194f776bf2947 | 1.4.0 | 21/21 | ja | geen |
| MW4-CAMO | 5d3840357cb5f4596d367cecb40da9ee59e77ad9 | 1.4.0 | 21/21 | ja | geen |
| Cryptotracker | 5f306fa3db1f5ae850bf6f120a76b241b872b37e | 1.5.0 | 21/21 | ja | js/core/legacy-adapter.js, js/core/runtime.js (app-eigen) |

126/126 blobs en 6/6 manifesten identiek. Officiële releasecommits: 1.4.0 208062143441b96c2587dfef311ea0843618b87c (manifestblob d2f0b08918eb9e42a209712c6e0f424625389496), 1.5.0 25706c975e82766f9e91d6627a750aca8a125cde (114327bcb2127f3cf52a82d74976e201d0f14ab2), 1.6.0 3cddf39ff1e145e9b6134449ab55f199d6a1c259 (4962f91a5a233b4c4a1bb3aa5c35b5758aae43d2). Git-blobidentiteit bewijst dezelfde bronbytes op GitHub; dit is geen nieuwe ZIP-download/checksumverificatie of runtime cross-versiontest. Crypto's twee app-eigen bestanden niet in allowlist; afzonderlijke legacy-adapter/runtimegrens in WP8.6. Geen ongecontroleerde afwijking in vendored bestanden. Na pilot en definitieve releaseheads opnieuw toetsen.

## Serviceworker-lees-/schrijfgrenzen

| Repo | Activering | Lezen | Schrijven/update | Vervolg |
|---|---|---|---|---|
| Template, Energie, Games, MW4 | shell:scope-prefix | cacheName eigen cache; ignoreSearch true | same-origin GET; dynamisch schrijven alleen eigen pad; gebruiker kiest SKIP_WAITING | Expliciete scopeguard vóór navigatie/cachelookup, version.json-route en query-/foutresponsgedrag toetsen bij finale T4. Geen bewijs van verwijdering van andere appcaches. |
| Vaste Lasten | alleen oude herkenbare eigen releases | eigen cache | scopeguard, vaste externe statische origins, API/version bypass; alleen geldige shell bij eigen indexroute; cachefout behoudt netwerkantwoord; skipWaiting | CI #908 groen, native update/fysiek en oude worker nog open. Gepubliceerde main niet gecorrigeerd. |
| Cryptotracker | crypto-portfolio-prefix | eigen cache | eigen scope, shellallowlist, network-first, foutieve HTML/JS-fallback, geen API-cache; skipWaiting | Bestaand updategedrag behouden, oude client/cache T4 en fysieke proef open. |

Serviceworker-scope is geen volledige securitygrens binnen dezelfde origin; de encryptie- en namespacecontracten blijven apart nodig. De vier gedeelde shellworkers hebben correcte cache-eigendomsscheiding, maar de vroege guard beperkt nu alleen origin en method, niet pad. Geen aanval of gebruikersschade vastgesteld; negatieve sibling-scope/query/updateproeven eerst, eventuele aanpassing gebundeld bij definitieve pin in plaats van vier nieuwe workflows op tussencommits. Bij Vaste Lasten wordt de bewezen correctie niet uitgesteld in code, maar publicatie blijft afzonderlijk besluit.

## Reproduceerbaarheid en minimale CI-rechten

Gecontroleerd: alle 10 aanwezige workflowbestanden op bovenstaande appheads en Core 1.6.0, alle externe uses:-referenties volledige 40-tekens commit-SHA. Geen pull_request_target in onderzochte workflows. Release/Pages-rechten afzonderlijk op Core; geen verandering.

| Repo | Testworkflow expliciet contents: read | Testdependencies | Restpunt |
|---|---|---|---|
| Core | nee | playwright-core@1.56.1, tijdelijk zonder lock | Expliciet read en persist-credentials:false bij gewone testcheckout; release/deploy niet automatisch wijzigen. |
| Template | nee | playwright-core@1.56.1, tijdelijk zonder lock | Expliciet read en persist-credentials:false; mainbescherming afzonderlijk besluit. |
| Vaste Lasten | ja | Python playwright==1.63.0; geen volledige transitive lock | Verifieer exacte transitive versies/runner, SRI van XLSX reeds door security.test bewezen; W47 blijft. |
| Energieverbruik | ja | npm install, geen package-lock in tree | Lock genereren met npm, npm ci, digest browserimage en npm audit op echte lock; niet handmatig verzinnen. |
| Games Backlog | ja | npm install, geen package-lock in tree | Idem. |
| MW4-CAMO | ja | npm install, geen package-lock in tree | Idem. |
| Cryptotracker | ja | tests/package-lock.json, npm ci | Bestaande lock en volledige regressie; kwetsbaarheidsaudit op exacte lock nog open. |

Browserimages in Energie/Games/MW4 via versietag 1.56.1-noble, niet digest. Playwright uitsluitend testdependency. Voor reproduceerbaarheid de image-digest en dependencylock uit een echte registry/runner verkrijgen; geen claim van compromis of CVE-vrijheid. Geen onnodige wijzigingen aan productafhankelijkheden. Volledige advisories, log-redactie, update- en herstelscenario's nog open. Voorstel: één gebundelde CI-hardening per betrokken repo bij eerstvolgende definitieve kandidaat, uitsluitend bewezen lockfiles en least privilege; geen instellingenwijzigingen zonder apart akkoord. WP9.2 en WP9.4 blijven open, bewijs als deelresultaat, geen extra telling.

## Herstelvoorbereiding

Generieke Core-tests omvatten deletion-contract, payload-validation/interface, multi-vault, sync- en vault-contract; Vaste Lasten heeft backup-restore, multi-vault-adapter en deletion-acceptance; Energieverbruik fixed-id-deletion-contract en vault/sync; Games deletion-revival, vault/sync; MW4 vault/sync/deletions; Crypto core-restore, core-deletion-revival, core-security, payload-guard, sync-mutation-status. Dit is alleen broninventarisatie, geen claim dat alle herstelgevallen op finale pins slagen. WP9.3 matrix nog uitvoeren na pilot; synthetische verkeerde scope/oud backup/tombstone/afwijzing vóór opslag, geen echte SyncData-toegang.

Geen merge/publicatie. Technische telling blijft 95/127 (77,75%), formeel 35%. Cryptotracker #1214 tijdens deze audit nog actief; geen prestatieacceptatie.
