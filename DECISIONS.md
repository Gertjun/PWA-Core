# DECISIONS – PWA-Core

Oude besluiten blijven staan. Een nieuw besluit kan een eerder besluit expliciet vervangen.

### D1 – Lokale distributie, geen runtime-afhankelijkheid
- **Besluit:** iedere PWA bevat de gepinde core-bestanden lokaal op dezelfde paden. Geen runtime-import vanaf PWA-Core of CDN.
- **Reden:** offline betrouwbaarheid, reproduceerbaarheid en geen externe runtime-afhankelijkheid.

### D2 – Versie en integriteit zijn expliciet
- **Besluit:** iedere core-release gebruikt SemVer, een onveranderlijke Git-tag, een volledige commit-SHA en SHA-256-checksums voor alle allowlisted bestanden.
- **Reden:** apps moeten exact kunnen vaststellen welke code zij gebruiken en updates moeten vóór distributie verifieerbaar zijn.

### D3 – Distributie uitsluitend via afzonderlijke PR's
- **Besluit:** elke ontvangende PWA krijgt een eigen updatebranch en PR. De workflow mag nooit rechtstreeks naar app-main schrijven of automatisch mergen.
- **Reden:** iedere app moet onafhankelijk kunnen testen, beoordelen en terugrollen.

### D4 – Pilotgroep en uitzonderingen
- **Besluit:** eerste pilot: MW4-CAMO, Energieverbruik en Games Backlog. Cryptotracker en Vaste Lasten worden later afzonderlijk op architectuur beoordeeld.
- **Reden:** de eerste drie delen aantoonbaar dezelfde modulaire kernbestanden; de andere twee hebben afwijkende architecturen.

### D5 – Release pas na contract- en integratiebewijs
- **Besluit:** groene syntax-/unit-CI alleen is onvoldoende voor een stabiele release. De contracttestmatrix, manifest, service-worker-precache en pilotintegratie moeten aantoonbaar gecontroleerd zijn.
- **Reden:** core-modules werken samen met app-configuratie, app-API, service worker en offline opslag.

### D6 – Onveranderlijke release-tags via repository ruleset
- **Besluit:** vóór de eerste stabiele release wordt een actieve tag ruleset voor v* ingericht die updates en verwijderingen blokkeert. Nieuwe tagcreatie blijft toegestaan voor de gecontroleerde handmatige releaseworkflow.
- **Historische status:** de ruleset was bij het vastleggen van dit besluit nog niet ingesteld; de actuele configuratie is vastgelegd in D13.
- **Reden:** gepubliceerde SemVer-tags zijn distributie-ankers en mogen nooit achteraf worden verplaatst of verwijderd. Repository-instellingen worden pas na expliciete toestemming aangepast.

### D7 – Echte WebAuthn PRF-platformtests zijn een afzonderlijke releasepoort
- **Besluit:** Node-contracttests met mocks en echte browser-/authenticatorpraktijktests worden afzonderlijk gerapporteerd. Een groene CI-run vervangt geen test op iOS/iPadOS, Windows of andere ondersteunde platformen.
- **Reden:** PRF-capability hangt af van de browser én de gekozen authenticator; wachtwoordterugval moet ook bij ontbrekende PRF aantoonbaar blijven werken.

### D8 – App-specifieke release-pin buiten het core-manifest
- **Besluit:** iedere ontvangende app bewaart `pwa-core.lock.json` met repository, stabiele SemVer-versie, `vX.Y.Z`-tag, volledige 40-teken releasecommit-SHA en SHA-256 van de exacte bytes van `core-manifest.json`.
- **Besluit:** de lokale validator controleert lockbestand, manifest en alle lokale core-bestanden offline. De migratie-/distributie-PR verifieert daarnaast via GitHub/Git dat de onveranderlijke tag naar exact de vastgelegde commit verwijst.
- **Reden:** het core-manifest kan zijn eigen uiteindelijke commit-SHA niet bevatten zonder een zelfreferentiële commit; de afzonderlijke app-pin legt de release-identiteit reproduceerbaar vast zonder runtime-netwerkafhankelijkheid.
### D9 – WebAuthn PRF-capability is adviserend; authenticatorresultaat is beslissend
- **Besluit:** `PublicKeyCredential.getClientCapabilities()` mag de passkey-optie vroegtijdig verbergen wanneer `extension:prf` expliciet `false` is. Een ontbrekende capability of detectiefout wordt als onbekend behandeld.
- **Besluit:** een passkey wordt pas als bruikbaar opgeslagen/gebruikt nadat de concrete registratie-/assertionrespons het vereiste `prf.results.first` bevat; `prf.enabled === false` bij registratie is een harde afwijzing. Wachtwoordontgrendeling blijft altijd beschikbaar.
- **Reden:** browserondersteuning en authenticatorondersteuning zijn verschillende lagen; platformcompatibiliteit kan niet betrouwbaar uit alleen feature-detectie worden afgeleid.
### D10 – Release wordt gebouwd vanaf exact de dispatchcommit
- **Besluit:** de handmatige releaseworkflow checkt `github.sha` uit en controleert dat `HEAD` exact gelijk is aan die SHA; de ZIP en de release-tag verwijzen dus naar dezelfde commit.
- **Besluit:** officiële stabiele releases accepteren uitsluitend SemVer `X.Y.Z`; CI- en release-actions worden op vaste commit-SHA's gepind.
- **Reden:** voorkomt dat een verschoven `main` tijdens een lopende workflow een ander archief oplevert dan de commit waarnaar de releasetag verwijst; voorkomt bewegende action-versies.
### D11 – Valideer de vaste PRF-uitvoerlengte
- **Besluit:** WebAuthn PRF-uitvoer wordt uitsluitend geaccepteerd als de buffer exact 32 bytes lang is; controle vindt plaats vóór HKDF, opslag of ontgrendeling.
- **Reden:** de WebAuthn PRF-specificatie definieert PRF-uitvoer als exact 32 bytes. Onverwachte buffers worden veilig geweigerd in plaats van stilzwijgend als sleutelbron te worden gebruikt.
### D12 – Scheid core-release en pilot-adoptie
- **Besluit:** de eerste stabiele PWA-Core-release is een onveranderlijk, lokaal distribueerbaar artefact en mag pas worden gepubliceerd nadat de core-contracttests, manifest-/checksumvalidatie, releaseworkflow en echte WebAuthn-platformacceptatie zijn afgerond. De drie pilot-apps worden niet vóór deze release aangepast.
- **Besluit:** de integratieacceptatie van MW4-CAMO, Energieverbruik en Games Backlog vindt ná publicatie plaats, elk via een afzonderlijke feature branch en PR. Een pilot-PR moet de concrete app-contracten, lokale bestanden, lock-pin, tag-naar-commitrelatie, service-worker-precache, CI en relevante offline-/runtimewerking aantonen. Een app-PR die faalt wordt niet gemerged; de stabiele core-release blijft onveranderd.
- **Vervangt voor de releasevolgorde de formulering in D5 dat pilotintegratie vóór publicatie van de core-release vereist is.** D5 blijft gelden voor contract- en regressiebewijs; app-integratie is een gate voor adoptie door die app, niet voor het aanmaken van het ongebruikte release-artefact.
- **Reden:** de afgesproken fasering vereist eerst een onveranderlijke core-release en daarna afzonderlijke, controleerbare pilotmigraties. De release zelf wijzigt geen productie-app.

### D13 – Actieve GitHub-rulesets en mergebevoegdheid
- **Feitelijke status:** de branch-ruleset `Protect main branch` is actief op `refs/heads/main`. Pull requests en de vereiste statuscheck `test` zijn verplicht; branches moeten up-to-date zijn. Vereiste approvals: 0, passend bij één ontwikkelaar/reviewer. Verwijderen en non-fast-forward zijn geblokkeerd; bypasslijst is leeg.
- **Feitelijke status:** de tag-ruleset `Protect published PWA-Core versions` is actief op `v*` en blokkeert updates en verwijderingen. De bypasslijst is leeg.
- **Werkafspraak:** PR's worden voorbereid en gecontroleerd, maar iedere merge vereist vooraf expliciet akkoord van de gebruiker.
- **Reden:** documenteer de werkelijk toegepaste repositorybeveiliging en leg de expliciete mergebevoegdheid eenduidig vast.


