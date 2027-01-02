# Changelog – PWA-Core

## 1.14.0 – 2 januari 2027

Uitgegeven zonder proeven op iPhone, iPad, Safari en Windows ([D51](DECISIONS.md)).

Betrouwbaarheidsronde ([D50](DECISIONS.md), [PR #124](https://github.com/Gertjun/PWA-Core/pull/124)). De fouten bestaan ook in eerdere versies. Kluisformaat, schema en publieke functies blijven gelijk.

- Hersteld: een wachtwoordwijziging die niet kon worden opgeslagen, ging bij de volgende opslag alsnog in. Nu blijft het oude wachtwoord gelden (#39).
- Hersteld: een opslag of synchronisatie die nog liep tijdens het wissen, kon de kluis of synchronisatiegegevens terugzetten. Zo'n opslag wordt nu geweigerd met een melding (#40).
- Hersteld: een apparaat dat vóór zijn eerste synchronisatie het enige andere apparaat afmeldde, kon een verwijdering kwijtraken. Het record kwam dan terug (#41).
- Hersteld: werd ophalen onderbroken voordat de kluis was opgeslagen, dan kon de volgende synchronisatie nieuwere gegevens op GitHub overschrijven met oude (#47).
- Deels hersteld: een bestand op GitHub met onvolledige wachtwoordgegevens wordt geweigerd. Een wachtwoordwijziging of teruggezette back-up herstelt het bestand bij de volgende synchronisatie. Volledige maar verkeerde wachtwoordgegevens herkent Core nog niet ([ROADMAP #42](ROADMAP.md)).
- **Gewijzigd contract:** na ophalen of samenvoegen uploadt Core alleen nog als de uitkomst afwijkt van het bestand op GitHub (#43, [contract 4.2](docs/CONTRACTS.md)). Dat scheelt uploads in elke app.
- **Bij IndexedDB:** kan een wachtwoordwijziging niet worden opgeslagen, dan blijft ze wachten. De gebruiker maakt haar zelf af met "opnieuw proberen".
- **Let op bij een apparaat dat al "De opslag op dit apparaat is vol" meldde en daarna is gesloten.** Deze versie voorkomt nieuwe gevallen van #47, maar herkent een eerder mislukte ophaalactie niet. De eerste synchronisatie na de update kan dan nog oude gegevens over nieuwere op GitHub zetten. Houd het apparaat offline, open de app, maak zo nodig een back-up, wis de app op dat apparaat en koppel daarna opnieuw.

## 1.13.0 – 29 december 2026

Uitgegeven zonder proeven op iPhone, iPad, Safari en Windows ([D48](DECISIONS.md)).

- Synchroniseren kost minder tijd bij apps met `validatePayload` ([Films issue 6](https://github.com/Gertjun/Films-Series-Backlog/issues/6), [ontwerp](docs/SYNC-VALIDATION-DESIGN.md), [PR #113](https://github.com/Gertjun/PWA-Core/pull/113)). Core controleert goedgekeurde gegevens die daarna niet meer kunnen wijzigen niet opnieuw. Een samenvoegende synchronisatie roept de validator vijf keer aan in plaats van twaalf keer. Gegevens van buiten en uitkomsten van app-code worden nog steeds volledig gecontroleerd.
- Nieuw: `openRemoteForSync` en `SnapshotIntegrityError`. De bestaande functies blijven bestaan. Kluisformaat en schema blijven gelijk.
- **Voor apps die `planValidatedSync` zelf aanroepen:** een wijziging in het teruggegeven plan heeft geen effect meer en een plan is één keer te gebruiken. Dat gold al voor apps met `reconcilePayload` en geldt nu voor elke app met `validatePayload`. De synchronisatie van Core zelf past het plan niet aan.
- **Vóór overname:** ga per app na dat `validatePayload` voor dezelfde gegevens altijd hetzelfde antwoord geeft ([contract](docs/CONTRACTS.md)).
- Apps zonder `validatePayload` houden het bestaande gedrag en krijgen geen versnelling.
- **Beperking.** De grootste testbibliotheek van Films synchroniseert in lokale metingen ongeveer 46% sneller dan met v1.12.3. Dat het doel van 60 seconden in CI wordt gehaald, is niet bewezen.
- **Bekende fouten, ook in eerdere versies.** Zie [ROADMAP #39 tot en met #42](ROADMAP.md).

## 1.12.3 – 28 december 2026

Uitgegeven zonder proeven op iPhone, iPad, Safari en Windows ([D45](DECISIONS.md)). Kluisformaat en publieke functies blijven gelijk; apps hoeven hun eigen code niet aan te passen.

- **Gegevensverlies hersteld (sinds v1.1.0).** Een wachtwoordwijziging tijdens een lopende opslag, of na een mislukte opslag, kon nieuwe gegevens met oude overschrijven en toch als opgeslagen gelden. Core slaat nu altijd de nieuwste gegevens op ([PR #107](https://github.com/Gertjun/PWA-Core/pull/107)).
- Hersteld: een opslag die tijdens de wachtwoordwijziging begon, kon het oude wachtwoord terugzetten.
- Vergrendelen of een back-up herstellen tijdens een wachtwoordwijziging breekt die wijziging nu af met een melding. Voorheen kon de kluis na zo'n herstel onbruikbaar worden.
- Hersteld: het opschonen van verwijderde records in een geneste lijst wijzigde de gegevens in het geheugen al vóór de controle. Bij een geweigerde wijziging, bijvoorbeeld bij het afmelden van een apparaat, waren die records dan toch weg. Ook werd een geslaagde opschoning soms niet opgeslagen ([PR #105](https://github.com/Gertjun/PWA-Core/pull/105)).
- Synchroniseren en opslaan van grote kluizen kost minder tijd ([Films issue 6](https://github.com/Gertjun/Films-Series-Backlog/issues/6), [PR #103](https://github.com/Gertjun/PWA-Core/pull/103)). `bytesToB64` zet gegevens in blokken om, met dezelfde uitkomst. Bij het opslaan vervalt één volledige kopie als de app `validatePayload` gebruikt.
- **Beperking.** De grootste testbibliotheek van Films synchroniseert in een lokale meting ongeveer 13% sneller. Het doel van 60 seconden is daarmee nog niet gehaald.
- **Bekende fouten, ook in eerdere versies.** Een mislukte wachtwoordwijziging kan later alsnog ingaan, en opslaan tijdens het wissen kan de kluis terugzetten ([ROADMAP #39 en #40](ROADMAP.md)).

## 1.12.2 – 28 december 2026

- [#96](https://github.com/Gertjun/PWA-Core/issues/96) — In de IndexedDB-schil wacht een geplande automatische synchronisatie tot de laatste bewerking klaar is. De planning blijft behouden na een geweigerde gegevenswijziging, ook als je tijdens het wachten van venster wisselt. Ook een bevestigde instelling via de app behoudt de planning als de opslag gezond is, automatische synchronisatie aan blijft en de bestemming gelijk blijft. Zonder eerdere planning start er geen synchronisatie.
- **Beperking.** De eigen instellingenschermen van de schil wissen een geplande synchronisatie nog steeds. Een instelling die tijdens een vensterwissel wordt opgeslagen kan de planning eveneens annuleren.

## 1.12.1 – 25 december 2026

Alleen voor apps met `vaultStorageBackend: 'indexedDB'` ([D36](DECISIONS.md)).

- Hersteld: een ander venster, een ander tabblad, een bestandsvenster of een synchronisatie bouwde de app opnieuw op. Het open scherm en ongeslagen invoer gingen verloren, en importeren in een app via een bestandsvenster deed niets.
- Hersteld: een wijziging die een app opslaat op het moment dat de pagina de focus verliest, werd afgebroken. Die mag nu afronden.
- De automatische synchronisatie na een wijziging wacht zolang de gebruiker aan het typen is.
- Hersteld na de eerste beoordeling: ook ná een synchronisatie zonder nieuwe gegevens blijven tekst, open dialoog en gekozen bestand staan. Dat geldt ook als het ophalen lukt maar het versturen mislukt of wordt onderbroken.
- **Voor apps waarvan `merge()` lijsten sorteert:** bewaar ze ook zelf in die volgorde, anders kost een synchronisatie zonder nieuws alsnog ongeslagen invoer ([contract](docs/CONTRACTS.md)).
- Een opslagfout tijdens een synchronisatie verwijdert het appscherm nu ook echt. Een onderbroken automatische synchronisatie volgt na terugkeer alsnog.

## 1.12.0 – 25 december 2026

- Uitgegeven zonder proeven op iPhone en Windows-pc, op besluit van de opdrachtgever ([D35](DECISIONS.md)).

- D34: opslag voor één kluis losgemaakt van H1 (PR #83).
- D34 5a: `vault-factory.js` weigert met `VaultMovedError` elke schrijfactie zodra de kluis in de nieuwe opslag staat. Voor gewone kluizen verandert er niets.
- D34 5b: nieuwe toestanden `marker-lost` en `database-lost`, met herstelschermen. Een verdwenen verwijzing komt alleen terug met het juiste wachtwoord. Een andere kluis op die plaats wordt eerst als kopie aangeboden. Is de database weg, dan kan de gebruiker koppelen, terughalen van GitHub of een back-up terugzetten; opnieuw beginnen vraagt een aparte bevestiging. GitHub en back-up zijn ook te kiezen bij een eerste start.
- D34 5b, herstelronde 1: een gekozen back-upbestand en de ingevulde GitHub-gegevens blijven staan als de pagina de focus verliest. Voorheen verdween het formulier zodra het bestandsvenster opende, waardoor een back-up terugzetten, vervangen of samenvoegen op een computer niet lukte. Kluisgegevens blijven zonder focus afgeschermd; het wachtende formulier vervalt bij vergrendelen, bij het verlaten van de pagina en na tien minuten.
- D34: het losse woord "null" is weg uit het back-upscherm.
- **Actie voor elke app, ook met localStorage:** zet `js/core/shell-legacy.js` in de offline-cache (`PRECACHE`). `shell.js` laadt dit bestand; zonder deze regel start de app niet zonder netwerk.
- D34 5c: een onderbroken overzetting blokkeert niet meer als een oude versie daarna nog iets wijzigde. In alle 33 onderzochte combinaties per oude versie bleven de gegevens bereikbaar.
- D34: `shell.js` start de IndexedDB-schil als de app `vaultStorageBackend: 'indexedDB'` kiest. Zonder keuze blijft localStorage in gebruik; er is geen terugval tussen beide.
- D33: experimentele read-copy-optimalisatie onderzocht en ingetrokken vóór vrijgave wegens gemeten stress-RSS-regressie; oorspronkelijke opslagvalidatie exact hersteld, aanvullende isolatie-/invalid-record-/schrijfgrensproeven en gecontroleerde benchmark behouden.
- D33: page-template behoudt app-eigen instellingenclasses, data-title en relatieve menuvolgorde; afzonderlijke apparaatinstellingen blijven vooraan. Onondersteunde markup blijft expliciet geweigerd.
- D33: herstel bestaande appnaam-hint voor wachtwoordmanagers in normale unlock- en wachtwoordwijzigingsformulieren; uitsluitend presentatie, geen authenticatieparameter of nieuw herstelcontract.
- D33: offline entry hergebruikt uitsluitend de exact passende actieve controlling service worker; geen register/updatefetch of fallback vanuit de app.
- D33: sessiegebonden passkey-onboarding met expliciete nieuwe/bestaande keuze, app-eigen bestaande dismissvoorkeur en bestaande beveiligingsactie; geen automatische registratie.
- D33: wachtwoord tonen/verbergen en gedeelde sterkte-indicator, reset bij afwijzing/afscherming; één best-effort persistent-storageverzoek na geauthenticeerde reveal.
- D33: entry draagt initiële focus-/backgroundgrens over aan deelhost, gebruikt bestaande privacy-cover; ongeldige config/extra markup weigert vóór opstart.
- D33: afgebakende Template-entrykandidaat voor synthetische verificatie met echte worker, appconfig en page-settings; publieke shell-selectie blijft geblokkeerd.
- D33: geaccepteerd lifecycle-syncbeleid; nieuwe gecontroleerde foreground-sync bij werkelijke terugkeer en dirty/verouderde status, geen netwerkstart na afscherming/lock.
- D33: verouderd afmeldoffer weigert zonder valse externe-conflictclassificatie; dubbele achtergrond-events kunnen een onderbroken automatische passkeypoging niet opnieuw activeren.
- D33: revision-bound gekoppelde-apparatenbeheer via bestaande Core-verwijderadministratie; statische bestemmingsdefaults vullen uitsluitend lege configuratievelden vooraf in.
- D33: interne optionele passkey-opstartbinding, één automatische poging bij eerste geverifieerde start of terugkeer, geen poging na handmatige lock/focus alleen, wachtwoordfallback en privacy-intrekking.
- D33: gedeelde syncdetailsdialoog met afzonderlijke laatst bevestigde sync en app-mutatiemoment, metadata-only headerstatus, queue- en privacygrenzen; geen render-time IDB-herlezing.
- D33: nog niet gestarte deelhost biedt geen inspectiecontrol; koppellink direct uit URL zonder opslaginspectie, privacy trekt pre-start aanbod in. Worker-gate kan niet via statusknop/hashchange/resume worden omzeild.
- D33: deelhost kan de vertrouwde bestaande app-header klonen per actuele sessie, met echte base.css/createNav-layout, afzonderlijke settingscontent en ingetrokken controls.
- D33: centrale Over deze app-pagina en expliciete read-only updatecontrole via de geverifieerde workerbinding; geen automatische activatie of late viewbevestiging.
- D33: expliciet geaccepteerde retryStorage-compatibiliteit in actuele gezonde context; pending herstel alleen via vertrouwde shell, geen extra write of oude contextcapability.
- D33: een actuele recoveryknop is gebonden aan de eigen DOM, sessie en duurzame revisie; verouderde controls en dubbele retry geweigerd.
- D33: actuele appweergave na bevestigde lokale mutatie onafhankelijk van autosync, en settings:open vóór normale en app-context centrale instellingen; ingetrokken context blijft geweigerd.
- D33: eenmalige, opnieuw wachtwoord-geauthenticeerde herstelinterface na afgewezen lokale payload; privacy-intrekking en behoud van oorspronkelijke opslag.
- D33: afzonderlijke vergrendelde herstelprimitief voor wachtwoord-geauthenticeerde, ontsleutelbare maar app-ongeldige actieve IndexedDB-kluizen; uitsluitend exacte versleutelde envelop, geen sessie of write; UI nog niet aangesloten.

- D33: expliciete lokale appmigratie vóór eerste reveal, behoud van vooraf vastgelegde verwijderhistorie en één gevalideerde kandidaatcommit; nieuwere schema's blokkeren.

- D33: expliciete conflictherstelinterface met afzonderlijke versleutelde kopieën, gebruikersbevestiging en nieuwe authenticatie.

- D33: afzonderlijke, expliciete conflictvrijgave op sessieniveau na voorbereiding van beide versleutelde herstelversies; nog geen UI-route.

- D33: expliciete deelhost-lifecycle voor geconfigureerde opstart-/reconnectsync, offline abort en intrekking van stale reconnects; geen netwerk bij vergrendelde sessie.

- D33: geverifieerde initiële worker-opstart via expliciete startVerified, fail-closed bij ontbrekende of afwijkende actieve versie; normale entry nog niet aangesloten.

- D33: generiek instellingenmenu in de deelhost, optionele app-eigen instellingenpagina's en sessiegebonden groepspaneel met bestaande centrale routes.

- D33: aanvullende sync vernieuwt actuele appweergave bij gewijzigde payloadrevisie, ook na een latere bestandsleesfout; metadata-only veroorzaakt geen hertekening.

- D33: sessiegebonden app-context syncConfigured en readSyncFile na bevestigde kluissynchronisatie; ingetrokken context krijgt geen late resultaten.

- D33: expliciete onversleutelde export van bevestigde app-data, met privacywaarschuwing en revisiecontrole; geen apparaatinstellingen.

- D33: expliciete vervangingsinterface in de deelhost, met herstelkopieoptie en verplichte herauthenticatie; gescheiden van D29/D30.

- D33: afzonderlijke transactionele vervangingskandidaat met herencryptie van apparaatinstellingen en veilige credentialvolgorde; nog geen UI-route.

- D33: expliciete, revisiegebonden D29-samenvoeging zonder D30-opt-in; D30-preview blijft verplicht waar ingesteld, geen vervangingsroute.

- D33: gelijktijdige zichtbare heropenverzoeken delen één revisiecontrole; privacy-intrekking blijft van kracht.

- D33: normale versleutelde back-up in deelhost leest uitsluitend de bevestigde envelop; herstelpreview opt-in en pending-recovery blijven gescheiden.

- D33: een onverwachte controllerwissel trekt de oude IndexedDB-host in zonder automatische reload of pending-discard; herstel blijft beschikbaar.

- D33: afzonderlijke IndexedDB-updatebinding biedt expliciete service-workerupdate na bevestigde kluissluiting, status en controllergebonden versiecontrole; normale app-entry nog niet aangesloten.

- D33: geïsoleerde updatecoördinator bindt een expliciete overdracht aan dezelfde wachtende worker en controller; nog niet aangesloten op de reguliere service-workerroute.

- D33: voorbereiding van een app-update vereist een vrijgegeven kluissessie en bevestigde opslag. Het huidige document blijft daarna vergrendeld.

- D33: sessiegebonden appnavigatie, badges, meldingen, synchrone bevestiging en routes naar beveiliging, verbinding en herstelpreview in de deelhost.

- D33: binnenkomende koppellinks worden bij de start uit de URL verwijderd. Een passende opstartkeuze kan de code invullen en wacht op expliciete bevestiging.

- D33: optionele herstelpreview in de IndexedDB-deelhost met eenmalige, revisiegebonden samenvoegbevestiging. Annulering of afscherming trekt de preview in.

- D33: expliciete QR/koppelcode-uitgifte en lokaal resetformulier met herstelkopie, eenmalige bevestiging en privacy-intrekking.

- D33: wachtwoord- en passkeybeheer via afgeschermde eenmalige beveiligingsformulieren; nieuwe authenticatie na bevestigde wijziging.

- D33: een nog niet aan de actuele sessie bevestigde apparaatbeleidsmutatie blokkeert reveal; bij onzeker resultaat nieuwe authenticatie vereist.

- D33: afgeschermde revisiegebonden apparaatinstellingen voor idlelock en foreground auto-sync; patch zonder netwerk en behoud andere settings.

- D33: begrensde opt-in foreground auto-sync na duurzame appmutatie; sessie-/contextgeneratie, quiescence en privacy/lock-intrekking, geen polling of automatische retry.

- D33: sessiegebonden idlelock met duurzame apparaatinstelling, expliciete 0, zichtbaarheid-/deadlinecontrole vóór reveal en bestaande lock-intent.

- D33: directe lock-intent ook bij lopende hosthandeling, gecontroleerde drain vóór sessievrijgave; formulierwaarden ingetrokken bij afscherming.

- D33: expliciete verbindingsinstellingen in deelhost, repositorycontrole zonder bestandsschrijfactie, bevestigde disconnect en geen automatische synchronisatie.

- D33: verbindingsbestemmingswijziging en intrekken van oude synchronisatiebevestiging in één duurzame IndexedDB-transactie, inclusief pending/retry.

- D33: expliciete synchronisatie en revisiegebonden statuscontrole in DOM-deelhost; geen polling of automatische bevestiging na onzekere upload.

- D33: DOM-host schermt pending/blocked opslagfouten af; expliciete retry en versleutelde herstelkopieën, zonder pending-discard of automatische hervatting.

- D33: afzonderlijke DOM-opstart- en sessiehost koppelt expliciete kluisacties, privacygate en sessiegebonden appcontext; nog geen volledige publieke IndexedDB-route.

- D33: afgebakende sessiegebonden appcontext voor D32 mutaties, D31 apparaatinstellingen en annuleerbare externe requests; nog niet aangesloten op de normale shell.

- D33: eenmalige, toestand-/revisiegebonden startup-aanbiedingen voor expliciete create, migratie, hervatting, koppeling, unlock en resetherstel; geen automatische actie of nieuwe lock-eigenaar.

- D33: publieke shell-entry kiest vóór import van de legacy-schil; legacy-code byte-identiek verplaatst. De opt-in IndexedDB-schil is nog niet beschikbaar en faalt gesloten, zonder fallback.

- D33: gecontroleerde asynchrone synchronisatiestatus (`readSyncStatus`), uitsluitend bevestigde revisie, dirty en laatst bevestigde tijd. Geen raw sync metadata, geen automatische shellactivering.

- D33: idempotente resetopruiming onder Web Lock, eenmalige bevestiging na versleutelde recovery en staging van een nieuwe generatie na expliciete create/pair.
- Eerste geïsoleerde transactionele IndexedDB-recordbackend met CAS, abort, namespace, legacy migratiestaging; geïsoleerd omschakelprotocol met v2-marker, herverificatie en hervatting na onderbreking. Fresh-create staging, expliciete opstarttoestanden en blokkade bij verdwenen IndexedDB-record. Beperkte geauthenticeerde sessie met transactionele guarded data-, herstelpreview- en apparaatinstellingenmutaties. Duurzame sync-adapter met pre-PUT bevestiging en async ack, wachtwoordwijziging. Expliciete geauthenticeerde create/migrate/resume-orchestrator. Expliciete passkey-ontgrendeling en guarded lokale enrollment/disable. Geauthenticeerde nieuwe-apparaatkoppeling v2/v3 met transactionele staging, expliciete hervatting en guarded codegeneratie. Geïsoleerde omkeerbare revisiegebonden reset-intentbarrière zonder enige gegevensverwijdering. De latere D33-deelhost en reset-tombstone zijn hierboven vermeld; geen volledige publieke IndexedDB-shell.
- Correcte quotadiagnose in bestaande vault storage-status.

## 1.11.0 – gepubliceerd op 4 december 2026

- Optionele revisie- en sessiegebonden appmutatie via `APP.revisionBoundUpdates`, eenmalige `beginDataUpdate`, `commitDataUpdate`, `cancelDataUpdate`. Verouderde snapshot vóór dirty metadata/geheugen/opslag geweigerd; bestaande persist/retry en legacy API behouden.

## 1.10.0 – gepubliceerd op 4 december 2026

- Geserialiseerde, sessie- en opslagbewuste apparaatinstellingenmutaties en app-namespace, behoud Core-instellingen. Optionele externe request AbortSignal bij lock, privacy, pagehide, restore en reset. D30 herstelpreview uit de gepubliceerde 1.9.0 behouden; integrale regressie op technische kandidaat geslaagd. Technische acceptatie vastgelegd; releasevoorbereiding wijzigt uitsluitend manifestvrijgavestatus en documentatie, eind-CI vereist. Geen provider, geen distributie.

Wijzigingen aan de centrale kern en distributiecontracten.

## 1.9.0 – gepubliceerd op 4 december 2026

- Opt-in samenvatting vóór merge-herstel met eenmalige, revisie-/sessiegebonden bevestiging en afbreken zonder writes. Legacy restore onveranderd; geen ontvangende apps gewijzigd.

## 1.8.0 – gepubliceerd op 4 december 2026

- Optionele merge-herstelmodus met behoud actuele sleutel, wachtwoord en device settings; correcte shellbevestiging. Vereist bestaande validatie/reconciliatie. Default restore blijft behouden.

## 1.7.0 – gepubliceerd op 4 december 2026

- Optionele synchrone `reconcilePayload` met gevalideerde geïsoleerde inputs voor restore, download en force; Core-ledger en eindvalidatie behouden. Directe vervangende routes begrensd bij opt-in, legacy onveranderd.

## 1.6.0 – gepubliceerd

- Optionele synchronisatiedialoog met laatst bevestigde synchronisatie, app-specifieke mutatietijd, lokale status en een aparte handmatige actie.
- Bevestig uitsluitend een upload van de gereconcilieerde, lokaal opgeslagen revisie. Een later herstel blijft bestemd voor de volgende sync, ook wanneer een eerdere upload bevestigt.
- Behoud de laatst bevestigde tijd bij offline gebruik of een fout en wis de tijd bij een nieuw verbindingsdoel. Toon vaste foutmeldingen in de shell.

- Optionele Core-thema’s, gedeelde grafiekstijlen en een toegankelijke kaart voor grafiekvergroting en privacymodus.

## 1.5.0 – uitgebracht op 29 november 2026

- Optionele synchrone app-payloadvalidator aan de vault-grens; afwijzing met generieke fout, geïsoleerde snapshots, controle van import, herstel, migratie/merge en synchronisatie.
- Versleutelde herstelkopie voor een ontsleutelbare maar ongeldige lokale kluis, zonder schrijfbare sessie te openen.
- Valideer sync-plannen vooraf; bescherm tegen verouderde revisies, afgebroken sessies en imports; schrijf synchronisatiemetadata vóór de betreffende geheugenmutaties.
- Regressies voor offline/retry, opslagfouten, schone/dirty/force-sync en opt-in/legacy gedrag. App-acceptatie wordt per afnemer bijgehouden.

## 1.4.0 – tag geverifieerd op 29 november 2026 (release-assets niet opnieuw gecontroleerd)
Bevat ook de post-tag fixes die eerder als 1.3.1 werden bijgehouden (hieronder).

- Voeg `js/core/pairing-ui.js` toe: één gedeelde koppel-interface met QR-code (v3 via `#pair=`, legacy v2 via `?pair=`), koppelcode en legacy pincodepaneel, en het opvangen van een binnenkomende QR-link. Bruikbaar vanuit de Core-schil en vanuit apps met een eigen schil.
- Voeg `js/core/qrcode.js` toe (qrcode-generator van Kazuhiko Arase, MIT, ongewijzigd; eerder als vendorbestand in MW4-CAMO en Vaste Lasten).
- Core-schil: "Ander apparaat koppelen" toont nu standaard een QR-code; een tekstcode blijft beschikbaar als terugval.
- Core-schil: een geopende QR-link vult de koppelcode op het startscherm in en haalt de code direct uit de adresbalk. Op een apparaat met een bestaande kluis wordt niets gewijzigd.
- Core-schil: koppelen gaat zonder PIN of wachtwoord met v3, of met PIN en wachtwoord bij v2 ("Koppelen en ophalen"). De losse knop "Koppelcode gebruiken" wordt verborgen; de handmatige GitHub-velden staan in een inklapbaar blok.
- Core-schil: een koppelcode wordt pas als gebruikt geregistreerd nadat de kluis is opgehaald en geopend. Bij legacy v2 vraagt een typfout in het wachtwoord dus geen nieuwe code meer.
- Voeg `assertPairingNotUsed()` toe aan `pair.js`: controleert de lokale replayhistorie zonder te schrijven (fail-closed).
- Nieuwe optionele configuratie `APP.defaultOwner` en `APP.defaultRepo` vult eigenaar en repo vooraf in.
- Basis-CSS: stijl voor `.pair-qr` (altijd zwart op wit), `.pair-code-details` en `.setup-manual`.

- Voeg `createFullPairingCode()` / `openFullPairingCode()` (v3) toe voor overdracht van sync-configuratie en AES-256-kluissleutel zonder PIN. Expliciete bronbevestiging, fragmentlink, automatische sluiting na drie minuten en waarschuwing voor blijvende toegang bij kopiëren.
- Voeg `importEnvelopeWithKey()` toe aan vault-factory en facade: valideert de sleutel tegen het versleutelde bestand en weigert import bij bestaande of beschadigde lokale kluisopslag; oorspronkelijke wachtwoord-wrapping blijft intact.
- Core-shell biedt na v3-koppeling de bestaande passkey als eerste keuze aan; v2 en handmatige wachtwoordimport blijven beschikbaar.

- V3-import schrijft de kluis pas na de voorbereidende instellingen; opslagfouten zijn herstelbaar zonder bestaande kluis te overschrijven. Verwerk fragmentlinks ook in een reeds geladen tabblad en sluit QR bij opslagconflicten.
- Voeg synthetische integratietest en Chrome-browsertest toe; 169 Node-tests en browsertest groen op main.

Post-tag fixes (eerder 1.3.1):
- Begrens PBKDF2-parameters van geïmporteerde kluizen tot 100.000–2.000.000 iteraties en vereist een salt van 16 bytes.
- Scheid de weergave van koppelcode en PIN in de Core-schil zodat beide geheimen niet gelijktijdig zichtbaar zijn.
- Valideer de KDF-configuratie van de Vault-factory tegen dezelfde grenzen als geïmporteerde envelopes.

## 1.3.0 – 18 november 2026
- Consolideer handmatige koppelcodes en QR-apparaatkoppeling op één generiek Core-protocol (PWA-CORE-PAIR-2), bedoeld voor beperkte GitHub Sync-configuratie.
- Verhoog PIN naar 16 willekeurige tekens (circa 79,3 bits), gebruik rejection sampling en maak PBKDF2-SHA-256/AES-256-GCM, contextbinding, expiry en replayregistratie centraal.
- Ondersteun dezelfde versleutelde envelop voor QR en handmatige overdracht, met afzonderlijke transportlimieten; verwijder aanvullende geheimfactoren.
- Draag uitsluitend minimale GitHub Sync-configuratie over; applicatiedata en vaultwachtwoorden blijven buiten pairing. Weiger alle oudere pairing-protocollen; bestaande vaultdata en remote syncbestanden blijven onaangeroerd.
- Voeg regressietests toe voor PIN, strikt GitHub Sync-schema, QR-/teksttransportlimieten, contextbinding, expiratie, tampering, legacyweigering en replay.

## 1.2.2 – 17 november 2026
- Herstel synchronisatie van opnieuw aangemaakte records: een levende record vervangt een oudere verwijdering alleen als `updatedAt` aantoonbaar nieuwer is.
- Verwijder de achterhaalde tombstone uit dezelfde collectie en voeg regressietests toe voor verwijderen, opnieuw aanmaken en synchroniseren tussen twee apparaten.
- Records met gelijke, oudere of ontbrekende tijdstempels blijven fail-closed.

## 1.2.1 – 17 november 2026
- Begrens WebAuthn `user.id` tot maximaal 64 bytes met een compacte, app- en functienamespaced identificatie; behoud herkenning van bestaande legacy-passkeys.

## 1.2.0 – 17 november 2026
- Voeg `js/core/device-pairing.js` toe aan de gedeelde distributie met tijdelijke AES-256-GCM-versleutelde, app-contextgebonden overdracht; QR-weergave, scanner en app-specifieke kluis-/sync-integratie blijven bij de ontvangende app.
- Gebruik PBKDF2-SHA-256 met 600.000 iteraties, NFC-normalisatie van koppelgeheimen, een geldigheidsduur van drie minuten en lokale replaybescherming.
- Voeg tests toe voor encryptie/decryptie, Unicode-normalisatie, verkeerde of onvolledige geheimen, contextbinding, expiratie, manipulatie, payloadvalidatie en replaybescherming.

## 1.1.0 – 14 november 2026
- Voeg factory-based onafhankelijke vault-, sync-, Web Lock- en biometric-instanties toe, met behoud van de bestaande singleton-facades.
- Voeg isolatietests toe voor afzonderlijke sleutels, wachtwoorden, storage-prefixes, write queues, biometric-enrollmentrecords en session locks.

## 1.0.0 – 12 november 2026
- Eerste stabiele PWA-Core-release gepubliceerd vanaf commit `1a9c31f489290853fdc3aa4e62f199b21a338030`; Git-tag `v1.0.0` en GitHub Release aangemaakt.
- Distributiearchief `pwa-core-v1.0.0.zip` en `pwa-core-v1.0.0.zip.sha256` gepubliceerd; de release bevat `core-manifest.json` en de 13 bestanden uit de manifest-allowlist.
- Releaseworkflow #43267688827 volledig geslaagd, inclusief branch-/commitcontrole, versie- en manifestvalidatie, tests, ZIP-build en publicatie.
- Tag-ruleset `Protect published PWA-Core versions` actief voor `v*`; GitHub Release API rapporteert voor de bestaande release `immutable: false`. De release-assets en release zelf zijn niet aangepast; aanvullende release-immutability wordt afzonderlijk onderzocht.
- Registreer geslaagde echte WebAuthn-platformtests op iPhone en iPad (Safari/Face ID/iCloud-sleutelhanger) en Windows 11 (Chrome en Edge): 16/16 controles voor fixture, testkluis, passkeyregistratie en PRF-ontgrendeling. Leg ook de geslaagde tweede acceptatieronde vast: wachtwoordfallback zonder passkey, annuleren/herstellen na passkeyprompt, onjuist wachtwoord gevolgd door succesvolle ontgrendeling met het juiste wachtwoord, herladen en sessieonderbreking. De gemelde `OperationError – Onbekende fout` bleek een fout in de testfixture: de normale kluisroute vertaalt dit al naar `WrongPasswordError` / “Onjuist wachtwoord”. PR #30 heeft de fixture hiermee gelijkgetrokken en de gebruiker heeft na deployment de verkeerde-wachtwoordtest opnieuw als geslaagd bevestigd. Offlineacceptatie blijft open.
- Fix de WebAuthn-acceptatietestweergave op Safari door expliciete, contrastrijke lichte kleuren voor pagina, invoervelden en knoppen te gebruiken; voeg een CSS-contracttest toe.
- Normaliseer de onjuiste-wachtwoordmelding in de geïsoleerde acceptatiefixture naar hetzelfde `WrongPasswordError`-contract als de productiekluis; voorkom dat een ruwe Web Crypto `OperationError` aan de gebruiker wordt getoond.
- Upgrade all workflow Actions to Node.js 24-compatible releases, pinned to immutable commit SHAs; update the Pages artifact action to v5 so its nested upload-artifact dependency also uses Node 24.
- Add an isolated, manually deployed WebAuthn acceptance fixture using the current biometric/crypto modules; the fixture stores only a password-wrapped synthetic key and makes no runtime API requests.
- Fix manifest checksum generation so it can replace a partial or malformed checksum map in one pass; add regression coverage.
- Validate WebAuthn PRF outputs as exactly 32 bytes before deriving keys or storing passkey enrollment data.
- Hardened release workflow to build and tag the exact workflow-dispatch commit, pinned CI actions to immutable SHAs, made ZIP checksum assets portable, and restricted official releases to stable X.Y.Z SemVer.
- Improved WebAuthn PRF capability detection using `getClientCapabilities()` when available, with actual authenticator-result checks and clearer cancellation/unsupported-platform/password-fallback messages.
- Added an app-specific `pwa-core.lock.json` contract and offline validator for stable SemVer, immutable tag naming, full commit SHA, exact manifest SHA-256, release status, allowlist checksums and local core-file integrity.
- Documenteer de daadwerkelijk actieve main-branch- en tag-rulesets: verplichte PR en `test`-check op `main` (0 approvals wegens één ontwikkelaar/reviewer), plus bescherming van `v*` tegen updates en verwijderingen.
- Initiële extractie van 12 gedeelde JavaScript-modules en basis-CSS uit PWA-Template 1.5.0.
- Manifestvalidatie aangescherpt: canonieke SemVer, broncommit, allowlist, volledige SHA-256-dekking, veilige paden en symlinkcontrole.
- Regressietests toegevoegd voor manifestvalidatie, crypto-/recordcontracten en de deletion ledger.
- 9 geïsoleerde kluiscontracttests toegevoegd; GitHub Actions-run #43213355874 geslaagd.
- 8 geïsoleerde synchronisatiecontracttests toegevoegd; GitHub Actions-run #43213584229 geslaagd.
- 9 WebAuthn PRF-contracttests toegevoegd met nagebootste browserantwoorden; CI-runs #43213798190 en #43213816024 geslaagd.
- Service-worker-precache-validator toegevoegd met tests voor statische entries, ontbrekende bestanden, dubbele entries, dynamische expressies en remote paden; CI-run #43215106266 geslaagd.
- Handmatige releaseworkflow en releasemanifestpoort toegevoegd; voor het eerst gebruikt voor de publicatie van v1.0.0.
- Vóór de publicatie van v1.0.0 bestond nog geen officiële release-tag. De drie pilotapps zijn niet gewijzigd; migraties volgen afzonderlijk na de Core-release.
