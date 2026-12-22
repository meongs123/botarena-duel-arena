/* BotArena UI — 5 screens, playback, shot mode. Plain script, file:// safe, no network.
   Engine contract: window.BotArenaEngine / window.BotArenaBots (see PLAN.md). */
(function () {
  'use strict';

  var Engine = window.BotArenaEngine || null;
  var Bots = window.BotArenaBots || null;
  var LEAGUE_SEEDS = [11, 42, 137, 2026, 777];
  var COMPARE_SEEDS = [42, 137, 2026];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function allBots() { return (Bots && Bots.BOTS) || []; }
  function leagueBots() {
    var lg = allBots().filter(function (b) { return b.league; });
    return lg.length >= 2 ? lg : allBots();
  }
  function getBot(id) {
    if (Bots && Bots.getBot) { var b = Bots.getBot(id); if (b) return b; }
    var list = allBots();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return { id: id || 'unknown', name: id || 'Unknown bot', tagline: '', color: '#7c5cff', league: false };
  }
  function botName(id) { return getBot(id).name || id; }
  function parseSeed(v, fallback) {
    var n = parseInt(String(v).trim(), 10);
    return isFinite(n) ? n : (fallback == null ? 42 : fallback);
  }
  function fmtHash(h) { return h == null ? '—' : String(h); }

  /* ---------------- avatar: original multi-part SVG per bot ---------------- */
  function variantOf(bot) {
    var id = String(bot.id || bot.name || '').toLowerCase();
    if (id.indexOf('sprint') >= 0 || id.indexOf('cepat') >= 0) return 0;      // bolt ears, runner
    if (id.indexOf('marge') >= 0 || id.indexOf('margin') >= 0) return 1;      // visor accountant
    if (id.indexOf('taktik') >= 0 || id.indexOf('tactic') >= 0) return 2;     // dish strategist
    if (id.indexOf('zufall') >= 0 || id.indexOf('random') >= 0 || id.indexOf('acak') >= 0) return 3; // dice gambler
    var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return h % 4;
  }
  function shade(hex, f) { // f<1 darker, f>1 lighter; tolerant of non-hex
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return hex || '#7c5cff';
    var n = parseInt(m[1], 16), out = [];
    [16, 8, 0].forEach(function (sh) {
      var c = Math.round(((n >> sh) & 255) * f);
      out.push(Math.max(0, Math.min(255, c)));
    });
    return '#' + out.map(function (c) { return ('0' + c.toString(16)).slice(-2); }).join('');
  }

  function avatarSVG(bot, mood) {
    var v = variantOf(bot);
    var base = bot.color || '#7c5cff';
    var dark = shade(base, 0.62), light = shade(base, 1.28), ink = '#241537', cream = '#fff4dc';
    var eyeY = mood === 'win' ? 62 : 66;
    var eyes, top, mouth, chest, arms, feet;
    if (v === 0) { // Sprint — lightning ears, speed lines
      top = '<path d="M38 34 L26 8 L46 20 L40 4 L60 26 Z" fill="' + light + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +
            '<path d="M102 34 L114 8 L94 20 L100 4 L80 26 Z" fill="' + light + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +
            '<path d="M52 22 Q70 12 88 22 L86 34 Q70 27 54 34 Z" fill="' + dark + '"/>';
      eyes = '<path d="M44 ' + eyeY + ' l14 -5 v10 z" fill="' + ink + '"/><path d="M96 ' + eyeY + ' l-14 -5 v10 z" fill="' + ink + '"/>' +
             '<circle cx="53" cy="' + eyeY + '" r="2.6" fill="' + cream + '"/><circle cx="87" cy="' + eyeY + '" r="2.6" fill="' + cream + '"/>';
      mouth = '<path d="M58 86 Q70 94 82 86" stroke="' + ink + '" stroke-width="4" fill="none" stroke-linecap="round"/>';
      chest = '<path d="M74 104 L62 126 h9 L66 142 L84 116 h-10 L80 104 Z" fill="#ffb02e" stroke="' + ink + '" stroke-width="2.5" stroke-linejoin="round"/>';
      arms = '<path d="M34 108 Q14 100 10 82" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<path d="M106 108 Q126 100 130 82" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<circle cx="10" cy="80" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>' +
             '<circle cx="130" cy="80" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>';
      feet = '<ellipse cx="50" cy="160" rx="17" ry="7" fill="' + ink + '"/><ellipse cx="92" cy="160" rx="17" ry="7" fill="' + ink + '"/>' +
             '<path d="M8 128 h22 M4 140 h26" stroke="' + light + '" stroke-width="5" stroke-linecap="round" opacity=".8"/>';
    } else if (v === 1) { // Marge — ledger visor, coin stack
      top = '<rect x="40" y="14" width="60" height="17" rx="8" fill="' + dark + '" stroke="' + ink + '" stroke-width="3"/>' +
            '<circle cx="70" cy="22.5" r="6.5" fill="#ffb02e" stroke="' + ink + '" stroke-width="2.5"/>' +
            '<text x="70" y="27" text-anchor="middle" font-size="11" font-weight="900" fill="' + ink + '">%</text>';
      eyes = '<rect x="38" y="54" width="64" height="24" rx="12" fill="' + ink + '"/>' +
             '<circle cx="56" cy="66" r="6" fill="#19c2b8"/><circle cx="84" cy="66" r="6" fill="#19c2b8"/>' +
             '<circle cx="58" cy="64" r="2" fill="' + cream + '"/><circle cx="86" cy="64" r="2" fill="' + cream + '"/>';
      mouth = '<rect x="58" y="88" width="24" height="5" rx="2.5" fill="' + ink + '"/>';
      chest = '<rect x="50" y="104" width="40" height="34" rx="6" fill="' + cream + '" stroke="' + ink + '" stroke-width="2.5"/>' +
              '<path d="M56 114 h28 M56 122 h20 M56 130 h24" stroke="' + dark + '" stroke-width="3.5" stroke-linecap="round"/>';
      arms = '<path d="M34 110 Q16 118 18 134" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<path d="M106 110 Q124 118 122 134" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<circle cx="18" cy="136" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>' +
             '<circle cx="122" cy="136" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>';
      feet = '<rect x="34" y="152" width="30" height="11" rx="5" fill="' + ink + '"/><rect x="78" y="152" width="30" height="11" rx="5" fill="' + ink + '"/>' +
             '<ellipse cx="122" cy="150" rx="12" ry="4.5" fill="#ffb02e" stroke="' + ink + '" stroke-width="2"/>' +
             '<ellipse cx="122" cy="143" rx="12" ry="4.5" fill="#ffc95e" stroke="' + ink + '" stroke-width="2"/>';
    } else if (v === 2) { // Taktik — radar dish, chess-knight crest
      top = '<path d="M70 30 V14" stroke="' + ink + '" stroke-width="4" stroke-linecap="round"/>' +
            '<path d="M48 6 Q70 26 92 6 Q86 24 70 24 Q54 24 48 6Z" fill="' + light + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>' +
            '<circle cx="70" cy="13" r="4" fill="#ff6b5e" stroke="' + ink + '" stroke-width="2"/>' +
            '<path d="M50 36 a20 12 0 0 1 40 0" fill="none" stroke="' + dark + '" stroke-width="4" stroke-dasharray="5 5" stroke-linecap="round"/>';
      eyes = '<circle cx="54" cy="' + eyeY + '" r="8" fill="' + ink + '"/><circle cx="86" cy="' + eyeY + '" r="8" fill="' + ink + '"/>' +
             '<circle cx="56.5" cy="' + (eyeY - 2.5) + '" r="2.8" fill="' + cream + '"/><circle cx="88.5" cy="' + (eyeY - 2.5) + '" r="2.8" fill="' + cream + '"/>' +
             '<path d="M44 52 l18 4 M96 52 l-18 4" stroke="' + ink + '" stroke-width="4" stroke-linecap="round"/>';
      mouth = '<path d="M60 88 h20" stroke="' + ink + '" stroke-width="4" stroke-linecap="round"/>';
      chest = '<circle cx="70" cy="122" r="17" fill="' + cream + '" stroke="' + ink + '" stroke-width="2.5"/>' +
              '<circle cx="70" cy="122" r="11" fill="none" stroke="' + dark + '" stroke-width="2.5"/>' +
              '<circle cx="70" cy="122" r="4.5" fill="#ff6b5e"/>' +
              '<path d="M70 122 L80 112" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
      arms = '<path d="M34 108 Q14 112 12 128" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<path d="M106 104 Q128 92 126 72" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<circle cx="12" cy="130" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>' +
             '<circle cx="126" cy="70" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>';
      feet = '<path d="M36 162 h30 l-4 -12 h-22 Z" fill="' + ink + '"/><path d="M76 162 h30 l-4 -12 h-22 Z" fill="' + ink + '"/>';
    } else { // Zufall — dice head accents, star antenna
      top = '<path d="M70 30 Q64 16 52 12" stroke="' + ink + '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
            '<path d="M52 2 l3.4 7 7.6.8 -5.6 5.2 1.6 7.5 -7 -3.8 -7 3.8 1.6 -7.5 -5.6 -5.2 7.6 -.8 Z" fill="#ffb02e" stroke="' + ink + '" stroke-width="2.2" stroke-linejoin="round"/>' +
            '<rect x="92" y="16" width="24" height="24" rx="6" transform="rotate(14 104 28)" fill="' + cream + '" stroke="' + ink + '" stroke-width="3"/>' +
            '<circle cx="99" cy="24" r="3" fill="' + ink + '"/><circle cx="109" cy="34" r="3" fill="' + ink + '"/><circle cx="104" cy="29" r="3" fill="#ff6b5e"/>';
      eyes = '<circle cx="54" cy="' + eyeY + '" r="9" fill="' + cream + '" stroke="' + ink + '" stroke-width="3"/>' +
             '<circle cx="86" cy="' + eyeY + '" r="9" fill="' + cream + '" stroke="' + ink + '" stroke-width="3"/>' +
             '<circle cx="57" cy="' + eyeY + '" r="4" fill="' + ink + '"/><circle cx="83" cy="' + (eyeY + 2) + '" r="4" fill="' + ink + '"/>';
      mouth = '<path d="M56 84 Q72 96 86 82" stroke="' + ink + '" stroke-width="4" fill="none" stroke-linecap="round"/>' +
              '<circle cx="42" cy="80" r="5" fill="#ff6b5e" opacity=".65"/><circle cx="98" cy="80" r="5" fill="#ff6b5e" opacity=".65"/>';
      chest = '<rect x="52" y="106" width="36" height="32" rx="8" fill="' + cream + '" stroke="' + ink + '" stroke-width="2.5"/>' +
              '<circle cx="62" cy="116" r="4" fill="' + ink + '"/><circle cx="78" cy="116" r="4" fill="' + ink + '"/>' +
              '<circle cx="70" cy="124" r="4.5" fill="#ff6b5e"/><circle cx="62" cy="130" r="4" fill="' + ink + '"/><circle cx="78" cy="130" r="4" fill="' + ink + '"/>';
      arms = '<path d="M34 106 Q12 96 14 76" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<path d="M106 110 Q126 118 124 136" stroke="' + dark + '" stroke-width="11" fill="none" stroke-linecap="round"/>' +
             '<circle cx="14" cy="74" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>' +
             '<circle cx="124" cy="138" r="8" fill="' + light + '" stroke="' + ink + '" stroke-width="3"/>';
      feet = '<circle cx="50" cy="156" r="10" fill="' + ink + '"/><circle cx="50" cy="156" r="4" fill="' + light + '"/>' +
             '<circle cx="92" cy="156" r="10" fill="' + ink + '"/><circle cx="92" cy="156" r="4" fill="' + light + '"/>';
    }
    var body =
      '<path d="M34 148 L38 62 Q40 34 70 32 Q100 34 102 62 L106 148 Q70 158 34 148Z" fill="' + base + '" stroke="' + ink + '" stroke-width="3.5" stroke-linejoin="round"/>' +
      '<path d="M38 62 Q40 34 70 32 Q100 34 102 62 L103 82 Q70 68 37 82Z" fill="' + light + '" opacity=".55"/>' +
      '<rect x="44" y="96" width="52" height="50" rx="12" fill="' + dark + '" opacity=".38"/>';
    return '<svg viewBox="0 0 140 170" role="img" aria-label="' + esc(bot.name || bot.id) + ' avatar">' +
      feet + arms + body + top + eyes + mouth + chest + '</svg>';
  }

  function crateSVG(tint) {
    return '<svg viewBox="0 0 60 60" aria-hidden="true">' +
      '<rect x="5" y="10" width="50" height="44" rx="5" fill="' + tint + '" stroke="#5a3a10" stroke-width="3.5"/>' +
      '<path d="M5 24 h50 M5 40 h50 M30 10 v44" stroke="#5a3a10" stroke-width="3" opacity=".55"/>' +
      '<path d="M5 10 L30 24 L55 10 M5 54 L30 40 L55 54" stroke="#fff4dc" stroke-width="3" fill="none" opacity=".7"/>' +
      '<circle cx="30" cy="32" r="5" fill="#ffb02e" stroke="#5a3a10" stroke-width="2.5"/></svg>';
  }
  function cratesHTML(size) {
    var tints = ['#d99a4e', '#c9853c', '#e5ab5f', '#b97a33', '#d99a4e'];
    var cols = [], i;
    // stack: bottom row up to 3, rest on top — reads as a pile of `size` crates
    var bottom = Math.min(size, 3), top = size - bottom;
    for (i = 0; i < bottom; i++) {
      var stack = '';
      if (i < top) stack = crateSVG(tints[(i + 2) % tints.length]);
      cols.push('<span class="crate-stack">' + stack + crateSVG(tints[i % tints.length]) + '</span>');
    }
    return '<div class="crates" role="img" aria-label="' + size + ' unit' + (size === 1 ? '' : 's') + '">' + cols.join('') + '</div>';
  }

  /* ---------------- duel maths (derived from entries, leg by leg) ---------------- */
  function flatEntries(duel) {
    var out = [];
    (duel.legs || []).forEach(function (leg, li) {
      (leg.entries || []).forEach(function (e, ei) {
        out.push({ leg: li + 1, index: (e.index == null ? ei : e.index), entry: e });
      });
    });
    return out;
  }
  // State AFTER revealing entries[0..upto] inclusive (upto may be -1 = nothing revealed).
  // Capacity/score reset each leg; totals accumulate across legs.
  function stateAt(duel, upto) {
    var flat = flatEntries(duel);
    var st = { capA: 24, capB: 24, legA: 0, legB: 0, totalA: 0, totalB: 0, winsA: 0, winsB: 0 };
    var curLeg = upto >= 0 && flat[upto] ? flat[upto].leg : 1;
    for (var i = 0; i <= upto && i < flat.length; i++) {
      var f = flat[i], e = f.entry;
      if (f.leg !== (i > 0 ? flat[i - 1].leg : f.leg)) { st.capA = 24; st.capB = 24; st.legA = 0; st.legB = 0; }
      if (e.winner === 'A') { st.capA -= e.size; st.legA += (e.bidA || 0) - e.cost; st.totalA += (e.bidA || 0) - e.cost; st.winsA++; }
      else if (e.winner === 'B') { st.capB -= e.size; st.legB += (e.bidB || 0) - e.cost; st.totalB += (e.bidB || 0) - e.cost; st.winsB++; }
    }
    if (curLeg === 2 && upto >= 0) {
      // if cursor is first entry of leg2 but not yet revealed, caller passes upto-1; handled there
    }
    return st;
  }
  // State shown while order `cursor` is sealed: everything before it revealed.
  function sealedState(duel, cursor) {
    var flat = flatEntries(duel);
    var st = stateAt(duel, cursor - 1);
    if (cursor > 0 && flat[cursor] && flat[cursor].leg !== flat[cursor - 1].leg) {
      st.capA = 24; st.capB = 24; st.legA = 0; st.legB = 0; // fresh leg, totals keep leg 1
    }
    if (cursor === 0) { st.capA = 24; st.capB = 24; }
    return st;
  }

  /* ---------------- shared stage rendering ---------------- */
  function capGauge(cap, spentNow) {
    var cells = '';
    for (var i = 0; i < 24; i++) {
      var cls = 'cap-cell';
      if (i < cap) cls += ' full';
      else if (spentNow && i < cap + spentNow) cls += ' spent-now';
      cells += '<span class="' + cls + '"></span>';
    }
    return '<div class="cap-gauge" role="img" aria-label="' + cap + ' of 24 units left">' + cells + '</div>';
  }

  function bidCardHTML(side, entry, revealed) {
    var bid = side === 'A' ? entry.bidA : entry.bidB;
    var valid = side === 'A' ? entry.validA : entry.validB;
    var reason = side === 'A' ? entry.reasonA : entry.reasonB;
    if (!revealed) {
      return '<div class="bid-card"><span class="envelope-lines"></span>' +
        '<div class="bid-lab">Sealed bid</div>' +
        '<div class="bid-sealed">✉ SEALED<small>revealed when the order steps</small></div></div>';
    }
    var inner;
    if (bid == null) {
      inner = '<div class="bid-pass">PASS</div><div class="bid-meta">' + esc(reason || 'chose not to bid') + '</div>';
    } else if (valid === false) {
      inner = '<div class="bid-value">' + esc(bid) + '<small> pts</small></div>' +
        '<div class="bid-meta"><span class="bad">✕ invalid</span> — ' + esc(reason || 'breaks a bidding rule') + '</div>';
    } else {
      var profit = bid - entry.cost;
      var won = entry.winner === side;
      inner = '<div class="bid-value">' + esc(bid) + '<small> pts</small></div>' +
        '<div class="bid-meta">' + (won
          ? '<span class="profit">wins · +' + profit + ' pts</span> · −' + entry.size + ' unit' + (entry.size === 1 ? '' : 's')
          : 'valid · would earn +' + profit) + '</div>';
    }
    return '<div class="bid-card"><div class="bid-lab">' + (side === 'A' ? 'Amber bid' : 'Teal bid') + '</div>' + inner + '</div>';
  }

  function botPanelHTML(side, bot, entry, revealed, st) {
    var isA = side === 'A';
    var cap = isA ? st.capA : st.capB;
    var total = isA ? st.totalA : st.totalB;
    var legScore = isA ? st.legA : st.legB;
    var won = revealed && entry.winner === side;
    var spent = won ? entry.size : 0;
    return '<div class="bot-panel bot-' + side.toLowerCase() + (won ? ' is-winner' : '') + '">' +
      '<div class="bot-head"><span class="seat-chip">● Seat ' + (isA ? entry.seatA : entry.seatB) +
      (isA ? ' · amber' : ' · teal') +
      ((isA ? entry.seatA : entry.seatB) === 0 ? ' · tie priority' : '') + '</span>' +
      '<div class="bot-name">' + esc(bot.name || bot.id) + '</div>' +
      '<p class="bot-tag">' + esc(bot.tagline || '') + '</p></div>' +
      '<div class="avatar-wrap">' + avatarSVG(bot, won ? 'win' : 'idle') +
      (won ? '<span class="won-badge">★ ORDER WON</span>' : '') + '</div>' +
      '<div class="score-row"><div class="score-big">' + total + '</div>' +
      '<div class="score-lab">total<br>points</div>' +
      '<span class="leg-score">leg ' + legScore + ' pts</span></div>' +
      '<div class="cap-wrap"><div class="cap-lab"><span>Capacity</span><span><b>' + cap + '</b> / 24 units</span></div>' +
      capGauge(cap, spent) + '</div>' +
      bidCardHTML(side, entry, revealed) +
      '</div>';
  }

  function verdictHTML(duel, flat, cursor, revealed) {
    var f = flat[cursor], e = f.entry;
    if (!revealed) {
      return '<div class="verdict">Both bids are sealed — step forward to reveal who takes order ' + (f.index + 1) + '.</div>';
    }
    var nameA = botName(duel.botA), nameB = botName(duel.botB);
    var txt;
    if (e.winner === 'A') txt = '<b>' + esc(nameA) + '</b>&nbsp;takes it at ' + e.bidA + ' pts' +
      (e.tieBreak ? ' — tied at ' + e.bidB : (e.bidB != null && e.validB ? ' — undercutting ' + e.bidB : '')) + '.';
    else if (e.winner === 'B') txt = '<span class="teal"><b>' + esc(nameB) + '</b></span>&nbsp;takes it at ' + e.bidB + ' pts' +
      (e.tieBreak ? ' — tied at ' + e.bidA : (e.bidA != null && e.validA ? ' — undercutting ' + e.bidA : '')) + '.';
    else txt = 'Nobody takes this order — no valid bid on the table.';
    if (e.tieBreak) txt += ' <span class="tie-flag">⚖ tie-break: seat priority decided it.</span>';
    return '<div class="verdict">' + txt + '</div>';
  }

  function renderStage(el, duel, cursor, revealed) {
    var flat = flatEntries(duel);
    if (!flat.length) { el.innerHTML = '<p class="empty-note">No duel loaded yet.</p>'; return; }
    cursor = Math.max(0, Math.min(cursor, flat.length - 1));
    var f = flat[cursor], e = f.entry;
    var st = revealed ? stateAt(duel, cursor) : sealedState(duel, cursor);
    var botA = getBot(duel.botA), botB = getBot(duel.botB);
    var margin = e.ceiling - e.cost;
    var finished = revealed && cursor === flat.length - 1;
    var finalBanner = '';
    if (finished) {
      var w = duel.winner;
      finalBanner = '<div class="final-banner">' + (w === 'draw'
        ? '🤝 Draw — ' + duel.totalA + ' : ' + duel.totalB
        : '♛ ' + esc(botName(w === 'A' ? duel.botA : duel.botB)) + ' wins the duel ' +
          Math.max(duel.totalA, duel.totalB) + ' : ' + Math.min(duel.totalA, duel.totalB)) + '</div>';
    }
    el.innerHTML =
      botPanelHTML('A', botA, e, revealed, st) +
      '<div class="order-panel">' +
        '<span class="leg-badge">Leg ' + f.leg + ' of 2 <small>· ' +
          (f.leg === 1 ? 'opening seats' : 'seats swapped — same 30 orders') + '</small></span>' +
        '<div class="order-title">Order <span>#' + (f.index + 1) + '</span> of 30</div>' +
        cratesHTML(e.size) +
        '<div class="size-line">needs <b>' + e.size + '</b> unit' + (e.size === 1 ? '' : 's') + ' of capacity</div>' +
        '<div class="order-nums">' +
          '<div class="order-num ceiling"><b>' + e.ceiling + '</b><span>ceiling pts</span></div>' +
          '<div class="order-num cost"><b>' + e.cost + '</b><span>cost · 3/unit</span></div>' +
          '<div class="order-num margin"><b>+' + margin + '</b><span>max profit</span></div>' +
        '</div>' +
        verdictHTML(duel, flat, cursor, revealed) +
        (revealed && e.why ? '<p class="why-mini">' + esc(e.why) + '</p>' : '') +
        finalBanner +
      '</div>' +
      botPanelHTML('B', botB, e, revealed, st);
  }

  /* ---------------- app state ---------------- */
  var arena = { duel: null, cursor: 0, revealed: false, playing: false, timer: null, speed: 1 };
  var replay = { duel: null, cursor: 0, playing: false, timer: null, source: '' };
  var leagueCache = null, compareCache = null;

  function runDuel(a, b, seed) {
    if (!Engine || !Engine.runDuel) throw new Error('Engine not loaded (src/engine.js).');
    // Engine takes bot objects; the UI works in ids.
    return Engine.runDuel(getBot(a), getBot(b), seed);
  }
  function seedHashHTML(duel, big) {
    if (!duel) return '';
    return 'seed <b>' + esc(duel.seed) + '</b><br>log hash <code>' + esc(fmtHash(duel.hash)) + '</code>';
  }

  /* ---------------- arena ---------------- */
  function arenaRender() {
    if (!arena.duel) return;
    renderStage($('arenaStage'), arena.duel, arena.cursor, arena.revealed);
    var flat = flatEntries(arena.duel);
    var f = flat[arena.cursor];
    $('progressLabel').textContent = 'Leg ' + f.leg + ' · order ' + (f.index + 1) + ' / 30' +
      (arena.revealed ? ' · revealed' : ' · sealed') +
      ' · duel step ' + (arena.cursor + 1) + ' / 60';
    var dots = '';
    flat.forEach(function (item, i) {
      if (item.leg !== f.leg) return;
      var cls = 'pdot';
      var seen = i < arena.cursor || (i === arena.cursor && arena.revealed);
      if (seen) cls += item.entry.winner === 'A' ? ' won-a' : item.entry.winner === 'B' ? ' won-b' : ' won-none';
      if (i === arena.cursor) cls += ' current';
      dots += '<button type="button" class="' + cls + '" data-goto="' + i + '" aria-label="Go to leg ' +
        item.leg + ' order ' + (item.index + 1) + '"></button>';
    });
    $('progressDots').innerHTML = dots;
    Array.prototype.forEach.call($('progressDots').querySelectorAll('[data-goto]'), function (btn) {
      btn.addEventListener('click', function () {
        arenaStop(); arena.cursor = parseInt(btn.getAttribute('data-goto'), 10); arena.revealed = true; arenaRender();
      });
    });
    $('arenaSeedHash').innerHTML = seedHashHTML(arena.duel);
    $('btnPlay').textContent = arena.playing ? '❚❚' : '▶';
  }
  function arenaStep() { // one beat: sealed -> revealed -> next sealed ...
    var flat = flatEntries(arena.duel);
    if (!arena.revealed) { arena.revealed = true; }
    else if (arena.cursor < flat.length - 1) { arena.cursor++; arena.revealed = false; }
    else { arenaStop(); }
    arenaRender();
  }
  function arenaPlay() {
    if (arena.playing) { arenaStop(); arenaRender(); return; }
    var flat = flatEntries(arena.duel);
    if (arena.revealed && arena.cursor >= flat.length - 1) { arena.cursor = 0; arena.revealed = false; }
    arena.playing = true;
    var tick = function () {
      if (!arena.playing) return;
      arenaStep();
      if (arena.playing) arena.timer = setTimeout(tick, (arena.revealed ? 1150 : 650) / arena.speed);
    };
    arena.timer = setTimeout(tick, 120);
    arenaRender();
  }
  function arenaStop() {
    arena.playing = false;
    if (arena.timer) { clearTimeout(arena.timer); arena.timer = null; }
  }
  function loadArena(a, b, seed, cursor, revealed) {
    arenaStop();
    arena.duel = runDuel(a, b, seed);
    arena.cursor = cursor || 0;
    arena.revealed = !!revealed;
    $('arenaBotA').value = a; $('arenaBotB').value = b; $('arenaSeed').value = seed;
    arenaRender();
    syncExportNote();
  }

  /* ---------------- replay ---------------- */
  function replayRender() {
    if (!replay.duel) return;
    var duel = replay.duel, flat = flatEntries(duel);
    replay.cursor = Math.max(0, Math.min(replay.cursor, flat.length - 1));
    renderStage($('replayStage'), duel, replay.cursor, true);
    var f = flat[replay.cursor], e = f.entry;
    var st = stateAt(duel, replay.cursor);
    var tie = e.tieBreak
      ? '<div class="tie-callout"><b>⚖ Tie-break</b> — equal valid bids, so <b>seat 0 priority</b> took it. ' +
        'Seats swap in leg 2: each bot holds priority for exactly one leg.</div>'
      : '';
    $('replayWhy').innerHTML =
      '<h3>Why — leg ' + f.leg + ', order #' + (f.index + 1) + '</h3>' +
      '<p class="why-text">' + esc(e.why || 'No explanation recorded for this order.') + '</p>' + tie +
      '<div class="why-facts">' +
        '<span class="fact">' + esc(botName(duel.botA)) + ' bid <b>' + (e.bidA == null ? 'PASS' : e.bidA) + '</b>' +
          (e.bidA != null ? (e.validA ? ' ✓ valid' : ' ✕ ' + esc(e.reasonA || 'invalid')) : '') + '</span>' +
        '<span class="fact">' + esc(botName(duel.botB)) + ' bid <b>' + (e.bidB == null ? 'PASS' : e.bidB) + '</b>' +
          (e.bidB != null ? (e.validB ? ' ✓ valid' : ' ✕ ' + esc(e.reasonB || 'invalid')) : '') + '</span>' +
        '<span class="fact">size <b>' + e.size + '</b> · ceiling <b>' + e.ceiling + '</b> · cost <b>' + e.cost + '</b></span>' +
        '<span class="fact">capacity after: <b>' + st.capA + '</b> vs <b>' + st.capB + '</b> / 24</span>' +
        '<span class="fact">running total: <b>' + st.totalA + ' : ' + st.totalB + '</b></span>' +
      '</div>';
    $('replaySeedHash').innerHTML =
      '<div class="sh-card"><span>Duel seed</span><b>' + esc(duel.seed) + '</b>' +
      '<small>' + esc(botName(duel.botA)) + ' vs ' + esc(botName(duel.botB)) + ' · 30 orders × 2 legs · final ' +
      duel.totalA + ' : ' + duel.totalB + (duel.winner === 'draw' ? ' · draw' : ' · ' + esc(botName(duel.winner === 'A' ? duel.botA : duel.botB)) + ' wins') + '</small></div>' +
      '<div class="sh-card hash"><span>Log hash — replay fingerprint</span><b>' + esc(fmtHash(duel.hash)) + '</b>' +
      '<small>Re-run this seed with these bots anywhere: the hash must match exactly.</small></div>';
    $('replaySlider').value = replay.cursor;
    $('replayJumpLabel').textContent = 'Leg ' + f.leg + ' · order ' + (f.index + 1) + ' / 30 · step ' + (replay.cursor + 1) + ' / 60';
    $('replayPlay').textContent = replay.playing ? '❚❚' : '▶';
    $('replaySource').textContent = replay.source || '';
    // order list
    var rows = flat.map(function (item, i) {
      var en = item.entry;
      var win = en.winner === 'A' ? '<span class="owin a">' + esc(botName(duel.botA)) + '</span>'
        : en.winner === 'B' ? '<span class="owin b">' + esc(botName(duel.botB)) + '</span>'
        : '<span class="owin none">no winner</span>';
      return '<button type="button" class="orow' + (i === replay.cursor ? ' current' : '') +
        (item.leg === 2 && item.index === 0 ? ' leg2-start' : '') + '" data-row="' + i + '">' +
        '<span class="ono">L' + item.leg + ' #' + (item.index + 1) + '</span>' +
        '<span>' + en.size + 'u · ceil ' + en.ceiling + ' · ' +
          (en.bidA == null ? 'pass' : en.bidA) + ' vs ' + (en.bidB == null ? 'pass' : en.bidB) +
          (en.tieBreak ? ' · ⚖ tie' : '') + '</span>' + win + '</button>';
    }).join('');
    $('replayRows').innerHTML = rows;
    Array.prototype.forEach.call($('replayRows').querySelectorAll('[data-row]'), function (btn) {
      btn.addEventListener('click', function () {
        replayStop(); replay.cursor = parseInt(btn.getAttribute('data-row'), 10); replayRender();
      });
    });
    var cur = $('replayRows').querySelector('.orow.current');
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }
  function replayStop() {
    replay.playing = false;
    if (replay.timer) { clearTimeout(replay.timer); replay.timer = null; }
  }
  function replayPlay() {
    if (replay.playing) { replayStop(); replayRender(); return; }
    var flat = flatEntries(replay.duel);
    if (replay.cursor >= flat.length - 1) replay.cursor = 0;
    replay.playing = true;
    var tick = function () {
      if (!replay.playing) return;
      if (replay.cursor < flat.length - 1) { replay.cursor++; replayRender(); replay.timer = setTimeout(tick, 900); }
      else { replayStop(); replayRender(); }
    };
    replay.timer = setTimeout(tick, 150);
    replayRender();
  }
  function loadReplay(duel, cursor, source) {
    replayStop();
    replay.duel = duel;
    replay.cursor = cursor || 0;
    replay.source = source || '';
    if ($('replayBotA').querySelector('option[value="' + duel.botA + '"]')) $('replayBotA').value = duel.botA;
    if ($('replayBotB').querySelector('option[value="' + duel.botB + '"]')) $('replayBotB').value = duel.botB;
    $('replaySeed').value = duel.seed;
    replayRender();
  }
  function interestingCursor(duel) {
    var flat = flatEntries(duel), i;
    for (i = 0; i < flat.length; i++) if (flat[i].entry.tieBreak) return i;
    for (i = 0; i < flat.length; i++) {
      var e = flat[i].entry;
      if ((e.bidA != null && !e.validA) || (e.bidB != null && !e.validB)) return i;
    }
    return Math.min(46, flat.length - 1); // leg 2, order 17
  }

  /* ---------------- leaderboard ---------------- */
  function computeLeague() {
    var bots = leagueBots();
    var stats = {};
    bots.forEach(function (b) {
      stats[b.id] = { bot: b, w: 0, d: 0, l: 0, pts: 0, score: 0, duels: 0, ordersWon: 0 };
    });
    var duels = 0;
    for (var i = 0; i < bots.length; i++) {
      for (var j = i + 1; j < bots.length; j++) {
        LEAGUE_SEEDS.forEach(function (seed) {
          var duel = runDuel(bots[i].id, bots[j].id, seed);
          duels++;
          var sa = stats[bots[i].id], sb = stats[bots[j].id];
          sa.duels++; sb.duels++;
          sa.score += duel.totalA; sb.score += duel.totalB;
          flatEntries(duel).forEach(function (f) {
            if (f.entry.winner === 'A') sa.ordersWon++;
            else if (f.entry.winner === 'B') sb.ordersWon++;
          });
          if (duel.winner === 'A') { sa.w++; sb.l++; sa.pts += 3; }
          else if (duel.winner === 'B') { sb.w++; sa.l++; sb.pts += 3; }
          else { sa.d++; sb.d++; sa.pts += 1; sb.pts += 1; }
        });
      }
    }
    var table = bots.map(function (b) { return stats[b.id]; }).sort(function (x, y) {
      return y.pts - x.pts || y.score - x.score || String(x.bot.name).localeCompare(String(y.bot.name));
    });
    return { table: table, duels: duels, bots: bots.length };
  }
  function renderLeague() {
    if (!leagueCache) leagueCache = computeLeague();
    var L = leagueCache;
    var maxPts = Math.max.apply(null, L.table.map(function (r) { return r.pts; }).concat([1]));
    var champ = L.table[0];
    $('leagueSummary').innerHTML =
      '<div class="sum-card amber"><b>' + L.duels + '</b><span>duels simulated</span><small>every pairing × ' + LEAGUE_SEEDS.length + ' fixed seeds (' + LEAGUE_SEEDS.join(', ') + ')</small></div>' +
      '<div class="sum-card"><b>' + (L.duels * 60) + '</b><span>orders played</span><small>30 orders × 2 legs per duel, seats swapped</small></div>' +
      '<div class="sum-card teal"><b>' + L.bots + '</b><span>league bots</span><small>round-robin, both seat orders in every duel</small></div>' +
      '<div class="sum-card"><b>♛ ' + esc(champ ? champ.bot.name : '—') + '</b><span>league leader</span><small>' +
        (champ ? champ.pts + ' pts · ' + champ.w + 'W ' + champ.d + 'D ' + champ.l + 'L' : '') + '</small></div>';
    var medals = ['🥇', '🥈', '🥉'];
    $('leagueBody').innerHTML = L.table.map(function (r, i) {
      var avg = r.duels ? (r.score / r.duels) : 0;
      return '<tr' + (i === 0 ? ' class="champion"' : '') + '>' +
        '<td class="rank-medal">' + (medals[i] || (i + 1)) + '</td>' +
        '<td><div class="bot-cell">' + avatarSVG(r.bot) + '<div><div class="bn">' + esc(r.bot.name) + '</div>' +
        '<div class="bt">' + esc(r.bot.tagline || '') + '</div></div></div></td>' +
        '<td class="wdl"><span class="w">' + r.w + '</span></td><td class="wdl"><span class="d">' + r.d + '</span></td>' +
        '<td class="wdl"><span class="l">' + r.l + '</span></td>' +
        '<td class="pts-big">' + r.pts + '</td>' +
        '<td class="bar-col"><div class="pts-bar" role="img" aria-label="' + r.pts + ' league points"><i style="width:' +
          Math.round(r.pts / maxPts * 100) + '%"></i></div></td>' +
        '<td>' + avg.toFixed(1) + '</td><td>' + r.score + '</td></tr>';
    }).join('');
    $('leagueNote').textContent = 'Sim-true: ' + L.duels + ' duels actually run through the engine just now (' +
      L.bots + ' bots, every pair, seeds ' + LEAGUE_SEEDS.join('/') + '). Each duel already contains both seat orders — ' +
      'leg 2 replays the identical 30 orders with seats swapped. Points: win 3, draw 1.';
  }

  /* ---------------- compare ---------------- */
  function outcomeFor(entry, subjectSide) {
    if (!entry.winner) return 'none';
    return entry.winner === subjectSide ? 'subject' : 'opponent';
  }
  function computeCompare(xId, yId) {
    var opponents = leagueBots().filter(function (b) { return b.id !== xId && b.id !== yId; }).slice(0, 3);
    if (opponents.length < 3) {
      allBots().forEach(function (b) {
        if (opponents.length < 3 && b.id !== xId && b.id !== yId &&
            !opponents.some(function (o) { return o.id === b.id; })) opponents.push(b);
      });
    }
    var rows = [], flips = [];
    var tot = { xW: 0, xD: 0, xL: 0, yW: 0, yD: 0, yL: 0, xScore: 0, yScore: 0, duels: 0 };
    opponents.forEach(function (opp) {
      var row = { opp: opp, xW: 0, xD: 0, xL: 0, yW: 0, yD: 0, yL: 0, xScore: 0, yScore: 0, flips: 0 };
      COMPARE_SEEDS.forEach(function (seed) {
        var dx = runDuel(xId, opp.id, seed);
        var dy = runDuel(yId, opp.id, seed);
        tot.duels += 2;
        row.xScore += dx.totalA; row.yScore += dy.totalA;
        tot.xScore += dx.totalA; tot.yScore += dy.totalA;
        if (dx.winner === 'A') { row.xW++; tot.xW++; } else if (dx.winner === 'B') { row.xL++; tot.xL++; } else { row.xD++; tot.xD++; }
        if (dy.winner === 'A') { row.yW++; tot.yW++; } else if (dy.winner === 'B') { row.yL++; tot.yL++; } else { row.yD++; tot.yD++; }
        var fx = flatEntries(dx), fy = flatEntries(dy);
        for (var i = 0; i < Math.min(fx.length, fy.length); i++) {
          var ox = outcomeFor(fx[i].entry, 'A'), oy = outcomeFor(fy[i].entry, 'A');
          if (ox !== oy) {
            row.flips++;
            flips.push({
              opp: opp, seed: seed, leg: fx[i].leg, index: fx[i].index,
              size: fx[i].entry.size, ceiling: fx[i].entry.ceiling,
              xBid: fx[i].entry.bidA, yBid: fy[i].entry.bidA, ox: ox, oy: oy
            });
          }
        }
      });
      rows.push(row);
    });
    return { xId: xId, yId: yId, rows: rows, flips: flips, tot: tot, opponents: opponents };
  }
  function outcomeLabel(o, subjectName, oppName) {
    return o === 'subject' ? subjectName + ' took it' : o === 'opponent' ? oppName + ' took it' : 'nobody took it';
  }
  function renderCompare() {
    var xId = $('compareX').value, yId = $('compareY').value;
    var C = computeCompare(xId, yId);
    compareCache = C;
    var xName = botName(xId), yName = botName(yId);
    var delta = C.tot.yScore - C.tot.xScore;
    $('compareMeta').textContent = C.tot.duels + ' duels · seeds ' + COMPARE_SEEDS.join('/') +
      ' · opponents: ' + C.opponents.map(function (o) { return o.name; }).join(', ');
    $('compareSummary').innerHTML =
      '<div class="sum-card amber"><b>' + esc(xName) + '</b><span>version X · ' + C.tot.xW + 'W ' + C.tot.xD + 'D ' + C.tot.xL + 'L</span><small>' + C.tot.xScore + ' total points</small></div>' +
      '<div class="sum-card teal"><b>' + esc(yName) + '</b><span>version Y · ' + C.tot.yW + 'W ' + C.tot.yD + 'D ' + C.tot.yL + 'L</span><small>' + C.tot.yScore + ' total points</small></div>' +
      '<div class="sum-card"><b>' + (delta > 0 ? '+' : '') + delta + '</b><span>Δ score Y − X</span><small>' +
        (delta > 0 ? yName + ' outscores ' + xName + ' on identical seeds' :
         delta < 0 ? xName + ' still outscores ' + yName + ' — the change did not pay' :
         'dead even on identical seeds') + '</small></div>' +
      '<div class="sum-card"><b>' + C.flips.length + '</b><span>orders flipped</span><small>of ' +
        (C.opponents.length * COMPARE_SEEDS.length * 60) + ' compared orders changed winner</small></div>';
    $('compareBody').innerHTML = C.rows.map(function (r) {
      var d = r.yScore - r.xScore;
      return '<tr><td><div class="bot-cell">' + avatarSVG(r.opp) + '<div><div class="bn">' + esc(r.opp.name) + '</div>' +
        '<div class="bt">' + esc(r.opp.tagline || '') + '</div></div></div></td>' +
        '<td class="wdl"><span class="w">' + r.xW + 'W</span> <span class="d">' + r.xD + 'D</span> <span class="l">' + r.xL + 'L</span></td>' +
        '<td class="wdl"><span class="w">' + r.yW + 'W</span> <span class="d">' + r.yD + 'D</span> <span class="l">' + r.yL + 'L</span></td>' +
        '<td>' + r.xScore + '</td><td>' + r.yScore + '</td>' +
        '<td class="' + (d > 0 ? 'delta-pos' : d < 0 ? 'delta-neg' : 'delta-zero') + '">' + (d > 0 ? '+' : '') + d + '</td>' +
        '<td>' + r.flips + '</td></tr>';
    }).join('');
    $('flipsTitle').textContent = 'Orders where the winner changed — ' + C.flips.length + ' flip' + (C.flips.length === 1 ? '' : 's');
    $('flipsList').innerHTML = C.flips.length ? C.flips.map(function (fl) {
      return '<div class="flip"><span class="fhead">vs ' + esc(fl.opp.name) + ' · seed ' + fl.seed +
        ' · leg ' + fl.leg + ' order #' + (fl.index + 1) + ' · ' + fl.size + 'u ceil ' + fl.ceiling + '</span>' +
        '<span class="fx">' + esc(xName) + ':</span> bid ' + (fl.xBid == null ? 'PASS' : fl.xBid) + ' → ' + esc(outcomeLabel(fl.ox, xName, fl.opp.name)) + '<br>' +
        '<span class="fy">' + esc(yName) + ':</span> bid ' + (fl.yBid == null ? 'PASS' : fl.yBid) + ' → ' + esc(outcomeLabel(fl.oy, yName, fl.opp.name)) +
        '</div>';
    }).join('') : '<p class="empty-note">No order changed winner — X and Y played these seeds identically.</p>';
  }

  /* ---------------- developer: export / import ---------------- */
  function syncExportNote() {
    if (!arena.duel) return;
    $('exportNote').textContent = 'Current Arena duel: ' + botName(arena.duel.botA) + ' vs ' + botName(arena.duel.botB) +
      ', seed ' + arena.duel.seed + ', hash ' + fmtHash(arena.duel.hash) + ' — seed, both bots, all 60 entries, totals.';
  }
  function setIOStatus(msg, isErr) {
    var el = $('ioStatus');
    el.textContent = msg;
    el.className = 'io-status' + (isErr ? ' err' : '');
  }
  function doExport() {
    if (!arena.duel) { setIOStatus('Run a duel in the Arena first.', true); return null; }
    var json;
    try {
      json = Engine && Engine.exportLog ? Engine.exportLog(arena.duel) : JSON.stringify(arena.duel, null, 2);
    } catch (err) { json = JSON.stringify(arena.duel, null, 2); }
    $('exportText').value = json;
    setIOStatus('Export ready — ' + json.length + ' characters, hash ' + fmtHash(arena.duel.hash) + '.');
    return json;
  }
  function doImport(jsonText) {
    var duel;
    try {
      duel = Engine && Engine.importLog ? Engine.importLog(jsonText) : JSON.parse(jsonText);
    } catch (err) {
      setIOStatus('Import failed: ' + (err && err.message ? err.message : 'not a valid BotArena log.'), true);
      return;
    }
    if (!duel || !duel.legs || !duel.legs.length) {
      setIOStatus('Import failed: that JSON has no duel legs — export a log from this app and try again.', true);
      return;
    }
    loadReplay(duel, interestingCursor(duel), 'Imported log · hash ' + fmtHash(duel.hash));
    setIOStatus('Imported ✓ — opening in Replay (seed ' + duel.seed + ', hash ' + fmtHash(duel.hash) + ').');
    showScreen('replay');
  }
  function renderDevBots() {
    $('devBots').innerHTML = allBots().map(function (b) {
      return '<div class="dev-bot">' + avatarSVG(b) + '<div><div class="bn">' + esc(b.name) +
        (b.league ? '<span class="league-chip">league</span>' : '') + '</div>' +
        '<div class="bt">' + esc(b.tagline || '') + '</div>' +
        '<div class="bid-id">id: ' + esc(b.id) + '</div></div></div>';
    }).join('') || '<p class="empty-note">No bots registered yet.</p>';
  }

  /* ---------------- tabs / pickers / facts ---------------- */
  var rendered = {};
  function showScreen(name) {
    ['arena', 'replay', 'leaderboard', 'compare', 'developer'].forEach(function (s) {
      $('screen-' + s).hidden = s !== name;
      $('screen-' + s).classList.toggle('is-active', s === name);
      $('tab-' + s).setAttribute('aria-selected', s === name ? 'true' : 'false');
    });
    if (name !== 'arena') arenaStop(), arena.duel && arenaRender();
    if (name !== 'replay') replayStop(), replay.duel && replayRender();
    try {
      if (name === 'leaderboard' && !rendered.leaderboard) { renderLeague(); rendered.leaderboard = true; }
      if (name === 'compare' && !rendered.compare) { renderCompare(); rendered.compare = true; }
      if (name === 'developer') { renderDevBots(); syncExportNote(); }
    } catch (err) {
      var target = name === 'leaderboard' ? $('leagueNote') : name === 'compare' ? $('compareMeta') : null;
      if (target) target.textContent = 'Could not run: ' + err.message;
    }
    window.scrollTo(0, 0);
  }
  function fillPicker(sel, selectedId) {
    sel.innerHTML = allBots().map(function (b) {
      return '<option value="' + esc(b.id) + '">' + esc(b.name) + (b.league ? '' : ' (non-league)') + '</option>';
    }).join('');
    if (selectedId && sel.querySelector('option[value="' + selectedId + '"]')) sel.value = selectedId;
  }
  function renderFacts() {
    var n = allBots().length, lg = leagueBots().length;
    var pairs = lg * (lg - 1) / 2;
    $('topStats').innerHTML =
      '<div class="top-stat"><b>30×2</b><span>orders · legs</span></div>' +
      '<div class="top-stat"><b>24</b><span>units each</span></div>' +
      '<div class="top-stat"><b>' + n + '</b><span>bots</span></div>';
    $('hookNumbers').innerHTML =
      '<div class="big-num"><b>30 × 2</b><span>orders × legs</span></div>' +
      '<div class="big-num teal"><b>24</b><span>units capacity</span></div>' +
      '<div class="big-num coral"><b>' + n + '</b><span>bots · ' + (pairs * LEAGUE_SEEDS.length) + ' league duels</span></div>';
    $('footFacts').textContent = n + ' bots · ' + lg + ' in the league · 30 orders × 2 legs · 24 units · zero network, runs from file://';
  }

  /* ---------------- wiring ---------------- */
  function defaultPair() {
    var lg = leagueBots();
    return [lg[0] && lg[0].id, (lg[1] || lg[0]) && (lg[1] || lg[0]).id];
  }
  function compareDefaults() {
    var ids = allBots().map(function (b) { return b.id; });
    var has = function (id) { return ids.indexOf(id) >= 0; };
    if (has('taktik-v1') && has('taktik-v2')) return ['taktik-v1', 'taktik-v2'];
    var taktik = ids.filter(function (id) { return id.toLowerCase().indexOf('taktik') >= 0; });
    if (taktik.length >= 2) return [taktik[0], taktik[1]];
    var pair = defaultPair();
    return pair;
  }

  function init() {
    var pair = defaultPair();
    var cmp = compareDefaults();
    fillPicker($('arenaBotA'), pair[0]); fillPicker($('arenaBotB'), pair[1]);
    fillPicker($('replayBotA'), pair[0]); fillPicker($('replayBotB'), pair[1]);
    fillPicker($('compareX'), cmp[0]); fillPicker($('compareY'), cmp[1]);
    renderFacts();
    renderDevBots();

    ['arena', 'replay', 'leaderboard', 'compare', 'developer'].forEach(function (s) {
      $('tab-' + s).addEventListener('click', function () { showScreen(s); });
    });

    $('arenaForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      loadArena($('arenaBotA').value, $('arenaBotB').value, parseSeed($('arenaSeed').value), 0, false);
    });
    $('swapBots').addEventListener('click', function () {
      var a = $('arenaBotA').value;
      $('arenaBotA').value = $('arenaBotB').value; $('arenaBotB').value = a;
      loadArena($('arenaBotA').value, $('arenaBotB').value, parseSeed($('arenaSeed').value), 0, false);
    });
    $('nextSeed').addEventListener('click', function () {
      var seed = parseSeed($('arenaSeed').value) + 1;
      loadArena($('arenaBotA').value, $('arenaBotB').value, seed, 0, false);
    });
    $('btnPlay').addEventListener('click', arenaPlay);
    $('btnFwd').addEventListener('click', function () { arenaStop(); arenaStep(); });
    $('btnBack').addEventListener('click', function () {
      arenaStop();
      if (arena.revealed) arena.revealed = false;
      else if (arena.cursor > 0) { arena.cursor--; arena.revealed = true; }
      arenaRender();
    });
    $('btnReset').addEventListener('click', function () {
      arenaStop(); arena.cursor = 0; arena.revealed = false; arenaRender();
    });
    $('speedSel').addEventListener('change', function () { arena.speed = parseFloat(this.value) || 1; });

    $('replayForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var duel = runDuel($('replayBotA').value, $('replayBotB').value, parseSeed($('replaySeed').value));
      loadReplay(duel, 0, 'Rebuilt from seed — hash must match the original duel.');
    });
    $('replayFwd').addEventListener('click', function () { replayStop(); replay.cursor++; replayRender(); });
    $('replayBack').addEventListener('click', function () { replayStop(); replay.cursor--; replayRender(); });
    $('replayPlay').addEventListener('click', replayPlay);
    $('replaySlider').addEventListener('input', function () {
      replayStop(); replay.cursor = parseInt(this.value, 10) || 0; replayRender();
    });

    $('rerunLeague').addEventListener('click', function () { leagueCache = null; renderLeague(); });
    $('compareForm').addEventListener('submit', function (ev) {
      ev.preventDefault(); rendered.compare = true; renderCompare();
    });

    $('btnExport').addEventListener('click', doExport);
    $('btnCopyExport').addEventListener('click', function () {
      if (!$('exportText').value) doExport();
      $('exportText').select();
      var done = function () { setIOStatus('Copied to clipboard ✓'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText($('exportText').value).then(done, function () {
          document.execCommand('copy'); done();
        });
      } else { document.execCommand('copy'); done(); }
    });
    $('btnDownloadExport').addEventListener('click', function () {
      var json = $('exportText').value || doExport();
      if (!json) return;
      var blob = new Blob([json], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'botarena-seed' + arena.duel.seed + '-' + arena.duel.botA + '-vs-' + arena.duel.botB + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 500);
      setIOStatus('Downloaded ✓');
    });
    $('btnImport').addEventListener('click', function () { doImport($('importText').value); });
    $('importFile').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { $('importText').value = String(reader.result || ''); doImport($('importText').value); };
      reader.onerror = function () { setIOStatus('Could not read that file.', true); };
      reader.readAsText(file);
      this.value = '';
    });

    /* ---- shot mode + default staging ----
       ?shot=arena|replay|leaderboard|compare|developer&seed=42[&a=botId&b=botId] */
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    var seed = parseSeed(params.get('seed'), 42);
    var aId = params.get('a') && getBot(params.get('a')).id === params.get('a') ? params.get('a') : pair[0];
    var bId = params.get('b') && getBot(params.get('b')).id === params.get('b') ? params.get('b') : pair[1];
    if (aId === bId && allBots().length > 1) bId = pair[1] === aId ? pair[0] : pair[1];

    if (!Engine || !Bots || !allBots().length) {
      $('arenaStage').innerHTML = '<div class="order-panel"><div class="order-title">Engine / bots not loaded</div>' +
        '<p class="why-mini">Expected src/engine.js and src/bots.js next to this file. The arena shell is ready the moment they land.</p></div>';
      return;
    }

    if (shot) document.body.classList.add('shot');
    // Arena always staged rich (leg 2, order 17, revealed) so first paint is mid-duel.
    loadArena(aId, bId, seed, 46, true);
    loadReplay(runDuel(aId, bId, seed), 0, '');
    replay.cursor = interestingCursor(replay.duel);
    replayRender();

    if (shot === 'replay') { showScreen('replay'); }
    else if (shot === 'leaderboard') { showScreen('leaderboard'); }
    else if (shot === 'compare') { showScreen('compare'); }
    else if (shot === 'developer') { showScreen('developer'); doExport(); }
    else { showScreen('arena'); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
