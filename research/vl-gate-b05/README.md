# B05 · hervatten na een verloren uploadantwoord

[Reservering](https://github.com/Gertjun/PWA-Core/pull/121#issuecomment-8290940533) · [ontwerpvraag](https://github.com/Gertjun/vaste-lasten/issues/55#issuecomment-8290912814) · 1 januari 2027

## Herhalen

In deze map met reeds geïnstalleerde Python 3.12.16, Playwright 1.62.0 en Chromium 158.0.8127.0. Stel desgewenst CHROMIUM_PATH in op een lokaal uitvoerbaar browserbestand.

```sh
python3 -B run.py
```

De browser gebruikt tijdelijke profielen en een onderschepte testpagina op b05.invalid. Er wordt geen server gestart. De lokale IndexedDB en herstart van Chromium zijn echt. Een Python-object in geheugen speelt de externe opslag en blijft tijdens de browserherstart bestaan. Alle inhoud, bestands-ID's, accountlabels en fouten zijn fictief. Gebruik nooit echte data.

## Waarnemingen

- Ontbrekende lokale toestand vraagt herstel. Eerste inrichting is een afzonderlijke teststap.
- Offline, verlopen toegang, onvolledige lijst en afwijkende eigenaar leiden bij de eerste controle tot nul schrijfverzoeken. Verloopt de toegang bij verzenden, dan blijft de wachtrij behouden.
- Na ontvangst zonder bevestiging blijft de opdracht in IndexedDB. Na volledig sluiten en opnieuw starten van Chromium bevestigt de proef de bestaande inhoud zonder nieuwe schrijfpoging.
- Ontbrekende eerdere versies of een lege opslag blokkeren de volgende upload. De proef initialiseert geen vervangende administratie.
- Een ander bericht met dezelfde ID geeft een fout. Twee verschillende wijzigingen vanaf dezelfde versie leveren een conflict op. De lokale opdracht blijft in beide gevallen bewaard.
- Twee tabbladen wachten bij dezelfde verzendstap op elkaar. Twee pogingen leveren één object en één bevestiging in IndexedDB. De tweede lokale transactie signaleert de gewijzigde wachtrij.

## Grenzen

Dit is een proef voor één stap in een lineaire geschiedenis. De testdienst veronderstelt vaste ID's, volledige leesbaarheid, correcte accountbinding en maken zonder overschrijven. Google Drive, OAuth, onafhankelijke herstelreferentie, intrekking, versleuteling, echte netwerkstoringen en fysieke apparaten zijn niet getest. De browser werd normaal afgesloten, geen stroomuitval. Een wijziging na de laatste herlezing kan onopgemerkt blijven. Zonder openstaande opdracht controleert de proef geen externe wijzigingen. Geen automatische conflictbeslechting, achtergrondverversing of bescherming tegen gezamenlijke rollback.

Voor verdere beoordeling blijven onder meer detectie van late wijzigingen zonder wachtrij, paginering, onafhankelijke actualiteitscontrole, offline ID-uitputting, opslagquota, EU inclusief metadata en veilige herautorisatie open. Geen providerselectie of productievrijgave. De gewone Core-controle voert deze proef niet uit.
