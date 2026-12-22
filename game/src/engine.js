/*
 * BotArena engine — pure, deterministic, no DOM, no network.
 *
 * Rules implemented exactly:
 * - A duel is one sequence of exactly 30 orders played twice (two legs).
 *   Leg 1: botA sits in seat 0, botB in seat 1.
 *   Leg 2: seats are swapped (botB in seat 0, botA in seat 1) and the
 *   order sequence is identical. Total score over both legs decides the
 *   duel; equal totals are a draw.
 * - Order: size 1-5 capacity units, price ceiling 8-28 points.
 * - Each bot starts each leg with 24 capacity units.
 * - Cost is 3 points per unit (cost = 3 * size).
 * - A bot returns an integer bid or null (pass). A bid is valid only if
 *   it is an integer, strictly greater than cost, at most the ceiling,
 *   and the bot still has at least `size` capacity left. An invalid bid
 *   is treated as a pass but is recorded in the log with its reason.
 * - The lowest valid bid wins. TIE RULE: seat priority is fixed — the
 *   bot in seat 0 wins every tie. Because seats swap in leg 2, each bot
 *   holds tie priority for exactly one leg.
 * - Winner: capacity -= size, score += bid - cost. Loser/pass: no change.
 * - Fully deterministic: seeded RNG only (mulberry32 over a hashed
 *   seed). No Math.random, no Date. Same seed + same bots = same log.
 *
 * Bot interface: bid(state) -> integer | null, where state is
 *   { orderIndex, ordersLeft, size, ceiling, costPerUnit, cost,
 *     capacityLeft, score, seat, leg, seed }
 * ordersLeft includes the current order (30 on the first, 1 on the last).
 * The opponent's bid, capacity and score are NOT in the state.
 *
 * Log convention: entries always report botA/botB as the original duel
 * bots, in both legs — in leg 2 bidA is still botA's bid even though
 * botA sits in seat 1. seatA/seatB on each entry record who held which
 * seat, and tieBreak follows the seat, not the bot.
 *
 * Loads as a plain browser script (window.BotArenaEngine) and in Node
 * (module.exports).
 */
