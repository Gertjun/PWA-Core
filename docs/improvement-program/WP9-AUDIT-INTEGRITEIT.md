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

## Actualisatie serviceworker- en workflowgrenzen

Zes actuele sw.js-bronnen rechtstreeks gelezen. Energieverbruik, Games en MW4 hebben de vroege pathname-scopeguard reeds; Crypto gebruikt registration.scope plus shellallowlist, Vaste Lasten eigen cache en scopeguard, version.json/GitHub bypass. Template ontbeerde de vroege scopeguard. Gecorrigeerd op 05067aa9737244ff5abf3a49e2b5bce2ecdf3f7a / tree ced9252969c691baa9c85c1a02fd0249acf73f7d: exact sw.js, tests/service-worker-scope.test.js, README, CHANGELOG en ontwikkelstandaard gewijzigd. Beide lokale Node 22.16.0 handlerproeven PASS, bronbytes gecontroleerd tegen Git-blobs d5c3db7c6a59789766720439b474b9abef7e5d69 en 531ae961825fb981a0466b015d3494c75bd7295a. Synthetische CacheStorage, geen echte browser-update of cross-versionbewijs. Eigen cache en updateprotocol ongewijzigd. [CI #39](https://github.com/Gertjun/PWA-Template/actions/runs/47168420026) in_progress/open.

Actuele testworkflows: alle zes apprepo's expliciet contents:read; alle onderzochte action-referenties volledige SHA. Template/Games/MW4 checkout persist-credentials:false; Energie/Vaste Lasten/Crypto nog niet bij iedere primaire checkout, wel vaste prestatiebaseline. Core testworkflow nog geen expliciete permissions en primaire persist-credentials:false. Energie/Games/MW4 geen package-lock, npm install en Playwright-container versietag; Crypto tests/package-lock.json/npm ci; Template/Core tijdelijke Playwright exact versie zonder volledige lock; Vaste Lasten Python playwright exact versie zonder volledige transitive lock. Geen package-registry-audit of echte containerdigest geverifieerd; geen claim CVE-vrij of volledige reproducibility. Bundel resterende CI-hardening pas met noodzakelijke finale kandidaatwijzigingen; geen verzonnen lockfile of digest, geen onnodige rerun enkel om docstatus te wijzigen. WP9.2 nog open. Geen echte data, fysieke PASS, merge of publicatie.

## T0/T4 deelbewijs – configuratie en schema na D1/D2

Rechtstreeks bronvergelijking tussen de vastgelegde oorspronkelijke main en de huidige kandidaat op alle zes apps. Geen echte data.

| App | Basis→kandidaat | Schema basis→kandidaat | Opslagidentiteit |
|---|---|---|---|
| Template | 1.6.0→1.6.1, worker gelijk kandidaat | 1→1 | mijn-app / workspaces/mijn-app/pwa-core-v1/vault.json onveranderd |
| Vaste Lasten | kandidaat version.json 3.10.2, cache vaste-lasten-3.10.2-core-v1.6.0 | 2→4 (eerder uitgewerkte domeinwijzigingen) | default- en benoemde workspaceprefixen, samen/eigen-p1/eigen-p2 paden bronidentiek |
| Energie | 1.46.0→1.47.0, worker gelijk kandidaat | 5→5 | energieverbruik / energieverbruik/vault.json onveranderd |
| Games | 1.35.0→1.36.0, worker gelijk kandidaat | 9→9 | games-backlog / games-backlog/vault.json onveranderd |
| MW4 | 1.35.0→1.36.0, worker gelijk kandidaat | 4→4 | mw4-camo / mw4-camo/vault.json onveranderd |
| Crypto | 5.7.0→5.8.0, cache crypto-portfolio-5.8.0-core1.6.0 | Core sync 1→1 | cpt / crypto-portfolio.pwa-core-v1.json onveranderd |

Bij vijf gewone configs defaultBranch main en kdfIterations 600000 ongewijzigd. Vaste Lasten eigen adapter: exacte default- en workspace-identiteit ongewijzigd; schema 2→4 niet verbergen als generieke pinupdate. #909 job 144263884579 Node 48 schema2-client kan versleutelde kluis na startmaand niet overschrijven; 106 upgrade beperkt tot domein en merge met schema2; 130 maandafsluiting bewaart offline versies en verhoogt alleen betrokken domein; 6 oudere onversleutelde backup bewaart afsluitingen/versiegrens. Dit is gericht oud-clientbewijs, nog geen volledige schema2↔4 cross-version runtime-/cachematrix. Geen nieuwe schemawijziging in deze stap.

Template #39 groen, job 144474816611, 17/17, twee nieuwe scopechecks, demo, 40 samples, pin/precache. Alle zes huidige appworkflows groen. Geen algemene security- of T4-PASS: fysieke update, volledige cross-versionmatrix, exacte releaseartifact en resterende CI-dependency/logcontrole open. Geen nieuwe lokale tests, codewijzigingen, merges, publicaties of instellingenwijzigingen.

## WP9.1/9.7 afgesloten; actuele eindpoorten

Zie [TECHNISCHE-EINDVALIDATIE.md](TECHNISCHE-EINDVALIDATIE.md). Template nieuwe test/doc/workflow-head ac46e619d87845d681e6eaca88ebe350c2c02f7d, runtime identiek aan #39; [CI #40](https://github.com/Gertjun/PWA-Template/actions/runs/47172478729) in_progress/open. D1/D2 blijven gelden, geen nieuwe materiële runtimewijziging. 113/127 technisch, 89,66%, 13 actief open, 1 uitgesteld, 35% formeel. W44/W45 afzonderlijk open; Crypto 44 profielskips 44/44 tegenovergestelde profiel PASS. Geen merge of publicatie.
