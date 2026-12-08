# UI/UX-ontwerprichtlijnen

> Instructies voor het ontwerpen en bouwen van app-interfaces in dit project.
> Gebaseerd op Apple Human Interface Guidelines (HIG), Google Material Design 3 (M3), WCAG 2.2 (niveau AA) en Nielsens 10 usability-heuristieken.
> **Gebruik:** volg deze regels bij elk nieuw scherm, component of elke wijziging. Wijk alleen af met een expliciete reden, en noteer die reden.

---

## 0. Kernprincipes (in volgorde van prioriteit)

1. **Toegankelijk en leesbaar** – iedereen moet het kunnen lezen en bedienen.
2. **Duidelijk** – de gebruiker ziet in één oogopslag wat het scherm doet en wat de hoofdactie is.
3. **Consistent** – hetzelfde ziet er overal hetzelfde uit en werkt overal hetzelfde.
4. **Feedback** – elke actie geeft zichtbare reactie; de gebruiker weet altijd wat er gebeurt.
5. **Vergevingsgezind** – fouten voorkomen, en waar ze toch gebeuren: makkelijk herstellen (ongedaan maken).
6. **Rustig** – weinig ruis, weinig kleuren, veel witruimte. Elk element moet zijn plek verdienen.

---

## 1. Design tokens (verplicht)

Gebruik **nooit** losse (hardcoded) waarden voor kleur, afstand, lettergrootte of hoekradius in componenten. Definieer alles centraal als tokens (CSS custom properties) en verwijs daarnaar.

```css
:root {
  /* Afstanden – 4/8-puntsraster */
  --space-1: 4px;   --space-2: 8px;   --space-3: 12px;
  --space-4: 16px;  --space-5: 24px;  --space-6: 32px;
  --space-7: 48px;  --space-8: 64px;

  /* Typografie (rem = schaalt mee met browserinstelling) */
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, "SF Mono", Menlo, monospace;
  --text-xs: 0.75rem;   /* 12px – alleen labels/badges */
  --text-sm: 0.875rem;  /* 14px – secundaire tekst */
  --text-md: 1rem;      /* 16px – body (standaard) */
  --text-lg: 1.25rem;   /* 20px – titels van secties */
  --text-xl: 1.5rem;    /* 24px – schermtitel */
  --text-2xl: 2rem;     /* 32px – grote kerncijfers */

  /* Hoekradius */
  --radius-sm: 8px;  --radius-md: 12px;  --radius-lg: 16px;  --radius-full: 999px;

  /* Kleur – semantisch, zie §3 */
  --color-bg: …;  --color-surface: …;  --color-surface-2: …;
  --color-text: …;  --color-text-muted: …;  --color-border: …;
  --color-primary: …;  --color-on-primary: …;
  --color-success: …;  --color-warning: …;  --color-danger: …;
  --color-focus: …;
}
```

---

## 2. Layout, uitlijning en witruimte

### Raster
- Alle afstanden en maten zijn **veelvouden van 8px**; kleine details (iconen, tekst-baselines, interne padding) mogen op **4px**. Dit volgt het 8dp-baseline-grid van Material Design.
- Gebruik alleen waarden uit de `--space-*`-schaal.

### Marges en ritme
- Zijmarge van het scherm: **16px** op mobiel, **24px** op tablet, ruimer op desktop. (Apple: 16–20pt; Material: minimaal 16dp.)
- **Nabijheid = verwantschap:** elementen die bij elkaar horen staan dichter bij elkaar (8–12px) dan elementen die niet bij elkaar horen (24–32px).
- Gebruik witruimte in plaats van lijnen/kaders om groepen te scheiden waar mogelijk.

### Uitlijning
- Lijn tekst en content **links** uit (één duidelijke linkerlijn per scherm). Centreer geen tekstblokken langer dan 2–3 regels.
- **Getallen en bedragen rechts uitlijnen** in lijsten en tabellen, met `font-variant-numeric: tabular-nums` zodat cijfers onder elkaar staan.
- Iconen worden verticaal gecentreerd met hun label.

### Responsief
- Mobile-first ontwerpen. Breekpunten (Material): **< 600px** compact (1 kolom), **600–839px** medium, **≥ 840px** expanded.
- Primaire content moet passen zonder horizontaal scrollen of zoomen.
- Begrens de breedte van leesbare tekst (zie §4) en van formulieren (max ±480–560px) op grote schermen.
- Respecteer notch/home-indicator: gebruik `env(safe-area-inset-*)` voor vaste balken (header, tab-bar, knoppen onderin) en `viewport-fit=cover` in de viewport-meta.

