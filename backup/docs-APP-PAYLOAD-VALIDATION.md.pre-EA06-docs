# App-payloadvalidatie — ontwerp en acceptatie (EA-06 / #13)

Status: ontwerp, niet geïmplementeerd. Basis: 208062143441b96c2587dfef311ea0843618b87c. Issue #68. Aanleiding: Cryptotracker PR #88, commit 3083c35917cb9072b33a15de389fcae9de2184ee.

## Contractvoorstel

Optionele synchrone, deterministische validator per vault-instantie; geen app-datamodel in Core. Een validator ontvangt een geïsoleerde kopie en geeft uitsluitend true voor geldige data. False, exceptions en Promise-resultaten worden fail-closed afgewezen met generieke PayloadValidationError, zonder inhoud of geheimen in logs. Zonder validator blijft het bestaande contract intact. Onderzoek expliciete configuratie via singletonfacade en multi-vault-factory. Houd rekening met __pwaSync, app-schema en migratie van oude gegevens; validatie van ruwe legacy-input en actuele output kan verschillende regels vereisen. Geen wijziging in encryptie of envelope-formaat.

## Gecontroleerde grenzen

| Route | Vereiste controle |
| --- | --- |
| create / setData | vóór geheugenmutatie, revisie, metadata en persist; isoleer input |
| importEnvelope / importEnvelopeWithKey | na decryptie, vóór eerste opslagwrite |
| restoreBackup | bron en gereconcilieerde uitkomst vóór installatie; bestaande kluis behouden bij afwijzing |
| unlock / reload | bestaande ongeldige payload niet als normale schrijfbare sessie openen; ontwerp versleutelde read-only herstelroute |
| decryptRemote / reconcileRemoteData / mergeRemoteData | remote bron en gemigreerde/samengevoegde output; schema-gate behouden |
| adoptRemote | valideer finale payload; bij keepLocal=false ook de daadwerkelijk opgeslagen envelope consistent houden |
| captureDeletionHistory / prepareSyncData / deactivateSyncDevice | valideer vóór mutatie; controleer dat metadata en verwijderledger geen ongeldige bron maskeren |
| sync upload / force restore / clean download | voorkom PUT van ongeldige payload, ook buiten app-runtime; hercontroleer revisie bij races |

Huidige sync-factory roept prepareSyncData aan vóór het remote bestand is gelezen; die functie kan de lokale ledger en revisie wijzigen. Om bij een ongeldige remote bron ook lokale metadata ongewijzigd te houden is een gescheiden preflight/commit of equivalente transactiestrategie nodig. Alleen een validator in app.merge is onvoldoende: clean downloads omzeilen die functie. De Core-runtime van Cryptotracker start bovendien zelf sync na activatie en bij online/visibility events.

## Uitvoeringsvolgorde

1. Contract en synthetische tests voor lokale create/setData/import en isolatie van gegevensreferenties.
2. Remote input, migratie/merge, ledger en alle sync-paden; race- en opslagfouttests.
3. Veilige herstelroute voor reeds beschadigde lokale kluizen; vergrendeling en export van versleutelde herstelkopie.
4. Integrale browserregressie, contractdocumentatie, manifest/checksums en releasevoorbereiding volgens SemVer. Versienummer pas vaststellen na controle actuele releases en parallelle wijzigingen.
5. Afzonderlijke Cryptotracker-integratie met eigen validatieregels en praktijktests; andere apps afzonderlijk beoordelen.

## Acceptatie

- Geldige data volgt bestaande gedrag; apps zonder validator ondervinden geen contractbreuk.
- Ongeldige lokale input, remote input en ongeldige merge/migrate-output worden afgewezen vóór destructieve mutatie. Test zowel clean, dirty, force en nieuw remote bestand als offline/retry.
- Bewijs met synthetische data: geen ongeldige PUT, geen verlies van bestaande versleutelde kopie, revisies en metadata volgens contract, geen terugkeer verwijderde records, geen bypass via muteerbare referenties of races.
- Gevalideerde herstelroute behoudt toegang tot oorspronkelijke versleutelde bestanden; geen automatische reparatie of verwijdering.
- Geen productiegegevens, app-repositorywijzigingen, merge of release zonder afzonderlijke toestemming.
