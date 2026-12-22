/*
 * BotArena bots — deterministic strategies, no DOM, no network.
 *
 * Every bot is { id, name, tagline, color, league, bid(state) }.
 * bid(state) returns an integer bid or null (pass). state is
 *   { orderIndex, ordersLeft, size, ceiling, costPerUnit, cost,
 *     capacityLeft, score, seat, leg, seed }
 * ordersLeft includes the current order. Bots never see the opponent.
 * Every bot here only ever returns a valid bid or a pass: integer,
 * > cost, <= ceiling, and only when capacityLeft >= size.
 *
 * league: true marks the five bots that play the leaderboard round-robin.
 * taktik-v1 / taktik-v2 are version-comparison variants (league: false).
 *
 * Loads as a plain browser script (window.BotArenaBots) and in Node
 * (module.exports). No dependency on engine.js load order.
 */
(function (global) {
  'use strict';

  // Shared guard: returns the order facts, or null when no valid,
  // profitable bid exists at all (ceiling at/below cost, or not enough
  // capacity left for this size).
  function facts(state) {
    if (!state) return null;
    var size = state.size;
    var ceiling = state.ceiling;
    var cost = typeof state.cost === 'number' ? state.cost : size * 3;
    if (typeof size !== 'number' || typeof ceiling !== 'number') return null;
    if (ceiling <= cost) return null;
    if (typeof state.capacityLeft === 'number' && state.capacityLeft < size) {
      return null;
    }
    return { size: size, ceiling: ceiling, cost: cost, maxProfit: ceiling - cost };
  }

  // --- Sprint: low bids, chases volume. Takes every small order
  // (size <= 3) at cost + 3 and skips the capacity hogs, so its 24
  // units turn into many small wins instead of a few big ones. Only
  // when the leg is nearly over does it grab a big order too, rather
  // than let capacity expire unused. ---
  function sprintBid(state) {
    var f = facts(state);
    if (!f) return null;
    if (f.size > 3) {
      if ((state.ordersLeft || 99) > 3) return null;
      return Math.min(f.ceiling, f.cost + 2);
    }
    return Math.min(f.ceiling, f.cost + 3);
  }

  // --- Marge: margin first. Bids ceiling - 1, but only when the profit
  // per capacity unit clears her bar; thin orders are passed over so
  // capacity survives for fat ones (or for when the rival runs dry). ---
  function margeBid(state) {
    var f = facts(state);
    if (!f) return null;
    var bid = f.ceiling - 1;
    if (bid <= f.cost) return null;
    var profitPerUnit = (bid - f.cost) / f.size;
    if (profitPerUnit < 0.8) return null;
    return bid;
  }

  // --- Anker: the anchor. Always cost + size (exactly 1 point of profit
  // per unit), never chases, never discounts. Passes when the ceiling
  // sits below the anchor. ---
  function ankerBid(state) {
    var f = facts(state);
    if (!f) return null;
    var bid = f.cost + f.size;
    return bid <= f.ceiling ? bid : null;
  }

  // --- Zufall-fix: seeded pseudo-random. The bid is a pure function of
  // seed + leg + seat + orderIndex, derived fresh on every call — no
  // shared RNG state, so replays are bit-identical and nothing leaks
  // between legs. Passes about 30% of biddable orders, otherwise bids between cost + 1 and the ceiling. ---
  function hashString(s) {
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

  function zufallBid(state) {
    var f = facts(state);
    if (!f) return null;
    var key = String(state.seed) + '|' + state.leg + '|' + state.seat +
      '|' + state.orderIndex;
    // Two independent draws from the derived seed: pass-or-play, price.
    var r1 = hashString(key + '|play') / 4294967296;
    if (r1 < 0.3) return null;
    var r2 = hashString(key + '|price') / 4294967296;
    var span = f.ceiling - f.cost; // bids cost+1 .. ceiling
    return f.cost + 1 + Math.floor(Math.pow(r2, 0.3) * span);
  }

  // --- Taktik family: capacity-aware. Compares capacity left against
  // orders left; saves capacity early for orders with strong profit per
  // unit, spends freely when capacity would otherwise expire unused.
  // Parameters (the real difference between versions):
  //   minQuality   profit-per-unit bar (at ceiling) required early on
  //   bidShare     fraction of max profit kept in the bid (lower = bids
  //                lower, wins more, earns less per win)
  //   endgameRatio spend freely once capacityLeft >= ratio * ordersLeft
  function makeTaktikBid(params) {
    return function (state) {
      var f = facts(state);
      if (!f) return null;
      var capacityLeft = state.capacityLeft;
      var ordersLeft = Math.max(1, state.ordersLeft || 1);
      var quality = f.maxProfit / f.size; // best profit per unit here

      // Capacity would expire unused: take the order at the lowest
      // valid price and make sure of it.
      if (capacityLeft >= params.endgameRatio * ordersLeft) {
        return f.cost + 1;
      }
      // Last orders and capacity still in hand: use it or lose it.
      if (ordersLeft <= 3) {
        return f.cost + 1;
      }

      // Quality bar relaxes as capacity per remaining order grows.
      var pressure = capacityLeft / ordersLeft; // units per order left
      var bar = params.minQuality;
      if (pressure >= 1.6) bar *= 0.45;
      else if (pressure >= 1.1) bar *= 0.65;
      else if (pressure >= 0.8) bar *= 0.85;
      // Small orders are capacity-cheap; a lower bar for size 1-2.
      if (f.size <= 2) bar *= 0.8;
      // Protect the final slot for something exceptional while many
      // orders remain.
      if (capacityLeft <= f.size && ordersLeft > 8) bar = Math.max(bar, 4);

      if (quality < bar) return null;

      var profit = Math.round(f.maxProfit * params.bidShare);
      profit = Math.max(1, Math.min(f.maxProfit, profit));
      return f.cost + profit;
    };
  }

  // League Taktik: high quality bar, keeps over half of max profit.
  // Capacity is the scarce currency (24 units against ~90 units of
  // orders), so patience pays: low bidders exhaust themselves early
  // and the patient bot harvests the tail.
  var taktikBid = makeTaktikBid({
    minQuality: 3.2, bidShare: 0.55, endgameRatio: 3.5
  });
  // v1: even more patient and greedy than league Taktik — highest bar,
  // keeps most of the max profit, spends freely only very late.
  var taktikV1Bid = makeTaktikBid({
    minQuality: 3.6, bidShare: 0.65, endgameRatio: 4
  });
  // v2: aggressive — low bar, keeps a quarter of max profit so bids
  // land low and win often, spends capacity earlier. (The simulation
  // verdict: winning often is not the same as earning much.)
  var taktikV2Bid = makeTaktikBid({
    minQuality: 1.6, bidShare: 0.25, endgameRatio: 2.2
  });

  var BOTS = [
    {
      id: 'sprint', name: 'Sprint', league: true, color: '#e63946',
      tagline: 'Takes every small order at cost+3; skips capacity hogs.',
      bid: sprintBid
    },
    {
      id: 'marge', name: 'Marge', league: true, color: '#2a9d8f',
      tagline: 'Bids ceiling-1, but only when the margin per unit is fat.',
      bid: margeBid
    },
    {
      id: 'taktik', name: 'Taktik', league: true, color: '#4361ee',
      tagline: 'Weighs capacity against orders left; saves room, then spends it.',
      bid: taktikBid
    },
    {
      id: 'zufall-fix', name: 'Zufall-fix', league: true, color: '#f4842c',
      tagline: 'Seeded loaded dice: same seed, same bids, every replay.',
      bid: zufallBid
    },
    {
      id: 'anker', name: 'Anker', league: true, color: '#6a4c93',
      tagline: 'Anchored at cost+size. Never chases, never discounts.',
      bid: ankerBid
    },
    {
      id: 'taktik-v1', name: 'Taktik v1', league: false, color: '#8ecae6',
      tagline: 'Version 1: patient, high margin bar, greedy bids.',
      bid: taktikV1Bid
    },
    {
      id: 'taktik-v2', name: 'Taktik v2', league: false, color: '#023047',
      tagline: 'Version 2: aggressive, low bar, bids to win.',
      bid: taktikV2Bid
    }
  ];

  function getBot(id) {
    for (var i = 0; i < BOTS.length; i++) {
      if (BOTS[i].id === id) return BOTS[i];
    }
    return null;
  }

  var api = { BOTS: BOTS, getBot: getBot };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BotArenaBots = api;
  }
})(typeof window !== 'undefined' ? window :
  typeof globalThis !== 'undefined' ? globalThis : this);
