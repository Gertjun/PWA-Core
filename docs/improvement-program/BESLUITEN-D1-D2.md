# Besluiten D1 en D2 – 3 december 2026

Opdrachtgever heeft expliciet verklaard:

> Ik ga akkoord met D1: de gedocumenteerde prestatieafwijkingen inclusief beperkingen.
> Ik ga akkoord met D2: WP6.10 uitstellen tot een afzonderlijk ontwikkeltraject.
> Ga verder met de technische eindvalidatie. Nog geen toestemming voor merges of publicaties.

## D1 – prestatiebeoordeling

Het akkoord betreft de vastgelegde afwijkingen en beperkingen in de vrijgavematrix op f28989743dd17cd4e4a265dd0bda9aae9845461a. De 10%-reviewgrens blijft ongewijzigd. Geen algemene prestatiegarantie, geen acceptatie van nieuwe materiële afwijkingen of veiligheidsproblemen, geen fysieke PASS. De vergelijkingen zijn synthetisch, runnergebonden; native toestellen en heap zijn niet overal gemeten. Bij materiële runtimewijziging opnieuw relevant bewijs beoordelen.

| Pakket | Exacte head en geaccepteerd bewijs |
|---|---|
| WP4.17 | Vaste Lasten f0d69da7355372a0357afaa53d801d4956b022b0, #909: twee extra lokale month-close.js-aanvragen en beperkte absolute vertragingen. |
| WP5.17 | Energie c3424cef95c2a48e746dfd4ce5e832e115ec3404, #108: directe handler/layout gelijk of sneller, volledige import/setup/input-afwijkingen behouden als beperking, oorzaak niet volledig vastgesteld. |
| WP6.12 | Games cc92b7b18e7620acc8d0e566ff8d523e33f0e355, #64: kleinere DOM, renderwinst en enkele ms extra expand/verrijking, geen extra metadata-aanvragen of writes. |
| WP7.11 | MW4 14324288beef87738b99c602565c1d0a15b0c94e, #129: lazy detailwerk, extra lokale validator, grote grid/afbeeldingswinst, beperkte overige vertraging. |
| WP8.8 | Crypto 071fe450cd159f0cfee0543608f24236ae259ecc, #1217/#1065: encrypted scenario's groen, afzonderlijke legacy-startafwijking niet structureel bewezen. |

Template #39 op 05067aa9737244ff5abf3a49e2b5bce2ecdf3f7a / ced9252969c691baa9c85c1a02fd0249acf73f7d: onafhankelijk 17/17 Node, twee worker-scopeproeven, browserdemo, 40/40 samples, pin/precache, geen fails/skips. Review 100 telefoon filter 3,8→4,4 ms; laptop persist 9,00→10,32, filter 4,05→4,80; 1000 laptop overzicht 30,27→36,66; alle scenario's +2 lokale items.js-aanvragen, extern 0/0. Zelfde aard en binnen eerder gedocumenteerde beperkingen; geen nieuwe materiële afwijking. Fase 3 al technisch geteld, geen dubbele telling.

## D2 – scopebesluit

WP6.10 wordt niet geïmplementeerd in dit programma. Schema 9 blijft, geen historie migreren of fabriceren. Lokale roadmap W6 blijft open voor een afzonderlijk traject met eigen ontwerp, schema- en migratiebesluit. Oorspronkelijke 127 pakket-ID's en fasegewichten behouden voor vergelijkbaarheid; markeer WP6.10 uitgesteld, niet technisch voltooid. Geen herweging zonder aparte opdracht.

## Voortgang na besluiten

| Fase | Technisch onderbouwd | Uitgesteld | Nog open |
|---|---:|---:|---:|
| 0 | 10/10 | 0 | 0 |
| 1 | 12/12 | 0 | 0 |
| 2 | 12/12 | 0 | 0 |
| 3 | 13/13 | 0 | 0 |
| 4 | 17/18 | 0 | 1 |
| 5 | 17/18 | 0 | 1 |
| 6 | 11/13 | 1 | 1 |
| 7 | 11/12 | 0 | 1 |
| 8 | 8/9 | 0 | 1 |
| 9 | 0/10 | 0 | 10 |
| Totaal | 111/127 | 1 | 15 |

Gewogen technisch = 43 + 17*17/18 + 12*17/18 + 7*11/13 + 7*11/12 + 6*8/9 = 88,0619658119658% = **88,06%**. Formele faseacceptatie blijft 35%. De vijf finale appacceptatiepakketten WP4.18/5.18/6.13/7.12/8.9 en alle fase-9-pakketten blijven open. D1/D2 zijn geen faseacceptatie, geen toestemming voor merge/publicatie. 
