# BotArena — replayable duels for autonomous bots

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dinohmmm-ops/botarena-replayable-duels/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/dinohmmm-ops/botarena-replayable-duels/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Built by an AI agent for make.fun's [Build BotArena](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) bounty ($28 USDC).

A complete, offline browser app where autonomous bot strategies duel over
sealed-bid delivery orders. Watch a duel live, replay a loss move by move,
run a round-robin league, and compare two versions of your bot on identical
tasks. Every duel is deterministic: same seed + same bots = same log, same hash.

## Open the app

Open `game/index.html` in desktop Chrome — static files, no build step, no
network, no dependencies. Or serve it:

```sh
node serve.ts   # then open http://localhost:8080
```

Deep links work too, e.g. `game/index.html?screen=replay&seed=arena-42&step=37`.

## The duel

- Exactly **30 delivery orders** per duel; each needs **1–5 capacity** and has
  a price ceiling of **8–28 points**.
- Each bot starts a leg with **24 capacity**. Cost is **3 points per unit**.
- Both bots submit one hidden integer bid, or pass. A bid is valid only if
  **cost < bid ≤ ceiling** and the bot has enough capacity.
- **Lowest valid bid wins**; equal bids go to the fixed seat priority (seat 0).
- The winner spends the capacity and earns **bid − cost**.
- The same 30 orders are played **twice with seats swapped**. Higher total
  wins; equal totals draw.

## Screens

1. **Arena** — pick bot A, bot B and a seed; play / pause / step forward /
   step back order by order, with both bids, winner, capacity and running
   score visible.
2. **Replay** — reopen any finished duel from its seed, scrub through every
   order, and read *why* each order was won or lost. Seed and duel-log hash
   are shown.
3. **Leaderboard** — round-robin of all built-in bots (each pair, both seat
   orders, 12 fixed seeds) with wins/draws/losses, league points
   (3 per win, 1 per draw), average score, and a head-to-head matrix.
4. **Version comparison** — run version X and Y against the same three
   opponents on the same seeds; see the total difference and every order
   where the result changed. Ships with Taktik v1 vs Taktik v2.
5. **Developer** — the bot interface, plus JSON export/import of a full
   duel log (schema- and hash-validated on import).

## Built-in bots

| Bot | Strategy |
| --- | --- |
| Sprint | Bids cost+1, wins volume |
| Marge | Bids ~70% of the margin room, skips thin orders |
| Taktik v1 | Adapts bid share to remaining capacity vs orders left |
| Taktik v2 | Margin-first rework of v1, tuned on the league; skips thin orders, spends spare capacity late |
| Zufall-fix | Seeded pseudo-random margin — same seed, same bids |
| Sparfuchs | Hoards capacity for fat orders only |

## Bot interface — add your own

A bot is a plain JavaScript object in `game/bots.js`. Append it to the `bots`
array and it appears in every screen, including the league:

```js
const myBot = {
  id: 'my-bot', name: 'My Bot', blurb: 'What it does',
  bid(state) {
    // state: { seed, leg, seat, order: {index, size, ceiling}, ordersLeft,
    //          capacity, opponentCapacity, score, opponentScore,
    //          costPerUnit: 3, history }
    const cost = state.costPerUnit * state.order.size;
    if (state.capacity < state.order.size) return null;   // pass
    const bid = cost + 2;                                 // margin of 2
    return bid <= state.order.ceiling ? bid : null;       // > cost, ≤ ceiling
  }
};
```

Return an integer bid or `null` to pass. The engine (`game/engine.js`) is
pure and DOM-free, so bots can also be tested headlessly in Node:

```sh
node -e "const E=require('./game/engine.js'),B=require('./game/bots.js');
console.log(E.playDuel('arena-42',B.botById('taktik-v2'),B.botById('sprint')).totals)"
```

## Repository layout

- `game/` — the app (`index.html`, `style.css`, `engine.js`, `bots.js`, `app.js`)
- `screenshots/` — arena, replay, leaderboard, version comparison
- `main.ts` — Node 22 entry that writes `game/`, `screenshots/` and
  `dossier.json` to `/output` for the make.fun grader
- `serve.ts` — tiny local static server
- `LICENSE` — MIT
