# Dual Face

Flappy Bird where the bird is your own face, for 1 to 4 players on one keyboard.

It is a free browser game for friends sharing one computer. There are 13 levels, in English and Vietnamese.

**[Play now in English](https://thanhtq2701-alt.github.io/dualface/?lang=en)** · no account, no install

The [Render version](https://dualface.onrender.com/?lang=en) adds an online leaderboard. Its free server sleeps when nobody plays, so the first load can take about a minute.

[![CI](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

![Four birds fly between red pipes on the Sunset level](docs/images/play-en.png)

*Four bots with made-up names on the Sunset level. Emoji icons stand in for face photos.*

## Try this first

1. Open the [game](https://thanhtq2701-alt.github.io/dualface/?lang=en), choose **Quick play**, then **START**.
2. Press `Space` to flap. On a phone, tap the screen.
3. Go back to the home screen and click the round picture to use your own face. You can also choose 2 to 4 players.

To see a harder level, tick **Unlock all levels** on the home screen and pick Volcano or Chaos.

## Worth a look

Three problems that play testers reported, and what changed. The full notes are in [docs/PLAYTEST.md](docs/PLAYTEST.md) (in Vietnamese).

**Fake scores.** On 18 December 2026 a tester posted 999 on every level from the browser console. The server now signs a ticket when a round starts and refuses scores that arrive sooner than the pipes could be passed ([#14](https://github.com/thanhtq2701-alt/dualface/pull/14)). This does not stop every cheat: someone can take a ticket and wait.

**Impossible pipes.** A tester reported pairs of pipes that nobody could pass. In 300 bot games on the Sunset level, 0.9% of birds died per pipe when neighbouring gaps were less than 50 px apart in height, and 41% when they were 200 to 250 px apart. The step is now limited to 200 px ([#17](https://github.com/thanhtq2701-alt/dualface/pull/17)).

**Flipping gravity.** On the Chaos level gravity flipped with no time to react. Bots with slow reactions compared several countdown lengths, and half a second was the shortest that worked for all of them ([#19](https://github.com/thanhtq2701-alt/dualface/pull/19)).

## How it was built

**What AI did.** Claude and Copilot wrote most of the code. Six commits from November 2026 name them as co-authors. The commits from December 2026 were made with the same tools but do not say so.

**What I did.**

- Played all 13 levels on 14 December 2026. Icicles and fireballs looked dangerous but never hit me, so both were rebuilt ([#8](https://github.com/thanhtq2701-alt/dualface/pull/8)).
- Shortened the start countdown from 3.1 to about 2 seconds after trying a test build ([#9](https://github.com/thanhtq2701-alt/dualface/pull/9)).
- Asked for proof that half a second was the right warning on Chaos, not longer than needed ([#19](https://github.com/thanhtq2701-alt/dualface/pull/19)).
- Rejected a line showing exactly how high each fireball goes, because players could simply follow it. I chose one to three arrows as a rough hint ([#20](https://github.com/thanhtq2701-alt/dualface/pull/20)).
- Did most of the hands-on testing.

**What nobody has checked yet.**

- Real gamepads, and four people pressing keys on one keyboard at the same time.
- The English text, by a fluent speaker.
- The latest changes to Gale, Thanh City, Storm and Chaos. They were measured with bots, and no real rounds had been recorded on them by 21 December 2026.

The game has no image or sound files. The scenery is drawn in code, the music and effects are synthesised in the browser, and the icons are the device's own emoji. No art or sound is copied from Flappy Bird.

## Checks

| Command | What it checks | Result on 25 December 2026 |
|---|---|---|
| `npm test` | Physics, pipe hits, a bot finishing every level, items, leaderboard, no face photo in any request, translations | 89 of 89 pass |
| `npm run shot` | Opens 24 scenes in headless Chrome and looks for console errors | 24 of 24 without errors |

[CI](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml) runs the tests on Node 22 and 24 for every pull request.

## Limits

- **Small sample.** 137 rounds were recorded by 21 December 2026, including my own. That is rounds, not players.
- **Scores.** The server checks time and tickets, not the game itself. The anonymous statistics have no ticket, and request limits can be avoided with a forged header.
- **Photos.** Face photos stay in your browser's storage and are never sent to the server. Anyone who uses the same browser can see them until you remove them.
- **GitHub Pages.** The no-wait version has no online leaderboard.

## Run it locally

You need Node 22 or newer. There is nothing to install.

```bash
git clone https://github.com/thanhtq2701-alt/dualface.git
cd dualface
npm start            # http://localhost:8080
npm test
npm run shot         # in a second terminal while npm start runs; needs Chrome or Edge
```

| Where | What |
|---|---|
| [web/js/engine/flappy.js](web/js/engine/flappy.js) | Game rules, bots and drawing |
| [web/js/levels.js](web/js/levels.js) | The 13 levels as settings |
| [web/js/app.js](web/js/app.js) | Screens and the 60-steps-per-second loop |
| [server/](server/) | Static files and the leaderboard API, described in [docs/API.md](docs/API.md) |

Plain JavaScript, no framework, no packages. Code comments are in Vietnamese.

## Author and licence

Made by Thanh Tran. Inspired by Flappy Bird by Dong Nguyen, and not connected to it.

[Apache-2.0](LICENSE) · [Tiếng Việt](README.vi.md)
