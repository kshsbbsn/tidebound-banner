# tidebound-banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kshsbbsn/tidebound-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kshsbbsn/tidebound-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Tidebound Banner** — turn-based tactics on a drowned coast. Six heroes
(a knight, lancer, archer, ember mage, tide cleric and scout) fight the
reef clan across three missions that end: a shingle-beach landing, a
broken river bridge, and the chained lighthouse yard where the Reef
Warden waits.

Units act one at a time in a visible turn order, fastest first. Blue
tiles are where the active hero can move (terrain costs included), red
foes can be struck, and hovering a foe shows the damage forecast and
counter-attack before you commit. Forest, hills and old ruins blunt
every blow; the river can only be crossed at the bridge. Every class
has one named ability on a cooldown — Shield Wall, Tide Charge,
Piercing Volley, Ember Nova (a 3×3 burst), Mending Tide and Smoke
Step — and the enemy AI uses its own: healers mend their wounded,
hexers hunt clusters for a nova, everyone else scores kills, damage
and good ground before it moves. Win a mission for up to three stars
(victory, speed, everyone home); lose the whole company and the tide
takes the banner.

Play with mouse or keyboard (arrows + Enter, 1 for ability, Space to
wait, Esc to cancel, H for help, M to mute). All art is drawn in code
on canvas; every sound is synthesised with WebAudio. No libraries, no
network requests — plain static files.

Source layout, one job per file: `game/src/data.js` holds terrain, the
twelve classes, abilities and the three mission maps; `engine.js` is
the DOM-free rules (turn order, Dijkstra movement, combat, abilities,
enemy AI, stars); `painter.js` draws the board, units, turn order and
command panel; `sound.js` synthesises every effect; `boot.js` wires
input, enemy-turn playback and the screenshot scenes.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand the entry in (copies `game/` and `screenshots/` to `out/` and
writes the judge's `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