(function (global) {
  'use strict';

  var COST_PER_UNIT = 3;
  var START_CAPACITY = 24;
  var ORDERS_PER_LEG = 30;
  var DEFAULT_SEED = 'botarena';

  function normalizeSeed(seed) {
    return seed === undefined || seed === null ? DEFAULT_SEED : seed;
  }

  // FNV-1a hash of the seed's string form, finished with a splitmix32
  // avalanche so similar seeds ("arena-1", "arena-2") diverge fully.
  // String form means seed 42 and seed "42" produce the same stream.
  function hashSeed(seed) {
    var s = String(normalizeSeed(seed));
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h ^= c & 0xff;
      h = Math.imul(h, 0x01000193);
      h ^= (c >> 8) & 0xff;
      h = Math.imul(h, 0x01000193);
    }
    h = (h + 0x9e3779b9) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }

  // makeRng(seed) -> function returning floats in [0, 1). mulberry32.
  function makeRng(seed) {
    var a = hashSeed(seed);
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // generateOrders(seed) -> 30 orders [{size, ceiling}].
  // size uniform 1-5, ceiling uniform 8-28, independent. That leaves
  // roughly 1 in 7 orders with ceiling at or below cost (no valid bid
  // exists, so passing is forced and relevant) while the large majority
  // can be bid on.
  function generateOrders(seed) {
    var rng = makeRng(seed);
    var orders = [];
    for (var i = 0; i < ORDERS_PER_LEG; i++) {
      orders.push({
        size: 1 + Math.floor(rng() * 5),
        ceiling: 8 + Math.floor(rng() * 21)
      });
    }
    return orders;
  }

  // validateBid(bid, state) -> {valid, reason}
  // reason is null for a valid bid, 'pass' for null/undefined, and a
  // human-readable invalid reason otherwise.
  function validateBid(bid, state) {
    state = state || {};
    var size = typeof state.size === 'number' ? state.size : 0;
    var cost = typeof state.cost === 'number' ? state.cost : size * COST_PER_UNIT;
    var ceiling = typeof state.ceiling === 'number' ? state.ceiling : Infinity;
    var capacityLeft =
      typeof state.capacityLeft === 'number' ? state.capacityLeft : Infinity;

    if (bid === null || bid === undefined) {
      return { valid: false, reason: 'pass' };
    }
    if (typeof bid !== 'number' || !Number.isInteger(bid)) {
      return { valid: false, reason: 'bid is not an integer' };
    }
    if (bid <= cost) {
      return { valid: false, reason: 'bid ' + bid + ' is at or below cost ' + cost };
    }
    if (bid > ceiling) {
      return { valid: false, reason: 'bid ' + bid + ' exceeds ceiling ' + ceiling };
    }
    if (capacityLeft < size) {
      return {
        valid: false,
        reason: 'insufficient capacity: need ' + size + ', have ' + capacityLeft
      };
    }
    return { valid: true, reason: null };
  }

  function botName(bot, fallback) {
    return (bot && (bot.name || bot.id)) || fallback;
  }

  // Keep the logged bid JSON-safe: numbers and null pass through, any
  // other primitive is kept as-is, objects become their string form.
  function logBid(bid) {
    if (bid === undefined) return null;
    if (bid === null || typeof bid === 'number' || typeof bid === 'string' ||
        typeof bid === 'boolean') {
      return bid;
    }
    return String(bid);
  }

  function callBot(bot, state) {
    try {
      return { bid: bot.bid(state), error: null };
    } catch (err) {
      return {
        bid: null,
        error: 'bot error: ' + (err && err.message ? err.message : String(err))
      };
    }
  }

  function buildWhy(ctx) {
    var nameA = ctx.nameA, nameB = ctx.nameB;
    if (ctx.tieBreak) {
      var tieName = ctx.winner === 'A' ? nameA : nameB;
      return 'Tie at ' + ctx.bidA + ' — seat priority to ' + tieName +
        ' (' + ctx.winner + ', seat 0)';
    }
    if (ctx.validA && ctx.validB) {
      if (ctx.winner === 'A') {
        return nameA + ' bid ' + ctx.bidA + ' under ' + nameB + ' ' + ctx.bidB;
      }
      return nameB + ' bid ' + ctx.bidB + ' under ' + nameA + ' ' + ctx.bidA;
    }
    if (ctx.winner) {
      var wName = ctx.winner === 'A' ? nameA : nameB;
      var wBid = ctx.winner === 'A' ? ctx.bidA : ctx.bidB;
      var lName = ctx.winner === 'A' ? nameB : nameA;
      var lReason = ctx.winner === 'A' ? ctx.reasonB : ctx.reasonA;
      if (lReason === 'pass') {
        return wName + ' wins unopposed at ' + wBid + ' (' + lName + ' passed)';
      }
      return wName + ' wins at ' + wBid + ' — ' + lName + ' invalid: ' + lReason;
    }
    if (ctx.reasonA === 'pass' && ctx.reasonB === 'pass') {
      if (ctx.ceiling < ctx.cost) {
        return 'Both passed: ceiling ' + ctx.ceiling + ' under cost ' + ctx.cost;
      }
      if (ctx.ceiling === ctx.cost) {
        return 'Both passed: ceiling ' + ctx.ceiling + ' equals cost ' + ctx.cost;
      }
      return 'Both passed on size ' + ctx.size + ', ceiling ' + ctx.ceiling;
    }
    return 'No valid bid — ' + nameA + ': ' + ctx.reasonA + '; ' +
      nameB + ': ' + ctx.reasonB;
  }

  // Core leg runner. seatOfA is 0 or 1; entries always label the
  // original botA/botB regardless of seat (see header comment).
  function runLegCore(botA, botB, orders, seed, leg, seatOfA) {
    if (!botA || typeof botA.bid !== 'function') {
      throw new TypeError('runLeg: botA must be an object with a bid(state) function');
    }
    if (!botB || typeof botB.bid !== 'function') {
      throw new TypeError('runLeg: botB must be an object with a bid(state) function');
    }
    if (!Array.isArray(orders)) {
      throw new TypeError('runLeg: orders must be an array');
    }
    seed = normalizeSeed(seed);
    leg = leg === undefined || leg === null ? 1 : leg;
    var seatOfB = 1 - seatOfA;

    var capA = START_CAPACITY, capB = START_CAPACITY;
    var scoreA = 0, scoreB = 0;
    var entries = [];

    for (var index = 0; index < orders.length; index++) {
      var order = orders[index];
      var size = order.size;
      var ceiling = order.ceiling;
      var cost = size * COST_PER_UNIT;
      var ordersLeft = orders.length - index; // includes current order

      var stateA = {
        orderIndex: index, ordersLeft: ordersLeft, size: size,
        ceiling: ceiling, costPerUnit: COST_PER_UNIT, cost: cost,
        capacityLeft: capA, score: scoreA, seat: seatOfA, leg: leg, seed: seed
      };
      var stateB = {
        orderIndex: index, ordersLeft: ordersLeft, size: size,
        ceiling: ceiling, costPerUnit: COST_PER_UNIT, cost: cost,
        capacityLeft: capB, score: scoreB, seat: seatOfB, leg: leg, seed: seed
      };

      var callA = callBot(botA, stateA);
      var callB = callBot(botB, stateB);
      var checkA = validateBid(callA.bid, stateA);
      var checkB = validateBid(callB.bid, stateB);
      var validA = checkA.valid && !callA.error;
      var validB = checkB.valid && !callB.error;
      var reasonA = validA ? null : (callA.error || checkA.reason);
      var reasonB = validB ? null : (callB.error || checkB.reason);
      var bidA = logBid(callA.bid);
      var bidB = logBid(callB.bid);

      var winner = null;
      var tieBreak = false;
      if (validA && validB) {
        if (bidA < bidB) winner = 'A';
        else if (bidB < bidA) winner = 'B';
        else {
          // Fixed seat priority: seat 0 wins the tie.
          tieBreak = true;
          winner = seatOfA === 0 ? 'A' : 'B';
        }
      } else if (validA) {
        winner = 'A';
      } else if (validB) {
        winner = 'B';
      }

      if (winner === 'A') {
        capA -= size;
        scoreA += bidA - cost;
      } else if (winner === 'B') {
        capB -= size;
        scoreB += bidB - cost;
      }

      entries.push({
        index: index, size: size, ceiling: ceiling, cost: cost,
        bidA: bidA, bidB: bidB,
        validA: validA, validB: validB,
        reasonA: reasonA, reasonB: reasonB,
        winner: winner, tieBreak: tieBreak,
        seatA: seatOfA, seatB: seatOfB,
        capA: capA, capB: capB, scoreA: scoreA, scoreB: scoreB,
        why: buildWhy({
          nameA: botName(botA, 'A'), nameB: botName(botB, 'B'),
          bidA: bidA, bidB: bidB, validA: validA, validB: validB,
          reasonA: reasonA, reasonB: reasonB, winner: winner,
          tieBreak: tieBreak, size: size, ceiling: ceiling, cost: cost
        })
      });
    }

    return {
      leg: leg, entries: entries,
      scoreA: scoreA, scoreB: scoreB, capA: capA, capB: capB
    };
  }

  // runLeg(botA, botB, orders, seed, leg)
  // Standalone leg: botA in seat 0, botB in seat 1. capA/scoreA (and B)
  // on each entry are the values AFTER that order.
  function runLeg(botA, botB, orders, seed, leg) {
    return runLegCore(botA, botB, orders, seed, leg, 0);
  }

  // runDuel(botA, botB, seed) -> full duel log.
  // Leg 2 swaps seats; entries in both legs keep bidA = botA's bid.
  function runDuel(botA, botB, seed) {
    seed = normalizeSeed(seed);
    var orders = generateOrders(seed);
    var leg1 = runLegCore(botA, botB, orders, seed, 1, 0);
    var leg2 = runLegCore(botA, botB, orders, seed, 2, 1);
    var totalA = leg1.scoreA + leg2.scoreA;
    var totalB = leg1.scoreB + leg2.scoreB;
    var duel = {
      seed: seed,
      botA: botA && botA.id, botB: botB && botB.id,
      orders: orders,
      legs: [leg1, leg2],
      totalA: totalA, totalB: totalB,
      winner: totalA > totalB ? 'A' : totalB > totalA ? 'B' : 'draw',
      hash: null
    };
    duel.hash = hashLog(duel);
    return duel;
  }

  // Canonical form for hashing: only the facts of the duel, in a fixed
  // field order, so the hash is stable across export/import.
  function canonicalLog(duel) {
    return JSON.stringify([
      String(duel.seed), duel.botA, duel.botB,
      duel.orders.map(function (o) { return [o.size, o.ceiling]; }),
      duel.legs.map(function (leg) {
        return leg.entries.map(function (e) {
          return [e.index, e.size, e.ceiling, e.cost, e.bidA, e.bidB,
            e.validA, e.validB, e.reasonA, e.reasonB, e.winner,
            e.tieBreak, e.capA, e.capB, e.scoreA, e.scoreB];
        });
      }),
      duel.totalA, duel.totalB, duel.winner
    ]);
  }

  // hashLog(duel) -> 8-char hex string (FNV-1a 32-bit over the
  // canonical JSON log).
  function hashLog(duel) {
    var s = canonicalLog(duel);
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h ^= c & 0xff;
      h = Math.imul(h, 0x01000193);
      h ^= (c >> 8) & 0xff;
      h = Math.imul(h, 0x01000193);
    }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }

  function exportLog(duel) {
    return JSON.stringify(duel, null, 2);
  }

  function fail(message) {
    throw new Error('Invalid BotArena log: ' + message);
  }

  function isInt(v) { return typeof v === 'number' && Number.isInteger(v); }
  function isNum(v) { return typeof v === 'number' && Number.isFinite(v); }

  // importLog(json) -> validated duel object. Throws a clear Error on
  // anything malformed, inconsistent, or hash-mismatched.
  function importLog(json) {
    if (typeof json !== 'string') fail('expected a JSON string');
    var duel;
    try {
      duel = JSON.parse(json);
    } catch (err) {
      fail('not valid JSON (' + err.message + ')');
    }
    if (!duel || typeof duel !== 'object' || Array.isArray(duel)) {
      fail('top level must be an object');
    }
    if (typeof duel.seed !== 'string' && typeof duel.seed !== 'number') {
      fail('seed must be a string or number');
    }
    if (typeof duel.botA !== 'string' || !duel.botA) fail('botA must be a bot id string');
    if (typeof duel.botB !== 'string' || !duel.botB) fail('botB must be a bot id string');
    if (!Array.isArray(duel.orders) || duel.orders.length !== ORDERS_PER_LEG) {
      fail('orders must be an array of exactly ' + ORDERS_PER_LEG + ' orders');
    }
    duel.orders.forEach(function (o, i) {
      if (!o || !isInt(o.size) || o.size < 1 || o.size > 5) {
        fail('orders[' + i + '].size must be an integer 1-5');
      }
      if (!isInt(o.ceiling) || o.ceiling < 8 || o.ceiling > 28) {
        fail('orders[' + i + '].ceiling must be an integer 8-28');
      }
    });
    if (!Array.isArray(duel.legs) || duel.legs.length !== 2) {
      fail('legs must be an array of exactly 2 legs');
    }
    duel.legs.forEach(function (leg, li) {
      if (!leg || !Array.isArray(leg.entries) ||
          leg.entries.length !== ORDERS_PER_LEG) {
        fail('legs[' + li + '].entries must hold exactly ' + ORDERS_PER_LEG + ' entries');
      }
      ['scoreA', 'scoreB', 'capA', 'capB'].forEach(function (k) {
        if (!isNum(leg[k])) fail('legs[' + li + '].' + k + ' must be a number');
      });
      leg.entries.forEach(function (e, i) {
        var where = 'legs[' + li + '].entries[' + i + ']';
        if (!e || typeof e !== 'object') fail(where + ' must be an object');
        if (e.index !== i) fail(where + '.index must be ' + i);
        if (e.size !== duel.orders[i].size || e.ceiling !== duel.orders[i].ceiling) {
          fail(where + ' does not match orders[' + i + ']');
        }
        if (e.cost !== e.size * COST_PER_UNIT) fail(where + '.cost must be size * 3');
        ['validA', 'validB', 'tieBreak'].forEach(function (k) {
          if (typeof e[k] !== 'boolean') fail(where + '.' + k + ' must be a boolean');
        });
        if (e.winner !== 'A' && e.winner !== 'B' && e.winner !== null) {
          fail(where + '.winner must be "A", "B" or null');
        }
        ['capA', 'capB', 'scoreA', 'scoreB'].forEach(function (k) {
          if (!isNum(e[k])) fail(where + '.' + k + ' must be a number');
        });
        if (typeof e.why !== 'string' || !e.why) fail(where + '.why must be a string');
      });
      var last = leg.entries[ORDERS_PER_LEG - 1];
      if (leg.scoreA !== last.scoreA || leg.scoreB !== last.scoreB ||
          leg.capA !== last.capA || leg.capB !== last.capB) {
        fail('legs[' + li + '] totals do not match its final entry');
      }
    });
    if (!isNum(duel.totalA) || !isNum(duel.totalB)) fail('totalA/totalB must be numbers');
    if (duel.totalA !== duel.legs[0].scoreA + duel.legs[1].scoreA ||
        duel.totalB !== duel.legs[0].scoreB + duel.legs[1].scoreB) {
      fail('totals do not equal the sum of leg scores');
    }
    var expectedWinner =
      duel.totalA > duel.totalB ? 'A' : duel.totalB > duel.totalA ? 'B' : 'draw';
    if (duel.winner !== expectedWinner) {
      fail('winner "' + duel.winner + '" contradicts the totals');
    }
    if (typeof duel.hash !== 'string' || !/^[0-9a-f]{8}$/.test(duel.hash)) {
      fail('hash must be an 8-character hex string');
    }
    if (hashLog(duel) !== duel.hash) {
      fail('hash mismatch: log content does not match its hash ' + duel.hash);
    }
    return duel;
  }

  var api = {
    COST_PER_UNIT: COST_PER_UNIT,
    START_CAPACITY: START_CAPACITY,
    ORDERS_PER_LEG: ORDERS_PER_LEG,
    makeRng: makeRng,
    generateOrders: generateOrders,
    validateBid: validateBid,
    runLeg: runLeg,
    runDuel: runDuel,
    hashLog: hashLog,
    exportLog: exportLog,
    importLog: importLog
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BotArenaEngine = api;
  }
})(typeof window !== 'undefined' ? window :
  typeof globalThis !== 'undefined' ? globalThis : this);
