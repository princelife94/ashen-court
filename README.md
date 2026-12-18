# ASHEN COURT

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/princelife94/ashen-court/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/princelife94/ashen-court/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

ASHEN COURT is a tactical card duel about formation: 60 hand-written cards across four suits and the neutral Court, 6 champions, 12 working keywords, Quick Duel, an 8-rung Gauntlet, a 20-pick Draft, 12 lethal Puzzles, a full Collection archive, and AI rivals in 3 difficulties × 3 personalities. Adjacent units matter — Guard walls, Cleave arcs, Rally lines and Ward bubbles make every position a decision.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. The game is fully static: no network requests, no external libraries, no build step. Mouse and keyboard both work — number keys pick cards, Space ends the turn, Esc cancels, M mutes.

## Layout

- `game/` — the static game (canvas 1280×800, ES modules under `game/src/`)
- `screenshots/` — real rendered captures: battle table, title, victory, defeat
- `main.ts` — builds the review dossier into `$MAKEFUN_OUTPUT_DIR`
- `test/` — engine tests (`node --test test/*.test.js`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=2fxnr2mb&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
