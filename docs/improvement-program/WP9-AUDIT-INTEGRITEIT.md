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

## WP9.2 – finale audit, afhankelijkheden en eerste CI-hardening (3 december 2026)

Exacte actuele heads vóór wijziging: Template ac46e619d87845d681e6eaca88ebe350c2c02f7d, Vaste Lasten 70d8a770f5e8f33385446b4f462088aa26934bc5, Energie cf6a8e38e08f305f09c9617e0c79596a192a030d, Games b8faa45fcec9539ea97d402a524fae7bc8c067c6, MW4 d536315a347a6953c72bb1cc39a47b251b732741, Crypto d4142db0f2a2bea9f12fb10b2bac6e5000edde99; Core officieel 3cddf39ff1e145e9b6134449ab55f199d6a1c259. Alle zes PR's open, geen merge. Volledige Git-tree-inventaris niet afgekapt, tien workflows (3 Core, 7 app); CSP/index, workers, gewone testworkflows, Core release/Pages en Crypto pinworkflow rechtstreeks gelezen.

### CSP, worker, minimale rechten en logcontrole

- Zes CSP's: scripts self-only, behalve Vaste Lasten expliciete cdnjs-uitzondering; geen script-src unsafe-inline. Vaste Lasten en Crypto hebben nog style-src unsafe-inline; Vaste Lasten W47 blijft een afzonderlijke open restgrens (Google Fonts, CDN, stijl). Geen claim volledige CSP/XSS-bescherming of header frame-ancestors; CSP is een meta-policy.
- Alle zes workers eigen cache en scopegrens; echte browserupgradeproeven eerdere kandidaatheads 6/6. Vaste Lasten laat expliciete externe statische origins toe; GitHub API/version.json bypass. Core-encryptie, kluisnamespace en domeincontrole afzonderlijk; scope is geen algemene same-origin securitybarrière. Geen runtime-aanpassing in deze stap.
- Alle zes gewone app-testworkflows contents:read en primaire plus baseline-checkout persist-credentials:false. Alle aangetroffen action-referenties in de tien workflows volledige SHA. Crypto aparte pwa-core-validation.yml nog checkout zonder expliciet persist-credentials:false; Core test.yml nog zonder expliciete contents:read en zonder persist-credentials:false. Core release contents:write en Pages afzonderlijke rechten niet aanpassen in deze audit. Core #2/#6 en Crypto W52 blijven afzonderlijke fysieke/legacy/functionaliteitsvragen.
- Patrooncontrole rechtstreeks op 12 CI-joblogs: 22.189 regels, nul treffers voor GitHub-tokenprefixen, private-key PEM-headers of lange ongeredigeerde Authorization Bearer-waarden. Job-ID's 143696206272, 144489310159, 144530840006, 144530840049, 144507643451, 144507646559, 144548489655, 144548489937, 144548855407, 144548856284, 144549252907, 144549260238. Gemaskeerde tokens aanwezig. Alleen gerichte patroonscan; geen bewijs dat alle mogelijke geheimen, gegevens in artifacts/browsertraces of legacy plaintext op echte apparaten afwezig zijn.
- Vaste Lasten tests/security.test.mjs bevat token AES-GCM/IndexedDB, wissen na ontkoppeling, CSP en SRI; Crypto beveiliging/core-security/CSV-export-security bevat wachtwoord-, back-up-, afwijzing-, formule- en gegevensintegriteitsproeven. Eerder bewezen CI-scope behouden.

### Onafhankelijke afhankelijkhedenaudit

