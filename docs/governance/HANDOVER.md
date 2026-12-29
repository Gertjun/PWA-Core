# Verdergaan in ChatGPT of Claude

Voor als Claude of ChatGPT stopt, bijvoorbeeld door een gebruikslimiet, en Geert in de ander verder wil. Geldt voor PWA-Core, PWA-Template en de acht apps ([D47](../../DECISIONS.md)). Dit werkt de overdracht uit [PARALLEL-DEVELOPMENT](PARALLEL-DEVELOPMENT.md) praktisch uit. Die regels, de lokale regels per repo en het akkoord van Geert op merges en uitgaven veranderen niet.

## Waar staat de stand?

| Vraag | Bron |
|---|---|
| Wat loopt er in alle repo's? | [Ontwikkelregister](DEVELOPMENT-REGISTER.md), sectie "Actuele stand", en de open PR's per repo |
| Hoe ver is één taak? | Het blok "Overdracht" in de beschrijving van de PR |
| Wie werkt er nu aan? | De laatste overnamemelding in de reacties van die PR |

Het register is een momentopname, want elke wijziging daarin vraagt een merge. Wijkt het af van GitHub, dan geldt GitHub. Dit bestand bevat daarom zelf geen stand.

## Tijdens het werk

Bij een limiet stopt het werk zonder waarschuwing. Daarom geldt voor Claude en ChatGPT:

1. Push na elk afgerond onderdeel. Wat niet gepusht is, kan de ander niet zien.
2. Open een concept-PR zodra de eerste bruikbare commit er staat.
3. Werk na elke push het blok "Overdracht" in de PR-beschrijving bij.
4. Leg een keuze van Geert vast in de PR, met datum. De ander kan het gesprek niet lezen.

```markdown
## Overdracht
- Status: bezig | wacht op Geert | vrijgegeven
- Schrijver: Claude of ChatGPT, met een eigen sessielabel
- Neemt over: PR en commit, of "nee"
- Basis en laatste commit: volledige SHA's
- Af: wat klaar is, met de geslaagde tests
- Niet af of niet getest: wat er nog open is
- Volgende stap: één concrete stap
- Akkoord van Geert: waarvoor gegeven, en waarvoor nog nodig
```

Zet er geen tokens, wachtwoorden, kluisinhoud of persoonsgegevens in. De repo's zijn openbaar.

## Overnemen

Claude kan na een limiet vanzelf verdergaan. Daarom schrijft de overnemer nooit op de branch van de ander.

1. Geert wijst één taak aan en zegt dat de ander stilligt. Alleen "ga verder" is geen overname.
2. De overnemer leest de PR, de reacties en de CI, en controleert de laatste commit.
3. Vóór de eerste wijziging komt deze melding als reactie op de oude PR. Kan de overnemer geen reactie plaatsen, dan doet Geert dat. Het werk begint pas als de melding er staat.

   > OVERGENOMEN door [ChatGPT of Claude], sessie [label], vanaf commit [volledige SHA]. Akkoord van Geert op [datum]. Schrijf niet meer op deze branch.

4. De overnemer maakt een eigen branch vanaf precies die commit, en een nieuwe concept-PR naar dezelfde doelbranch als de oude. In het blok "Overdracht" staat welke PR is overgenomen.
5. De oude PR blijft open en ongewijzigd. Merge nooit beide. Sluiten gebeurt pas na akkoord van Geert.

Is er nog geen PR, dan komt de melding in een nieuw issue in de repo van de taak. Beoordelen en meelezen mag altijd zonder overname, zolang er niets wordt gewijzigd.

## Weer verdergaan

Dit geldt voor beide, ook als het werk na een limiet vanzelf doorgaat. Doe dit vóór elke eerste wijziging en vóór elke push:

1. Haal de branch opnieuw op en lees de nieuwste reacties op de PR.
2. Staat er een overnamemelding van de ander, of een onbekende commit? Stop met schrijven en meld het aan Geert.
3. Terugnemen gaat op dezelfde manier als overnemen: de ander zet de status op "vrijgegeven", of Geert bevestigt dat de ander stilligt. Daarna volgen een nieuwe melding en een eigen branch.

## Startzinnen voor Geert

Vervang de tekst tussen blokhaken. De projectinstructies in ChatGPT hoeven niet te veranderen.

**Overzicht vragen.** Dit wijzigt niets.

```text
Lees https://github.com/Gertjun/PWA-Core/blob/main/docs/governance/HANDOVER.md en het ontwikkelregister waar dat naar verwijst. Controleer daarna op GitHub de open PR's in de tien repo's. Geef per lopende taak: wat af is, de volgende stap en waarvoor mijn akkoord nog nodig is. Meld het als je een bron niet kunt openen. Wijzig niets.
```

**Een taak overnemen in ChatGPT.** Gebruik hiervoor Codex, met de repo van de taak geselecteerd.

```text
Claude ligt stil door de gebruikslimiet. Neem deze taak over: [link naar de PR]. Volg https://github.com/Gertjun/PWA-Core/blob/main/docs/governance/HANDOVER.md en de AGENTS.md of CLAUDE.md van de repo. Controleer eerst de laatste commit en plaats de overnamemelding. Lukt dat niet, geef mij dan de tekst en wacht tot ik zeg dat hij er staat. Werk op een eigen branch vanaf die commit en open een nieuwe concept-PR met het blok Overdracht. Doe alleen de volgende stap die daar staat. Merge en publiceer niets.
```

**Stoppen in ChatGPT.**

```text
Rond af volgens HANDOVER.md: push wat klaar is, werk het blok Overdracht bij, zet de status op vrijgegeven en schrijf daarna niet meer op deze branch.
```

**Terug naar Claude.**

```text
ChatGPT ligt stil. Ga verder met [link naar de PR van ChatGPT] volgens HANDOVER.md in PWA-Core. Lees eerst wat ChatGPT heeft gedaan.
```

## Grenzen

- Een overnamemelding is een afspraak, geen technisch slot. De eigen branch voorkomt dat werk wordt overschreven, maar dubbel werk blijft mogelijk als een melding ontbreekt.
- Een overname geeft geen extra toestemming. Een eerder akkoord geldt alleen voor de PR, commit en actie waarvoor Geert het gaf.
- Beoordeelt ChatGPT werk van Claude, of andersom, dan telt dat alleen als onafhankelijke beoordeling als de beoordelaar er zelf niet aan heeft gebouwd.
- SyncData, tokens en productiegegevens blijven voor beide verboden terrein.
