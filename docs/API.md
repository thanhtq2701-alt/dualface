# Server API

The server ([server/index.js](../server/index.js)) serves the game and a small JSON API. It uses Node only, with no packages.

| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | `{ok, store}`; `store` is `upstash` or `memory` |
| GET | `/api/scores?board=<level\|total>&period=<all\|week>&pid=<device>` | Top 10. Rows from this device have `me: true`. Also returns `week` and `resetsAt` |
| GET | `/api/bests?pid=<device>` | Best score of all time on each level |
| POST | `/api/round` | `{level, players}` when a round starts. Returns `{token}`, a signed ticket that holds the start time |
| POST | `/api/scores` | `{level, pid, name, score, emoji, token}`. Saved if it beats the old best (all time and this week). Returns `top` and `topWeek` |
| POST | `/api/stats` | `{level, players, deaths:[{at, reason}]}`. Counts one round and how each player ended. No device code, name or photo |
| GET | `/api/stats` | `{stats: {<level>: {plays, reasons, pipes}}}`, totals for every level |

## Rules

- **Device code.** `pid` is a random code each browser makes for itself, so two people with the same name do not overwrite each other. The server never sends it back.
- **Names.** At most 10 characters. Default names such as "Player 1" are refused.
- **Icons.** `emoji` must be one of the 18 icons the game offers. Anything else is saved as 🙂.
- **Tickets.** A score needs a ticket for the same level, at most 2 hours old. Each name can use it once, up to the number of players in the round. The time since the ticket was issued must be enough to pass that many pipes at the level's top speed (`spawnDist / maxSpeed`, with 20% slack). Otherwise the answer is 400 with `round` or `time`.
- **Statistics.** `reason` is `pipe`, `ground`, `ceiling`, `icicle`, `fire`, `hazard` or `alive`. `at` is the number of pipes passed; 30 and above are counted together as `30+`. The game does not send rounds with bots.
- **Weeks.** The weekly board resets on Monday at 00:00, Vietnam time.
- **Limits.** 60 requests per minute per address, and per 10 minutes 60 tickets and 100 scores. On Render the address is the one Cloudflare reports in `CF-Connecting-IP`; elsewhere it is the direct connection. `X-Forwarded-For` is ignored because the sender can write to it. Behind a different proxy, all visitors would share one limit.
- **Cached reads.** The server keeps the answers of the three `GET` routes that read storage for 30 seconds, so repeated reloads do not use up the storage quota. A new best score clears them at once; `/api/stats` can be up to 30 seconds behind.
- **One server.** Used tickets, request limits, cached reads and the queue that saves one player's scores in order are all in memory. They are correct only while a single server runs, as it does now.
- **Headers.** Every answer carries `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a `Permissions-Policy` that allows only this site to ask for the camera, and a content security policy: scripts and API calls only from this site, images only as `data:`. Inline styles are allowed because the page uses style attributes. GitHub Pages cannot send these headers, so [index.html](../index.html) repeats the content policy and the referrer rule as `<meta>` tags.
- **Bad addresses.** A malformed URL gets 400 `{"error":"url"}`.

## Storage

Scores are kept in memory by default and are lost when the server restarts. To keep them, set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. All keys start with `df:v2:`. `SCORE_SECRET` signs the tickets; without it the server makes a new random key at every start.

Render reads [render.yaml](../render.yaml) and deploys on every push to `main`.

## Removing fake scores

Set the two Upstash variables in a terminal and run `node tools/purge-scores.js`. It only lists rows with a score of 500 or more (change this with `--min`). Add `--apply` to delete the listed rows.