Lokale Node v22.16.0/npm 10.9.2 kan registry.npmjs.org niet resolven (EAI_AGAIN); daarom één tijdelijke read-only workflow op registerbranch, commit 9ccc85379b3e9d7158f5d4071fa90f1ee7c7661e, [run #1](https://github.com/Gertjun/PWA-Core/actions/runs/47197111424), job 144578171318. Alle zeven repos publiek bevestigd; uitsluitend openbare exacte package-manifesten, vooraf bekende Git-blobsha's gecontroleerd. npm install --package-lock-only --ignore-scripts voor drie ontbrekende lockfiles en apart Core/Template playwright-core@1.56.1; Crypto bestaande lock ongewijzigd. Vijf npm audit --json uitkomsten direct in logs: elk exit 0 en 0 info/low/moderate/high/critical. Geen universele CVE-vrijclaim. Python dry-run Playwright 1.63.0, greenlet 3.5.6, pyee 13.0.1, typing_extensions 4.16.0; OSV querybatch 4/4 zonder gemelde advisories; dit is actuele resolutie, niet reconstructie van iedere eerdere runner of volledige wheel-hashlock.

Playwright-container mcr.microsoft.com/playwright:v1.56.1-noble manifestdigest sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a rechtstreeks via docker buildx imagetools inspect. Geen volledige container-OS/CVE-scan; tag-resolutie is geen garantie over eerdere runs.

[Artifact 15770429735](https://github.com/Gertjun/PWA-Core/actions/runs/47197111424/artifacts/15770429735), ZIP 350725 bytes, SHA-256 365140cc8fc64395ea1a84b3162393bc875c14a108688688d0c17a70c3ef24af lokaal exact gelijk aan GitHub; expiry 10 december 2026. De vijf audit-JSON's, exacte locks, Pythonresolutie, OSV-resultaat, containerinfo en SheetJS-bronbytes zitten in het artifact. Tijdelijke workflow uit actuele registertree verwijderd in deze documentatiebundel; historische bron/run blijft bewaard. Geen automatisch publicatie- of schrijfrecht. De npm-loop had een shell-errexit-afbakening bij een eventuele subshell-fout; alle vijf feitelijke audit-JSON/exitcodes afzonderlijk gecontroleerd, niet louter jobstatus gebruikt.

### Vaste Lasten – SheetJS risico en vervangend bewijs

Exacte kandidaat js/app.js 3250–3318 laadt 0.18.5 op cdnjs met vaste SHA-384, anonymous CORS/no-referrer; uitsluitend export via utils/book_new, sheet-opbouw en X.write, geen X.read in app.js, JSON-restore via FileReader.readAsText. Geen vastgestelde exploit of gebruikersschade. CVE-2023-30533 betreft parser/prototype pollution; export-only expliciet buiten dat aanvalspad volgens [advisory](https://github.com/advisories/GHSA-4r6h-8v6p-xvw6). CVE-2024-22363 betreft ReDoS in versies <0.20.2; geen complete niet-bereikbaarheidsclaim: [advisory](https://github.com/advisories/GHSA-5pgg-2g8v-p4x9). SRI waarborgt bytes, geen afwezigheid van kwetsbaarheid. Advies vervang via officiële SheetJS 0.20.3, bij voorkeur lokaal vendoren met licentie en herkomst, zonder verruiming van CSP. [Officiële bron](https://docs.sheetjs.com/docs/getting-started/installation/standalone/). Geen stilzwijgende risicoacceptatie.

CI #1 downloadde officiële 0.20.3 bytes van https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js. 951904 bytes, SHA256 cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41; SRI sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT. CI stap syntaxis en hash groen maar synthetische exportcheck faalde op "not XLSX": eigen test gebruikte bytes.subarray(0,2).toString() en veronderstelde Buffer terwijl library Uint8Array retourneert. Lokaal artifact uitgepakt, SHA256 geverifieerd, x.version 0.20.3, export 15861 bytes, Buffer.from(bytes).subarray(0,4) = 504b0304, eigen synthetische werkblad Test na herlezing B1=267. Dit is lokale beperkte smoketest op exact CI-artefact; geen volledige VL-browser-/export-/CSP-proef of releasewijziging. Run #1 blijft failure, niet als volledig groen registreren. Volgende stap: veilige distributie van geverifieerde bytes (lokale vendoring inclusief licentie; als niet haalbaar expliciete beoordeling van vervanging van bestaande CDN-origin met SRI), app-exportproeven en CI. Geen bron- of cachewijziging aan Vaste Lasten in deze stap.

### Eerste gebundelde CI-hardening per app

Werkelijk door npm gegenereerde locks uit het op SHA256 geverifieerde CI-artefact; lokale git hash-object exact gelijk aan nieuw GitHub-blob. Drie atomische kandidaatcommits met uitsluitend lockfile en bestaande testworkflow: npm ci i.p.v. npm install, browserimage op bovengenoemde manifestdigest, bestaande testpoorten behouden. Geen appcode, Core-pin, schema, appversie of gegevenscontract gewijzigd.

| App | Nieuwe head / tree | Lockblob | Automatische CI |
|---|---|---|---|
| Energie #24 | a61d64ab276d75b4fe3bf087cd2a764d00a6fef5 / 24fd3bb184b5fdfd121055f717b88ca567f19d77 | 65499d4743c930a22c3fac2aaed99e44dee49b51 | [#110](https://github.com/Gertjun/Energieverbruik/actions/runs/47197674256) queued |
| Games #18 | a453062369747427a35d9606bda2bd194e5870e1 / 7a03f0f17fc40cea8c3416418e7241a04217483e | bc85207dadc59b63171a7dbe47d691ce5ee2d6f6 | [#67](https://github.com/Gertjun/Games-Backlog/actions/runs/47197665725) in_progress |
| MW4 #30 | 321a53da1f74834a69e50612a9b8656724f4ebf1 / 3a0f2664e402b830db1b92c482473b39601816a6 | 20eb2a828710c603acda3af3123ff4b8668a23ee | [#133](https://github.com/Gertjun/MW4-CAMO/actions/runs/47197660650) in_progress |

Lock SHA256 respectievelijk 0fc61511032766eac1f24a869d599510955354ce24b8346c4cc0ee712cc1abb1 / 4ce0b31ad8b0b8c826797418d0db92fc89d2f354c5b1cdd649a5a48200580407 / 7e4ff0d09bab4826eff4300a928dbcb5cf664db3f8f3df4001109736ae73d060. Commitbestanden en heads na update rechtstreeks gecontroleerd; oude CI blijft gekoppeld aan oude SHA, nieuwe exacte CI open. Geen handmatige appworkflow gestart.

WP9.2 open: VL SheetJS correctie en echte test, Core en Crypto CI-minimalisering, afbakening transitive reproducibility en restpunten; WP9.3/4/5/6/8/9/10 blijven open. Geen nieuwe afgeronde werkpakketten tellen: 118/127, 93,06% gewogen technisch, 8 open (waarvan WP9.6 fysiek na publicatie), 1 WP6.10 uitgesteld, 35% formeel. Geen echte data, SyncData, MES, merge/publicatie of repository-instellingen gewijzigd.
