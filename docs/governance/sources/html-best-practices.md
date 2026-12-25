# HTML Best Practices — Context File

> Doel: vaste werkafspraken voor het schrijven van HTML. Lees dit vóór het bouwen of reviewen van een HTML-pagina, PWA of artifact.
> Standaarden: WHATWG HTML Living Standard, WCAG 2.2 (AA), Core Web Vitals.
> Laatst bijgewerkt: oktober 2026.

---

## 0. Kernprincipes (TL;DR)

1. **Native HTML eerst.** Gebruik het juiste element voordat je CSS, JavaScript of ARIA toevoegt.
2. **Semantiek = toegankelijkheid + SEO.** De meeste a11y-winst komt gratis met correcte markup.
3. **Progressive enhancement.** HTML werkt zelfstandig → CSS voor vormgeving → JS voor extra gedrag.
4. **Performance by default.** Afmetingen op media, juiste laadprioriteit, geen render-blocking scripts.
5. **Veilig standaard.** Geen inline event handlers, geen ongesaneerde HTML-injectie, sandbox op iframes.
6. **Valideren.** Draai elke pagina door een validator (validator.w3.org of `html-validate`).

---

## 1. Documentstructuur & stijl

```html
<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Paginatitel – Sitenaam</title>
  ...
</head>
<body>
  ...
</body>
</html>
```

- `<!DOCTYPE html>` altijd op regel 1 (standards mode).
- `lang` op `<html>` is verplicht (WCAG 3.1.1). Gebruik `lang` ook op losse fragmenten in een andere taal.
- Tags en attributen in **lowercase**; attribuutwaarden altijd tussen dubbele quotes.
- Sluit elementen expliciet (`</p>`, `</li>`, `</td>`), ook waar de spec dat optioneel maakt.
- Consistente inspringing (2 spaties), één element per regel bij blokniveau.
- Class/ID-namen beschrijven **doel**, niet uiterlijk: `.error-message`, niet `.red-bold`.
- Geen inline `style=""` voor structurele styling; houd CSS in `<style>` of een stylesheet.
- IDs zijn uniek per pagina.
- Geen verouderde elementen/attributen (`<center>`, `<font>`, `align`, `bgcolor`, enz.).

---

## 2. `<head>` — volgorde en inhoud

Aanbevolen volgorde:

```html
<head>
  <meta charset="utf-8">                                         <!-- altijd eerst -->
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Specifieke titel – Sitenaam</title>                    <!-- ± 50–60 tekens, uniek -->
  <meta name="description" content="Unieke samenvatting.">       <!-- ± 150–160 tekens -->
  <link rel="canonical" href="https://example.com/pagina">

  <!-- Preconnect / preload voor kritieke bronnen -->
  <link rel="preconnect" href="https://cdn.example.com">

  <link rel="stylesheet" href="styles.css">
  <script src="app.js" defer></script>

  <!-- Thema & icoon -->
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#0b57d0">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">

  <!-- Social sharing (Open Graph) -->
  <meta property="og:title" content="Paginatitel">
  <meta property="og:description" content="Beschrijving voor social media.">
  <meta property="og:image" content="https://example.com/og.jpg">
  <meta property="og:url" content="https://example.com/pagina">
  <meta property="og:type" content="website">
</head>
```

- **Nooit** zoomen blokkeren (`user-scalable=no`, `maximum-scale=1`) — slecht voor toegankelijkheid.
- `<meta name="keywords">` heeft geen SEO-waarde; weglaten.
- Meta-tags hard in de HTML zetten, niet pas via JS injecteren.
- Twitter/X valt terug op Open Graph; aparte `twitter:*` alleen voor `twitter:card`.

### PWA-aanvulling

```html
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="apple-mobile-web-app-title" content="App">
<!-- Notch/safe areas: -->
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

---

## 3. Semantische structuur

### Landmarks
```html
<a class="skip-link" href="#main">Naar hoofdinhoud</a>
<header>…</header>
<nav aria-label="Hoofdnavigatie">…</nav>
<main id="main">
  <article>
    <h1>…</h1>
    <section aria-labelledby="specs-h">
      <h2 id="specs-h">Specificaties</h2>
    </section>
  </article>
  <aside>…</aside>
