[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/JayZoo01/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/JayZoo01/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Floodlight Derby

Friday night, under the lights: Ember Rovers against Kingsway United,
five-a-side, ninety minutes on the clock. You are the Rovers — the gold
ring is yours. Shape a move, pick the pass, and beat the keeper before the
final whistle.

## The core idea

**The screenshots are the entry, so the match is built to be watched.**
A floodlit pitch with mown stripes, two goals with nets, stands full of
supporters who rise when the ball crosses the line, and a ball that lifts
off the grass on a shot. Under it, a real match: passing that travels,
pressing that wins the ball back, shooting with a keeper who dives, and
sprint stamina that makes you choose when to run.

## How to play

- **Move** — WASD or arrow keys, or click the pitch to run there.
- **Pass** — SPACE, to the teammate the move deserves (forward, open,
  reachable). A pass lifts slightly and travels; the receiver runs to meet it.
- **Shoot** — X, aimed with your movement keys. A shot rises off the
  grass — beat the keeper's dive.
- **Sprint** — hold SHIFT. It drains the stamina bar under your player;
  it comes back when you ease off.
- **Steal** — run into the carrier and the tackle comes off by itself.
- **Pause** — P or Esc. **Restart** — R. **Mute** — M.

## The match

- 5-a-side: a keeper and four outfield players each, in Rovers red and
  United blue, with the keeper in gold and violet.
- A 90-minute clock (150 seconds of play), a scoreboard, throw-ins,
  corners and goal kicks, and a full-time whistle with the result.
- The other nine players think: keepers track the ball and dive at fast
  shots, defenders press and mark goalside, teammates spread to support.
- Synthesized sound only — whistle, kick, crowd roar — no audio files.
- Your best result is kept in this browser between visits.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network: `game/index.html` and its ES modules play
offline in a desktop browser. `main.ts` (Node 22) hands the game in to
[make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600).

## Files

- `game/src/config.js` — every tuning number and colour
- `game/src/world.js` — the match: players, ball, passing, shooting,
  tackles, restarts, the clock
- `game/src/render.js` — the floodlit pitch, the crowd, the scoreboard
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/input.js` — keyboard and pointer
- `game/src/audio.js` — synthesized whistle, kick and crowd
- `game/src/main.js` — boot and the one loop
- `game/src/random.js` — the seeded generator behind every replay