### D14 – Scheid tagbescherming en GitHub Release-immutability
- **Feitelijke status:** de actieve repository-ruleset `Protect published PWA-Core versions` target `refs/tags/v*` en blokkeert tag-updates en -verwijderingen. De GitHub Release API rapporteert voor v1.0.0 `immutable: false`.
- **Besluit voor toekomstig publicatieproces:** behandel immutable GitHub Releases als aanvullende bescherming naast de bestaande tag-ruleset. Controleer eerst de repository-instelling en verifieer vóór de volgende stabiele publicatie dat de instelling actief is en de workflow daardoor een immutable release oplevert.
- **Bestaande release:** v1.0.0, de tag en beide assets blijven ongewijzigd zolang de gevolgen en ondersteunde herstel-/conversiemogelijkheden voor een bestaande release niet aantoonbaar zijn vastgesteld.
- **Reden:** tagbescherming beveiligt de Git-ref, maar bewijst niet dat de release-assets onveranderlijk zijn. Beide beveiligingslagen moeten afzonderlijk worden gecontroleerd.


### D15 – Cryptotracker-opslagcontract en exclusieve schrijfsessie
- **Besluit:** PWA-Core gebruikt voor iedere app-opslagprefix één exclusieve Web Lock die gedurende de volledige ontgrendelde sessie wordt vastgehouden. Een tabblad moet deze lock verkrijgen vóórdat het een kluis ontgrendelt, aanmaakt of importeert. Andere tabbladen blijven vergrendeld zolang de lock bezet is.
- **Besluit:** ontbreekt `navigator.locks` of kan de lock niet worden verkregen, dan blijft de sessie vergrendeld en worden geen schrijfoperaties toegestaan. Geen localStorage-lease, BroadcastChannel of storage-event geldt als mutex; geen geforceerde lock-overname.
- **Besluit:** vergrendelen schermt de gevoelige UI direct af en wacht daarna op bevestigde lokale opslag. De sleutel wordt uitsluitend gewist nadat de flush is geslaagd. Bij een opslagfout blijft de UI afgeschermd, wordt de fout expliciet getoond en kan de gebruiker een gecontroleerde retry uitvoeren; geen onbeperkte automatische retry.
- **Besluit:** `ctx.update()` resolve't pas na succesvolle lokale persist en reject't bij mutator-, encryptie- of opslagfouten. Flush bevestigt een concreet revisienummer; een hogere volledig opgeslagen snapshot mag eerdere mislukte revisies inhalen.
- **Besluit:** app-data en portfolio-afleidbare cache (`prices`, `chartCache`) blijven versleuteld. Alleen gescheiden algemene `fng`- en `fx`-cache zijn kandidaat voor plaintext. Device-settings blijven versleuteld en worden niet gesynchroniseerd.
- **Besluit:** legacy-opslag (`cpt.*`), inclusief `cpt.vault` en `cpt.lock`, wordt tijdens deze migratie niet verwijderd of overschreven. Opruiming vereist eerst geverifieerde import/herstel en afzonderlijk expliciet akkoord.
- **Toestemming:** gebruiker heeft op 12 november 2026 de architectuurrichting goedgekeurd na merge van PR #38. Implementatie op een eigen featurebranch is toegestaan. PR-merge, nieuwe stabiele Core-release, Cryptotracker-releasepin en legacy-opruiming blijven afzonderlijke gates waarvoor opnieuw expliciet akkoord nodig is.
- **Reden:** voorkomen van lost updates tussen tabs, foutieve opslagbevestiging en onbedoelde blootstelling van portfolio-informatie of legacygegevens.


### D16 – Niet-meewerkende of oudere tabbladen tijdens Core-uitrol
- **Besluit:** Web Locks coördineert uitsluitend tabbladen die het nieuwe Core-lockprotocol uitvoeren. Vóór ingebruikname van deze Core-fix moeten alle reeds geopende oudere app-tabbladen worden gesloten of ververst.
- **Besluit:** als een ontgrendelde sessie toch een externe wijziging van de vault, device-settings of een volledige localStorage-clear ontvangt, wordt de UI afgeschermd. De Core voert geen automatische reload, merge of overwrite uit; de actuele lokale geheugenstand en, indien aanwezig, de externe versleutelde opslagwaarde worden als herstelkopieën aangeboden. De sessielock blijft vastgehouden tot de gebruiker de herstelkopieën heeft aangevraagd.
- **Reden:** oudere versies nemen niet deel aan Web Locks en kunnen daarom niet door de nieuwe mutex worden tegengehouden. Stilzwijgend herladen of terugschrijven kan anders één van beide gegevensstanden verliezen.


### D17 – Meerdere onafhankelijke kluizen per app-runtime
- **Besluit:** PWA-Core ondersteunt meerdere onafhankelijke vault-instanties binnen één app-runtime via een factory-API. Iedere instantie heeft een unieke, vaste storage-prefix en eigen datasleutel, envelope, revisies/schrijfwachtrij, device-ID, device-settings, syncstatus en lifecycle.
- **Besluit:** sync, Web Lock-sessie en WebAuthn PRF/HKDF-configuratie worden eveneens per vault-instantie geïsoleerd. Een operatie, fout, reset of lock op één prefix mag geen andere prefix beïnvloeden.
- **Backwards compatibility:** de bestaande module-exports blijven als facade beschikbaar voor één standaardinstantie op basis van `APP.storagePrefix` en `APP.kdfIterations`. De nieuwe factory-API is aanvullend.
- **Veiligheidsgrens:** meerdere vaults vormen geen cross-vault transactie. Gedeelde en persoonlijke writes kunnen afzonderlijk slagen of falen; de app moet gedeeltelijke bevestiging expliciet behandelen.
- **Migratiegrens:** bestaande envelopes en prefixes blijven ongewijzigd. App-specifieke migratie, import, remote padmapping en opruiming gebeuren uitsluitend in een afzonderlijke app-PR na tests; geen productiegegevens of bestaande datarepositories benaderen in de Core-PR.
- **Toestemming:** gebruiker heeft op 14 november 2026 ingestemd met de multi-vault-richting. Implementatie op een eigen featurebranch is toegestaan. Merge, nieuwe stabiele Core-release, app-releasepins en productie-/legacydata-migraties blijven afzonderlijke goedkeuringsmomenten.
- **Reden:** Vaste Lasten heeft gescheiden wachtwoord-/gegevensdomeinen voor gezamenlijke en persoonlijke gegevens. Een singleton per app kan deze grenzen niet correct modelleren; afzonderlijke factory-instanties kunnen dat zonder de bestaande modulaire apps te dwingen direct te migreren.

### D18 – Generieke cryptografische bouwstenen voor apparaatkoppeling
- **Besluit:** PWA-Core biedt een generieke module voor het versleutelen en ontsleutelen van tijdelijke apparaatkoppel-payloads. De module ontvangt app-data als opaque JSON-object, een geordende lijst van 1–8 geheimen en een vaste app-context. De bestaande app blijft eigenaar van QR-UI/scanner, payloadschema, validatie, rol-/kluiskeuze en het toepassen via de bestaande vault-/sync-routes.
- **Beveiliging:** PBKDF2-SHA-256 met 600.000 iteraties en lengte-gecodeerde, NFC-genormaliseerde geheimen; AES-256-GCM met 16-byte salt, 12-byte IV en 128-bit tag; context en tijdstempels zijn authenticated additional data. De code verloopt na drie minuten.
- **Replaygrens:** de Core ondersteunt lokale replayregistratie per ontvangend apparaat en weigert beschadigde replayhistorie fail-closed. Zonder centrale online rendezvous kan de Core geen globale eenmaligheid garanderen; dit wordt expliciet gecommuniceerd en mag niet als globale one-time code worden gepresenteerd.
- **Geen automatische mutatie:** de Core wijzigt geen kluis, token, GitHub-repository of app-opslag. De app markeert de pairing-ID pas na volledig geslaagde koppeling. Bestaande data blijft beschermd door de bestaande fail-closed app-routes.
- **Compatibiliteit:** de module is aanvullend; bestaande API's, kluis-enveloppen, opslagprefixen en gepubliceerde releases blijven ongewijzigd. De nieuwe module wordt pas onderdeel van een volgende release-allowlist na review, tests en expliciete releasegoedkeuring.
- **Toestemming:** gebruiker heeft op 17 november 2026 toestemming gegeven om deze Core-uitbreiding op een aparte featurebranch te onderzoeken en voor te bereiden. Merge, release en app-migraties vereisen afzonderlijke expliciete goedkeuring.
- **Reden:** beveiligde apparaatkoppeling is een herbruikbaar platformmechanisme, terwijl de betekenis en toepassing van de overgedragen instellingen per app verschilt.


