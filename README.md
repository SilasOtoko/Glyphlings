# Glyphlings

A phone-first virtual pet in full-colour pixel art. Hatch an egg, then feed, clean, train and battle a tiny pixel spirit as it grows from Blip to one of four adult forms in real time.

This is the MVP (roadmap Phases 0 and 1), plus simple training and CPU battles so treat rewards and every evolution branch already work.

## Run it

```sh
npm install
npm run dev        # local dev server
npm test           # game rule tests (Vitest)
npm run build      # production build in dist/, installable as a PWA
```

Add `?dev` to the URL for hidden dev tools: a 1× / 60× / 600× speed dial, debug numbers and Delete save.

## How it is built

- `src/game/` is the whole game in plain TypeScript with no React: `step()` advances time minute by minute, `reduce()` applies player actions, `sync()` does catch-up after time away. Everything uses a seeded RNG stored in the save, so a replay gives the same result.
- `src/render/scene.ts` draws the 64 × 48 pixel scene on a canvas, scaled up with crisp pixels.
- `src/sprites/` loads each form's sprite sheet. Until real art exists, `placeholders.ts` draws one from shapes.
- `src/save/` keeps one versioned save in `localStorage` (`glyphlings.save.v1`), with migrations.
- `src/ui/` is the React shell: header, meters, scene, action dock, training game and dialogs.

## Rules in this build

All rates are base values divided by `PACE = 2` (`src/game/constants.ts`).

| Thing | Value |
| --- | --- |
| Fullness / Vigor drop | Blip every 3 / 4 min; a new child starts at 8 / 10 min and eases to 37.5 min over 3 h; adult 45 min; not while asleep |
| Droppings | every 90 to 120 min; each mess risks sickness every 30 min; 4 messes means sick |
| Calls | hunger, Vigor at zero, lights on at bedtime: answer within 15 min (3 min as a Blip) or it's a care mistake |
| Stage lengths | egg 15 s, Blip 10 min, child 36 h, adult 5 to 8 days (longer with good care) |
| Bedtimes (local time) | baby 8 PM, child 9 PM, adult 10 PM; all wake at 8 AM; a newborn stays up its first hour |
| Treats | +1 Vigor and +2 g; within 2 min after training or a battle, a reward: +2 Vigor, no weight; spoiling (Fullness and Vigor full) is a care mistake and it refuses treats until the next training or battle; 3 in a row max, a meal resets |
| Training | unlocks at the child stage; 5-round timing game, 3 hits wins (+1 Vigor); every 4 sessions +1 Grit; -2 g |
| Battles | unlock at the child stage; CPU only; cost 1 Vigor, -4 g; sick pets lose |
| Evolution | 0 or 1 Blip-stage mistakes: Sprigling, else Smudgel. Sprigling with 16+ child trainings and 2 or fewer mistakes: Lumoth, else Bramblet. Smudgel with 16+ trainings: Clatterhorn, else Goopa |
| Endings | old age: gentle send-off; 20 mistakes, 2 days hungry, or 24 h sick untreated: runs away |
| First-session goals | feed a meal, clean a mess, train 3 times, give a reward treat, win a battle: +5 Insight each, once per save |
| Insight unlocks | spend Insight in the Insight panel (book button): Growth timer 25, Treat timer 30 |
| Play styles | the choice is hidden for now and new saves are Casual; Active replays the whole absence; Casual replays at most 2 h with no mistakes, sickness or running away, then calls get a fresh 15 min |

Every change is logged to an append-only event list in the save, ready for the Field Journal. Insight is already counted.

## Drawing the real sprites

Put `<form>.png` and `<form>.json` in `public/sprites/` (Aseprite or Piskel JSON, "Hash" frames, 16 × 16). Use frame tags `idle`, `walk`, `eat`, `happy`, `refuse`, `sick` and `sleep`. Forms: egg, blip, sprigling, smudgel, lumoth, bramblet, clatterhorn, goopa. Any form without files keeps its placeholder.

`node scripts/make-icons.mjs` regenerates the app icons.

## Hosting

Every push to `main` runs the tests, builds, and deploys to GitHub Pages (`.github/workflows/deploy.yml`). The repo needs Settings › Pages › Source set to **GitHub Actions** once. The live game is at https://silasotoko.github.io/Glyphlings/. On a phone, open it in the browser and use Add to Home Screen to install it.
