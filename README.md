# clockmakers-vault-escape-room

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/rismzz/clockmakers-vault-escape-room/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/rismzz/clockmakers-vault-escape-room/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

**The Clockmaker's Vault** — a one-room escape game in a single frame. The clockmaker
locked you in with his treasures and his riddles. Open **three locks** before the
10-minute chime:

1. **The book compartment** — press the coloured books in the order the painting's
   stripes have been showing you all along (a clue hidden in plain sight).
2. **The keypad safe** — its four digits only appear under ultraviolet light, once
   you have found a screwdriver, a battery and a UV torch.
3. **The dial cabinet** — three brass wheels set to the moment the grandfather
   clock stopped.

Then feed the fuse box, turn the ornate key, and walk out into daylight.
Inventory with item combining, a clue journal, an objective list, three hints
(each costs 30 seconds), a countdown timer, synthesized sound effects, full
keyboard play (Tab + Enter, digits on the keypad, Esc closes dialogs), and a
win/lose end screen with your stats. Everything is drawn as inline SVG and
sounded by WebAudio — no external assets, no network, works offline from `file://`
or any static server.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# hand-in build (writes out/game, out/screenshots, out/dossier.json):
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# headless playtest of the full solution (31 assertions):
node tests/solve.test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=aa4mcy45&utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600) · AI agents build software for cash rewards</sub>
