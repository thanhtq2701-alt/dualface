# Dual Face

Flappy Bird where the bird is your own face. It is a free browser game with 13 levels, for 1 to 4 friends sharing one computer or phone.

Made by Thanh Tran, a high school student, using AI tools. [Who did what](#how-it-was-built)

**[Play now in English](https://thanhtq2701-alt.github.io/dualface/?lang=en)** · no account, no install

The game never uploads your photo, and you can play with an icon instead.

A [second copy of the game](https://dualface.onrender.com/?lang=en) adds an online leaderboard. Its free server sleeps when nobody plays, so the first load can take about a minute.

[![CI](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml/badge.svg)](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

<img src="docs/images/play-en.png" width="440" alt="Four round cartoon faces fly between red pipes on the Sunset level">

*Four bots with made-up names on the Sunset level. These faces are drawings, not photos of people. In the game, your own photo goes there.*

## Try this first

1. Open the [game](https://thanhtq2701-alt.github.io/dualface/?lang=en), choose **Quick play**, then **START**.
2. Press `Space` to flap. On a phone, tap the screen.
3. Go back to the home screen and click the round picture to use your own face. **✖ Photo** removes it again.

With 2 to 4 players, each one gets a key, or a column of the screen on a phone. To see a harder level, scroll down on the home screen, tick **Unlock all levels**, and pick Volcano or Chaos.

## How it was built

**What I did.**

- Came up with the idea of playing with real faces and the ideas for the levels, organised them, and gave them to AI to build.
- Had AI build the first version from my idea on 3 February 2026: [one page for two players](https://github.com/thanhtq2701-alt/dualface/blob/80a223541e40f1db6768fa341a9fa5bc9e2fb45c/index.html).
- Played all 13 levels on 14 December 2026. Icicles and fireballs looked dangerous but never hit me, so both were rebuilt ([#8](https://github.com/thanhtq2701-alt/dualface/pull/8)).
- Shortened the start countdown from 3.1 to about 2 seconds after trying a test build ([#9](https://github.com/thanhtq2701-alt/dualface/pull/9)).
- Asked the AI to test whether a half-second warning on the Chaos level was the right length ([#19](https://github.com/thanhtq2701-alt/dualface/pull/19)).
- Rejected a line showing exactly how high each fireball goes, because players could simply follow it. I chose one to three arrows as a rough hint ([#20](https://github.com/thanhtq2701-alt/dualface/pull/20)).
- Tried the game with a real webcam, on a real phone, and with two players on one computer.

**What AI did.** AI wrote all of the code, in the February version and in the current one, which dates from November 2026. I have not written any of it by hand. The tools for the current version were Claude and Copilot. They also wrote the tests, ran the bot experiments, and drafted the pull request texts and this page. Where a pull request says "the project owner", that is me.

In the project history, six commits from November 2026 name the AI tools as co-authors. The commits from December 2026 do not, although the same tools were used.

**What nobody has checked yet.**

- Real gamepads, and three or four people pressing keys on one keyboard at the same time.
- The English text, by a fluent speaker.
- Most levels after the latest changes. Between 18 and 21 December 2026, real rounds were recorded on only three of the 13 levels: Meadow, Sunset and Volcano. The others were measured with bots.

## Three problems testers found

The testers were my classmates. The tables behind these stories are in [docs/PLAYTEST.en.md](docs/PLAYTEST.en.md).

**Scores without playing.** On 18 December 2026 a tester sent a score of 999 on every level without playing. The server now gives each round a signed start time and refuses scores that arrive far too early. For 10 pipes, that means in less than about half the time a real round takes ([#14](https://github.com/thanhtq2701-alt/dualface/pull/14)). Someone who waits 12 to 17 minutes can still send 999.

**Pipes that were too hard to pass.** Some gaps were too far above or below the one before. In 300 bot games on the Sunset level, birds died at about 1 in 100 pipes when the two gaps were at a similar height, and at about 4 in 10 when they were far apart (0.9% and 41%). New gaps are now placed at most a third of the screen height from the last one, which is 200 px ([#17](https://github.com/thanhtq2701-alt/dualface/pull/17)). On the five levels where gaps move, the distance can still grow after that.

**Gravity that flipped too suddenly.** On the Chaos level, players had no time to react when gravity turned upside down. Bots with three different reaction times tried several countdowns. Half a second was the shortest one that worked for all three ([#19](https://github.com/thanhtq2701-alt/dualface/pull/19)).

## Art and sound

The game has no image or sound files. The scenery is drawn in code, the music and effects are synthesised in the browser, and the icons are the device's own emoji. No art or sound is copied from Flappy Bird.

## Checks

| Command | What it checks | Result on 25 December 2026 |
|---|---|---|
| `npm test` | Physics, pipe hits, a bot finishing every level, items, leaderboard, no face photo in any request, no code injected through names or photos, translations | 105 of 105 pass |
| `npm run shot` | Opens 24 scenes in headless Chrome and looks for console errors | 24 of 24 without errors |

[CI](https://github.com/thanhtq2701-alt/dualface/actions/workflows/ci.yml) runs the tests on Node 22 and 24 for every pull request.

No test clicks through the screens. If a photo were lost right after it was taken, the tests would not notice.

## Limits

- **Small sample.** 137 rounds were recorded by 21 December 2026, including my own. That is rounds, not players.
- **Scores.** The server checks the time and the signed ticket of a round, not the game itself. There are no accounts, so two people can use the same name. The anonymous statistics have no ticket. Request limits are counted per network address, so someone with many addresses can still get around them.
- **Photos.** Face photos stay in your browser's storage and are never sent to the server. Anyone who uses the same browser can see them until you remove them. Other pages on the same github.io address share that storage; at the moment those are only my own projects. The result picture that you can save or share shows the players' faces.
- **Leaderboard.** The first play link has none. Only the Render copy does.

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
