# Three playtest problems, with numbers

This page covers the three problems described in the [README](../README.md). The full test log, in Vietnamese, is [PLAYTEST.md](PLAYTEST.md).

Bots played the measured games, not people. A bot steers with a fixed rule, so its numbers show which version is harder, not how often a person would fail. The measuring scripts are not in this repository.

## 1. Scores without playing

**Report, 18 December 2026.** A tester pasted code into the browser console and sent a score of 999 on every level. The real leaderboard filled with fake scores.

**Change ([#14](https://github.com/thanhtq2701-alt/dualface/pull/14)).** The server signs a ticket when a round starts. A score must come back with that ticket.

| What is sent | Answer |
|---|---|
| A score with no ticket | Refused |
| A forged ticket, or one from another level | Refused |
| A ticket already used by the same name | Refused |
| A ticket more than 2 hours old | Refused |
| A score that arrives sooner than the server's minimum time | Refused |
| A score of 999 after waiting 12 to 17 minutes, depending on the level | **Accepted** |

**Still open.** The server never sees the game, so a patient cheater can still get in. The tests are in [server.test.js](../tests/server.test.js).

## 2. Pipes that were too hard to pass

**Report, 19 December 2026.** A tester said that some pairs of pipes, one high and one low, could not be passed.

**Measurement.** Bots played the Sunset level. The table shows how often a bot died at a pipe, by how far its gap was above or below the one before.

| Distance between gaps | First test, 300 games | Repeat on 25 December, 6,000 games |
|---|---|---|
| Under 50 px | 0.9% | 1.2% |
| 50 to 100 px | not noted | 2.2% |
| 100 to 150 px | not noted | 6.4% |
| 150 to 200 px | not noted | 14.7% |
| 200 to 250 px | 41% | 39.7% |
| 250 px or more | 73% | 59.9% (only 277 pipes) |

**Change ([#17](https://github.com/thanhtq2701-alt/dualface/pull/17)).** A new gap is placed at most 200 px from the last one. Limits of 180, 200 and 220 px were compared. 200 px removed the worst pairs. It also made Sunset easier: bots reached the goal in 71.0% of games instead of 62.7%. On every other level that figure changed by less than 5 percentage points.

**Still open.** On the five levels where gaps move, the distance can grow after the pipe is placed.

## 3. Gravity that flipped too suddenly

**Report, 19 December 2026.** On the Chaos level, gravity turned upside down just as the player passed a pipe, with no time to react. The tester suggested a countdown of about half a second.

**Measurement.** Bots were given a reaction time: after a flip, they kept steering the old way for that long. With a countdown, they started to react when the countdown appeared. The table shows how often they died at the next pipe, over 400 games for each cell.

| Countdown | Reaction 0.33 s | Reaction 0.5 s | Reaction 0.67 s |
|---|---|---|---|
| None | 31% | 66% | 90% |
| 0.33 s | 1.2% | 1.7% | 16% |
| 0.4 s | 1.5% | 0.6% | 6.8% |
| **0.5 s** | **1.1%** | **1.1%** | **1.2%** |
| 0.67 s or 1 s | about 1% | about 1% | about 1% |

A repeat on 25 December gave every figure within 1.5 percentage points.

**Change ([#19](https://github.com/thanhtq2701-alt/dualface/pull/19)).** The game counts down for half a second before each flip. It is the shortest countdown that worked for all three reaction times.

**Still open.** The first row is probably too harsh, because people can guess when a flip is coming and these bots cannot. Whether half a second feels right to people has not been checked.
