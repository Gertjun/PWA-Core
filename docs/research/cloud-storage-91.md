# C-CLOUD · keuze van opslag voor de PWA’s

2 januari 2027 · [#91](https://github.com/Gertjun/PWA-Core/issues/91#issuecomment-8291222494) · haalbaarheid en advies, geen nieuwe norm of implementatievrijgave.

## Besluitvoorstel

Behoud de werkende GitHub-route en offlinewerking per app. Onderzoek Google Drive eerst voor de persoonlijke kluis van Vaste Lasten. Het voordeel is een afgeschermde appmap met een wijzigingenlijst die een kleine machtiging ondersteunt. De keerzijde is dat de eigenaar de map kan verwijderen en dat opnieuw verbinden een gebruikershandeling kan vragen. Een gedeelde kluis mag hier niet ongemerkt terechtkomen.

Laat PWA-Core de overeenkomstige opslaghandelingen voor alle apps onderzoeken. De app blijft eigenaar van betekenis, validatie, conflictoplossing en gebruikersbesluiten. Kies één actieve synchronisatiebron per kluis. Een versleutelde export is een onafhankelijke reservekopie. Bij uitval blijft de gekozen bron zichtbaar en stopt de overdracht. Geen stille wissel.

## Vergelijking voor een statische webapp

| Route | Gebruik, toegang en capaciteit | Hervatten en aandachtspunten |
| --- | --- | --- |
| Bestaande GitHub-route | Geen nieuwe accountkoppeling voor bestaande gebruikers. [Contents](https://docs.github.com/en/rest/repos/contents) ondersteunt het lezen van bestanden boven 100 MB niet. Dit is geen veilige kluislimiet. | Gebruik de bestaande revisiecontrole. Base64 kost circa een derde extra bytes vóór JSON. [Multipart #84](https://github.com/Gertjun/PWA-Core/pull/84) is een apart ontwerp. Geen prestatie- of privacywinst veronderstellen. |
| Google Drive | [Appmap](https://developers.google.com/workspace/drive/api/guides/appdata) met alleen drive.appdata. Delen is geblokkeerd. Controleer beschikbare accountopslag en [API-quota](https://developers.google.com/workspace/drive/api/guides/limits) apart. De standaardlaag van de API kent gebruiksgrenzen zonder Cloud-kosten. | [Hervatbare upload](https://developers.google.com/workspace/drive/api/guides/manage-uploads) bij onderbrekingsrisico. Gebruik een [vooraf verkregen ID](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds) voor dezelfde opdracht. Lees na een onzeker antwoord de inhoud terug. [Browsertoegang](https://developers.google.com/identity/oauth2/web/guides/use-token-model) kan na verlopen opnieuw een klik vereisen. |
| OneDrive | [Appmap](https://learn.microsoft.com/graph/onedrive-sharepoint-appfolder) met Files.ReadWrite.AppFolder en toestemming. Telt mee in het accountquotum. Eigenaar kan bestanden wijzigen of wissen. | [Uploadsessies](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0) ondersteunen hervatten. De machtigingstabel van [delta](https://learn.microsoft.com/en-us/graph/api/driveitem-delta?view=graph-rest-1.0) vermeldt voor persoonlijk gebruik Files.Read. Werking met alleen de appmap is onvoldoende aangetoond. Geen bredere toestemming als standaardoplossing. |
| iCloud | Voorkeur bij gelijkwaardige haalbaarheid. [CloudKit JS](https://developer.apple.com/documentation/cloudkitjs) vraagt een bestaande CloudKit-app en webdiensten. Extra ontwikkel- en beheerlast. | [iCloud Drive in Windows](https://support.apple.com/nl-nl/guide/icloud-windows/icwddbc813bd/icloud) en Bestanden op iPhone/iPad zijn mogelijke handmatige exportroutes. Een bestand kiezen bewijst geen automatische PWA-synchronisatie. |
| Lokaal met eigen export | Geen cloudaccount vereist. Beschikbare apparaatopslag en herstelkopie vooraf controleren. | Offline zelfstandig bruikbaar mits de app dit ondersteunt. Geen automatische uitwisseling tussen apparaten. Toets herstel met een onafhankelijke kopie en bewaar de bron. |

Geen opslagabonnement, betaalde API-laag of externe test geautoriseerd. Prijs van extra capaciteit en feitelijke vrije ruimte zijn onbekend. Geen van de onderzochte routes heeft hier bewijs voor EU-verwerking inclusief metadata, bewaartermijnen, verwijdering en onafhankelijk beheer van intrekking. Ook [GitHub-regiokeuze](https://docs.github.com/en/enterprise-cloud@latest/admin/data-residency/about-storage-of-your-data-with-data-residency) sluit verwerking buiten de regio niet categorisch uit.

## Wat de lokale proeven wel en niet aantonen

- [B04](https://github.com/Gertjun/PWA-Core/pull/121) toont in één proces dat herstel van alle rollen tegelijk ingetrokken toegang kan herstellen. Een kopie van uitsluitend bestanden mag rechten en actuele herstelreferentie niet terugzetten. Eerder ontvangen gegevens kunnen lokaal blijven staan.
- [B05](https://github.com/Gertjun/PWA-Core/blob/52eb144a85198a7a589675dc155d0cc176da0343/research/vl-gate-b05/probe.js#L59-L75) herstelt een wachtrij in Chromium met een gesimuleerde dienst. Bij een lege wachtrij keert syncOne terug vóór de eerste leesactie. Een wijziging door een ander apparaat wordt dan niet opgehaald. De vaste testdatabase b05 en eigenaarcontrole leveren geen bewijs voor isolatie tussen apps.
- Alleen een andere URL-map vormt geen [aparte browserorigin](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy). Een andere databasenaam voorkomt naamconflicten maar sluit toegang vanuit dezelfde origin niet uit. Toets zowel browserisolatie als afzonderlijke provideridentiteiten. Voor Vaste Lasten blijft de eigen HTTPS-origin uitgangspunt.
- De optie niets wijzigen vermijdt een tweede autorisatiestroom en migratie. Zij lost de nieuwe persoonlijke opslagvraag van Vaste Lasten niet op. Providerkeuze vervangt noch lokale transacties (#83), noch apparaatintrekking en herstel (#88/#89), noch het centrale normbesluit.

## Beoordelingsvragen voor de volgende poort

1. Kan een tweede apparaat met lege wachtrij bij openen, terugkeer naar de app en opnieuw online komen wijzigingen ophalen? [Drive changes.list](https://developers.google.com/workspace/drive/api/reference/rest/v3/changes/list) ondersteunt appDataFolder en drive.appdata. Controleer alle vervolgpagina’s, ook een lege pagina met vervolg. Bewaar de nieuwe voortgangsmarkering pas bij de volledige lokale verwerking. Onderbreek dit op elke pagina en herhaal zonder dubbele boeking.
2. Kunnen twee apps onder hetzelfde gebruikersaccount met gelijknamige kluizen en gelijke opdracht-ID’s elkaars inhoud, voortgang of verwijderingen raken? Controleer ook een gewijzigde accountkeuze tijdens verzending en een late reactie na afmelden. Een verkeerde binding mag niets lokaal bevestigen.
3. Blijven lokale en externe wijzigingen met dezelfde basis beide beschikbaar voor beoordeling, ook na een late wijziging of verloren antwoord? Een verdwenen map of een onvolledige lijst mag geen lege administratie veroorzaken. Houd de lokale versleutelde wachtrij vast bij uitval en geef eerlijk aan wanneer opnieuw verbinden nodig is.
4. Kan de gebruiker vooraf de bestemming en reikwijdte controleren, een versleutelde kopie exporteren en terugkeren zonder verlies? Providerwisseling, activering en migratie hebben afzonderlijke toestemming nodig. De vorige bron blijft intact.
5. Meet met dezelfde synthetische referentie- en stresssets per route de werkelijke bytes, upload- en downloadtijd, verwerking, piekgeheugen, opslaggrens en hervattingskosten. Herhaal op iPhone en iPad in Safari én geïnstalleerd, op Windows in Chrome en Edge. Controleer afgebroken toestemming, offline herstart, twee apparaten en vol quotum. Deze metingen en fysieke proeven zijn niet uitgevoerd. De lokale uitzondering bij Vaste Lasten is geen algemene vrijstelling.

## Gevolgen per app

Momentopname van pwa-core.lock.json op main. Verkorte refs dienen voor de inventarisatie. Geen pinadvies of uitspraak over ontwikkelbranches.

| App | Main | Core | Voorwaarde voor latere opt-in |
| --- | --- | --- | --- |
| Vaste Lasten | 829ac326cb | 1.6.1 | Eerste beoogde pilot. Privéloon buiten gedeelde inkomensvelden houden. Geen bestaande kluizen overzetten. |
| Cryptotracker | e61b52958d | 1.6.1 | Koershistorie, verwijdermarkeringen en archief apart toetsen. |
| Energieverbruik | 069bea0e0b | 1.6.1 | Behoud meetreeksen en voorkom dubbele invoer na hervatten. |
| Games Backlog | d80710b849 | 1.6.1 | Controleer gelijktijdige statuswijzigingen en verwijderingen. |
| MW4-CAMO | d556148377 | 1.6.1 | Behoud app-identiteit, koppeling en bestaande herstelroute. |
| Films & Series Backlog | a9079e7b97 | 1.6.0 | De eigen prestatiepoort blijft open. |
| Project Tracker | 724f33c1b8 | 1.6.0 | Behoud revisiecontrole en herstelpreview. |
| Chemical Engineering Toolbox | cd83692bda | 1.8.1 | Standalone Windows blijft zonder internet, GitHub en persoonlijk account werken. |
| PWA-Template | 26ea79857a | 1.12.3 | Alleen startbasis voor nieuwe apps. Geen provider standaard activeren. |

## Volgende beslissing

Vraag uitsluitend akkoord voor een provideronafhankelijk ontwerp met Google Drive als eerste onderzoekskandidaat, bestaande GitHub-opslag als referentie en behoud van offlinewerking. Laat dit afzonderlijk onafhankelijk beoordelen. Een centrale proef, externe koppeling, officiële Core-release en opt-in per app volgen elk hun eigen vrijgave. Dit advies wijzigt geen programmagewicht, norm, bestaande acceptatie of productieconfiguratie.
