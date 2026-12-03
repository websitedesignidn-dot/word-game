# word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/websitedesignidn-dot/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/websitedesignidn-dot/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Wild Letter Chain — an original word game: chain words by their last letter (APPLE → EAGLE → ELEPHANT …), ten chained words wins. Every round has a wild letter: a word holding it pays double, and once a round it can start your word instead of the required letter. 20 seconds per word, 3 lives, hints cost 15 points. Serve the game locally and open http://localhost:8000 in a desktop browser; no install, no network.

## Run it

```sh
cd game && python3 -m http.server 8000
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=6znvc008&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>

## How to play

- **Type letters** to spell your word, **Backspace** to fix it, **Enter** to submit; or **click SUBMIT**
- **Shift+H** asks for a hint (costs 15 points, 3 per game), **Esc** pauses, **Space/Enter** restarts after game over
- HUD: score top-left, round top-center, lives top-right, word clock as the bar under the HUD
- `main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
