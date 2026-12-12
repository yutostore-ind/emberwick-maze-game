# emberwick-maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/yutostore-ind/emberwick-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/yutostore-ind/emberwick-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Emberwick — Firefly Maze.** You are the lantern keeper of a hedge garden at
night. Cross each procedurally grown maze to the glowing golden gate while the
clock and step counter run, the sidebar map fills in corridor by corridor, and
every dead end costs you +3 seconds.

Tools change the route: brass keys open locked gates on the true path, ember
charges burn a hedge into a shortcut, portal pads fold the garden sideways, a
firefly jar widens your lantern light, and a firefly hint draws the way for
+5 seconds. Eight named gardens grow bigger, loopier and more locked as you
go — then keep growing past the last one.

Played with keyboard (arrows/WASD, Space to burn, H for a hint, P pause,
R restart) and mouse (click a corridor to walk there). All art is drawn in
code, all sound is synthesized with WebAudio, and the game runs offline from
static files with no build step.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Hand-in check (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/maze-generator.js` grows fair, solvable mazes;
`pathfinding.js` routes and hints; `render-world.js` draws the garden;
`minimap.js` draws the filling map; `player-controller.js` reads keyboard and
mouse; `audio-synth.js` makes every sound; `hud.js` owns the clock, counters
and overlays; `main.js` runs the game flow.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