</main>
<footer>…</footer>
```

- Precies één `<main>` per pagina.
- Meerdere `<nav>`: geef elk een unieke `aria-label`.
- `<section>` alleen met een kop; anders is `<div>` prima.
- `<article>` voor zelfstandig herbruikbare content (post, kaart, reactie).
- Voeg een **skip link** toe als eerste focusbaar element.

### Koppen
- Eén duidelijke `<h1>` per pagina.
- Logische volgorde `h1 → h2 → h3`; geen niveaus overslaan voor de looks (styling = CSS).
- Nooit `<p>`/`<div>` met grote letters als kop gebruiken.

### Juiste element voor de juiste inhoud
| Inhoud | Element |
|---|---|
| Navigeren naar URL | `<a href>` |
| Actie op de pagina | `<button type="button">` |
| Lijsten | `<ul>`, `<ol>`, `<dl>` (term/definitie) |
| Tijd/datum | `<time datetime="2026-10-22">` |
| Nadruk / belang | `<em>`, `<strong>` (niet `<i>`/`<b>` voor betekenis) |
| Afkorting | `<abbr title="…">` |
| Citaat | `<blockquote cite>`, `<q>`, `<cite>` |
| Code | `<code>`, `<pre>`, `<kbd>` |
| Figuur met bijschrift | `<figure>` + `<figcaption>` |
| Adres/contact | `<address>` |
| Markering | `<mark>` |
| Berekende uitvoer | `<output>` |
| Voortgang/meter | `<progress>`, `<meter>` |
| Zoekgebied | `<search>` |

### Tabellen (alleen voor tabelgegevens, nooit voor layout)
```html
<table>
  <caption>Maandelijkse kosten</caption>
  <thead>
    <tr><th scope="col">Post</th><th scope="col">Bedrag</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Huur</th><td>€ 950</td></tr>
  </tbody>
</table>
```

---

## 4. Toegankelijkheid (WCAG 2.2 AA)

### Regels van ARIA
1. Gebruik **geen ARIA** als een native element of attribuut het al doet (`<button>` i.p.v. `<div role="button">`).
2. Verander native semantiek niet onnodig.
3. Alle interactieve ARIA-controls moeten met het toetsenbord bedienbaar zijn.
4. Geen `role="presentation"`/`aria-hidden="true"` op focusbare elementen.
5. Elk interactief element heeft een toegankelijke naam.

### Checklist
- **Afbeeldingen:** `alt` beschrijft de *functie/betekenis*. Decoratief → `alt=""`. Linkafbeelding → alt beschrijft het doel van de link.
- **Toetsenbord:** alles bereikbaar en bedienbaar met Tab/Enter/Spatie/Esc; logische focusvolgorde; geen positieve `tabindex`.
- **Focus zichtbaar:** nooit `outline: none` zonder vervanger; gebruik `:focus-visible`. Focus mag niet onder sticky headers verdwijnen (`scroll-padding-top`).
- **Kleurcontrast:** 4.5:1 voor normale tekst, 3:1 voor grote tekst (≥ 24px of ≥ 18.66px bold) en UI-componenten.
- **Kleur niet als enige drager** van informatie (bv. foutstatus ook met tekst/icoon).
- **Doelgrootte:** klikbare targets minimaal 24×24 CSS px (WCAG 2.5.8); 44×44 aanbevolen op touch.
- **Linkteksten** zijn zelfverklarend ("Bekijk tarieven", niet "klik hier").
- **Taalwissel** markeren met `lang`.
- **Dynamische updates** aankondigen met `aria-live="polite"` (of `role="status"`).
- **Beweging:** respecteer `prefers-reduced-motion`.
- **Authenticatie:** geen copy-paste blokkeren; werk samen met wachtwoordmanagers.
- Iconknoppen: `aria-label` of visueel verborgen tekst; SVG-iconen `aria-hidden="true"`.

```html
<button type="button" aria-label="Sluiten">
  <svg aria-hidden="true" focusable="false">…</svg>
