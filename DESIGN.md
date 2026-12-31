# DESIGN.md: A Sky Full of Us

## 1. Context
- **Audience:** one person, Mannat, on her phone at midnight. In ten seconds: her name, one button, then a film.
- **Stack:** plain HTML, CSS and JavaScript. Canvas draws the world, GSAP moves it, HTML sets the words. No build step.
- **Must keep:** one 45 s timeline shared by website and video; sound only after her tap; mute; replay; works without sound.

## 2. Direction
- **Idea:** two people, one lantern, a thousand wishes. The lantern's light becomes a heart, the heart becomes 2027 and the stars, and the stars become the heart over his letter.
- **Characters:** the Cosytales artwork, unchanged. Only joints move. See `assets/characters/character-sheet.png`.
- **Light tells the story:** cold blue until 12 s, then every warm colour comes from the lantern or the heart it turns into.
- **Not:** fireworks, confetti, card frames, navigation, emoji glyphs (hearts are drawn, so they look the same on every phone).

## 3. Tokens (`css/style.css`, `:root`)
| Token | Value | Use |
|---|---|---|
| `--night` | #050A1F | page |
| `--ink` / `--ink-soft` | #FBF1DE / #D9D6E8 | words / quieter words |
| `--gold` | #F6CB7D | button, her name, signature |
| `--heart` | #EE6A63 | hearts in text |

- **Type (same family as Cosytales):** Gloock for display, Newsreader for the letter, Caveat for the signature.
- **Size:** `--u` follows the smaller side of a 9:16 frame, so phone, laptop and video share one layout.
- **Motion:** slow sines and power2; nothing bounces except the flame catching.

## 4. Checks after a change
`npm test`, then look at 375, 768, 1280 and 1440 wide, then `npm run video`.
