# ⛳ Mini Golf Adventure

A top-down mini golf game with randomly generated 9-hole courses. Plain HTML, CSS and JavaScript: no build step, ready for GitHub Pages.

**Play it:** https://phalconavatar.github.io/minigolf/

<img src="qr.png" alt="QR code for the game" width="200">

## How to play

- **Drag back from anywhere and let go** to putt. The farther you pull, the harder the hit.
- 🎯 toggles the aim helper (dotted line showing where the ball will go).
- 🎲 starts a brand-new random course. 📋 shows the scorecard. 🔊 toggles sound.
- Watch out for **sand** (slows you down), **water** (+1 stroke, back to where you hit from), **bumpers** (boing!), **spinners** (time your shot) and **boost pads** (zoom!).
- Holes get longer and trickier from 1 to 9. A hole ends after 10 strokes, so nobody gets stuck.

Every course has a code (shown in the URL as `#course=ABC123` and on the scorecard). Share the link to play the same course again.

## Run it locally

Open `index.html` directly in a browser, or serve the folder:

```
python -m http.server 8000
```

then visit http://localhost:8000.

## Updating the live site

GitHub Pages lets browsers cache files for about 10 minutes. When you change any CSS or JS file, bump the `?v=` number on every `<link>` and `<script>` in `index.html` so players never get a new page with an old stylesheet.

## Project layout

| File | What it does |
| --- | --- |
| `js/rng.js` | Seeded random numbers, so a course code always builds the same holes |
| `js/level.js` | Random hole generator: corridors, side pockets, obstacles, par |
| `js/physics.js` | Ball rolling, bounces, hazards and the cup |
| `js/render.js` | All the drawing |
| `js/audio.js` | Synthesized sound effects |
| `js/main.js` | Input, game loop, scoring and menus |