</button>
```

- Context: de **European Accessibility Act** wordt sinds juni 2025 gehandhaafd in de EU (EN 301 549 → WCAG 2.1 AA). WCAG 2.2 is ook ISO/IEC 40500:2025. WCAG 3.0 is nog een draft.

---

## 5. Formulieren

```html
<form action="/verzenden" method="post" novalidate>
  <fieldset>
    <legend>Contactgegevens</legend>

    <label for="email">E-mailadres</label>
    <input id="email" name="email" type="email"
           autocomplete="email" required
           aria-describedby="email-hint email-error">
    <p id="email-hint">We delen je adres nooit.</p>
    <p id="email-error" class="error" hidden></p>

    <label for="postcode">Postcode</label>
    <input id="postcode" name="postcode" type="text"
           autocomplete="postal-code" autocapitalize="characters">

    <label for="iban">Bedrag</label>
    <input id="iban" name="bedrag" type="text" inputmode="decimal">
  </fieldset>

  <button type="submit">Versturen</button>
</form>
```

- Wikkel velden altijd in `<form>` (activeert native gedrag, autofill, Enter-to-submit).
- **Elk veld een zichtbaar `<label>`** gekoppeld via `for`/`id`. Placeholder ≠ label.
- Groepeer gerelateerde velden (radio's, checkboxes, adres) met `<fieldset>` + `<legend>`.
- Kies het juiste `type`: `email`, `tel`, `url`, `date`, `search`, `password`, `checkbox`, `radio`…
- `type="number"` **alleen** voor optelbare getallen. Kaartnummers, postcodes, pincodes → `type="text"` + `inputmode="numeric"`.
- `inputmode` (`numeric`, `decimal`, `tel`, `email`, `url`, `search`) bepaalt het mobiele toetsenbord; `enterkeyhint` voor de Enter-toets.
- Gebruik **`autocomplete`** met correcte tokens (`name`, `given-name`, `email`, `tel`, `street-address`, `postal-code`, `country`, `username`, `current-password`, `new-password`, `one-time-code`, `cc-number`, `cc-exp`…).
- Stabiele `name`/`id`-waarden (niet veranderen tussen builds) — helpt autofill.
- Gebruik native validatie (`required`, `minlength`, `pattern`, `min`, `max`) als basis; valideer **ook server-side**.
- Valideer tijdens/na invoer, niet alleen bij submit; foutmelding koppelen via `aria-describedby` en `aria-invalid="true"`.
- Knoppen altijd een expliciet `type` (`submit`, `button`, `reset`) — default is `submit`.
- Voorkom dubbel versturen (knop disablen na klik, of state tonen).
- Vraag geen gegevens die je niet nodig hebt.
- `<datalist>` voor eenvoudige native suggesties.

---

## 6. Afbeeldingen & media

```html
<!-- LCP / hero-afbeelding: eager + hoge prioriteit -->
<img src="hero.avif" alt="…" width="1200" height="600" fetchpriority="high">

<!-- Onder de vouw: lazy -->
<img src="foto.webp" alt="…" width="800" height="533"
     loading="lazy" decoding="async">

<!-- Responsive -->
<img src="foto-800.jpg"
     srcset="foto-400.jpg 400w, foto-800.jpg 800w, foto-1600.jpg 1600w"
     sizes="(max-width: 600px) 100vw, 50vw"
     alt="…" width="800" height="533" loading="lazy">

<!-- Art direction / formaatkeuze -->
<picture>
  <source type="image/avif" srcset="foto.avif">
  <source type="image/webp" srcset="foto.webp">
  <img src="foto.jpg" alt="…" width="800" height="533">