### D19 – Compacte en functienamespaced WebAuthn userHandles
- **Besluit:** alle nieuwe WebAuthn `user.id`-waarden blijven maximaal 64 bytes en bevatten geen volledige `storagePrefix`. De Core gebruikt een compacte, deterministische SHA-256-afgeleide tag op basis van app-prefix en expliciete funct-scope, plus willekeurige bytes.
- **Besluit:** iedere afzonderlijke passkeyfunctie gebruikt een eigen scope. Daardoor zijn bijvoorbeeld vault-ontgrendeling en een app-eigen bundle-ontgrendeling niet onderling uitwisselbaar bij herkenning van bestaande credentials.
- **Compatibiliteit:** oude gestructureerde `storagePrefix:`-handles blijven voor de bijbehorende app herkenbaar; app-specifieke eerdere compacte formaten mogen alleen via expliciete legacy-tags worden geaccepteerd. Niet-gestructureerde legacy-handles blijven koppelbaar.
- **Beveiligingsgrens:** PRF-labels, HKDF-contexten, credential-ID's, opgeslagen wrapped keys, vault-enveloppen en data-opslag worden niet gewijzigd. De userHandle dient uitsluitend voor namespaceherkenning en wordt niet gebruikt als sleutelbron.
- **Toestemming:** gebruiker heeft op 17 november 2026 toestemming gegeven om de Core-fix voor te bereiden en te testen. Merge, stabiele Core-release en afzonderlijke app-integraties vereisen afzonderlijke expliciete goedkeuring.
- **Reden:** WebAuthn schrijft een maximum van 64 bytes voor `user.id`. Lange workspace-/storage-prefixes mogen daarom niet tot mislukte registratie leiden; functienamespacing voorkomt verwarring tussen meerdere passkeydoelen binnen één app.


### D18 – Bewust geaccepteerde gedeelde GitHub Pages-origin voor het huidige portfolio
- **Feitelijke situatie:** de vijf portfolio-apps (MW4-CAMO, Energieverbruik, Games Backlog, Cryptotracker en Vaste Lasten) worden gepubliceerd onder verschillende URL-paden op dezelfde GitHub Pages-origin: `https://gertjun.github.io`.
- **Besluit:** deze hostingstructuur blijft voor het huidige portfolio bewust behouden. Er wordt geen afzonderlijke origin per app ingevoerd als onderdeel van deze audit.
- **Beveiligingsnuance:** verschillende URL-paden en unieke localStorage-prefixes voorkomen normale naamconflicten, maar vormen geen browserbeveiligingsgrens. JavaScript dat op één pad binnen deze origin draait, deelt dezelfde origin-bevoegdheden en kan in beginsel origin-brede opslag van andere apps benaderen. Dit geldt onder meer voor localStorage en IndexedDB. Versleuteling van kluisinhoud beperkt de leesbaarheid van gegevens, maar maakt de apps niet onderling geïsoleerd.
- **Overige isolatie:** eigen opslagprefixes en app-specifieke service-worker-cacheprefixes zijn nuttige scheiding voor normaal functioneren en cachebeheer, maar mogen niet worden beschreven als harde beveiligingsisolatie.
- **Acceptatie:** dit risico is beoordeeld en bewust geaccepteerd voor de huidige portfolio-opzet. Een toekomstige audit moet het als bekende, geaccepteerde architectuurkeuze registreren en niet opnieuw als onbehandelde bevinding opvoeren, tenzij de scope, dreigingsanalyse of hostingstructuur wezenlijk verandert.
- **Herbeoordeling:** heropen dit besluit bij verhuizing naar andere origins, toevoeging van niet-vertrouwde scripts/derde partijen, een concreet origin-gerelateerd incident of een wijziging in de gegevensclassificatie. Een eventuele origin-migratie vereist een afzonderlijk plan voor bestaande browseropslag, geïnstalleerde PWA's, service workers en passkey-/apparaatconfiguratie.
- **Reden:** behoud van de bestaande eenvoudige hosting en expliciete vastlegging van de werkelijke browserbeveiligingsgrens, zodat opslagprefixes niet ten onrechte als isolatiemaatregel worden beschouwd.


### D20 – Eén Core-functie voor beperkte GitHub Sync-apparaatkoppeling
- **Vervangt:** D18 voor de scope en het payloadcontract van apparaatkoppeling. D18 blijft alleen historisch relevant voor het besluit om cryptografische pairing-bouwstenen in Core onder te brengen; de secrets-only/opaque app-data payload uit D18 is niet langer het geldende contract.
- **Besluit:** alle apps gebruiken één gedeelde cryptografische implementatie in `js/core/pair.js`; `js/core/device-pairing.js` is uitsluitend een dunne QR-adapter. Geen app mag eigen PIN-, KDF-, encryptie-, expiry- of replaylogica onderhouden.
- **Doel en scope:** de overdracht bevat uitsluitend de minimale configuratie die nodig is om GitHub Sync op het nieuwe apparaat in te stellen (bijvoorbeeld repository-eigenaar, repository, branch, bestandspad en GitHub-token). De Core dwingt het vaste schema `owner`, `repo`, `branch`, `path` en `token` af en weigert alle extra velden; de app valideert de inhoud en tokenrechten.
- **Uitgesloten:** geen vaultinhoud, records, portfolio-/appdata, vaultwachtwoorden, passkeys, niet-syncgerelateerde API-sleutels of overige gebruikersinstellingen. Na koppeling haalt het nieuwe apparaat de bestaande applicatiegegevens op via de bestaande GitHub Sync-route. Pairing is geen datamigratie.
- **Beveiliging:** één verplichte PIN van 16 willekeurige tekens (circa 79,3 bits) met rejection sampling; PBKDF2-SHA-256 (600.000 iteraties), AES-256-GCM, contextbinding, vaste geldigheid van drie minuten en lokale replayregistratie. De Core-shell registreert een ontsleutelde code met een app-genamespacete opslagkey; QR-integraties moeten dit eveneens doen. QR en handmatige code gebruiken dezelfde versleutelde envelop. De eerdere optionele lijst aanvullende geheimen is verwijderd; vaultwachtwoorden worden niet als pairingfactor gebruikt.
- **Compatibiliteit:** PWK1, PWK2, CPK1, CPK2 en PWA-CORE-PAIR-1 worden niet geaccepteerd. Een nieuwe code moet op het bronapparaat worden aangemaakt. Bestaande vaultdata en remote syncbestanden blijven onaangeraakt.
- **App-specifieke beveiliging:** de Core biedt één gedeelde basis. Iedere app moet aantonen dat uitsluitend de minimale GitHub Sync-configuratie wordt overgedragen, dat tokenrechten passend zijn en dat de ontvangen configuratie veilig wordt opgeslagen. Een afwijkende beveiligingsmaatregel mag alleen aanvullend op de Core-basis worden toegepast; geen eigen cryptografische variant.
- **Acceptatie:** een appmigratie is pas klaar als Core-koppeling werkt, de nieuwe app GitHub Sync uitvoert en daarmee de bestaande data ophaalt, én de oude dubbele implementatie aantoonbaar uit app-code, tests en documentatie is verwijderd.
- **Toestemming:** gebruiker heeft op 18 november 2026 opdracht gegeven de beperkte generieke Core-opzet te herzien en per app eventuele aanvullende beveiligingsbehoeften te signaleren. Alleen implementatie op een eigen featurebranch en PR is toegestaan; merge, release, appmigratie-merge en productieacties vereisen afzonderlijk akkoord.
- **Reden:** apparaatkoppeling is een gedeelde platformfunctie, maar moet uitsluitend de sync-toegang overdragen en mag geen tweede gegevensmigratiepad worden.

### D21 – Documenten naar verleden, heden en toekomst (20 november 2026)
- **Besluit:** de projectadministratie is ingedeeld naar verleden, heden en toekomst. Heden: `README.md` met het blok "Stand", de technische documenten onder `docs/` en per app `docs/APP-ACCEPTANCE-MATRIX.md` (vervangt `NOTES.md`; geen sessielog meer). Toekomst: `ROADMAP.md`, de enige takenlijst met genummerde punten. Verleden: `CHANGELOG.md` (wat) en `DECISIONS.md` (waarom).
- **Waarom:** `NOTES.md` was uitgegroeid tot een sessielog met meerdere, deels achterhaalde statusblokken; open punten stonden verspreid en sommige waren al afgerond. Dezelfde indeling geldt voor al Geerts projecten.

### D22 – Map backup/ opgeruimd (20 november 2026)
- **Besluit:** de kopieën in `backup/` (multi-vault en release v1.1.0, 14 november 2026) zijn verwijderd. Ze worden nergens gebruikt en Git bewaart elke eerdere versie.

### D23 – De schil (kopbalk, navigatie) wordt gebruikt, niet nagemaakt, en per app getoetst (22 november 2026)
- **Besluit:** apps gebruiken voor kopbalk en navigatie `css/base.css` en `js/core/nav.js` van Core zelf. Een app die alleen de gegevenskant van Core gebruikt (zoals Cryptotracker en Vaste Lasten bij hun migratie), laadt `css/base.css` als cascadelaag (`@import url("css/base.css") layer(core);`), zodat de eigen app-stijl voorgaat in de inhoud, en tekent de navigatie met `createNav()`. Het nadoen van de schil met eigen CSS is niet toegestaan. In `docs/APP-ACCEPTANCE-MATRIX.md` staat per app of de schil uit Core komt.
- **Waarom:** bij Cryptotracker stonden `css/base.css` en `js/core/nav.js` wel in de app (pin- en precachecontrole groen), maar ze werden niet gebruikt. De acceptatie keek alleen naar opslag, sync en beveiliging. Daardoor liep de lay-out uit de pas met de andere apps zonder dat een controle dat zag, en bleven latere pogingen om het na te maken afwijken.
- **Niet gekozen:** een apart `css/shell.css` in Core. Dat vraagt een nieuwe allowlistregel in `tools/manifest.mjs` en `tools/pin.mjs` (nu alleen `css/base.css`) en dus aangepaste tools in alle apps, terwijl `base.css` als laag al volstaat.

