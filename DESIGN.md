# Design: Jam'iya

The locked system. Every screen reads this first and shares it. Change it on purpose; this file is the rule.
Made with Hallmark (brand build, app scope) and Unslop. The palette is the user's.

## Direction
- Product: a bank holds a group savings pot, collects from everyone on payday, pays out on schedule, and shows the reason behind every score and block.
- Character: steady, exact, neighbourly.
- World: Oman at its warmest: an emerald door, a jade sea, frankincense gold, ivory plaster, charcoal ink.
- Moments: the waiting room filling seat by seat, the countdown to the draw, the draw reveal landing on a name, and the risk score with its factors.
- Signature: the seat ring (`components/Ring.tsx`). One seat per member, clockwise from 12 o'clock in the order they were matched. Dashed = not matched yet, jade = has received the pot, ink = latest winner, gold outline = you (filled gold once you have won). Used as the logo mark, on the landing and in the circle view, nowhere else.

## System
- Genre: modern-minimal, app screens (top bar, no sidebar until there are more than seven destinations)
- Axes: light / roman-serif / warm. Posture: full palette, each colour has one job.

## Palette (`app/tokens.css` is the source of truth)
The user's palette: Deep Emerald #123C32, Jade #1D6651, Omani Gold #C6A15B, Warm Ivory #F3EBDD, Charcoal #242B27. Red #FF5151 stays for risk and blocks only.

| Token | Value | Job |
|---|---|---|
| `--color-bar` | #123C32 Deep Emerald | the top bar, ivory text on it (`--color-bar-ink`); the current page sits in a jade well (`--color-bar-2`) with a gold underline |
| `--color-paper` | #F3EBDD Warm Ivory | the page |
| `--color-paper-2`, `-3` | deeper ivory wells | empty states, tracks, panels. Never white cards on the ivory page |
| `--color-ink` | #242B27 Charcoal | headings, body, text on alert fills |
| `--color-muted` | #5B6560 | secondary text |
| `--color-slate` | #4F6A60, a greyed jade | icons, strong rules, ring seats. Not body text |
| `--color-rule` | #D8CCB5 | hairlines |
| `--color-accent` | #1D6651 Jade | primary button fill (ivory text), selection, paid seats, progress |
| `--color-maroon` | #7D5F25, Omani Gold deepened to read as text | the hint of gold: you (your seat, You tag, your row), the countdown, the deposit, the current step, the tagline. The token keeps its old name |
| `--color-gold` | #C6A15B Omani Gold | small marks on the emerald bar only (logo seat, nav underline, unread badge). Too light for text on ivory |
| `--color-maroon-wash` | #EEDDB8 | your own row in a member list |
| `--color-alert` | #FF5151 | risk band red, blocks, missed payments. Fill only, ink text on it. Never chrome or buttons |
| `--color-error` | oklch(50% 0.19 25) | red as text ("Blocked: ...") |
| `--color-safe` / `--color-watch` | jade / burnt orange #A4501C text | risk bands 0-29 / 30-59. Medium is burnt orange so it is never mistaken for your gold |
| `--color-focus` | #1D6651 | focus ring |

Risk is never colour alone: every chip carries its band word and score.

## Type
- Display and large figures: Source Serif 4, 600, tabular lining numerals (`.figure`). Money reads `OMR 50` (decimals only when an amount has baisa, like a fee: `OMR 0.6`).
- Body, labels, tables, buttons: Public Sans 400 / 500. Sentence case, untracked, no uppercase labels.
- Fixed app scale (1.2): h1 `--text-2xl`, h2 `--text-xl`, h3 `--text-lg`, body 16px.

## Controls
- Primary `.btn .btn-primary`: jade #1D6651 fill, ivory text, radius 8, 40px tall. One per screen.
- Secondary `.btn .btn-secondary`: slate outline, same radius and height.
- Nav `.nav-link`: on the emerald bar, ivory text; the current page is a jade well with a 2px gold underline.
- Option tiles `.option`: large radio tiles; the selected one gets a gold edge. Blocked options stay visible with their reason.

## Surfaces and spacing
- Ladder: whitespace, hairline, tinted well, then a card (hairline shadow) only for independently interactive things. No card in a card.
- Radii: card 12, control 8. Spacing on the 4px scale in `tokens.css`.

## Motion
- Brisk and still: colour and background on hover (`--dur-micro`), a 0.98 press. Two moments move: seats fill in the waiting room, and the draw reveal cycles names, slowing down, then lands. No loops. Reduced motion shows the winner at once.

## Exports
`app/tokens.css` is a Tailwind v4 `@theme` block, so every token is a utility (`bg-paper`, `text-muted`, `font-display`, `rounded-card`).
