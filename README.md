# SPORELIGHT — Survive the Gloom

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/tiarnoap05/survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/tiarnoap05/survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A lantern-bearer is lost in a glowing fungal forest. Gather driftwood, stone,
glowcaps, moonberries and sporefiber by day; raise campfires, glow lanterns
and a mycelium shelter before dark; and when the night comes, keep the light
between you and the shadow mites — the Gloom itself chills anyone caught
outside a fire's glow. Survive as many days as you can.

- **Day and night:** a full 3-minute cycle — amber days, violet dusk, deep
  indigo nights lit only by fire, lanterns and glowing mushrooms.
- **Gather and build:** chop driftwood, mine stone, pick glowcaps and
  moonberries, cut sporefiber; spend them on a campfire (light + warmth), a
  glow lantern (permanent light) or a mycelium shelter (slow healing).
- **Threat:** shadow mites hunt at night. They lurk at the edge of the light
  and dart in when you step out of it — banish them with a torch swing.
- **Survival:** health and hunger readouts, a 5-slot inventory, eating
  moonberries, and a cold that drains health at night outside the light.
- **Original:** hand-drawn canvas art, synthesized WebAudio sounds, no
  libraries, no network requests, no copied assets.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome, or run `node serve.ts` from this directory (it serves `game/` on
http://localhost:8080).

Controls: **WASD / arrows** move · **E** gather · **Click / Space** torch
swing · **1 / 2 / 3** pick a blueprint, click to place it · **Q** eat a
moonberry · **M** mute · **R** restart after game over.

## Files

- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `main.js` (loop and rules), `world.js` (seeded generation), `player.js`
  (movement, gathering, building, eating), `creatures.js` (shadow mites),
  `render.js` (all canvas drawing and the HUD), `input.js`, `audio.js`
  (synthesized sounds), `shots.js` (staged screenshot scenes), `random.js`.
- `screenshots/` — four real renders of the game: day gathering, night at the
  campfire, building a shelter, and torch combat with the mites.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with the vendored make.fun library.

<sub>Entered on [make.fun](https://make.fun/?ref=310ssgcx&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