### D24 – Eén koppelflow, in Core, voor alle apps (24 november 2026)
- **Besluit:** inloggen op een nieuw apparaat en verbinden met GitHub Sync gaat in alle apps op dezelfde manier: QR-code scannen (of koppelcode plakken), pincode, wachtwoord van de kluis. De interface hiervoor staat in `js/core/pairing-ui.js`; de Core-schil gebruikt die, en apps met een eigen schil (Cryptotracker, Vaste Lasten) roepen dezelfde module aan in plaats van eigen QR- of koppelschermen te bouwen. De QR-code bevat de app-link met `?pair=<code>`, zodat de camera van een iPhone de app direct opent.
- **Replay:** een code wordt pas na een volledig geslaagde koppeling als gebruikt geregistreerd (`markUsed()` na import). Vooraf controleert `assertPairingNotUsed()` fail-closed. De opslagnaam is `<storagePrefix>:pairing:used`, gelijk aan wat de schil al gebruikte.
- **Compatibiliteit:** het protocol PWA-CORE-PAIR-2 is ongewijzigd; codes uit v1.3.0 (tekst en QR) blijven openen. Bestaande `index.html`-opmaak van het startscherm blijft werken; de schil verbergt de losse koppelknop en zet de handmatige velden in een inklapbaar blok. Daarom MINOR (1.4.0).
- **Niet gekozen:** één passkey voor alle apps (Core weigert bewust passkeys met de user-handle van een andere app, zie CHANGELOG 1.2.1) en één QR-code voor alle vijf apps tegelijk (één token voor alle apps tegelijk op een gedeelde origin, zie D18). Beide kunnen later apart worden heroverwogen.
- **Toestemming:** de gebruiker gaf op 24 november 2026 opdracht om hieraan te beginnen. Merge, release en app-distributies vragen elk afzonderlijk akkoord.

### D25 – Volledige apparaatkoppeling zonder PIN (25 november 2026)
- **Vervangt:** D20 en D24 uitsluitend voor de standaard nieuwe koppelflow en het payloadcontract; v2 blijft als compatibiliteitsroute bestaan. De overige besluiten over app-context, afzonderlijke passkeys, Core-eigendom en releasegoedkeuring blijven gelden.
- **Besluit:** op verzoek van de gebruiker draagt de standaard v3-koppelcode de GitHub Sync-configuratie (inclusief token) en de AES-256-datasleutel over. Na expliciete bevestiging vanuit een ontgrendelde bronsessie kan het nieuwe apparaat de bestaande versleutelde kluis ophalen en openen zonder PIN of kluiswachtwoord. Geen wachtwoord, passkey of applicatiedata in de code. Na koppeling wordt waar ondersteund de bestaande passkey als eerste keuze aangeboden.
- **Beveiligingsgrens:** v3 is een bearer credential, Base64url-gecodeerd maar niet geheim of cryptografisch geauthenticeerd tegenover de bezitter. Context, tijdstempels en replayregistratie zijn lokale app-controles; zij verhinderen geen gebruik van gekopieerde of gemanipuleerde gegevens buiten de app. De app accepteert de code maximaal drie minuten en sluit het bronvenster automatisch. Sluiten, verlopen en lokale replayregistratie trekken een gekopieerde datasleutel of GitHub-token niet in. De gebruiker krijgt hierover een expliciete waarschuwing vóór het tonen. Geen screenshots, loggen of delen via derden. Nieuwe v3-links gebruiken uitsluitend een URL-fragment; dit beperkt serverlogging maar is geen garantie tegen browser-, camera-, extensie- of klembordregistratie.
- **Kluis:** de bestaande envelope en wachtwoord-wrapping blijven intact; import met sleutel valideert de payload vóór schrijven en weigert een bestaande of beschadigde lokale kluis. De aanroeper houdt de exclusieve sessielock. De sync-configuratie wordt via versleutelde device-settings opgeslagen.
- **Multi-vault:** het huidige v3-contract draagt één datasleutel over. Voor Vaste Lasten moet per geautoriseerd gegevensdomein de juiste sleuteloverdracht, mapping en gedeeltelijke foutafhandeling nog worden uitgewerkt en getest; geen overdracht van niet-ontgrendelde persoonlijke kluizen.
- **Toestemming:** opdracht tot PIN-loze volledige overdracht op 25 november 2026; implementatie binnen PR #66. Merge, release en distributies blijven afzonderlijke goedkeuringsmomenten. Het risico van blijvend bruikbare gekopieerde gegevens is op 25 november 2026 expliciet geaccepteerd door de eigenaar, vastgelegd in PR #66 en mergecommit 33c9b18.

### D26 – Optionele app-payloadvalidatie aan de Core-grens (EA-06, kandidaat)
- **Keuze:** synchrone, deterministische opt-in validator; geen app-datamodel in Core. Alleen `true` accepteert een geïsoleerde snapshot. Controle vóór mutatie en opnieuw na migratie/merge; geen wijziging in encryptieformaat.
- **Herstel:** ongeldige bestaande kluis niet als schrijfbare sessie openen; uitsluitend wachtwoordgeautoriseerde versleutelde export, geen automatische reparatie.
- **Reden:** centrale bescherming tegen ongeldige gegevens en behoud van bestaande apps zonder validator; sessie- en opslaghardening is generiek.
- **Status:** implementatie in PR #69; afzonderlijke merge-, release- en app-acceptatie blijven vereist. Zie `docs/APP-PAYLOAD-VALIDATION.md`.

### D27 – Optionele synchronisatiedetails per kluis (2 december 2026)

- Apps kiezen de nieuwe knopbediening via `APP.syncDetails`. Eigen shells kunnen dezelfde statusafleiding per kluis gebruiken.
- Bevestigingstijd, domeinmutatietijd en wachtende lokale writes krijgen een eigen betekenis. Alleen de app kent de domeingebeurtenissen. De resolver vult nooit ontbrekende geschiedenis aan.
- Core houdt de bestaande payloadgrens en revisiecontrole. Een uploadbevestiging kan een later lokaal herstel niet afvinken. De 21 distributiepaden blijven gelijk.


### D28 – Optionele app-reconciliatie bij vervangende kluisoperaties
- **Besluit:** goedgekeurd vanuit Films & Series Backlog D11; opt-in `reconcilePayload` met bestaande validator voor restore, force en download. Dirty merge blijft app.merge. Core bewaakt ledger, validatie, revisie en persist; geen app-domeinlogica. Directe vervangingsroutes bij opt-in begrenzen. Zie [contract](docs/HISTORY-RECONCILIATION.md).
- **Reden:** drie aangetoonde vervangingsroutes omzeilen app.merge in 1.6.0; immutable historie kan verdwijnen. Backwards compatibility zonder hook. Geen release/merge zonder afzonderlijke toestemming.

- **Technische acceptatie:** opdrachtgever accepteert op 4 december 2026 exact `a7f36d56d1f18ad2f92bd0ec28d8a895973d421a`, PR #76, inclusief onafhankelijk bewijs en beperkingen. Toestemming uitsluitend voor releasevoorbereiding en eindvalidatie; geen merge, tag of publicatie.

### D29 – Optionele historiebehoudende herstelmodus (Films D13)
- Opdrachtgever akkoord met centrale ontwikkeling; `restoreMode:'merge'` vereist validator en reconciliatie. De actuele envelope/wrapping, datasleutel en device settings blijven behouden; backupwachtwoord dient uitsluitend voor ontsleuteling van de bron. Shell toont overeenkomstige bevestiging en succesmelding. Default replace blijft compatibel. Force-sync behoudt huidige wrapping, onleesbare remote blijft fail-closed. Geen merge of publicatie zonder apart akkoord. Zie [contract](docs/MERGE-RESTORE.md).

- **Technische acceptatie:** opdrachtgever accepteert op 4 december 2026 exact `f74e42715d427130e6f9c208b437ec35c3ee3fea`, PR #77, inclusief D29, onafhankelijk testbewijs en beperkingen. Toestemming uitsluitend voor voorbereiding definitieve releasekandidaat en eindvalidatie. Geen merge, tag of publicatie zonder nieuw expliciet akkoord.

