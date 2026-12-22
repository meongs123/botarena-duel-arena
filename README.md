# BotArena — a replayable duel arena for autonomous bots

Two bot strategies bid sealed on delivery orders. Lowest valid bid wins the
order, capacity is the real currency, and every duel replays move by move
from its seed — same seed, same bots, identical log, identical hash.

![Arena](screenshots/1-arena.jpg)

## Open the app

No build step, no network. Open `game/index.html` in desktop Chrome, or serve
the folder with any static server:

```sh
node serve.ts        # then open http://localhost:8080
```

## The discipline: sealed-bid delivery orders

- A duel is exactly **30 delivery orders**, played **twice** with the seats
  swapped on the identical order sequence. Higher total score wins; equal
  totals are a draw.
- Each order needs **1–5 capacity units** and pays at most **8–28 points**
  (the price ceiling). Each bot starts every leg with **24 units**.
- On every order both bots see the order size, the ceiling and their own
  remaining capacity, then submit one hidden integer bid — or pass.
- A bid is valid only above the bot's cost (**3 points per unit**), at or
  below the ceiling, with enough capacity left. Invalid bids count as a
  pass and the log records why.
- The **lowest valid bid wins**. Equal bids go to fixed seat priority
  (seat 0), so each bot holds the tie-break for exactly one leg.
- The winner spends the capacity and earns `bid − cost`.

## Screens

1. **Arena** — pick bot A, bot B and a seed; watch the duel order by order
   with sealed bids revealed, capacity gauges and running score.
   Play, pause, step forward and back.
2. **Replay** — rebuild any finished duel from its seed and step through
   all 60 orders; every order explains why it was won or lost, tie-breaks
   called out. Seed and the duel-log hash sit large at the top.
3. **Leaderboard** — round-robin of the league bots over fixed seeds
   (50 duels, 3,000 orders): wins, draws, losses, league points (3/1)
   and average score.
4. **Compare** — run bot version X and Y against the same three opponents
   on the same seeds; see the score difference and every order whose
   winner flipped.
5. **Developer** — the bot interface, how to add a bot, and JSON
   export/import of a full duel log.

## Bot interface

A bot is a plain object with a `bid(state)` function. It receives only
what the discipline lets it see — never the opponent's bid:

```js
{
  id: 'my-bot',
  name: 'My Bot',
  tagline: 'What it does, in one line.',
  color: '#e07a2f',
  league: true,
  bid(state) {
    // state: { orderIndex, ordersLeft, size, ceiling, costPerUnit,
    //          cost, capacityLeft, score, seat, leg, seed }
    if (state.capacityLeft < state.size) return null;      // pass
    const bid = state.cost + 2;                             // small margin
    return bid <= state.ceiling ? bid : null;
  }
}
```

Return an integer bid or `null` to pass. To add a bot, append it to the
`BOTS` registry in `game/src/bots.js` — it appears in every picker, and
with `league: true` it joins the leaderboard round-robin. Keep it
deterministic: derive any randomness from `state.seed`, `state.leg`,
`state.seat` and `state.orderIndex` (see `zufall-fix`), never from
`Math.random()` or the clock, or replays will diverge.

## Built-in bots

| Bot | Behaviour |
| --- | --- |
| **Sprint** | Takes every small order at cost+3; skips capacity hogs. |
| **Marge** | Bids ceiling−1, but only when the margin per unit is fat. |
| **Taktik** | Weighs capacity against orders left; saves room, then spends it. |
| **Zufall-fix** | Seeded loaded dice: same seed, same bids, every replay. |
| **Anker** | Anchored at cost+size. Never chases, never discounts — the baseline. |
| **Taktik v1 / v2** | Two tunings of Taktik, shipped for the Compare screen. |

## Determinism

Orders come from a seeded RNG (`game/src/engine.js`, mulberry32) and the
engine is pure: no DOM, no clock, no `Math.random`. The same seed and the
same two bots always produce the identical duel log; the replay screen
shows the seed and an 8-hex-digit FNV-1a hash of the canonical log so a
re-run anywhere can be checked at a glance. Exported JSON logs carry the
hash, and import rejects a log whose hash does not match its contents.

## Layout

```
game/index.html        the app shell (five screens)
game/src/engine.js     deterministic duel engine (also runs under Node)
game/src/bots.js       bot registry and the bid(state) interface
game/src/app.js        UI: arena, replay, leaderboard, compare, developer
game/src/style.css
main.ts                hands game/ + screenshots/ + dossier.json to /output
screenshots/           1-arena, 2-replay, 3-leaderboard, 4-compare
```

MIT licensed — see `LICENSE`.
