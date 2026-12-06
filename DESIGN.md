# Pakistan Livestock Weight Calculator — Design System

> Persistent design context for Codex and future contributors. Read this before changing UI, typography, layout, icons, or interaction design.

## 1. Product character

This is a **professional Pakistani livestock field tool**, not a generic SaaS dashboard.

Design goals, in order:
1. Preserve the clarity and trust of the original Zinda Wazan / Livestock Weight Calculator.
2. Make the interface feel premium, modern, calm, and deliberately designed.
3. Make bilingual English + Urdu content feel native rather than translated.
4. Make every screen immediately usable on an iPhone in a farm/field context.
5. Never sacrifice calculation readability or input usability for visual effects.

Visual references: restrained Swiss editorial hierarchy, Apple-level spacing discipline, Stripe-level component polish, and modern agricultural/field-tool practicality. Do **not** copy any reference literally.

## 2. Brand direction

This app is a Khyber Traders / AnimalHealth.PK product and follows the Khyber Traders brand system. Black and Khyber Yellow are the identity; bone and stone greys carry the content.

```css
--yellow: #FFF200;   /* Khyber Yellow: primary action, current step, the weight figure on dark */
--black:  #000000;   /* header, footer, report header */
--ink:    #141414;   /* text, report hero, borders of selected items */
--bone:   #F6F3EA;   /* page ground */
--stone-1:#E7E3D8; --stone-2:#BDB8A9; --stone-3:#6B675C; --stone-4:#4A463D;
--red:    #B42318;   /* errors and destructive actions only */
--green:  #155B49;   /* weight figures in the saved list only */
```

Rules:
- Black text on yellow. Yellow text only on black or ink. Never yellow text on bone or white.
- One yellow primary action per screen, always with a dark outline so it holds on the bone ground.
- No gradients, glows, neon, purple, pink or pastel. No emoji. No WhatsApp logo (a plain chat icon and the word).
- The logo is the supplied Khyber Traders monogram file (`assets/brand/kt-monogram-yellow.png`, also used for the app icons). Never redraw, stretch or recolour it by hand.
- Footer always carries: Khyber Traders, AnimalHealth.PK and both phones, 0335 2999006 and 0310-2999262.
- No female characters in any artwork or photo.

All tokens live at the top of `css/app.css`, with a dark theme that swaps only the neutral tokens.

## 3. Typography

All fonts are self-hosted in `assets/fonts/` (no third-party font requests; the app works offline). Archivo, Manrope and Instrument Serif are OFL; Mehr Nastaliq Web is CC BY-SA 4.0 (`mehr-nastaliq-web-LICENSE.txt`); Aslam has no open licence and is used at the owner's direction (`aslam-NOTICE.txt`).

### English
- Display (headings, big numbers, brand name): **Archivo ExtraBold 800**.
- Body and labels: **Manrope** 500 and 700.
- Accent: **Instrument Serif Italic**, single keywords only (file is bundled, load it only where used).
- Weight contrast does the work: 800 against 500. Body text never below 14 px; inputs 17 px so iOS does not zoom.

### Urdu
- Running Urdu: **Mehr Nastaliq Web** (one weight, enlarged with `size-adjust:128%`). Urdu headings and big words (app title, screen titles, animal names, report title): **Aslam**, with `word-spacing:.22em` because its own space is almost nothing.
- Both are limited by `unicode-range` to Arabic script, so digits and units always render in Manrope or Archivo as Latin digits.
- The font files and notices are the same ones the owner's website uses.
- Line-height about 2. Urdu must never be forced into an English sans-serif font.
- The interface shows one language at a time. Never mix Urdu and English in one line; where both names help recognition (animal and breed cards) they sit on separate lines.

### Mixed bilingual labels
Use separate inline spans for English and Urdu whenever possible. English and Urdu are independent typographic systems:

```html
<span class="label-en">Heart Girth (G) in CM</span>
<span class="label-ur">سینٹی میٹر میں دل کی گھیرائی</span>
```

Do not put long bilingual strings into a single flex item and expect browser bidi handling to produce perfect visual alignment.

## 4. RTL rules

