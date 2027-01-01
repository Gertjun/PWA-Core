# B04 · lokale herstelproef voor NAS-opslag

[Reservering](https://github.com/Gertjun/PWA-Core/pull/119#issuecomment-8290685988) · [vraag](https://github.com/Gertjun/vaste-lasten/issues/55#issuecomment-8290658218) · 1 januari 2027

## Uitkomst

Houd rechten en de actuele herstelreferentie buiten het bereik van een NAS-herstel. Na het terugzetten van alleen de bestandskopie blijft apparaat B geweigerd. A krijgt bij verouderde inhoud een blokkade tot een kopie met de bevestigde inhoud beschikbaar is. Bij herstel van alle drie rollen tegelijk krijgt B weer toegang. Dat laatste is een bewust aangetoonde beperking. Eén gedeeld herstelpunt voor alle rollen valt daarom af.

## Herhalen

In deze map, Python 3.12.16, Python Playwright 1.62.0 en een reeds lokaal aanwezige Chromium 158.0.8127.0. Voor een eigen browserpad kan CHROMIUM_PATH worden ingesteld.

```sh
python3 -B -m unittest -v
python3 -B browser_probe.py
```

Uitsluitend fictieve bytes in drie tijdelijke mappen. De bestandsmap simuleert een NAS. Een tweede map bevat apparaatlabels. Een derde bevat de bevestigde revisie, controlewaarden voor inhoud en rechten en eerder bevestigde opdrachten. Een proces ordent de handelingen met een gedeeld slot. Alleen het model mag de mappen bedienen, behalve bij expliciete foutinjectie. Een ontbrekend bestand geeft geen nieuwe inrichting. Er is geen luisterpoort. De browser gebruikt een lokale Python-brug met vaste apparaatlabels en geblokkeerde netwerkverzoeken.

## Lokaal waargenomen

Elf modeltests voldeden aan hun verwachting, inclusief de negatieve controle.

| Scenario | Waarneming |
| --- | --- |
| NAS teruggezet na intrekking | Lezen en herhalen van de oude opdracht door B geweigerd. A kan pas verder met de juiste kopie. |
| Alleen oude rechten teruggezet | De herstelreferentie past niet meer. Beide apparaten blokkeren. |
| Intrekking tussen lezen en schrijven | De latere schrijfopdracht van B wordt geweigerd. |
| Twee gelijktijdige wijzigingen | Eén bevestiging en één expliciet conflict. De verliezende invoer moet de client bewaren. |
| Antwoord kwijt | Dezelfde opdracht krijgt dezelfde revisie. Hergebruik met andere inhoud wordt geweigerd. |
| Onderbreking vóór bevestiging | De tussenstand blijft geblokkeerd. Herstel met de vorige bevestigde kopie lukt. |
| Gewijzigde bytes | De inhoud wordt afgewezen. |
| Opslag weg | Een onbekend apparaat blijft geweigerd. A kan een passende kopie terugplaatsen in de gesimuleerde opslag. |
| Rechten of referentie ontbreken | Lezen en schrijven blokkeren. |
| Verwijderd en oude kopie teruggezet | De afzonderlijke verwijdermarkering voorkomt heropening. Fysieke wissing van alle kopieën is onbewezen. |
| Alle rollen teruggezet | B krijgt opnieuw toegang. Dit model kan gezamenlijke rollback niet detecteren. |

De Chromium-proef met afzonderlijke contexten voor A, B en een onbekend apparaat bevestigde de verwachte antwoorden. B kon de al eerder opgehaalde waarde in het paginageheugen nog zien. Intrekking voorkomt geen toegang tot eerder verkregen kopieën.

## Grenzen en vervolg

Geen echte NAS, WebDAV, Nextcloud, netwerkuitval, versleuteling, onafhankelijke beheerders, apparaatauthenticatie of productiecode getest. De browserproef simuleert antwoorden, geen echte PWA of offline kluis. Eén proces en tijdelijke bestanden bewijzen geen gedistribueerde vergrendeling, duurzaamheid bij stroomuitval of gescheiden bevoegdheden. Controlewaarden alleen bieden geen bescherming tegen een beheerder die ook de referentie kan vervangen. Bij uitval is herstel zonder actuele kopie of op een nieuw apparaat niet aangetoond. De opdrachtgeschiedenis groeit onbeperkt.

Volgende bewijsstap is onafhankelijke beoordeling en daarna afzonderlijke toetsing van beheergrenzen, herstel op vervangende opslag, netwerkprotocol en uitval tussen diensten. Geen keuze van provider, hosting, activatie, migratie of nieuwe Core-runtime. De productiepoort blijft open.
