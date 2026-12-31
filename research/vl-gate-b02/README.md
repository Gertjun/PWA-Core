# B02 · Vaste Lasten · geïsoleerde S2-proef

[Reservering](https://github.com/Gertjun/PWA-Core/pull/118#issuecomment-8253387393) · [B01](https://github.com/Gertjun/PWA-Core/tree/f4ec52a7990aaee09cee9922c4d90bffe0f6a008/research/vl-gate-b01) · basis b1636a6dca44657603d532986f37c3ee10630d61. Alleen deze map. Geen consument, pin of distributie.

## Lokaal herhalen

Node 24 op Linux met loopback. Vanuit de repository:

```sh
cd research/vl-gate-b02
npm ci --ignore-scripts
npm test
```

Alleen de installatie gebruikt het npm-register. Miniflare start workerd met een SQLite Durable Object en tijdelijke lokale opslag. Geen Wrangler, Cloudflare-login of app nodig. De driver maakt willekeurige testcredentials en verwijdert zijn tijdelijke map na elke test. Het bestaande Core-workflow voert deze aparte npm-suite niet expliciet uit.

## Bewijs in probe.mjs

- protocol controleert afwijzing van onbekende actor, protocol, namaakrol en te grote UTF-8-body. Eén vaste resource en alleen fixture-getallen. De lokale HTTP-driver levert Content-Length. Geen streamingbeveiliging.
- 16 gelijktijdige dispatches op generatie nul eisen precies één winnaar en vijftien conflicten. Alleen het object verhoogt de generatie. De twee laatste schrijfvelden (inhoud en generatie), epoch en resultaat delen transactionSync. De intentie staat er al vóór. Kleine inline SQL-waarde, geen apart blobpad of grote B01-payload.
- abort injecteert een fout tussen UPDATE en resultaat. Na herstart blijft de oude generatie staan en is het ID gebonden. De driver negeert vervolgens het antwoord, start opnieuw en controleert het historische bewijs na een volgende write. Geen echte netwerkbreuk of stroomuitval. ID-bewijzen blijven onbeperkt staan.
- revocation en concurrent revoke testen eigenaar versus apparaat. Intrekking verhoogt epoch en generatie. Een eerdere winnende write vereist een nieuwe intrekking met nieuwe basis en ID. Een al vrijgegeven antwoord blijft buiten bereik.
- cold restore kopieert gesloten SQLite-opslag, trekt in en vergelijkt een recente en oude kopie na herstart. **Negatieve controle** op de oude kopie geeft het ingetrokken apparaat weer 200. Daarom blijft de kandidaat in quarantaine. De fork-proef detecteert ook andere bytes bij gelijke generatie en epoch.
- inspect vergelijkt buiten de herstelmap een vooraf gekende generatie, epoch en exacte testinhoud. Ontbrekend bewijs, onbereikbaarheid of afwijking blokkeren de herstelbeslissing. Match is alleen een vergelijking. Geen promotie. Het controlebestand is een synthetische operatorverklaring op dezelfde machine. De driver beschermt geen directe Worker-call, bewijst geen actuele externe autoriteit en ziet geen teruggedraaide losse intenties met ongewijzigde head.

## Sandboxvoorstel voor Geert · dicht houden

sandbox.example.json is een inactief voorstel. Eén nieuwe Worker vl-b02-isolated in een apart, leeg Workers Free-account. Eén nieuwe SQLite-klasse Gate, binding GATE, migratie b02-v1. Geen routes, workers.dev, previews, logs via Workers Observability, secrets of koppelingen. MODE closed weigert alle verzoeken. Nooit MODE local extern gebruiken.

1. Na afzonderlijk akkoord eerst een besloten providerproef via een tijdelijke interne test-Worker met service binding en één handmatig gestarte testreeks. Geen publieke ingress, cron, dashboard-preview of productiebindings. Alleen Geert als beheerder met MFA, tijdelijk deployrecht beperkt tot het proefaccount, daarna intrekken. Geen gedeelde API-sleutel. Actoren in die reeks uitsluitend synthetisch. Eerst lokale foutinjectie en bearerpad verwijderen en een interne testadapter bouwen. Een publiek endpoint vergt een nieuw besluit met eigen host, [Access Service Auth](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/), uitsluitend één kortlevend servicetoken, standaard weigeren, JWT issuer/audience en ondertekening controleren, daarna token intrekken en weigering bewijzen.
2. Vóór eerste objectcreatie verplicht GATE.jurisdiction("eu").idFromName("vl-personal-01") en uitsluitend die ID via GATE.get. Geen default fallback, geen weur-hint als garantie. Controleer beschikbaarheid op Free vooraf. [EU-jurisdictie](https://developers.cloudflare.com/durable-objects/reference/data-location/) begrenst uitvoering en opslag van het object. Geen EU-bewijs voor Worker-ingress, beheer, telemetrie of alle back-ups. Bij vereiste integrale EU-verwerking blijft de proef dicht.
3. [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) 100.000 requests/dag en 10 ms CPU per HTTP-request. [DO Free](https://developers.cloudflare.com/durable-objects/platform/pricing/) 100.000 requests en 13.000 GB-s per dag, 5 miljoen gelezen en 100.000 geschreven rijen per dag, 5 GB totaal. Dagreset 00:00 UTC. Indexen tellen mee. Bij overschrijding kunnen zelfs starts falen. Geen automatische retry. Alleen Free zonder betaaloptie, overage, extra product of upgrade. Geen betaalde CI-dispatch. Bij twijfel of onvoldoende quota stoppen vóór uitvoering. Proefbudget één reeks van maximaal 100 opdrachten, 4 KiB per verzoek, maximaal één uur. Geen garantie op basis van een budgetalarm.
4. Geert bewaart buiten Cloudflare een afzonderlijk beschermd herstelbewijs. Voor de eerste echte herstelproef eerst writers afsluiten, laatste bevestigde toestand inclusief rechten en operatielog onafhankelijk vastleggen, onzekere uitkomsten blokkeren. [PITR](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) kent een venster van 30 dagen. Controleer beschikbaarheid, bookmark en feitelijke retentie op Free. Herstel alleen in quarantaine, vergelijk tegen extern bewijs, roteer epoch en credentials, controleer oude writers en heractiveer uitsluitend na nieuw akkoord. Bij verlies of verschil dicht blijven. Na de reeks toegang sluiten en verwijdering met Geert afstemmen. Geen directe fysieke verwijdering beloven.

Nog onbewezen zijn live quota, EU-plaatsing, Access, providerherstel, crash- en failovergedrag, onafhankelijke administratie, continue freshnesscontrole, echte authenticatie en apparaatgedrag. Geen productie- of mergeadvies.