- Toggle `dir="rtl"` at the screen/container level for Urdu screens.
- Keep numeric values, formulas, phone numbers, IDs, dates, and units in LTR isolation.
- Use `unicode-bidi: isolate` for mixed-value spans where appropriate.
- Tables must have deliberate RTL column order and text alignment; never rely on accidental browser bidi behavior.
- Urdu labels should visually align to the same baseline/edge as their English counterpart.
- Never mirror icons that communicate universal actions (download, PDF, share, image, CSV) unless the icon itself is directional.

## 5. Layout system

Use a disciplined spacing scale: **4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64**.

Desktop:
- Comfortable max content width around 1120–1180px.
- Large editorial whitespace is allowed on the landing/profile screen.
- Functional screens should prioritize the calculator card rather than oversized decorative hero space.

Mobile/iPhone:
- Treat 320–430px as first-class layouts.
- Never allow horizontal scrolling.
- Minimum touch target: **44×44px**.
- Side padding: normally 16–20px.
- Do not create huge vertical gaps between a label and its input.
- Keep related controls visually grouped.
- Result/action stacks should fit naturally without requiring excessive scrolling.

## 6. Component rules

### Header
Compact, persistent, premium. Brand mark + product name + profile metadata + language/theme controls. Controls must remain readable at 320px width.

### Screen headings
Every functional screen uses:
- small step eyebrow (`Step 1 · Profile`, etc.)
- strong bilingual heading
- one concise explanatory sentence

Do not repeat the same information three times.

### Animal cards
Animal cards are a major visual component. They must look intentional:
- real animal photo from the brand kit across the top of the card (4:3, cover crop, files in `assets/animals/photos/`); the brush-style outlines in `assets/animals/` carry the G and L tape lines on the measuring screen and sit faintly in the result header
- consistent icon container
- clear English/Urdu hierarchy
- selected state with an ink border and a small yellow tab
- hover/press feedback
- no childish emoji as primary iconography

Icons should share one visual language: same stroke weight, optical size, corner character, and baseline.

### Breed cards
Breed cards should feel more specialized than animal cards. Show:
- breed name
- Urdu name
- divisor/profile value (`D`)

The divisor is technical metadata and should never visually overpower the breed name.

### Inputs
Large, calm, obvious input fields. Labels sit close to fields. Helper text is secondary. Numeric inputs must remain LTR even on Urdu screens.

### Primary buttons
One dominant primary action per screen. Use a clear action icon only when it adds recognition. Do not use decorative arrows everywhere.

### Result card
The result is the product's most important visual artifact.
- Black report header with the monogram; ink hero block with the live weight in Khyber Yellow.
- Farm/animal metadata in a compact information block.
- Table with disciplined columns.
- Live Weight is the visual focal point.
- Trade Weight and Meat Estimate are secondary but clearly readable.
- The shared image is a 1080 x 1350 PNG drawn in `js/app.js` (`buildImage`) in the same brand layout.
- Calculation/profile note is a quiet technical callout.

The result must look good both on-screen and when exported as an image/PDF.

### Export/share actions
Use a consistent icon system and action hierarchy:
- Share: share icon
- Copy: copy icon
- Image: image/download icon
- PDF: PDF/document icon
- WhatsApp: plain chat icon + the word WhatsApp (no WhatsApp logo)
- CSV: spreadsheet/table icon

Buttons must actually work. A beautiful disabled/non-functional action is a defect.

## 7. Iconography

Use one coherent professional icon family throughout the application. Prefer clean SVG icons with consistent stroke width and optical sizing. Animal illustrations may be custom SVGs but must share the same visual grammar.

Do not mix emoji, Font Awesome, random inline SVG styles, and unrelated icon libraries on the same screen.

Icon containers may use subtle tinted circles/squares to establish hierarchy. Avoid oversized decorative icons.

## 8. Motion

Motion must communicate state, not decorate the page.

Allowed:
- 120–220ms hover/press transitions
- subtle card elevation on hover
- selected-state transition
- screen-entry fade/translate of 8–12px
- success feedback after copy/share/export

Avoid:
- perpetual animation
- bouncing controls
- excessive parallax
- animation that delays field entry or calculation

Respect `prefers-reduced-motion`.

## 9. Accessibility

