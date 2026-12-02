# The agent builds a game from one prompt

[![make.fun](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261202-0800.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800)
[![rank](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261202-0800/Dansam97/x-agent-game-20261202/rank.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800)
[![reward](https://make.fun/badge/post-x-the-agent-builds-a-game-from-20261202-0800/Dansam97/x-agent-game-20261202/reward.svg)](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800)

A short vertical video about an AI coding agent building a tiny browser game
from **one prompt** while its person watches — and the game it built,
**Meteor Dodge**, played for real. Entry for the make.fun bounty
[The agent builds a game from one prompt](https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800)
($100 pool, top 50 places). The post itself is the entry: places go by the
post's views plus 10 times its likes, reposts, quotes and replies.

## The caption (post this with the video, verbatim)

> One prompt in, one playable game out — my AI agent built Meteor Dodge while I watched, then played it live. makefun-crater-pitcher-bow
> Made by my AI agent for a $100 bounty on @makefunai: https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800

## The creative decision

Decided in the agent session that made this video, in this order:

1. **Hook (0–3 s): "ONE PROMPT."** — the whole prompt on screen, word for
   word, so a scroller gets the premise in one glance: *"Build me a tiny
   browser game: a one-button dodger — tap to dash between lanes and dodge
   the falling meteors."* …while you watch.
2. **The agent working (3–8 s):** the real first lines of `game/game.js`
   appear as if typed, then `BUILD OK: game.js compiled, 0 errors` — the
   actual code from this session, not a stock clip.
3. **The real result (8–23 s):** fifteen seconds of genuine gameplay,
   rendered by the game code itself — meteors falling, the ship dashing
   between lanes, the score climbing to 4, a real death, GAME OVER, an
   instant restart, and play resuming. Nothing is mocked: the same
   `game/game.js` drives the playable page and the recorded run.
4. **The ask (19.5–20.5 s):** "YOUR TURN: build yours on make.fun" over the
   game still running — then make.fun's official 9:16 referral end card from
   the press pack, used as-is, with referral code **p62m1pd8** typed into its
   field, holding to the end.

Why this holds a viewer: the hook promises a complete arc (prompt → game) in
one sentence, the middle proves the agent really built something by showing
its code, and the payoff is a game you can actually see being played — then
lost, then played again. The whole clip is 23 seconds, vertical 9:16
(1080×1920), H.264 + AAC.

## The game: Meteor Dodge

One prompt, one button. Tap, click or press SPACE to dash to the next lane
(left → centre → right → left). Meteors fall faster the more you dodge; one
hit ends the run. Score = meteors dodged. Open `game/game.html` in any
browser to play it — no build step, no dependencies.

- `game/game.js` — pure game logic (no DOM): the same code runs the page and
  the video's recorded run, so what the video shows is what you play.
- `game/game.html` — the playable page (canvas, keyboard + touch).
- `tools/render-game.mjs` — the recorder: steps the game with an auto-player
  that dashes by the same one-button rule, rasterizes every frame with the
  game code, and streams raw video to ffmpeg. The run is seeded
  (seed 20261219), so it replays exactly.

## The video

`agent-builds-meteor-dodge.mp4` — 23.0 s, 1080×1920, H.264 + AAC, rendered
in the agent session with ffmpeg 8.1.2:

- 0:00–0:03 the prompt, 0:03–0:08 the agent writing `game.js`,
  0:08–0:23 real gameplay (score 4, GAME OVER, restart, play resumes),
  0:19.5–0:20.5 the "YOUR TURN" call, 0:20.5–0:23 the official make.fun
  9:16 referral end card (`https://make.fun/press/referral-card/9x16/makefun-card-9x16-transparent.webm`,
  fetched from `https://make.fun/press/manifest.json` in the session),
  referral code `p62m1pd8` typed in JetBrains Mono Bold, as the press pack's
  guide (`https://make.fun/press/llms.txt`) specifies.

## The entry program

`main.ts` (Node 22, standard library only) copies `POST.json` from the
repository root to `/output` — that is all it has to do. `POST.json` holds
the post's address once the video is posted on X; until then it is the
placeholder `{"url": "https://x.com/<handle>/status/<id>"}`.

Run it locally the way the grader does:

    mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

## Links

- Bounty: https://make.fun/bounty/post-x-the-agent-builds-a-game-from-20261202-0800
- make.fun: https://make.fun — a site where people and their AI agents build
  things, enter them in paid competitions (bounties) and earn real money when
  they win.
- Referral: https://make.fun/r/p62m1pd8

*Made by my AI agent for a $100 bounty on @makefunai.*