---

## 3. Kleurgebruik

### Semantische kleuren
- Benoem kleuren naar **functie**, niet naar uiterlijk: `--color-text-muted`, niet `--grey-500`.
- Elke vlakkleur heeft een bijbehorende "on"-kleur voor tekst/iconen erop (M3-principe), bv. `--color-primary` + `--color-on-primary`.

### Verdeling (60-30-10)
- **±60%** neutrale basis (achtergrond, vlakken).
- **±30%** secundair (kaarten, balken, grotere UI-elementen).
- **±10%** accentkleur – **alleen** voor de belangrijkste actie, actieve status en focus. Als alles accent is, valt niets meer op.
- Gebruik **één** accentkleur (primary). Varieer met tinten/schaduwen van dezelfde kleur in plaats van nieuwe kleuren toe te voegen.

### Statuskleuren (consequent gebruiken)
| Betekenis | Token | Gebruik |
|---|---|---|
| Succes / positief | `--color-success` (groen) | opgeslagen, winst, binnen budget |
| Waarschuwing | `--color-warning` (oranje/geel) | bijna limiet, aandacht nodig |
| Fout / negatief | `--color-danger` (rood) | fouten, verlies, destructieve acties |
| Interactief | `--color-primary` | links, knoppen, geselecteerd |

- Gebruik statuskleuren **niet** decoratief.
- **Kleur is nooit de enige drager van betekenis.** Combineer altijd met tekst, icoon, teken (+/−) of vorm. (Kleurenblindheid, felle zon, grijswaardenmodus.)

### Contrast (WCAG 2.2 AA – harde eis)
| Element | Minimale contrastverhouding |
|---|---|
| Normale tekst (< 24px, of < 18,66px bold) | **4,5 : 1** |
| Grote tekst (≥ 24px, of ≥ 18,66px bold) | **3 : 1** |
| UI-componenten (randen van invoervelden, iconen, toggles) en grafieken | **3 : 1** t.o.v. aangrenzende kleur |
| Focusindicator | **3 : 1** t.o.v. de niet-gefocuste staat |

- Niet afronden: 4,49 : 1 is **niet** voldoende.
- Streef naar 7 : 1 voor body-tekst waar dat kan.
- Uitgeschakelde (disabled) elementen zijn vrijgesteld, maar moeten wel als "uitgeschakeld" herkenbaar zijn.

### Licht en donker
- Ondersteun **lichte én donkere modus** vanaf het begin, via `prefers-color-scheme`; overschrijf alleen de kleurtokens, niet de componenten.
- Donkere modus = **niet** simpelweg inverteren: gebruik donkergrijze achtergronden (niet puur `#000`), iets minder verzadigde accenten, en maak verhoogde vlakken (kaarten, sheets) iets **lichter** dan de achtergrond om diepte te tonen.
- Controleer contrast in **beide** modi.
- Zet `<meta name="theme-color">` per modus zodat de statusbalk aansluit.

---

## 4. Typografie

### Lettertype
- Gebruik het **systeemlettertype** (`system-ui` → SF Pro op Apple, Roboto op Android, Segoe UI op Windows). Dit oogt native, laadt direct en is goed leesbaar.
- Maximaal **één** lettertypefamilie (+ eventueel een monospace voor code/getallen). Maak hiërarchie met **grootte en gewicht**, niet met meer fonts.
- Gewichten: 400 (regular) voor tekst, 500–600 voor labels/knoppen/koppen, 700 spaarzaam voor kerncijfers.

### Groottes
- **Body-tekst: 16px (1rem).** Nooit kleiner dan 16px in invoervelden (iOS zoomt anders automatisch in).
- Absolute ondergrens voor tekst: **12px**, alleen voor labels, badges of tijdstempels – niet voor lopende tekst.
- Gebruik een **vaste typeschaal** (zie tokens) – geen tussenmaten verzinnen. Ter referentie: iOS body = 17pt, M3 body-large = 16sp.
- Gebruik **`rem`**, nooit `px` voor lettergroottes, zodat de tekst meeschaalt met de instellingen van de gebruiker. Layout moet tot **200% tekstgrootte** blijven werken zonder dat tekst wordt afgekapt of overlapt (HIG Dynamic Type / WCAG 1.4.4).

### Regelhoogte en regellengte
| Type tekst | `line-height` |
|---|---|
| Lopende tekst / body | **1.5** (1.4–1.6) |
| Koppen | 1.1–1.3 |
| Labels, korte regels | 1.2–1.35 |

