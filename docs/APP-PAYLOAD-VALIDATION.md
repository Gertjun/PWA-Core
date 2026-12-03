# App-payloadvalidatie — ontwerp en acceptatie (EA-06 / #13)

Status: geïmplementeerde kandidaat, automatische regressie groen; definitieve releaseacceptatie open. Basis: 208062143441b96c2587dfef311ea0843618b87c. Issue #68. Aanleiding: Cryptotracker PR #88, commit 3083c35917cb9072b33a15de389fcae9de2184ee.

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

Voor EA-06 riep de sync-factory prepareSyncData aan vóór het remote bestand is gelezen; die functie kan de lokale ledger en revisie wijzigen. De kandidaat gebruikt een gescheiden plan/commit voor de opt-in route. Alleen een validator in app.merge is onvoldoende: clean downloads omzeilen die functie. De Core-runtime van Cryptotracker start bovendien zelf sync na activatie en bij online/visibility events.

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

## Automatisch acceptatiebewijs – 29 november 2026

Broncommit `efed9962afbccfad17cea292561dbe6f40144410`, PR #69, [run 46312454950](https://github.com/Gertjun/PWA-Core/actions/runs/46312454950): 190 Node-tests geslaagd, 0 gefaald; syntaxis, manifest/allowlist en synthetische Chrome-browsertest groen.

CEA-01 t/m CEA-10: plan/commit en stale-revisioncontrole; eenmalige merge; herstelraces; versleutelde recovery-UI; offline/retry en legacy-contract; snapshot-opslagfout en sync-modi; exacte clean/no-op; unlock/reload-annulering; importraces; metadatafout vóór mutatie en retry. De tests gebruiken fictieve data, geen echte accounts.

## Open releasepoorten en beperkingen

- Bewijs geldt voor deze broncommit, niet voor latere wijzigingen. Tag v1.4.0 en afwezigheid van v1.5.0 gecontroleerd; 21 kandidaatchecksums en CI groen op `41d681b8879a7c1ab7b4e65f8b6848c646e8cc42` (run 46312936276). Release-assets/immutability, formele vrijgave en finale CI op de actuele kandidaat blijven open.
- Geen fysieke Safari/iOS/iPadOS/Windows-passkey- of offline service-worker-acceptatie in deze run. Per app volgt integratie met schema/legacy-validator en eigen tests.
- Metadata en kluisopslag zijn afzonderlijke Storage-writes; geen algemene atomische transactie. De metadatafouttest dekt afwijzing vóór mutatie en upload, niet alle mogelijke crashvensters of een mislukte bevestiging na succesvolle PUT.
- Geen merge, tag, release of app-distributie zonder afzonderlijk akkoord.

## Technische acceptatie en merge

De eigenaar accepteerde EA-06 technisch op 29 november 2026 op `3c8a97ad8f617f71469ea901bb62e1359d59f74a`, inclusief de vastgelegde beperkingen. PR #69 is gemerged naar `c40fbfa9f938366a3661238c3d29cef81677f225`. GitHub-compare toont nul gewijzigde bestanden tussen kandidaat en mergecommit. De eigenaar bevestigde groene CI na merge; de connector gaf geen afzonderlijke post-merge status terug. De releasevoorbereidings-PR zet uitsluitend het manifest gereed; dit publiceert niets. Fysieke platformacceptatie, release-immutability en afzonderlijk publicatieakkoord blijven vereist.


D28 (v1.7.0-kandidaat) voegt optioneel vergelijking van twee gevalideerde snapshots toe bij vervanging; de bestaande validator blijft verplicht en controleert finale output. Zie [reconciliatiecontract](HISTORY-RECONCILIATION.md).
