# Typography

## Display — Archivo

Free from Google Fonts: https://fonts.google.com/specimen/Archivo
Licence: SIL Open Font License 1.1.

Use Archivo for headings, the wordmark and large numerals. The brand uses the
full variable range, 100–900, with the italic axis.

```html
<link
  rel="preconnect"
  href="https://fonts.gstatic.com"
  crossorigin
/>
<link
  href="https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,100..900;1,100..900&display=swap"
  rel="stylesheet"
/>
```

```css
--font-display: "Archivo", ui-sans-serif, system-ui, sans-serif;
```

## Text — Inter

Free from Google Fonts: https://fonts.google.com/specimen/Inter
Licence: SIL Open Font License 1.1.

```html
<link
  href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap"
  rel="stylesheet"
/>
```

```css
--font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
```

## Wordmark specification

| Property | Value |
| --- | --- |
| Typeface | Archivo ExtraBold Italic (weight 800, italic) |
| Case | Uppercase |
| Tracking | 0.18em |
| `KASANE` | Ink `#0A0A0A`, or white on dark |
| `LIVE` | Signal `#C8334F` on light, Blush `#E87484` on dark |
| Dot | Blush `#E87484`, 0.3em wide, set above the baseline |

Use the outlined SVG files in `logo/` instead of setting type yourself.