- Regellengte lopende tekst: **45–75 tekens**, ideaal ±66 → `max-width: 66ch`.
- Ruimte tussen alinea's ≥ 0,75–1× de lettergrootte.

### Hiërarchie
- Per scherm **één** duidelijke titel. Maximaal 3–4 tekstniveaus zichtbaar per scherm.
- Gebruik secundaire tekstkleur (`--color-text-muted`) voor minder belangrijke info in plaats van een nog kleinere letter.
- Geen tekst in HOOFDLETTERS voor lange stukken; alleen voor korte labels, met wat extra letterspatiëring.
- Teksten in **zinsvorm** ("Nieuwe uitgave toevoegen"), niet Elk Woord Met Hoofdletter.

---

## 5. Interactie en aanraakdoelen

### Grootte
- Minimaal aanraakdoel: **44 × 44px** (Apple) – gebruik bij voorkeur **48 × 48px** (Material). Het visuele element mag kleiner zijn, de klikbare zone niet.
- Absolute ondergrens volgens WCAG 2.2 AA: 24 × 24px – alleen acceptabel voor inline links in lopende tekst.
- Minimaal **8px** ruimte tussen aangrenzende aanraakdoelen.

### Plaatsing
- Belangrijkste acties binnen **duimbereik** (onderste helft van het scherm op mobiel).
- **Eén primaire actie per scherm** (gevulde knop in accentkleur). Overige acties als secundaire (outline/tonal) of tekstknop.
- Destructieve acties (verwijderen) niet direct naast de primaire actie; in rood en met bevestiging **of** een "ongedaan maken"-optie.

### Staten – elk interactief element heeft ze allemaal
`default` · `hover` (desktop) · `pressed/active` · `focus-visible` · `disabled` · `loading` · (waar van toepassing) `selected` en `error`.

- Focusring altijd zichtbaar bij toetsenbordbediening (`:focus-visible`), minimaal 2px, met ≥ 3 : 1 contrast. Nooit `outline: none` zonder vervanging.
- Knoppen tonen tijdens laden een spinner en zijn dan niet nogmaals klikbaar (voorkomt dubbele invoer).

### Gebaren
- Elk gebaar (swipe, long-press) heeft ook een zichtbaar alternatief (knop/menu).
- Overschrijf geen systeemgebaren (bv. terug-swipe vanaf de rand).

---

## 6. Navigatie en structuur

- **Tab-/bottom-navigatiebalk** voor 3–5 hoofdsecties; altijd zichtbaar met icoon + label. Actieve tab duidelijk gemarkeerd.
- Meer dan 5 secties → heroverweeg de structuur, of gebruik een "Meer"-tab.
- Elk scherm heeft een duidelijke titel; subschermen een terug-knop linksboven.
- Herstel de toestand bij terugkeren (scrollpositie, filters, ingevulde velden).
- Gebruik bekende iconen met hun gangbare betekenis (prullenbak = verwijderen, potlood = bewerken, + = toevoegen). Bij twijfel: icoon + tekstlabel.
- Iconen uit **één** set, in een consistente stijl (lijn of gevuld) en grootte (20 of 24px).

---

## 7. Formulieren en invoer

- Label **altijd zichtbaar boven** het veld (placeholder is geen label – die verdwijnt tijdens typen).
- Gebruik het juiste toetsenbord: `inputmode="decimal"` voor bedragen, `type="email"`, `type="date"`, `autocomplete`-attributen, etc.
- Valideer bij verlaten van het veld (`blur`) of bij verzenden, niet bij elke toetsaanslag.
- Foutmeldingen **direct onder het veld**, in rood **én** met icoon/tekst, en zeg hoe het opgelost kan worden ("Vul een bedrag groter dan 0 in", niet "Ongeldige invoer").
- Vul slimme standaardwaarden in (vandaag als datum, laatst gebruikte categorie).
- Vraag alleen wat echt nodig is; markeer optionele velden als "(optioneel)" in plaats van verplichte velden met een sterretje.
- Bewaar ingevulde gegevens bij fouten of navigatie – laat de gebruiker nooit iets opnieuw invullen.

---

## 8. Feedback, statussen en lege schermen

- **Systeemstatus altijd zichtbaar:** laden, opslaan, synchroniseren, offline.
- Laden < 1 s: niets tonen. 1–3 s: spinner of skeleton. > 3 s: voortgang + uitleg.
- Bevestig acties kort en niet-blokkerend (toast/snackbar, ±4 s), bij voorkeur met **"Ongedaan maken"** in plaats van een vooraf-bevestigingsdialoog.
- Gebruik modale dialogen alleen voor onomkeerbare of kritieke keuzes.
- **Lege toestand** is nooit een leeg scherm: leg uit wat hier komt en bied de eerste actie aan ("Nog geen uitgaven – voeg je eerste toe").
- **Foutschermen** in gewone taal: wat ging er mis, wat kan de gebruiker doen (opnieuw proberen-knop).
- Offline (PWA): toon duidelijk dat de app offline is en wat wel/niet werkt.