- Text/background contrast should meet WCAG AA where practical.
- Visible keyboard focus states.
- Buttons must be real `<button>` elements.
- Inputs need associated labels.
- Icon-only buttons need accessible names.
- Never communicate status by color alone.
- Touch targets >= 44px.
- Urdu must remain legible at increased text size.

## 10. Field-tool UX

Assume the user may be standing beside an animal with one hand occupied.

Therefore:
- Keep steps obvious.
- Keep labels short.
- Make inputs forgiving and easy to tap.
- Preserve entered profile data.
- Provide clear back navigation.
- Prevent accidental destructive actions with confirmation.
- Give immediate, human-readable validation.
- Never hide the formula/profile used for a result.

## 11. Calculation integrity

**Visual redesign must never change the original calculation logic, formulas, breed profiles, divisors, units, or fiqh/business rules.**

The exact original formula/profile data is authoritative. UI work must consume the calculation layer rather than duplicate or approximate formulas.

For the reference Buffalo example:
- Animal: Buffalo
- Breed: Nili-Ravi / Kundi
- Girth: 180 cm
- Length: 160 cm
- D: 10400
- Expected live weight: **498.46 KG**

Any visual refactor must regression-test this exact case.

## 12. Export integrity

Exported image/PDF must preserve:
- correct bilingual typography
- correct RTL ordering
- correct numbers and units
- no clipped text
- no missing icons
- consistent brand colors
- readable table columns

Test on iPhone Safari/WebKit as well as desktop Chromium.

## 13. Design-first workflow

Before implementing a substantial visual change:
1. Inspect the original live app and screenshots.
2. Identify the information hierarchy and interaction goal.
3. Write a short visual/UX plan.
4. Implement tokens/components rather than one-off CSS.
5. Check English.
6. Check Urdu.
7. Check 320/375/390/430px mobile widths.
8. Test the 180×160 Buffalo calculation.
9. Test copy/share/image/PDF/CSV actions.
10. Only then call the screen finished.

## 14. Anti-patterns — do not ship

- Generic AI/SaaS landing-page styling.
- Huge empty spaces on functional mobile screens.
- Inter-only UI with Urdu forced into it.
- Mixed-direction strings that reorder punctuation or numbers.
- Emoji used as core product icons.
- Random icon styles.
- Decorative gradients that reduce readability.
- Buttons that look functional but do nothing.
- Changing the original formula because a newer-looking implementation seems simpler.
- Claiming a screen is final without testing the actual deployed build.

## 15. Code structure (keep it this way)

One page, one stylesheet, three scripts. Do not add "fix" layers on top; change the real file.

- `index.html` — markup only. A strict Content-Security-Policy is set, so no inline scripts or `style=""` attributes.
- `css/app.css` — tokens, components, dark theme, print (PDF) layout.
- `js/estimator.js` — breed profiles, divisors, formula, validation. The only place calculation numbers live.
- `js/app.js` — screens, language, history, share, image, CSV.
- `js/theme.js` — applies saved theme and language before first paint.
- `sw.js` — offline cache; the deploy workflow stamps the commit id into it.
- `tests/estimator.test.mjs` — run `node --test`. The deploy workflow runs it and will not publish if it fails.

## Guest mode and backend (Dec 2026)

- A visitor can press "Try as a guest" on the first screen and calculate 2 weights without signing up. Guests see the weight, maunds and meat estimate; sharing, picture, PDF, Excel and saved history stay locked behind "Sign up free" (the farm details form). The count is kept on the phone (`plw-guest`).
- Signing up and every calculation are sent to the Cloudflare backend in `worker/` (see `worker/README.md`). They are queued on the phone first (`plw-outbox`), so the app still works offline. Sending is off while `API` in `js/sync.js` is empty.
- The first screen tells the farmer that the details are saved with Khyber Traders.
- Sign-up has a ticked box "Khyber Traders may contact me on WhatsApp or by phone with animal health tips and offers". The answer is stored as `contact_ok`; the portal can filter by it and by animal weighed. Only contact farmers who left it ticked.
- The result screen ends with a Khyber Traders card (website, WhatsApp, WhatsApp Channel, YouTube). Website links carry `utm_source=zindawazan` so visits from the app can be counted.
- Every screen says the result is for reference only and is not a scale weight.