</picture>
```

- **Altijd `width` en `height`** (of CSS `aspect-ratio`) → voorkomt layout shift (CLS).
- Formaten: AVIF/WebP voor foto's, SVG voor iconen/logo's, PNG alleen bij transparantie zonder modern alternatief.
- Comprimeer vanuit de lossless bron, niet vanaf een al gecomprimeerde JPEG.
- `<video>`: `controls`, `poster`, ondertiteling via `<track kind="captions">`, geen autoplay met geluid; autoplay alleen `muted playsinline`.
- Iframes onder de vouw: `loading="lazy"` + `title` attribuut.

---

## 7. Performance (Core Web Vitals)

- **LCP-afbeelding:**
  - direct vindbaar in de HTML (of via `<link rel="preload" as="image" fetchpriority="high">`);
  - `fetchpriority="high"` — **slechts één** per pagina, niet te veel gebruiken;
  - **nooit** `loading="lazy"` op LCP- of above-the-fold-afbeeldingen (vuistregel: eerste 2–3 afbeeldingen niet lazy).
- **Onder de vouw:** `loading="lazy"`, optioneel `fetchpriority="low"` voor carrousels e.d.
- **Scripts:** `defer` (volgorde behouden, na parsen) of `type="module"` (impliciet defer); `async` alleen voor onafhankelijke scripts (analytics). Geen blokkerende scripts in `<head>`.
- **CSS:** kritieke CSS vroeg; geen `@import`-ketens.
- **Resource hints:** `preconnect` naar kritieke third-party origins; `preload` alleen voor echt kritieke, laat ontdekte bronnen (fonts, LCP-beeld).
- **Fonts:** `font-display: swap`, preload alleen het belangrijkste font (met `crossorigin`).
- Minimaliseer DOM-grootte en diepe nesting.
- Meet: Lighthouse / Chrome DevTools Performance Insights (LCP, INP, CLS).

---

## 8. Native interactieve elementen (minder JS)

Gebruik de ingebouwde primitieven; ze leveren toetsenbordbediening, focusbeheer, rollen en Esc-gedrag gratis.

```html
<!-- Accordion / FAQ (exclusief open via gedeelde name) -->
<details name="faq">
  <summary>Vraag 1</summary>
  <p>Antwoord 1</p>
</details>

<!-- Modale dialoog -->
<button type="button" commandfor="bevestig" command="show-modal">Verwijderen</button>
<dialog id="bevestig" aria-labelledby="bevestig-titel" closedby="any">
  <h2 id="bevestig-titel">Weet je het zeker?</h2>
  <form method="dialog">
    <button value="cancel">Annuleren</button>
    <button value="ok">Verwijderen</button>
  </form>
</dialog>

<!-- Niet-blokkerende overlay: menu, tooltip, toast -->
<button type="button" popovertarget="menu">Acties</button>
<div id="menu" popover>
  <ul>…</ul>