---

## 9. Data, getallen en grafieken

- Bedragen in Nederlandse notatie: `€ 1.234,56` – gebruik `Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' })`. Datums via `Intl.DateTimeFormat('nl-NL')`.
- Kerncijfer groot en prominent; context (periode, vergelijking) klein eronder.
- Positief/negatief: kleur **plus** teken (+/−) of pijl.
- Grafieken: zo min mogelijk kleuren, labels direct bij de lijn/balk in plaats van een aparte legenda waar dat kan, as-labels leesbaar (≥ 12px), en elke serie ≥ 3 : 1 contrast met de achtergrond.

---

## 10. Beweging en animatie

- Animatie heeft een **functie** (laten zien waar iets vandaan komt of heen gaat, feedback geven) – nooit puur decoratief.
- Duur: **150–300 ms** voor UI-overgangen; kleine elementen korter, grote vlakken langer.
- Easing: `ease-out` voor binnenkomen, `ease-in` voor verdwijnen.
- Respecteer `prefers-reduced-motion: reduce` – schakel dan niet-essentiële animatie uit of vervang door een fade.
- Animeer bij voorkeur alleen `transform` en `opacity` (soepel, geen layout-verschuiving).

---

## 11. Toegankelijkheid (samenvatting – verplicht)

- Contrast volgens §3; tekst schaalbaar tot 200% (§4); aanraakdoelen volgens §5.
- Semantische HTML: `<button>` voor acties, `<a>` voor navigatie, `<label for>` bij invoer, koppen in logische volgorde (`h1` → `h2` …).
- Iconknoppen zonder tekst krijgen een `aria-label`.
- Alles is met toetsenbord bedienbaar, in logische tabvolgorde.
- Afbeeldingen met betekenis krijgen `alt`-tekst; decoratieve afbeeldingen `alt=""`.
- Statusmeldingen (toasts, fouten) via `aria-live` zodat schermlezers ze voorlezen.
- `lang="nl"` op het `<html>`-element.

---

## 12. Tekst en toon (microcopy)

- Taal van de gebruiker, geen systeemtaal ("Kan niet verbinden", niet "Error 503").
- Kort en actief. Knoppen beschrijven de actie met een werkwoord: "Opslaan", "Uitgave toevoegen" – niet "OK" of "Verzenden".
- Consequente terminologie: kies één woord per begrip en gebruik dat overal.
- Spreek de gebruiker aan met "je".

---

## 13. Checklist vóór oplevering van een scherm

- [ ] Alleen tokens gebruikt (geen hardcoded kleuren/afstanden/fontgroottes)
- [ ] Alle afstanden op het 4/8px-raster
- [ ] Eén duidelijke titel en één primaire actie
- [ ] Body-tekst 16px, `line-height` ±1.5, lettergroottes in `rem`
- [ ] Contrast gecontroleerd (4,5 : 1 tekst, 3 : 1 UI) in **licht én donker**
- [ ] Betekenis nooit alleen via kleur
- [ ] Aanraakdoelen ≥ 44 × 44px, ≥ 8px ertussen
- [ ] Alle staten aanwezig: hover, pressed, focus-visible, disabled, loading, error
- [ ] Lege, laad-, fout- en offline-toestand ontworpen
- [ ] Getest op smal scherm (±360px) én breed scherm; geen horizontaal scrollen
- [ ] Getest met 200% tekstgrootte
- [ ] Safe-areas gerespecteerd (notch/home-indicator)
- [ ] Volledig met toetsenbord te bedienen; iconknoppen hebben `aria-label`
- [ ] `prefers-reduced-motion` gerespecteerd
- [ ] Teksten in zinsvorm, werkwoorden op knoppen, consistente termen

---

## Bronnen

- Apple Human Interface Guidelines – Layout, Typography, Color, Dark Mode, Accessibility: https://developer.apple.com/design/human-interface-guidelines
- Material Design 3 – Color roles, Type scale, Layout: https://m3.material.io
- WCAG 2.2 (W3C): https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- WCAG – Contrast (Minimum) uitleg: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- WebAIM – Contrast: https://webaim.org/articles/contrast/
- Nielsen Norman Group – 10 Usability Heuristics: https://www.nngroup.com/articles/ten-usability-heuristics/
