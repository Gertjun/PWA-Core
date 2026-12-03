# Optionele reconciliatie van historische gegevens (D28 / Films D11)
Kandidaat v1.7.0, niet uitgebracht. Aanleiding: [Films & Series Backlog PR #1 karakterisatie](https://github.com/Gertjun/Films-Series-Backlog/pull/1#issuecomment-7395192647), 19/19 tests, drie verliesroutes bevestigd. D11 van de app is niet gelijk aan het bestaande Core-besluit D11; centraal D28.

## Contract
Opt-in via `createVault({ ..., validatePayload, reconcilePayload })` of `APP.reconcilePayload` in de singleton. Vereist bestaande synchrone validator. `reconcilePayload(current, incoming, { operation })` retourneert een geldige complete app-payload, of gooit een fout. Beide ontsleutelde inputs zijn gevalideerde geïsoleerde snapshots, context bevat alleen operation. Synchroon, deterministisch, geen I/O, geen externe state, geen tokens. Retourneer een JSON-compatibele payload; bestaande appvalidator blijft verantwoordelijk voor het schema. Core clone't de output en negeert de door de hook aangeleverde __pwaSync; verzamelt verwijdergeschiedenis van beide bronnen en output, past bestaande ledger toe en valideert finale output. Core geeft geen domeingarantie als een app een verliesgevende geldige payload teruggeeft.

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