### D30 – Optionele inhoudelijke herstelpreview (Project Tracker PT-D13)
- Opdrachtgever accepteert PT-D13 op 4 december 2026: centraal optioneel, backwards compatible, actuele credentials behouden, revisiegebonden bevestiging. Afzonderlijke branch en PR, geen merge/publicatie. Opt-in `summarizeRestore(current,incoming,candidate)` uitsluitend met merge mode; Core retourneert beperkte tekst-/telregels en opaque plan. Geen writes tijdens voorbereiding/annulering; stale/replay fail-closed. Zie docs/RESTORE-PREVIEW.md. Implementatie en technische acceptatie nog open.

- **Technische acceptatie D30:** opdrachtgever accepteert op 4 december 2026 exact `69ffc3b61eafaf1ea4973be6dcb084251ea4f398`, PR #79, [CI 47324558087](https://github.com/Gertjun/PWA-Core/actions/runs/47324558087), 234/234 Node, Chromium en 21 checksums. Opdracht uitsluitend definitieve releasekandidaat v1.9.0, aanvullende TTL-grensproef en eindvalidatie. Geen merge, tag of publicatie. Runtime blijft byte-identiek met geaccepteerde kandidaat.

### D31 – Optionele app-specifieke device-settingsmutator en externe request lifecycle (Films D17)
- **Besluit:** opdrachtgever heeft D17 en centrale backwards-compatible uitbreiding geautoriseerd. Eén geserialiseerde device-settings read-modify-write-poort; bestaande API blijft, nieuw app-namespacecontract; sessie-/privacygebonden AbortSignal. Geen eigen providerlogica in Core. Zie [contract](docs/APP-DEVICE-SETTINGS.md).
- **Versiecoördinatie:** D30 / PR #79 werd tijdens parallelle uitvoering als immutable v1.9.0 gepubliceerd (88cb5dfe5d67844640a5ac64c32c0e3ef7768376). Daarom is D31 als nieuwe 1.10.0-ontwikkelkandidaat op die release opgebouwd, geen merge of force-push. PR #80 blijft als bewijs; nieuwe PR met gecombineerde regressie. Geen merge/release zonder afzonderlijk akkoord; geen andere appmigraties.

- **Technische acceptatie D31:** opdrachtgever accepteert op 4 december 2026 exact `9619f4a86699f3028d752c6cc18651550d6dbead`, PR #81, [CI #475](https://github.com/Gertjun/PWA-Core/actions/runs/47327369747), 238/238 Node en Chromium, inclusief de vastgelegde beperkingen. Tevens synthetische Films 0.20.0 op `3ae2f8f6a9a797dc758a70d6586ece3377a5ca07`, [CI #28](https://github.com/Gertjun/Films-Series-Backlog/actions/runs/47326652178), 169/169 Node en beide Chromiumstappen. Opdracht uitsluitend centrale releasevoorbereiding en eindvalidatie, geen merge, publicatie of nieuwe tag. Runtime en tests blijven identiek. TMDB-licentiepoort blijft gesloten.

### D32 – Optionele revisiegebonden appmutaties (PT-D14)
Opdrachtgever accepteert PT-D14 op 4 december 2026. Project Tracker karakterisering CI 47338729661 bevestigt stale snapshot na sync en gegevensverlies bij onvoorwaardelijke setData. Centrale opt-in APP.revisionBoundUpdates en eenmalige begin/commit/cancel factory-API op officiële immutable v1.10.0 2134cc632d3e8c7f7ada8794d785607040f49c05. Appmutator niet automatisch herhalen; legacy en expliciete vertrouwde vervangingsroutes behouden. Onafhankelijke race- en regressietests, afzonderlijke branch/PR, geen merge of publicatie. [Contract](docs/REVISION-BOUND-UPDATES.md).

- **Technische acceptatie D32:** opdrachtgever accepteert op 4 december 2026 exact `e297fdc95594d572e005e4bf913b085fd3b75386`, PR #82, [CI 47339811299](https://github.com/Gertjun/PWA-Core/actions/runs/47339811299), 245/245 Node, Chromium en 21 checksums, inclusief vastgelegde beperkingen. Uitsluitend definitieve releasevoorbereiding en eindvalidatie toegestaan; geen merge, tag of publicatie. Runtime en tests blijven identiek.

### D33 – optionele transactionele IndexedDB-kluisopslag (PT-D15)
Opdrachtgever accepteert PT-D15 op 4 december 2026. Project Tracker CI 47348716805 en 47349135747 bewijzen 4197132 bytes -> 5596504 bytes envelope, localStorage quotaweigering en generieke status. Basis officiële immutable v1.11.0 373d9587cb36ff03c7bde0dd0182d989de860904. Opt-in, backwards compatible, behoud D30–D32, veilige migratie en correcte quotadiagnostiek. Geen historiecompactie, geen stille fallback, geen andere appwijzigingen. Afzonderlijke branch/PR, onafhankelijke storage/migratie/race/capaciteitsproeven. M1 bouwt alleen geïsoleerde recordbackend en staging; actieve omschakeling geblokkeerd tot volgende integratiemijlpalen. [Contract](docs/INDEXEDDB-VAULT-STORAGE.md). Geen merge/publicatie.

