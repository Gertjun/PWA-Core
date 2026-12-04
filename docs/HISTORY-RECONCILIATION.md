# Optionele reconciliatie van historische gegevens (D28 / Films D11)
Kandidaat v1.7.0, niet uitgebracht. Aanleiding: [Films & Series Backlog PR #1 karakterisatie](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7395192647), 19/19 tests, drie verliesroutes bevestigd. D11 van de app is niet gelijk aan het bestaande Core-besluit D11; centraal D28.

## Contract
Opt-in via `createVault({ ..., validatePayload, reconcilePayload })` of `APP.reconcilePayload` in de singleton. Vereist bestaande synchrone validator. `reconcilePayload(current, incoming, { operation })` retourneert een geldige complete app-payload, of gooit een fout. Beide ontsleutelde inputs zijn gevalideerde geïsoleerde snapshots, context bevat alleen operation. Synchroon, deterministisch, geen I/O, geen externe state, geen tokens. Retourneer een JSON-compatibele payload; ongeldige waarden (o.a. BigInt, NaN, undefined, Date, Map, gaten in arrays, cycli) worden vóór installatie geweigerd; bestaande appvalidator blijft verantwoordelijk voor het schema. Core clone't de output en negeert de door de hook aangeleverde __pwaSync; verzamelt verwijdergeschiedenis van beide bronnen en output, past bestaande ledger toe en valideert finale output. Core geeft geen domeingarantie als een app een verliesgevende geldige payload teruggeeft.

| Route | Gedrag bij opt-in |
|---|---|
| restoreBackup | current = lokale actuele snapshot; incoming = ontsleutelde backup, mogelijk andere sleutel; operation restore. Voor installatie/revisie/metaschrijving. Hook moet herstelbeslissing/checkpoint of weigering modelleren. |
| clean sync download | current = lokale voorbereide snapshot; incoming = gemigreerde remote, operation download. |
| force sync | current = lokale herstelde snapshot; incoming = remote (ruwe schema-versie), operation force. Lokale herstelkeuze respecteren zonder remote-only historie stil te verliezen. |
| dirty merge | bestaande app.merge, geen nieuwe hook; app moet eigen merge ook historieveilig maken. |
| dezelfde remote SHA / geen remote | bestaande upload/up-to-date. |
| directe reconcileRemoteData / reconcileRestoredBackup | dezelfde hook, helper maakt geen vervangende envelope. |
| direct adoptRemote | opt-in geweigerd; gebruik planValidatedSync/commitValidatedSync; oorspronkelijke plan-snapshot eenmalig. |
| create / importEnvelope | opt-in uitsluitend lege lokale kluis; bestaande kluis via restore. importEnvelopeWithKey was al leeg-only. |
| unlock | alleen vanuit vergrendelde sessie voor opt-in. |
| reloadFromStorage | afwijkende externe payload geweigerd en vergrendeld; geen herschrijving. Externe storage overwrite valt buiten exclusieve sessielock; verlies dat al extern is ontstaan is niet terug te draaien. |
| setData / app.migrate | bestaande app-eigen mutatie en validator; app moet zelf historie-invarianten handhaven. |
| reset / nieuwe installatie | expliciet wissen respectievelijk geen bekende lokale historie. Geen rollbackdetectie zonder vertrouwde snapshot. |

Geen hook: bestaande gedrag behouden. Geen envelope-, encryptie-, schema- of formatwijziging. Geen universele append-only garantie: app beslist over causale conflicten, privacyverwijdering en herstel; hook weigert incompatibele schema's. Core's sync schema-gate blijft voor plan; restore kent geen app schemaVersion parameter, dus hook moet incompatibele schema's blokkeren. Core blijft verantwoordelijk voor de ledger, inclusief bestaande hercreatie op nieuwere timestamp. Test alleen synthetische gegevens. Geen Core-publicatie of app-migratie zonder apart akkoord.

## Acceptatie
AC1 opt-in factory/singleton en legacy; AC2 lokale restore met behoud van events en heropening; AC3 clean/force volledige mock sync inclusief PUT en decrypt; AC4 dirty merge blijft werken; AC5 afwijzing voor async/throw/ongeldige output zonder revisie, storage of PUT; AC6 isolatie en ledger; AC7 directe vervangingsroutes; AC8 volledige bestaande CI en manifest. Praktijkplatforms en echte SyncData later.
Aanvullende acceptatie: herstel direct gevolgd door force-sync met remote-only events, afwijzing niet-JSON-uitvoer en ledger-invalidatie, verouderde/gefabriceerde plans, directe helpers en externe reload. Geen garantie bij sleutelverschil tussen actuele remote en teruggezette kluis: normale decryptiefout blijft fail-closed; lokaal herstel met andere sleutel apart getest. Eerste CI op 5e8947c18d60a6995ddb80792ca86237fba9df6c: 206/206 Node en Chromium, manifest 21/21; nieuwe kandidaat vereist eigen CI.

CI 47225783027 op 18d4536: 211/218 geslaagd; 7 geldige reconciliaties afgewezen door foutieve array-indexregex. Correctie naar expliciete [0-9]-klasse en extra regressie voor indices 0–14; geen acceptatie vóór nieuwe volledige CI.

## Technische acceptatie en releasevoorbereiding
Technische kandidaat `a7f36d56d1f18ad2f92bd0ec28d8a895973d421a`, tree `285b0009e97bb141edd376c7d10a4c0af0c97327`, base `1a0d7a17545c956645488300593cf38fe5221047`: [CI 47225926027](https://github.com/Gertjun/PWA-Core/actions/runs/47225926027) 219/219 Node (25 nieuwe D28-contractproeven), manifest 21/21, synthetische Chromium groen. Opdrachtgever accepteert op 4 december 2026 inclusief beperkingen. Releasevoorbereiding verandert geen runtimebestanden of tests van het contract. Manifeststatus `released` is de vooraf vereiste distributiestatus, geen publicatiebewijs. De reguliere read-only CI controleert aanvullend de releasevalidator voor een released manifest. Exacte nieuwe head moet zelfstandig groen zijn. Werkelijke releaseworkflow pas na afzonderlijke toestemming en merge; fysieke platformacceptatie, echte SyncData, niet-ontsleutelbare remote en app-specifieke historie blijven de vastgelegde beperkingen.

## Vervolg D29
D28 v1.7.0 is gepubliceerd. Voor expliciet historiebehoudend herstel met behoud van actuele credentials is de afzonderlijke opt-in D29 ontwikkeld; zie [HISTORY-MERGE-RESTORE.md](HISTORY-MERGE-RESTORE.md). Zonder die opt-in blijft het hierboven beschreven sleutelgedrag gelden.
