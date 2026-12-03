# Afzonderlijke pilotomgeving (Codespaces)

**Voorbereid, nog niet gestart of extern bereikbaar.** Geen Pages-wijziging, geen extra repository, geen productiekluizen of SyncData. Codespaces is gekozen vanwege tijdelijke HTTPS-hostnamen per poort, zonder lokale installatie. Privéforwarding vereist GitHub-authenticatie en kan na verlopen cookie opnieuw aanmelden vragen. Dit is een testvoorwaarde, geen bewezen iOS-PWA-compatibiliteit. Zie https://docs.github.com/en/codespaces/reference/security-in-github-codespaces en https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace.

## Start

Open een Codespace op branch `docs/pwa-improvement-voortgang` in PWA-Core. Gebruik uitsluitend een verse Codespace/testcontext; geen productiegegevens of tokens in de omgeving plaatsen. In de terminal:

```bash
python3 tools/pilot-stage.py prepare template
python3 tools/pilot-stage.py prepare vaste-lasten
```

Dit haalt alleen vier exacte codecommits op uit de twee apprepositories. Het controleert commit en tree, Git-blobidentiteit, Core-manifest/checksums en precache. Het exporteert alleen statische runtimebestanden naar een nieuwe map in de home-directory. Geen Git checkout van SyncData, geen push, geen externe package-installatie. Bestaande staging wordt geweigerd.

Start in twee terminals:

```bash
python3 tools/pilot-stage.py serve template
python3 tools/pilot-stage.py serve vaste-lasten
```

Controleer in Ports dat 4173 en 4174 **Private** zijn; forward deze indien nodig handmatig. Open de feitelijke HTTPS-adressen uit Ports op de eigen apparaten (log bij GitHub in). Geen port public maken als workaround zonder expliciete toestemming. Verifieer secure context, serviceworkerinstallatie en afzonderlijke origins. Houd dezelfde Codespace en dezelfde poorten aan voor de hele overgang; een nieuwe hostname is een nieuwe kluis. Private forwarding kan in geïnstalleerde PWA een authentificatielimiet geven: dan markeren als testomgevingblokkade, niet als appfout/PASS. Gebruik Windows localhost eventueel uitsluitend voor afzonderlijke lokale testgevallen.

## Update

Voer eerst de baselinecontroles uit volgens [PILOT-UITVOERING.md](PILOT-UITVOERING.md). Stop de gebruikershandelingen en laat alle open netwerkverzoeken voltooien. Maak uitsluitend een synthetische back-up. Open een derde terminal en schakel per app naar de kandidaat:

```bash
python3 tools/pilot-stage.py activate template
# pas bij start fase-4-pilot:
python3 tools/pilot-stage.py activate vaste-lasten
```

De actieve bronset wisselt atomair; de serverpoort en origin blijven gelijk. Geen wijziging aan runtimebytes. Geen rollback-knop: een toekomstig schema mag niet door een oude app worden herschreven. Voor een herhaling vanaf baseline een verse geïsoleerde testorigin gebruiken, niet productieopslag wissen. Controleer met `python3 tools/pilot-stage.py status template` en voor Vaste Lasten analoog. Browser/cacheversie apart controleren volgens protocol.

Server geeft alleen vooraf geverifieerde runtimebytes (GET/HEAD), geen directorylisting, geen Git-metadata, documentatie, home-directory, wachtwoorden of requestlogs. HTTP-cache no-store; app-serviceworker en normale updateflow blijven actief. De twee poorten worden afzonderlijke HTTPS-hostnamen bij Codespaces. Een oude Vaste Lasten-worker kan daarom geen Template-/productiecache verwijderen. Voor VL10 alleen een synthetische sentinelcache binnen de aparte Vaste Lasten-testorigin, aangemaakt ná baselineactivatie. Geen echte data of bestaande productiepasskeys.

Voor echte multi-device synchronisatie/QR: afzonderlijke door opdrachtgever ingerichte private synthetische datarepository en minimale tokenrechten, nooit delen in chat of log. Geen token nodig voor de lokale pilot. De testserver krijgt geen toegang tot die datarepository. Sluit na gebruik de servers en stop Codespace (gebruik kan meetellen voor quota/kosten). Geen automatische publicatie, geen productie-instellingen.

## Validatiestatus

De vier commit/tree/pin-combinaties zijn via GitHub onafhankelijk gecontroleerd; stagingtool nog niet uitgevoerd tegen echte bronrepos vanuit Codespaces. Pas bij succesvolle `prepare`, daadwerkelijke HTTPS-URL's en platformpreflight is de omgeving operationeel. Geen fysieke acceptatie of prestatiebesluit. Dit is een ondersteunende tool buiten de 127 werkpakketten.

Broninventaris onafhankelijke Git-treecontrole: Template baseline 36/34 runtime/precache, kandidaat 37/35; Vaste Lasten baseline 45/41, kandidaat 46/42; alle vier 21 Core-allowlistbestanden aanwezig, geen ontbrekende precache-entry, geen niet-regulier bestand, geen afgekorte tree. Nieuwe eenmalige lichte staging-smoke op programmabranch, geen volledige Core-suite: echte vaste bronfetch, hashcontrole, loopback HTTP-GET/HEAD, verboden routes en POST geweigerd, baseline→kandidaat, geen overschrijven/downgrade. Nog geen PASS tot CI. Geen deployment of externe port.

## Onafhankelijke stagingvalidatie #1 – geslaagd

[CI #1](https://github.com/Gertjun/PWA-Core/actions/runs/47120410106), exact b3ab8f95ac5f466d8d81166e2e2e53258eeaafe1, job 144302595101, syntax en echte bronsets/loopback groen. Vier vastgelegde bronsets opgehaald en gecontroleerd (36/37/45/46 bestanden, totaal 164), alle HTTP-bytes en headers gecontroleerd, verboden routes en POST geweigerd, twee gescheiden servers, eenrichtingsupdate baseline→kandidaat, herhaalde activatie en overschrijven geweigerd. Geen deployment of productiegegevens. Codespaces HTTPS, private forwarding/authenticatie en fysieke browser/PWA-routes nog niet uitgevoerd. Eerst eigenaar laat Codespace op programmabranch starten; Template baseline voorbereiden en server 4173 starten, private poort verifiëren; daarna TP01–07 volgens protocol. Geen faseacceptatie of extra getelde pakketten. 95/127, 77,75% technisch; 35% formeel.
