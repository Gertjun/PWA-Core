# D33 / PT-D15 – transactionele opslag
## Basis en inventarisatie
Officiële immutable v1.11.0 373d9587cb36ff03c7bde0dd0182d989de860904. Project Tracker capaciteit CI 47348716805/47349135747: 4.197.132 plaintext bytes, 5.596.504 envelope bytes, localStorage quota; vorige durable bytes intact, pending/recovery only. Geen acceptatie op karakterisering. 
| Pad | Huidige afhankelijkheid | D33 taak |
|---|---|---|
| vault-factory create/import/unlock/reload/persist/reset | sync Storage.getItem/setItem, lokale queue, raw bytebinding | async durable transacties, expliciete bevestiging, geen stale fallback |
| D30 restore preview / D32 begin-commit | epoch, revision, raw envelope/sync/device | async CAS op durable token + sessie, commit/cancel eenmalig |
| sync-factory/planValidatedSync/markSynced | sync metadata, deviceId, revision, persist/flush | data en metadata consistent, upload pas na bevestiging |
| pairing/importEnvelopeWithKey | meerkey writes met compensatie | één atomische vault/device/sync transactie |
| D31 device settings | async encrypt, raw CAS, lifecycle | CAS op complete record, verlies van gelijktijdige settings voorkomen |
| shell setup/unlock/storage event | hasVault sync en directe localStorage | async init, sentinel en fail closed, externe wijziging detecteren |
| biometric-factory | wrapped key record localStorage | behoud sleutel/passkey, migratie/reset apart toetsen |
| session-lock | Web Locks exclusief | vóór open/migratie/commit, geen fallback bij ontbrekende lock |
## M1 geïsoleerde primitive
openIndexedVaultStorage expliciet; DB per prefix, record version 1 met willekeurige revisietoken, state active/staged, exacte JSON bytes van encrypted envelope, syncmetadata allowlist, encrypted device settings, deviceId. Geen apppayload plaintext, structurele check is GEEN cryptografische validatie; integratielaag moet Core validator/decrypt toepassen. Read+CAS+put in één readwrite transactie; resolve pas oncomplete, abort/error weigert, strict durability hint, geen garantie bij OS/crash/eviction. Geen delete, geen fallback. Stale revision en abort test, versionchange sluit, namespace geen browser security boundary. Geen shell/vault-aanpassing behalve quotadiagnose. Staging leest exact legacy bytes onder vereiste exclusieve sessie, verify callback moet decrypt/payload controleren, check bron opnieuw, stage en terugleescontrole; exacte onderbroken staging hervatbaar. Geen bronwrites, staged record niet te promoveren via commit. Crash na stage laat legacy autoritatief. **M1 is geen werkende migratie of actieve IndexedDB-kluis.**
## Resterende mijlpalen
M2: migratie-omschakeling protocol met duurzame staged/active aanwijzing, oude client fail closed, crashmatrix op iedere cross-store grens, verifieer passkey/device/wrapping; geen impliciete fallback, bron pas niet-autoritatief na verificatie. Oplossen hoe oude clients marker herkennen zonder gegevensverlies; geen automatische activatie.
M3: opt-in vault/shell/biometric/sync/pairing, async init/lock, D30/D31/D32 regressies, transactionele metadata, pending/retry/recovery, externe wijzigingen. Legacy sync API blijft voor legacy apps.
M4: onafhankelijke browserproeven volledige vault (referentie en stress), foutinjectie abort/quota/open/blocked/versionchange/eviction, offline echte heropen, twee tabs en sync/restore races; native platformtests apart.
M5: technische review, exacte kandidaat en alle criteria. Definitieve release en appintegratie alleen na expliciete toestemming. Geen productiegegevens of historiecompactie.