- **D33 compatibiliteitsgrens retryStorage — opdrachtgever akkoord 9 december 2026:** expliciete instemming met [voorstel PR #83](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7553978014). Alleen de actuele gezonde IndexedDB-appcontext heeft retryStorage; bevestig de actuele duurzame revisie via de bestaande geserialiseerde flush/CAS-leespoort, resultaat {durableRevision}, geen onnodige write bij bevestigde opslag. Pending/blocked of ingetrokken context weigert; uitsluitend de actuele vertrouwde shell biedt een expliciete revisiegebonden retry van pending opslag en afzonderlijke bewuste reveal. Geen automatische retry van mutator, geen herstelcapability voor oude context; legacy localStorage-contract blijft ongewijzigd. Geen nieuwe appopt-in, release of activering.

- **D33 compatibiliteitsgrens lifecycle-sync — opdrachtgever akkoord 9 december 2026:** Opdrachtgever accepteert op 9 december 2026 expliciet het [D33 lifecycle-syncvoorstel](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-7557404472). Uitsluitend voor de optionele IndexedDB-route: geen nieuw netwerkverkeer na achtergrond-/lockintentie; lopende requests en context intrekken, duurzame dirty wijzigingen behouden, geen onzekere acknowledgement. Bij volgende geauthenticeerde zichtbare online sessie gewone start/reconnect-sync; bij werkelijke achtergrondterugkeer van nog actieve sessie één nieuwe gecontroleerde foreground-sync als dirty, bevestiging onbekend of ouder dan 30 seconden (negatieve leeftijd geldt als onzeker). Geen hergebruik van retired timer/context/request, geen automatische mutatorretry, pending/blocked uitsluitend herstel. Alleen blur/focus is geen sync-aanleiding. Standaard localStorage-contract blijft ongewijzigd. Geen appopt-in, release of activering door dit akkoord.

### D33 — aanvullende opdrachtgeverrichting: uniforme Template-architectuur (9 december 2026)
De opdrachtgever verwerpt een beperkte eerste implementatie voor alleen standaardapps en kiest vervolgens expliciet voor ombouw van de oorspronkelijke afwijkende apps naar dezelfde PWA-Template-schil en technische structuur als de overige PWA's. Geen permanente uitzonderingsschillen in Core. Doelrichting vastgesteld, uitwerking [harmonisatiedossier](https://github.com/Gertjun/PWA-Core/blob/0f03195174c0a62f432decf9bd69483778541146/docs/TEMPLATE-SHELL-HARMONIZATION.md) ter beoordeling. Core eigenaar van generieke beveiligde capabilities, Template eigenaar van standaardopbouw, applicaties eigenaar van domein en lokale migratie. Multi-vault/privacygrenzen, bestaande gegevenssemantiek, backwards compatibility en alle eerdere acceptaties blijven behouden. Niet automatisch een schemawijziging, afschaffing van wachtwoordfallback, lokale besluitwijziging, opt-in, merge, release of publicatie; opvolgende lokale besluiten en concrete migratie-/beveiligingsontwerpen apart. Governance-programma niet heropenen. Geen verdere geheugenoptimalisatie nu, geen risicosluiting.

### D33 — aanvullende opdrachtgevercorrectie: integrale harmonisatie, geen deelroute (9 december 2026)
De opdrachtgever wijst de afzonderlijke H1-P1-aanpak af; het structurele verschil tussen apps moet direct binnen de lopende ontwikkeling opgelost worden. Geen tijdelijke appworkarounds of voor een subset geschikte eerste capabilityrelease. H1-D01–04 en AC01–08 integraal ontwerpen en beoordelen; parallelle interne werkstromen zijn mogelijk, geen afzonderlijke deelvrijgave. [H1.3](https://github.com/Gertjun/PWA-Core/blob/0f03195174c0a62f432decf9bd69483778541146/docs/TEMPLATE-SHELL-HARMONIZATION.md#9-h13--opdrachtgevercorrectie-integrale-harmonisatie-op-de-kritieke-route) bevat voorgestelde uitvoeringsroute en poorten. Vervangt uitsluitend het P1-deelvoorstel, geen eerdere acceptatie, lokale beveiligings-/domeingrens of officiële release-/pinregel. Concrete nieuwe runtime-, crypto-, schema-, lokale schrijf- en publicatieautorisaties blijven afzonderlijk nodig.

### D34 – Opslag voor één kluis eerst (25 december 2026)
D33 staat nog niet op `main`, maar op `feature/indexeddb-vault-storage` ([PR #83](https://github.com/Gertjun/PWA-Core/pull/83)). Bron: [besluit van de opdrachtgever](https://github.com/Gertjun/PWA-Core/pull/83#issuecomment-8063554463).

Dit besluit vervangt van D33 (9 december 2026) alleen de bepaling "geen deelroute". Eén gedeelde schil voor alle apps blijft het doel.

1. IndexedDB-opslag voor één kluis wordt een zelfstandige, optionele Core-release. Films is de eerste app, daarna Project Tracker.
2. H1, inclusief punt D, staat stil. Er komt geen ronde R7-G. De NO-GO blijft staan, het werk blijft bewaard en komt niet in deze release.
3. H1 laat de opslag voor één kluis later ongemoeid. Apps met één kluis hoeven hun gegevens niet nog eens te verhuizen.
4. Er komen geen uitzonderingen per app in Core. De andere apps blijven op hun huidige opslag en mogen inhoudelijk worden doorontwikkeld. Bij Cryptotracker en Vaste Lasten blijven schil, login en sync ongewijzigd.
5. Verplicht vóór uitgave:
   - a. nieuwe code weigert de verwijzing naar de nieuwe opslag te overschrijven;
   - b. er is een geteste herstelroute als de verwijzing of de database weg is;
   - c. een oud tabblad dat openstaat tijdens het overzetten is getest;
   - d. de bestaande localStorage-route werkt aantoonbaar ongewijzigd;
   - e. een onafhankelijke eindbeoordeling is positief;
   - f. proeven op iPhone en Windows-pc zijn geslaagd.
6. Deze eisen liggen vooraf vast, met maximaal twee herstelronden. Daarna kiest Geert: accepteren, vereenvoudigen of stoppen. Bij schade voor gebruikers geldt geen maximum en blijft uitgave geblokkeerd. Schade telt als de beoordelaar een concreet, herhaalbaar scenario laat zien waarin een gebruiker gegevens of toegang verliest, of gegevens uitlekken.
7. Alleen gevolgen voor gebruikers blokkeren, of een proef die zo'n fout aantoonbaar mist. Iemand anders dan de bouwer bepaalt het risico.
8. Merge, release en ingebruikname vragen elk apart akkoord van Geert.

### D35 – Uitgave v1.12.0 zonder apparaatproef (25 december 2026)
Bron: Geert, in het gesprek van 25 december 2026 na de [positieve herbeoordeling](https://github.com/Gertjun/PWA-Core/pull/94#issuecomment-8066917679) van `3c61d7fea82f513576628d49963e9844998460fe`.

1. D34 punt 5f (proeven op iPhone en Windows-pc) vervalt als eis vóór uitgave. De proeven zijn niet uitgevoerd. Geert accepteert het risico dat er in een echte app iets stukgaat; problemen worden dan hersteld.
2. De apps gaan één voor één over: eerst Films, daarna Project Tracker, pas als Films goed loopt. De andere apps blijven op hun huidige opslag.
3. Vlak vóór het overzetten van een app maakt de gebruiker een versleutelde back-up en controleert hij dat het bestand er staat. Terug naar een oudere appversie kan alleen via een back-up of GitHub.
4. Geert geeft akkoord voor de merge van [PR #94](https://github.com/Gertjun/PWA-Core/pull/94) en de uitgave van v1.12.0. Ingebruikname in een app vraagt per app apart akkoord.

De overige punten van D34 blijven gelden.

### D36 – Scherm en invoer blijven bij een vensterwissel (25 december 2026)
Bron: Geert, akkoord in het gesprek van 25 december 2026. Aanleiding: [Films PR #2](https://github.com/Gertjun/Films-Series-Backlog/pull/2).

1. Verliest de pagina de focus, is hij verborgen of wordt er gesynchroniseerd, dan blijft het appscherm in de pagina staan. Het wordt niet getoond en heeft geen toegang tot de kluis. Tot en met v1.12.0 werd het verwijderd.
2. Gevolg: kluisgegevens op dat scherm blijven in die tijd in het geheugen van de pagina. Dat is ook zo in de oude opslag. Bij vergrendelen (ook automatisch), pagina verlaten en een app-update wordt het scherm nog steeds verwijderd.
3. Dit wordt v1.12.1. De beoordeling doet een andere sessie dan de bouwer. Merge, uitgave en gebruik in Films vragen elk apart akkoord.

### D37 – Merge en uitgave v1.12.1 (25 december 2026)
Bron: Geert, in het gesprek van 25 december 2026 na de [positieve herbeoordeling](https://github.com/Gertjun/PWA-Core/pull/95#issuecomment-8076272803) van Core `a2703d440cd6962545fc3d903565c3b677b65df1` samen met Films `b526b1c0fbba432dada97b34cc0b682141531dbf`.

1. Geert geeft akkoord voor de merge van [PR #95](https://github.com/Gertjun/PWA-Core/pull/95) en de uitgave van v1.12.1.
2. Niet getest op iPhone, iPad, Safari en Windows, met echte passkeys of met echt GitHub. D35 blijft daarvoor gelden.
3. Merge en ingebruikname van Films vallen hier niet onder en vragen apart akkoord.

### D38 – Voorbereiding van v1.12.2 (28 december 2026)

Geert gaf opdracht de patch voor [#96](https://github.com/Gertjun/PWA-Core/issues/96) voor te bereiden vanaf main `e2e1af3cfd6b8b4c2c7ff98c43e9024f89512828` na de merge van [PR #97](https://github.com/Gertjun/PWA-Core/pull/97).

1. De correctie betreft bestaande automatische synchronisatie bij IndexedDB. De publieke API en de standaardopslag blijven gelijk.
2. De eigen instellingenschermen van de schil wissen een geplande synchronisatie nog steeds. Dit valt buiten de correctie in v1.12.2.
3. De manifeststatus `released` dient voor de releasevalidatie. De opdracht omvat uitsluitend de voorbereiding. Review, platformproeven en afzonderlijke besluiten over merge, tag, publicatie en gebruik per app blijven open.

### D39 – PWA-Template is een startbasis, geen blijvende norm voor bestaande apps (28 december 2026)

Bron: Geert, 28 december 2026: "Template wordt vooral gebruikt als blueprint als we een nieuwe app gaan bouwen, zie het als een losstaande lege app".

Dit besluit vervangt de twee aanvullingen op D33 van 9 december 2026: "uniforme Template-architectuur" en "integrale harmonisatie, geen deelroute". De opslagbesluiten in D33 en de overige punten van D34 blijven gelden.

1. PWA-Template is een losstaande lege app waarmee een nieuwe app begint. Daarna hoeft een app niet gelijk te blijven aan Template. Een wijziging in Template verplicht geen bestaande app tot iets.
2. De verplichte ombouw van alle acht apps naar dezelfde Template-structuur vervalt, ook voor Cryptotracker en Vaste Lasten.
3. Gemeenschappelijk blijft wat uit PWA-Core komt, waaronder de kopbalk en navigatie (D23) en de koppelflow (D24 en D25). "Eén gedeelde schil voor alle apps" in D34 betekent: deze schil uit Core.
4. Apps nemen officiële Core-releases rechtstreeks over, elk met een eigen distributie-PR. Template is geen tussenstap.
5. Een generieke tekortkoming wordt in Core opgelost. Er komen geen uitzonderingen per app in Core en geen lokale Core-forks.
6. H1 blijft stilstaan en het werk blijft bewaard. Hervatten vraagt een nieuw besluit met een eigen doel.
7. Grenzen tussen kluizen, privacy, bestaande gegevens, compatibiliteit en eerdere acceptaties veranderen niet. Dit besluit geeft geen toestemming voor codewijzigingen, merges of releases.

### D40 – Akkoord op v1.12.2, eindbeoordeling achteraf (28 december 2026)
Bron: Geert, in het gesprek van 28 december 2026, na de uitgave, en zijn keuze over de platformproeven op dezelfde dag.

1. Geert bevestigt dat er akkoord is gegeven op v1.12.2. [PR #98](https://github.com/Gertjun/PWA-Core/pull/98) is op 28 december gemerged en [v1.12.2](https://github.com/Gertjun/PWA-Core/releases/tag/v1.12.2) is dezelfde dag uitgegeven vanaf `a042ccbef1d56e5b052be510b8bfed921a999d33`.
2. De onafhankelijke eindbeoordeling die D38 openliet, was bij de uitgave nog niet gedaan. Geert heeft die daarna alsnog opgedragen, alleen-lezen. Uitkomst van het [rapport](https://claude.ai/artifact/K4p3fPyZSXFxHXHRn5YeSC), zonder technische blokkades:
   - merge van PR #98: GO;
   - publicatie: VOORWAARDELIJK GO. De voorwaarde is vervuld zodra dit besluit op `main` staat;
   - distributiebasis voor de apps: VOORWAARDELIJK GO. Elke app heeft een eigen PR, eigen acceptatie en apart akkoord nodig.
3. Niet getest op iPhone, iPad en Windows, met echte passkeys of met echt GitHub. Geert aanvaardt voor de uitgave van v1.12.2 het risico dat deze proeven niet zijn uitgevoerd. D35 blijft gelden voor gebruik in een app.
4. Gebruik in een app valt hier niet onder en vraagt per app apart akkoord, in de volgorde van D35.

### D41 – Ontwikkelregister op main is de bron (28 december 2026)
Bron: Geert, akkoord in het gesprek van 28 december 2026.

1. [`docs/governance/DEVELOPMENT-REGISTER.md`](docs/governance/DEVELOPMENT-REGISTER.md) op `main` is de bron voor reserveringen en lopend werk. De branches `governance/development-coordination*` zijn historisch en blijven bewaard.
2. Het register wordt bijgewerkt via een PR. Dat wijzigt de norm van 9 december 2026 niet.

### D42 – Verduidelijking van D35: volgorde Films en Project Tracker (28 december 2026)
Bron: Geert, akkoord in het gesprek van 28 december 2026.

1. De volgorde in D35 punt 2 geldt voor de ingebruikname van Project Tracker, niet voor merges naar de ontwikkelbranch. Zo'n merge vraagt wel een positieve beoordeling en apart akkoord van Geert.
2. "Films goed loopt" betekent: een geslaagde proef op iPhone, iPad en Windows. Die omvat back-up en herstel, offline herstart en synchronisatie met een testomgeving.

De overige punten van D35 blijven gelden.

### D43 – Nieuwe zinnen in de instructiesets (28 december 2026)
Bron: Geert, akkoord in het gesprek van 28 december 2026, op de zinnen die uit D39 volgen ([Project-Tracker issue #11](https://github.com/Gertjun/Project-Tracker/issues/11)).

1. In alle elf [instructiesets](docs/governance/project-instructions/README.md) staat voortaan: "PWA-Core is eigenaar van generieke contracten, applicaties van domein en lokale bewijsvoering. PWA-Template is alleen de startbasis voor nieuwe apps."
2. In de acht appsets verwijst de regel over officiële releases alleen nog naar releases van PWA-Core.
3. Alle elf sets verwijzen voor het ontwikkelregister en `PARALLEL-DEVELOPMENT.md` naar `main` van PWA-Core in plaats van de historische branch. Dit volgt uit D41.
4. Voor deze zinnen vervangt dit besluit de normaanwijzing van 9 december 2026. De rest van die norm blijft ongewijzigd gelden op `6deafef6ffb1c30d7128018c91231f1fd9d675b1`.
5. Geert vervangt de teksten zelf in de ChatGPT-projecten.

### D44 – Vaste regel voor meldingen aan PWA Regie (28 december 2026)
Bron: Geert, akkoord in het gesprek van 28 december 2026, op het voorstel uit [Project-Tracker issue #12](https://github.com/Gertjun/Project-Tracker/issues/12).

1. In de acht appsets van de [instructiesets](docs/governance/project-instructions/README.md) staat onder "Samenwerking": "Melden aan PWA Regie: leg een generieke tekortkoming, overdracht of vraag over meerdere apps vast in een issue in deze repo. Stuur PWA Regie daarna een kort bericht met de link, als dat vanuit dit project kan. Zo'n bericht is geen toestemming; die geeft de opdrachtgever zelf in het project dat het werk uitvoert."
2. Een project dat geen bericht kan sturen, volstaat met het issue.
3. In de set voor Chemical-Engineering-Toolbox zijn alleen herhalingen geschrapt om onder 8000 tekens te blijven.
4. Voor deze wijziging geldt hetzelfde als in D43: de rest van de norm van 9 december 2026 blijft ongewijzigd, en Geert vervangt de teksten zelf.

### D45 – Merge en uitgave v1.12.3 (28 december 2026)
Bron: Geert, zijn keuze "Mergen en uitgeven" op 28 december 2026, na de onafhankelijke beoordeling.

1. Geert geeft akkoord op de merge van [PR #107](https://github.com/Gertjun/PWA-Core/pull/107), [PR #103](https://github.com/Gertjun/PWA-Core/pull/103) en [PR #105](https://github.com/Gertjun/PWA-Core/pull/105), in die volgorde, op de releasevoorbereiding en op de uitgave van v1.12.3. De drie PR's staan op main met `0009bbc35625310fc1fd48e6ea29f304c869819a`.
2. De beoordeling is gedaan door een andere Claude-sessie dan de bouwer, niet door een mens. Uitkomst: GO op de drie PR's en VOORWAARDELIJK GO op de uitgave, zonder technische blokkades. De beoordeelde runtimebestanden (SHA-256):
   - `js/core/crypto.js`: `afa313220e64d14855a54cebe3c429dd4f1d61ca7e2d1c5dcf12093c2e8cadd1`
   - `js/core/vault-factory.js`: `88299b3ee399e7c02e71811fd0abe3e77cad7c2e2de0a232c91ff6d1b7cc7880`
   - `js/core/deletions.js`: `bbb5abbb6cf38962d2ee3fa3592de601d603e622841cb3a0bd5ee67c93c45152`
3. Niet getest op iPhone, iPad, Safari en Windows. Geert aanvaardt dat risico voor de uitgave van v1.12.3, ook voor de wachtwoordwijziging. D35 blijft gelden voor gebruik in een app.
4. Twee oudere fouten uit de beoordeling blokkeren deze uitgave niet en staan op de roadmap (#39 en #40).
5. Overname per app en onderhoudsuitgaven voor v1.6.0 en v1.8.0 vallen hier niet onder en vragen apart akkoord.

### D46 – Onderhoudsuitgaven v1.6.1 en v1.8.1 (28 december 2026)
Bron: Geert koos op 28 december 2026 "Voorbereiden" voor de wachtwoordreparatie uit [PR #107](https://github.com/Gertjun/PWA-Core/pull/107) in oudere Core-versies. Na de onafhankelijke beoordeling gaf hij dezelfde dag akkoord op de merges en de uitgaven.

1. De branches `release/1.6` en `release/1.8` beginnen bij de tags v1.6.0 en v1.8.0. Ze zijn alleen voor reparaties. Nieuwe functies komen uitsluitend op `main`.
2. v1.6.1 en v1.8.1 bevatten alleen de wachtwoordreparatie. De werkwijze staat in [RELEASING](docs/RELEASING.md#onderhoudsuitgaven-voor-oudere-versies).
3. **Reden:** apps op `main` gebruiken nog v1.6.0, en Chemical-Engineering-Toolbox v1.8.0. Zo krijgen ze de reparatie zonder de grotere stap naar v1.12.x. De keerzijde is dat Core twee extra versielijnen onderhoudt.
4. Uitgegeven op 28 december 2026, door GitHub als immutable gemeld:
   - [v1.6.1](https://github.com/Gertjun/PWA-Core/releases/tag/v1.6.1) ([PR #108](https://github.com/Gertjun/PWA-Core/pull/108)), commit `2ad6c6db9eb578568f93f2795d79b3550a94b18a`, manifest-SHA-256 `efc99990a697783019d5c60b3f95ccdb4c6195bd44aa7a7b0b4c663336aa5d22`;
   - [v1.8.1](https://github.com/Gertjun/PWA-Core/releases/tag/v1.8.1) ([PR #109](https://github.com/Gertjun/PWA-Core/pull/109)), commit `a32877d4563116f61779fd02aac7e1b6ad1f16b3`, manifest-SHA-256 `7c509f8623c897dc2bc3d58d7f4bf2ea01403aed8520feaf3a2dd655111b3775`.
5. De beoordeling is gedaan door een andere Claude-sessie dan de bouwer, niet door een mens. Niet getest op iPhone, iPad, Safari en Windows. Geert aanvaardt dat risico voor deze twee uitgaven.
6. Geert heeft de ruleset `Protect main branch` uitgebreid met precies `release/1.6` en `release/1.8`.
7. Overname valt hier niet onder en vraagt per app een eigen PR en apart akkoord.

### D47 – Overdracht tussen Claude en ChatGPT (29 december 2026)
Bron: Geert vroeg op 29 december 2026 hoe hij in ChatGPT verder kan als Claude de gebruikslimiet bereikt, en koos voor één centrale werkwijze voor alle repo's. Dit besluit geldt vanaf de merge.

1. De werkwijze en de startzinnen staan in [HANDOVER.md](docs/governance/HANDOVER.md). Ze gelden voor PWA-Core, PWA-Template en de acht apps.
2. De stand van een taak staat in het blok "Overdracht" van de PR. Het ontwikkelregister blijft het overzicht; er komt geen tweede register.
3. Wie een taak overneemt, plaatst eerst een melding op de oude PR en werkt daarna op een eigen branch met een eigen PR.
4. **Reden:** Claude kan na een limiet vanzelf doorgaan. Met een eigen branch kan de een het werk van de ander niet overschrijven. De keerzijde is dat er tijdelijk twee PR's voor één taak open staan.
5. `AGENTS.md` in PWA-Core verwijst naar `CLAUDE.md`, zodat Codex dezelfde grenzen leest.
6. De instructiesets voor ChatGPT, de aangewezen norm en de bevoegdheden blijven gelijk.

### D48 – Merge en uitgave v1.13.0 (29 december 2026)
Bron: Geert, zijn "Akkoord" op de merge van PR #113 en zijn keuze "Uitgeven zonder proeven", beide op 29 december 2026, na de onafhankelijke beoordeling.

1. Geert gaf akkoord op de merge van [PR #113](https://github.com/Gertjun/PWA-Core/pull/113), op de releasevoorbereiding en op de uitgave van v1.13.0. PR #113 staat op main met `23bb50cab228cc0f6198ff340d99185fbd360c68`.
2. De [beoordeling](https://claude.ai/artifact/Q64LJ6CudjAMYXW6H2PhAr) is gedaan door een andere Claude-sessie dan de bouwer, niet door een mens. Uitkomst: GO op de merge en VOORWAARDELIJK GO op de uitgave. De vier gewijzigde runtimebestanden zijn gelijk aan de beoordeelde versie (SHA-256):
   - `js/core/vault-factory.js`: `99f226567c80ebba4932aedc19e266a03d374464945de122003dd3345bbd0bb9`
   - `js/core/sync-factory.js`: `1298c48906abe835746a406543c6a566ecd17a90cb9848640b443b2437885aac`
   - `js/core/indexeddb-vault-session.js`: `d2959438cf273e9443325c2205fe92594dbb74fb8d5e5b565eb74f063c0100de`
   - `js/core/vault.js`: `ba76ef73c411a98c3037d0a9e5e642a1de140e89044ff6e733eb998c403f82d5`
3. Niet getest op iPhone, iPad, Safari en Windows. Geert aanvaardt dat risico voor de uitgave van v1.13.0. D35 blijft gelden voor gebruik in een app.
4. Het doel van 60 seconden voor de grote synchronisatie van Films is niet bewezen. Dat vraagt de volledige D18-meting in Films.
5. Voor elke app met `validatePayload` is een plan van `planValidatedSync` voortaan eenmalig en niet aanpasbaar. De beoordelaar vond in de apps en Template geen appcode die dit gebruikt. Daarom is dit een MINOR-versie.
6. Overname valt hier niet onder en vraagt per app een eigen PR en apart akkoord.

### D49 – Project-Tracker zelfstandig beoordelen voor ingebruikname (29 december 2026)

Geert heeft op 29 december 2026 ingestemd met de wijziging van D42. Films-Series-Backlog krijgt de laagste prioriteit van alle apps.

1. De vaste volgorde van Films en Project-Tracker in D34 punt 1, D35 punt 2 en D42 vervalt. Project-Tracker mag als eerste over naar IndexedDB voor één kluis. De ingebruikname hangt niet meer af van de voortgang of testresultaten van Films.
2. Vóór ingebruikname moet Project-Tracker zelf op iPhone, iPad en Windows aantoonbaar slagen voor back-up en herstel, offline herstart en synchronisatie met een afzonderlijke testomgeving. Leg de resultaten per apparaat vast in Project-Tracker. Dezelfde proeven blijven voor Films vereist vóór de eigen ingebruikname.
3. De overige eisen blijven gelden, inclusief afzonderlijke invoering per app, de gecontroleerde versleutelde back-up vlak vóór de overstap en alle lokale eisen voor schema 2. De overige apps behouden hun huidige opslag. Voor een merge naar de ontwikkelbranch blijven een positieve beoordeling en apart akkoord vereist.
4. Dit besluit geeft geen toestemming voor een merge, activering van schema 2, uitgave, publicatie of ingebruikname. Elk daarvan vraagt afzonderlijk akkoord van Geert.

### D50 – Betrouwbaarheidsronde, kandidaat 1.14.0 (2 januari 2027)
Status: voorstel. Geldt pas na merge met akkoord van Geert.
Bron: Geert koos op 30 december 2026 "Core-ronde starten" voor ROADMAP #39 tot en met #43. Dat akkoord geldt voor ontwerp, bouw en tests in een concept-PR.

1. **Wachtwoord (#39).** Mislukt de opslag van een wachtwoordwijziging, dan draait Core die terug vóór de volgende opslag in de wachtrij. Opslagacties die al klaarstonden krijgen ook het oude wachtwoord. Bij IndexedDB blijft de wijziging zichtbaar wachten op "opnieuw proberen".
2. **Wissen (#40).** Een opslag die vóór het wissen begon, mag daarna niets meer schrijven. De aanroeper krijgt een fout. Een late bevestiging van een upload wordt genegeerd.
3. **Afmelden (#41).** Afmelden legt eerst de eigen verwijderingen vast. Een verwijdermarkering verdwijnt alleen als de verwijdering in de administratie staat.
4. **Uploads (#43).** Contract 4.2 wijzigt: na ophalen of samenvoegen volgt alleen een upload als de uitkomst afwijkt van GitHub. Het uurlijks bijwerken van `lastSeenAt` blijft. **Reden:** zonder wijzigingen hoeft de kluis niet steeds opnieuw naar GitHub.
5. **Volgorde bij ophalen (#47).** Core legt de SHA pas vast nadat de kluis is opgeslagen. **Reden:** een onderbroken ophaalactie mag niet op een lokale wijziging lijken.
6. **Wachtwoordgegevens van buiten (#42).** Alleen onvolledige gegevens worden geweigerd, behalve als een eigen wachtwoordwijziging of teruggezette back-up wacht. Dan herstelt de upload het bestand. Het oude wachtwoord als terugval is afgewezen, omdat het dan na een wijziging op andere apparaten blijft werken. Een volledige oplossing vraagt een wijziging van het gegevensformaat en een apart besluit.
7. Merge, uitgave, onderhoudsversies en overname per app vallen hier niet onder.

### D51 – Merge en uitgave v1.14.0 (2 januari 2027)
Bron: Geert koos op 2 januari 2027 "Mergen en uitgeven", na de onafhankelijke beoordeling.

1. Geert gaf akkoord op de merge van [PR #124](https://github.com/Gertjun/PWA-Core/pull/124), op D50, op de releasevoorbereiding en op de uitgave van v1.14.0. PR #124 staat op main met `8ae2f7e7f1d603a85b2c985bf6373f503b22e68b`.
2. De beoordeling is gedaan door een andere Claude-sessie dan de bouwer, niet door een mens. De eerste beoordeling gaf NO-GO. Na herstel volgde op `ec56dc1caf40338c8debf05c66cf2018af8fa36d` GO voor de merge en VOORWAARDELIJK GO voor de uitgave. De vier gewijzigde runtimebestanden zijn gelijk aan de beoordeelde versie (SHA-256):
   - `js/core/vault-factory.js`: `f6caefe7e406dd7cdb4800a04d8a741cd9639d81e274b8208b3e5484afcdd695`
   - `js/core/sync-factory.js`: `44f51644ce3baa67dff01abb082d4b16369236cd96f0179cb09af0b8b6176521`
   - `js/core/deletions.js`: `2b1f6837c1aa5d8eae12ce077e2880afba260a3185262a215fd7c6a26282a13c`
   - `js/core/shell-legacy.js`: `d4d63b90fc5ae818b154a99290d47817b0c3ba35c5eb0e7971c47306afd2cc8d`
3. Niet getest op iPhone, iPad, Safari en Windows. Geert aanvaardt dat risico voor de uitgave van v1.14.0. De proef op echte apparaten volgt bij de eerste app die de versie overneemt.
4. ROADMAP #42 blijft deels open.
5. Overname valt hier niet onder en vraagt per app een eigen PR en apart akkoord.