</div>
```

- `<dialog>` + `showModal()` (of `command="show-modal"`) voor modals; `<form method="dialog">` sluit hem.
- **Popover API** (`popover`, `popovertarget`) voor menu's/tooltips/toasts — light dismiss + Esc ingebouwd.
- `<details>/<summary>` voor disclosure/accordion; animeren kan met `::details-content` + `interpolate-size`.
- `commandfor`/`command` (Invoker Commands) en `closedby` zijn nieuwer: **check browsersupport** en voorzie zo nodig een JS-fallback (`dialog.showModal()`).
- Popover met navigatie-inhoud: gebruik `<nav>` i.p.v. `<div>`.
- Nooit `<div onclick>` of `role="button"` op niet-knoppen.

---

## 9. Veiligheid

- **Geen inline event handlers** (`onclick=""`) en geen `javascript:`-URL's — maakt een strikte CSP mogelijk.
- **Content Security Policy** via HTTP-header (voorkeur) of `<meta http-equiv="Content-Security-Policy">`, bv.:
  ```
  default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'
  ```
  (`frame-ancestors` werkt alleen via header, niet via meta.)
- **Gebruikersinput nooit ongefilterd** in `innerHTML`; gebruik `textContent` of saniteer (DOMPurify / Sanitizer API).
- **Externe links** met `target="_blank"`: `rel="noopener noreferrer"` (moderne browsers doen noopener impliciet, maar expliciet is veilig).
- **Iframes:**
  - altijd `sandbox`, met zo min mogelijk `allow-*` uitzonderingen;
  - **nooit** `allow-scripts` + `allow-same-origin` samen voor onvertrouwde content (frame kan dan de sandbox opheffen);
  - beperk browserfeatures met `allow="…"`; geef een `title`;
  - alleen HTTPS-bronnen.
- Third-party scripts van CDN: `integrity` (SRI) + `crossorigin="anonymous"`.
- Formulieren met gevoelige data altijd via HTTPS en `method="post"`.
- Geen geheimen (API-keys, tokens) in HTML-bron of comments.

---

## 10. Internationalisering

- `lang` op `<html>`; `dir="rtl"` voor rechts-naar-links talen; `dir="auto"` voor gebruikersinvoer.
- UTF-8 overal.
- Datums/getallen in `<time datetime>` en formatteren via `Intl` in JS.
- Gebruik logische CSS-properties (`margin-inline-start`) zodat RTL vanzelf werkt.

---

## 11. Validatie & testen

- [ ] W3C-validator / `html-validate` zonder fouten
- [ ] Lighthouse: Accessibility, Best Practices, SEO, Performance
- [ ] axe DevTools of WAVE: geen kritieke issues
- [ ] Alleen-toetsenbord test (Tab, Shift+Tab, Enter, Spatie, Esc)
- [ ] Schermlezer-steekproef (VoiceOver / NVDA)
- [ ] Accessibility tree in DevTools: juiste rollen en namen
- [ ] Zoom tot 200% en 320px breedte zonder horizontaal scrollen
- [ ] Mobiel: juiste toetsenborden, autofill werkt, touch targets ≥ 24px
- [ ] Geen layout shift bij laden; LCP-element correct geprioriteerd
- [ ] Automatiseer checks in CI waar mogelijk

---

## 12. Anti-patronen (niet doen)

| ❌ Niet | ✅ Wel |
|---|---|
| `<div onclick>` als knop | `<button type="button">` |
| `<a href="#">` voor een actie | `<button>` |
| Placeholder als enige label | `<label>` + optionele hint |
| Koppen kiezen op lettergrootte | Logische hiërarchie + CSS |
| `outline: none` | `:focus-visible` styling |
| `loading="lazy"` op hero | `fetchpriority="high"` |
| `<img>` zonder afmetingen | `width` + `height` |
| `type="number"` voor postcode/kaart | `type="text" inputmode="numeric"` |
| `user-scalable=no` | Zoom toestaan |
| `<table>` voor layout | CSS Grid / Flexbox |
| Ongefilterde `innerHTML` | `textContent` / sanitizer |
| ARIA bovenop een native element | Native element zonder ARIA |
| `<iframe>` zonder sandbox | `sandbox` met minimale rechten |

---

## Bronnen

- WHATWG HTML Living Standard — https://html.spec.whatwg.org/
- WCAG 2.2 — https://www.w3.org/TR/WCAG22/
- MDN Web Docs (HTML) — https://developer.mozilla.org/docs/Web/HTML
- web.dev — Images performance: https://web.dev/learn/images/performance-issues
- Chrome — LCP request discovery: https://developer.chrome.com/docs/performance/insights/lcp-discovery
- web.dev — Payment & address form best practices (samenvatting): https://gist.github.com/amitasaurus/9c873f1137ecf62cae50a0839aff756b
- Apple — AutoFill voor formulieren: https://developer.apple.com/documentation/safari-developer-tools/autofill.md
- Native interactive elements: https://specification.website/spec/accessibility/native-interactive-elements/
- LogRocket — Native web APIs vs custom components: https://blog.logrocket.com/can-native-web-apis-replace-custom-components-2025/
- Invicti — Iframe security: https://www.invicti.com/blog/web-security/iframe-security-best-practices
- Accessibility anti-patterns (WCAG 2.2 AA): https://awesome-copilot.github.com/instruction/a11y/
- HEAD-elementen gids: https://github.com/joshbuchea/head
- W3C Validator — https://validator.w3.org/
