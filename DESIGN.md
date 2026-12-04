# Design: Jam'iya

The locked system. Every screen reads this first and shares it. Change it on purpose; this file is the rule.
Made with Hallmark (brand build, app scope) and Unslop. The palette is the user's.

## Direction
- Product: a bank holds a group savings pot, collects from everyone on payday, pays out on schedule, and shows the reason behind every score and block.
- Character: steady, exact, neighbourly.
- World: a bank ledger and a salary slip. Cool blue-white paper, slate ink.
- Moments: the waiting room filling seat by seat, the countdown to the draw, the draw reveal landing on a name, and the risk score with its factors.
- Signature: the seat ring (`components/Ring.tsx`). One seat per member, clockwise from 12 o'clock in the order they were matched. Dashed = not matched yet, accent = has received the pot, ink = latest winner, maroon outline = you (filled maroon once you have won). Used as the logo mark, on the landing and in the circle view, nowhere else.

## System
- Genre: modern-minimal, app screens (top bar, no sidebar until there are more than seven destinations)
- Axes: light / roman-serif / cool. Posture: full palette, each colour has one job.

## Palette (`app/tokens.css` is the source of truth)
| Token | Value | Job |
|---|---|---|
| `--color-paper` | #DEF2FE | the page |
| `--color-paper-2`, `-3` | deeper blue wells | empty states, tracks, active nav well. Never white cards on the blue page |
| `--color-ink` | oklch(24% 0.035 258) | headings, body, text on accent and alert fills |
| `--color-muted` | oklch(48% 0.05 258) | secondary text (5.6:1 on paper) |
| `--color-slate` | #647896 | icons, strong rules, ring seats. Not body text (3.9:1) |
| `--color-rule` | oklch(82% 0.035 248) | hairlines |
| `--color-accent` | #8CAEDD | primary button fill (ink text), selection, chart series. Never text |
| `--color-maroon` | oklch(36% 0.11 15), about #6E1F2A | the hint of maroon: you (your seat, You tag, your row), the countdown, the deposit, the current step, the active nav underline, unread badge. Text or small marks only, never a large fill |
| `--color-maroon-wash` | faint maroon well | your own row in a member list |
| `--color-alert` | #FF5151 | risk band red, blocks, missed payments. Fill only, ink text on it. Never chrome or buttons |
| `--color-error` | oklch(50% 0.19 25) | red as text ("Blocked: ...") |
| `--color-safe` / `--color-watch` | green / amber text | risk bands 0-29 / 30-59 |
| `--color-focus` | oklch(48% 0.15 256) | focus ring |

Risk is never colour alone: every chip carries its band word and score.

## Type
- Display and large figures: Source Serif 4, 600, tabular lining numerals (`.figure`). Money reads `OMR 50` (decimals only when an amount has baisa, like a fee: `OMR 0.6`).
- Body, labels, tables, buttons: Public Sans 400 / 500. Sentence case, untracked, no uppercase labels.
- Fixed app scale (1.2): h1 `--text-2xl`, h2 `--text-xl`, h3 `--text-lg`, body 16px.

## Controls
- Primary `.btn .btn-primary`: #8CAEDD fill, ink text, radius 8, 40px tall. One per screen.
- Secondary `.btn .btn-secondary`: slate outline, same radius and height.
- Nav `.nav-link`: state is a well, ink colour and a 2px maroon underline, never a fill.
- Option tiles `.option`: large radio tiles; the selected one gets a maroon edge. Blocked options stay visible with their reason.

## Surfaces and spacing
- Ladder: whitespace, hairline, tinted well, then a card (hairline shadow) only for independently interactive things. No card in a card.
- Radii: card 12, control 8. Spacing on the 4px scale in `tokens.css`.

## Motion
- Brisk and still: colour and background on hover (`--dur-micro`), a 0.98 press. Two moments move: seats fill in the waiting room, and the draw reveal cycles names, slowing down, then lands. No loops. Reduced motion shows the winner at once.

## Exports
`app/tokens.css` is a Tailwind v4 `@theme` block, so every token is a utility (`bg-paper`, `text-muted`, `font-display`, `rounded-card`).
