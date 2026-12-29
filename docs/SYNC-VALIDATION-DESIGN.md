# Minder herhaalde kluiscontroles tijdens synchronisatie

Status: **gebouwd en gemerged met [PR #113](https://github.com/Gertjun/PWA-Core/pull/113), onderdeel van v1.13.0 ([D48](../DECISIONS.md)).** De [onafhankelijke beoordeling van de bouw](https://claude.ai/artifact/Q64LJ6CudjAMYXW6H2PhAr) gaf GO voor de merge en voorwaardelijk GO voor de uitgave. Paragraaf 1 tot en met 9 beschrijven het ontwerp van vóór de bouw; paragraaf 10 beschrijft wat er is gebouwd en gemeten.
Beoordeling van het ontwerp: [oordeel en zes voorwaarden](https://claude.ai/artifact/Hyk8mcniCtpbGNFwrzYwfp) op head `964d972e19adbc89f5cd6fe4694f3ad08d762a76`. De voorwaarden zijn hieronder verwerkt; deze aangepaste tekst is niet opnieuw beoordeeld.
Datum: 28 december 2026.
Basis: PWA-Core `main` op `f6e2969d2182490f846e484e3f7793233b368b7d`; de runtime is gelijk aan v1.12.2.
Aanleiding: verbetering 3 uit [Films issue 6](https://github.com/Gertjun/Films-Series-Backlog/issues/6). Geert koos op 28 december 2026 om verbetering 1 en 2 te bouwen en verbetering 3 alleen te ontwerpen.

## 1. Kern

Bij een samenvoegende synchronisatie roept Core de app-validator twaalf keer aan. Vijf aanroepen beoordelen gegevens die nieuw zijn of net zijn veranderd. De andere zeven beoordelen opnieuw een momentopname die Core al had goedgekeurd en die niemand buiten Core kan wijzigen.

Voorstel: Core onthoudt per momentopname dat die is goedgekeurd en **bevriest** die momentopname volledig. De JavaScript-engine weigert dan elke latere wijziging. Alleen zo'n bevroren momentopname hoeft niet opnieuw te worden gecontroleerd. Bij twijfel volgt de volledige controle van nu.

Alle gegevens van buiten Core en alle uitkomsten van app-code blijven volledig gecontroleerd. Kluisformaat, versleuteling, schema en foutafhandeling veranderen niet.

Twee punten vooraf:

- **Het voorstel haalt het doel van 60 seconden niet aantoonbaar.** Zie paragraaf 6.
- **Er zit in v1.12.2 een fout die eerst weg moet.** Drie functies wijzigen de actuele gegevens ter plekke, vóór de controle. Zie paragraaf 3.

## 2. Wat elke controle nu garandeert

`checkedPayload` doet drie dingen: een eigen kopie maken (isolatie), een tweede kopie aan de validator geven, en alleen bij exact `true` de eerste kopie teruggeven. Vervalt een controle, dan moet dus ook de isolatie op een andere manier geregeld zijn.

Volgorde bij uitkomst `merged`, met regels in `js/core/vault-factory.js` op de basiscommit:

| # | Plaats | Wat wordt gecontroleerd | Garantie nu | Voorstel |
| --- | --- | --- | --- | --- |
| 1 | begin sync, `assertValidPayload` (288) | actuele gegevens | geen netwerkverkeer met een ongeldige kluis | vervalt als de momentopname is goedgekeurd en bevroren |
| 2 | `decryptRemote` (712) | ontsleutelde externe gegevens | een juiste sleutel is geen bewijs van geldige inhoud | **blijft** |
| 3 | begin plan (793) | actuele gegevens | als 1, na het wachten op het netwerk | vervalt, zelfde voorwaarde als 1 |
| 4 | `prepared` (801) | lokale gegevens met bijgewerkte apparaat- en verwijderadministratie | Core heeft gewijzigd; de app-merge krijgt geldige invoer | **blijft** |
| 5 | `raw` (806) | dezelfde gegevens als 2 | de aanroeper kan ze tussen 2 en 5 hebben gewijzigd | vervalt alleen als ze Core niet verlaten (4.3) |
| 6 | `migrated` (817) | uitkomst van app-migratie | app-code is niet vertrouwd | **blijft** |
| 7 | uitkomst van app-merge (819) | uitkomst van app-code | de verwijderadministratie mag geen ongeldige uitkomst verhullen | **blijft** |
| 8 | `plan.next` (824) | definitieve gegevens na Core-bewerking | dit is wat wordt opgeslagen en geüpload | **blijft** |
| 9 | `commitValidatedSync` (836) | dezelfde gegevens als 8 | het plan kan buiten Core zijn aangepast | vervalt alleen voor een door Core uitgegeven, privé bewaard plan (4.4) |
| 10 | `installRemote` (723) | dezelfde gegevens als 8 | functie is ook langs andere routes bereikbaar | vervalt voor een goedgekeurde momentopname |
| 11 | `persist` (246) | actuele gegevens | geen opslag van ongeldige gegevens | vervalt, zelfde voorwaarde als 1 |
| 12 | vóór upload (288) | actuele gegevens | geen upload van ongeldige gegevens | vervalt, zelfde voorwaarde als 1 |

Drie waarnemingen:

- Controle 7 en 8 lijken dubbel, maar zijn dat niet. De verwijderadministratie kan een ongeldig record weghalen, waarna alleen 7 de fout nog ziet. `APP-PAYLOAD-VALIDATION.md` eist dit uitdrukkelijk.
- Controle 12 kijkt naar de gegevens in het geheugen, **niet** naar de versleutelde envelop die wordt geüpload. De band tussen die twee komt van `flush` en de vergelijking van `getRevision` en `getPersistedRevision`. Die blijven ongewijzigd. De beoordeling vond één uitzondering: loopt een opslag nog tijdens `changePassword`, dan kan de oude inhoud de nieuwe overschrijven terwijl beide revisies gelijk zijn. Dat is een bestaande fout. Controle 12 ziet haar niet en dit ontwerp maakt haar niet erger; de reparatie vraagt een eigen akkoord.
- Geen van de controles ziet verschil tussen gegevens in het geheugen en hun JSON-vorm. Keurt een validator bijvoorbeeld `NaN` goed, dan wordt dat bij opslaan `null`. Dit ontwerp verandert dat niet.

Aantal validatoraanroepen per uitkomst, geteld met een kleine synthetische kluis:

| Uitkomst | Nu, met `reconcilePayload` | Voorstel | Nu, alleen validator | Voorstel |
| --- | ---: | ---: | ---: | ---: |
| Geüpload, nog geen extern bestand | 8 | 1 | 8 | 1 |
| Al actueel | 7 | 2 | 7 | 2 |
| Geüpload, extern ongewijzigd | 10 | 2 | 10 | 2 |
| Opgehaald | 14 | 6 | 12 | 5 |
| Samengevoegd | 12 | 5 | 12 | 5 |
| Hersteld (force) | 13 | 4 | 11 | 4 |

## 3. Bestaande fout: gegevens worden vóór de controle gewijzigd

In v1.12.2 schrijft `applyDeletionLedger` in de geneste objecten van zijn invoer. Drie functies geven daar de actuele gegevens of delen ervan aan door:

- **`deactivateSyncDevice`** (910): weigert de validator, dan blijft de revisie gelijk, maar het geneste record is al uit het geheugen verdwenen. Lukt daarna een andere opslag, dan kan dat verlies blijvend worden.
- **`prepareSyncData`** (782): het geheugen wijzigt zonder nieuwe revisie en zonder opslag. De functie vergelijkt met de al gewijzigde gegevens en ziet daardoor geen verschil.
- **`mergeRemoteData`** (866) zonder validator: dezelfde fout, gevonden in de reparatiethread en nagebootst door de beoordelaar.

De eerste twee zijn ook door de auteur nagebootst. De fout treft alleen geneste lijsten met records die een ID hebben. De beoordelaar vond in de onderzochte appcode geen geneste lijsten met verwijdermarkeringen; importrapporten in Energieverbruik zijn niet volledig nagelopen.

De reparatie staat in [PR 105](https://github.com/Gertjun/PWA-Core/pull/105). `applyDeletionLedger` kopieert daar alleen gewijzigde delen en schrijft niet meer in de records van zijn invoer. Gevolgen voor dit ontwerp:

1. PR 105 moet zijn beoordeeld en gemerged vóór de bouw. Zonder die reparatie geeft bevriezen een fout bij `deactivateSyncDevice`, ook bij een gewone geneste lijst.
2. Een vlag "deze revisie is goedgekeurd" is onvoldoende: de fout laat zien dat inhoud kan wijzigen zonder nieuwe revisie.
3. De uitkomst kan ongewijzigde lijsten en records met de invoer delen. Een nieuw buitenste object bewijst dus geen eigendom.

## 4. Ontwerp

### 4.1 Goedgekeurde momentopname

Elke kluisinstantie krijgt een privé `WeakSet`, hier `attested`. Een object komt er alleen in als aan alles is voldaan:

1. Core is de enige eigenaar: zelf gekopieerd, zelf ontsleuteld of zelf opgebouwd uit zulke delen, en geen verwijzing is ooit aan app-code of een aanroeper gegeven.
2. De validator gaf exact `true` op een aparte kopie van precies deze inhoud.
3. De inhoud bestaat alleen uit gewone objecten, gewone arrays en enkelvoudige waarden, zonder gedeelde of circulaire verwijzingen.
4. Daarna is alles diep bevroren, zonder tussenliggende `await`.

**Eén functie die markeert.** Alleen deze functie voegt iets toe aan `attested`. Zij controleert de vorm, roept de validator aan, bevriest en markeert in één doorlopende stap. Standaard maakt zij eerst een eigen kopie. Die kopie vervalt alleen als ook alle invoer waaruit de gegevens zijn opgebouwd volledig privé was. Dat geldt voor `prepared` in `planValidatedSync`, omdat de lokale gegevens daar vooraf worden gekopieerd. Het geldt niet voor `deactivateSyncDevice`: die uitkomst deelt records met de actuele gegevens en houdt de volledige controle met kopie.

Voldoet een momentopname niet aan punt 3, bijvoorbeeld door een `Map` of `Date`, dan wordt zij niet gemarkeerd en gelden alle controles van nu. `Object.freeze` beschermt de inhoud van zulke objecten namelijk niet. De vorm wordt volledig getoetst voordat iets wordt bevroren.

De markering hoort bij het object, niet bij een revisienummer. Nieuwe gegevens zijn een nieuw object en beginnen dus zonder markering. Vergrendelen, resetten en herladen vragen geen aparte opruimstap. De markering wordt nooit opgeslagen, geëxporteerd of tussen kluizen gedeeld.

### 4.2 Actuele gegevens (controle 1, 3, 10, 11 en 12)

- Elke route die gegevens installeert, markeert de al gecontroleerde momentopname.
- `assertValidPayload` controleert altijd eerst of de kluis open is. Daarna keert de functie direct terug bij een gemarkeerde momentopname en controleert zij anders volledig.
- `persist` mag de bevroren momentopname zonder kopie versleutelen. Zonder markering blijft de huidige controle, zonder validator de huidige kopie.
- Een schrijffout op een bevroren object kan een veldnaam bevatten. Core vervangt zo'n fout door een algemene fout zonder veldnaam of inhoud.
- `getData` en `beginDataUpdate` blijven een losse, wijzigbare kopie geven. Zonder validator verandert niets en wordt niets bevroren.

### 4.3 Externe gegevens blijven binnen Core (controle 5)

Een nieuwe functie `openRemoteForSync(envelope, sha)` ontsleutelt en controleert, en geeft daarna alleen een bevroren verwijzing met het schemanummer terug. De gegevens zelf staan in een privé `WeakMap`. `planValidatedSync` accepteert die verwijzing naast het bestaande `remoteData`.

- Een onbekende, nagemaakte of al gebruikte verwijzing wordt geweigerd. Een verwijzing geldt één keer en hoort bij precies één kluisinstantie, sessie, sleutel, envelop en `sha`. Bij het vastleggen moeten envelop en `sha` dezelfde zijn als bij het openen.
- Het schemanummer gaat ongewijzigd terug, ook als het ontbreekt of een onverwacht type heeft. De versiegrens werkt daardoor als nu.
- `decryptRemote` en `remoteData` blijven bestaan, met alle controles. Vaste Lasten gebruikt `decryptRemote` rechtstreeks.
- `sync-factory.js` gebruikt de nieuwe functie alleen als de kluis die aanbiedt. De adapter in `indexeddb-vault-session.js` moet haar doorgeven; anders blijft de route veilig maar minder snel.
- Core voegt de verwijderadministratie toe aan een nieuw buitenste object en wijzigt de gecontroleerde inhoud niet.

Bijkomend voordeel: de ontsleutelde externe gegevens komen niet meer in `sync-factory.js`.

### 4.4 Plan blijft privé (controle 9)

Core bewaart het echte plan privé en geeft een plan terug waarvan `next` pas bij opvragen een losse kopie maakt. Bij het vastleggen telt alleen het privé plan. Een plan blijft eenmalig en gebonden aan revisie en apparaat-ID.

Met `reconcilePayload` werkt dit al zo. Voor apps met alleen een validator is het een kleine contractwijziging: aanpassingen aan een uitgegeven plan tellen niet meer mee, waar ze nu na controle worden opgeslagen. Een zelfgemaakt plan volgt daar de huidige route met volledige controle. Een verbruikt plan mag niet op een zelfgemaakt plan lijken: Core houdt verbruikte plannen apart bij in een `WeakSet` en weigert ze altijd. In de onderzochte hoofdbranches van de apps is geen eigen gebruik van plannen gevonden.

### 4.5 Kopieën

App-merge en app-migratie krijgen, net als nu, wijzigbare objecten. Die invoer wordt daarom nooit gemarkeerd of bevroren. Uitkomsten van app-code worden altijd eerst gekopieerd, omdat de app een verwijzing kan bewaren. Alleen als alle invoer volledig privé was, vervalt de eerste van de twee kopieën (4.1).

## 5. Wat vervalt en welke risico's blijven

| Risico | Nu | Na het voorstel | Beheersing |
| --- | --- | --- | --- |
| Core wijzigt een goedgekeurde momentopname per ongeluk | een latere controle merkt het soms, als het resultaat ongeldig is; een geldige maar foute wijziging blijft onopgemerkt | de wijziging mislukt direct met een fout | bevriezen, plus reparatie uit paragraaf 3 |
| Een toekomstige wijziging in Core markeert te vroeg | niet van toepassing | een ongeldige momentopname kan worden opgeslagen en geüpload | één functie die markeert, tests die overgeslagen controles alsnog uitvoeren (paragraaf 8), verplichte review bij wijziging |
| De validator hangt af van tijd, instellingen of andere toestand | een latere aanroep kan alsnog weigeren | dezelfde momentopname wordt niet opnieuw beoordeeld | het contract eist al een deterministische validator; per app nalopen vóór integratie |
| Fout in geheugen of engine | herhaling kan die toevallig vinden | die kans is kleiner | aanvaard restrisico; AES-GCM beschermt alleen na versleuteling |
| Kwaadaardige code in dezelfde pagina | geen bescherming: die code kan de sleutel gebruiken | gelijk | buiten het dreigingsmodel van deze controles |
| Een app rekent op wijzigbare gegevens | niet van toepassing | een fout bij schrijven in een bevroren object | bevroren objecten verlaten Core nooit |

Ongewijzigd blijven: de controle bij ontgrendelen, importeren, herstellen, herladen en opslaan van app-wijzigingen; schemagrens; revisie-, sessie- en apparaatcontroles; opslagbevestiging vóór upload; de conflictcontrole van GitHub via `sha`; en stoppen zonder opslag of upload bij een fout.

## 6. Gemeten effect

Voor dit ontwerp is een wegwerpproef gemaakt buiten de repository. Die is niet bedoeld als implementatie en wordt niet aangeboden voor merge.

Grote testset van Films (5.000 titels, 50.000 afleveringen, 150.000 gebeurtenissen), Films-branch `feature/phase-0-design` op `e2297c1`, uitkomst `merged`, Node 22, heap 3072 MiB, geheugenopslag en nagebootste GitHub:

| Variant | Drie metingen (s) | Mediaan (s) | Validatoraanroepen | Volledige kopieën |
| --- | --- | ---: | ---: | ---: |
| v1.12.2 | 80,8 / 87,4 / 82,5 | 82,5 | 12 | 32 |
| Proef met dit voorstel | 47,8 / 44,9 / 46,0 | 46,0 | 5 | 13 |
| Proef met dit voorstel en base64 in blokken | 49,2 / 41,0 / 52,6 | 49,2 | 5 | 13 |

Kopieën zijn alle aanroepen van `structuredClone`, ook die van enveloppen en in app-code. De kopie die verbetering 2 schrapt, is in beide proeven al weg. Bevriezen kostte ongeveer 0,1 seconde.

De winst is lokaal ongeveer 36 seconden, of 44%. Omgerekend naar de 103 seconden in CI komt de synchronisatie uit op ongeveer 57 seconden, met een spreiding van 53 tot 61. **Dat is een schatting rond de grens van 60 seconden en geen bewijs dat het doel wordt gehaald.** Base64 in blokken gaf in deze proef geen aantoonbare extra winst: de spreiding is groter dan het verschil. De aparte bouw van verbetering 1 moet dat zelf meten.

De metingen liepen op één machine, deels naast lichte andere taken. Het proces gebruikte in alle varianten ruim 4 GB geheugen, inclusief de nagebootste GitHub. Het voorstel lost geheugengebruik dus niet op.

Alle metingen gaven dezelfde inhoudshash, lokaal en in de ontsleutelde upload. Een bijgewerkte versie van de proef, met 4.4 en een eenvoudige eigen reparatie van twee functies uit paragraaf 3, slaagde voor alle 264 bestaande Node-tests van Core. Een eerdere versie faalde op AC6, omdat `plan.next` bevroren naar buiten kwam; daarom schrijft 4.4 een losse kopie voor. De tijdmeting is met die eerdere versie gedaan; de verschillen raken de route `merged` alleen bij het aanmaken van het plan. De voorwaarden uit de beoordeling en PR 105 zaten niet in de proef.

Niet gemeten: browser, IndexedDB, iPhone, iPad, echt netwerk en CI.

## 7. Alternatieven

| Alternatief | Oordeel |
| --- | --- |
| A. Niets doen | Geen nieuw risico, maar het doel blijft ver weg. |
| B. Alleen onthouden welke revisie is gecontroleerd | Kleinste wijziging, maar vertrouwt erop dat Core nooit ter plekke wijzigt. Paragraaf 3 laat zien dat dit nu niet klopt. Afgeraden. |
| **C. Markeren en bevriezen** | **Aanbevolen.** De engine dwingt af dat goedgekeurde gegevens gelijk blijven. |
| D. Hash van de inhoud vergelijken | Vindt wijzigingen, maar elke vergelijking moet alle gegevens weer omzetten naar JSON. Minder winst en geen voorkoming. |
| E. C met één extra volledige controle vlak vóór opslag | Vangt een te vroege markering alsnog af. Kost één validatoraanroep en één kopie, lokaal ongeveer 2 tot 4 seconden. Volgens de beoordeling niet nodig, omdat de voorwaarden in 4.1 en paragraaf 8 de oorzaak aanpakken. |
| F. De validator de echte momentopname geven | Scheelt nog een kopie per controle, maar breekt validators die hun invoer wijzigen. Afgewezen. |
| G. Alleen gewijzigde records controleren | Meeste winst, maar regels over records heen vragen een nieuw contract per app. Buiten deze opdracht. |

## 8. Voorwaarden voor een latere bouw

Bouwen vraagt een apart akkoord van Geert. Volgorde: PR 105, verbetering 1 en 2 ([PR 103](https://github.com/Gertjun/PWA-Core/pull/103)), daarna dit voorstel in een eigen PR die apart is terug te draaien. Naar verwachting is dit een MINOR-versie, omdat er een functie bij komt.

Minimale tests, naast alle bestaande:

1. De aantallen uit paragraaf 2 per uitkomst, met en zonder `reconcilePayload`.
2. Ongeldige invoer bij controle 2, 4, 6, 7 en 8 apart: geen opslag, geen nieuwe revisie, geen upload.
3. Een ongeldig merge-record dat de verwijderadministratie zou weghalen, wordt nog steeds geweigerd.
4. App-code die invoer, uitkomst, plan of `getData` achteraf wijzigt, verandert de kluis niet.
5. Elke geïnstalleerde momentopname is tot in de diepste laag bevroren; schrijven geeft een fout.
6. `Map`, `Date`, gedeelde en circulaire verwijzingen krijgen geen markering en volgen de volledige controle.
7. Nagemaakte, hergebruikte en na vergrendelen gebruikte verwijzingen en plannen worden geweigerd.
8. Lokale wijziging, vergrendeling, opslagfout en conflict op elk wachtmoment, inclusief opnieuw proberen.
9. De fout uit paragraaf 3, voor alle drie de functies.
10. Een kluis zonder validator houdt exact het huidige gedrag en wordt niet bevroren.
11. Dezelfde route via de IndexedDB-sessie en in Chromium; daarna de volledige D18-meting van Films.
12. Bij elke overgeslagen controle draait in de tests de validator alsnog en wordt de inhoud vergeleken met de goedgekeurde inhoud. Deze extra stap zit alleen in de tests, niet in de app.
13. Een verbruikt plan wordt geweigerd, ook zonder `reconcilePayload`. Een verwijzing met een andere envelop of `sha` wordt geweigerd.
14. `assertValidPayload` geeft op een vergrendelde kluis nog steeds een fout.
15. Fouten bij schrijven in bevroren gegevens bevatten geen veldnamen of inhoud.

## 9. Uitkomst van de onafhankelijke beoordeling

Oordeel op 28 december 2026: **voorwaardelijk go**, door Claude in een andere thread dan die van de auteur. Het [rapport](https://claude.ai/artifact/Hyk8mcniCtpbGNFwrzYwfp) bevat bewijs en beperkingen.

| Voorwaarde | Verwerkt in |
| --- | --- |
| 1. Eerst de reparatie uit PR 105 | paragraaf 3 en 8 |
| 2. Eén functie die markeert, standaard met eigen kopie | 4.1 en 4.5 |
| 3. Een verbruikt plan blijft geweigerd | 4.4, test 13 |
| 4. Bindingen van sessie, sleutel, envelop en `sha` | 4.2 en 4.3, test 13 en 14 |
| 5. Geen veldnamen in fouten | 4.2, test 15 |
| 6. Tests controleren de overgeslagen controles | paragraaf 8, test 12 |

De beoordelaar vond geen route waarlangs actuele gegevens van een kluis met validator buiten Core komen, en geen garantie die door dit ontwerp verloren gaat.

Het rapport noemt ook drie andere bestaande fouten en een kleiner punt over de verwijderadministratie bij app-merge. Die vallen buiten dit ontwerp en PR 105 en vragen een eigen besluit.

## 10. Bouw en metingen

Gebouwd op `main` van v1.12.3 (`cc7808278359d45dad38e49e05126236341964ab`), waarin de reparatie uit PR 105 al zit. De code staat vooral in `js/core/vault-factory.js`. Alleen `attest` markeert een momentopname. `openRemoteForSync` houdt de externe gegevens binnen Core.

Keuzes die het ontwerp open liet:

- App-merge krijgt het voorbereide object zelf, net als voorheen. In dat geval wordt dat object wel gecontroleerd, maar niet bevroren of gemarkeerd.
- Het teruggegeven plan heeft een kopie in `next`, die pas ontstaat als iemand die leest. Core slaat altijd het eigen origineel op, bij elke kluis met een validator.
- Een `TypeError` van Core zelf wordt `SnapshotIntegrityError`, zonder veldnamen. Een fout uit `merge` of `migrate` van de app blijft ongewijzigd.
- Een kluis zonder validator houdt het bestaande gedrag.

Aanroepen van de validator per synchronisatie, met en zonder `reconcilePayload`, met synthetische gegevens:

| Uitkomst | v1.12.3 | 1.13.0 |
| --- | ---: | ---: |
| Eerste upload | 8 / 8 | 1 / 1 |
| Al actueel | 7 / 7 | 2 / 2 |
| Alleen lokaal gewijzigd | 10 / 10 | 2 / 2 |
| Opgehaald | 14 / 12 | 6 / 5 |
| Samengevoegd | 12 / 12 | 5 / 5 |
| Na herstel | 13 / 11 | 4 / 4 |

Grote testset van Films, zelfde opzet als in paragraaf 6, om en om gemeten:

| Versie | Drie metingen (s) | Mediaan (s) | Validatoraanroepen | Aanroepen van `structuredClone` |
| --- | --- | ---: | ---: | ---: |
| v1.12.3 | 75,9 / 80,4 / 83,7 | 80,4 | 12 | 31 |
| 1.13.0 | 39,7 / 43,3 / 44,2 | 43,3 | 5 | 14 |

Dat is lokaal 46% korter. Alle zes metingen gaven dezelfde inhoudshash. **Het doel van 60 seconden in CI is hiermee niet bewezen**; dat vraagt de volledige D18-meting van Films met een uitgegeven Core-versie. Niet gemeten: iPhone, iPad, Safari, Windows en een echt netwerk.

Twee bestaande tests zijn aangepast, omdat ze het oude gedrag vastlegden:

- `tests/persist-snapshot.test.js`: bij het opslaan wordt een goedgekeurde, bevroren momentopname niet opnieuw gecontroleerd of gekopieerd. Gegevens die niet volledig te bevriezen zijn, worden dat nog wel.
- `tests/browser-indexeddb/focus.mjs`: de proef telt kopieën van kluisgegevens in het geheugen en eiste er tijdens een synchronisatie meer dan ervoor. Dat waren er drie; een daarvan was een extra kopie van Core die nu vervalt. De proef eist nu precies twee: de sessie en de bewaarde kopie van het scherm. Zonder die bewaarde kopie zakt de proef; dat is nagegaan. De eis dat de bewaarde kopie daarna verdwijnt, is gelijk gebleven.
