// BotArena UI — five screens driven by the real engine in engine.js.
// Arena (live duel, play/pause/step/back), Replay (from seed or imported log,
// why each order was won/lost), Leaderboard (round-robin), Version comparison
// (same opponents, same seeds, changed orders), Developer (bot interface,
// JSON export/import of a full duel log).
(function () {
  'use strict';
  var E = window.BotArenaEngine, B = window.BotArenaBots;
  var $ = function (s) { return document.querySelector(s); };
  var params = new URLSearchParams(location.search);
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function botOptions(sel) {
    return B.bots.map(function (b) { return '<option value="' + b.id + '"' + (b.id === sel ? ' selected' : '') + '>' + esc(b.name) + '</option>'; }).join('');
  }
  function flatRecords(log) {
    var out = [];
    log.legs.forEach(function (leg, li) { leg.forEach(function (r) { out.push({ leg: li + 1, r: r }); }); });
    return out;
  }
  // Running totals for botA/botB after k flat records (leg1 seats A,B; leg2 seats B,A).
  function totalsAt(log, k) {
    var a = 0, b = 0, capA = 24, capB = 24, flat = flatRecords(log);
    for (var i = 0; i < k && i < flat.length; i++) {
      var r = flat[i].r;
      if (flat[i].leg === 2 && r.index === 1) { capA = 24; capB = 24; }
      if (r.winnerBot === log.bots[0]) a += r.profit;
      if (r.winnerBot === log.bots[1]) b += r.profit;
      if (flat[i].leg === 1) { capA = r.capacityAfter[0]; capB = r.capacityAfter[1]; }
      else { capB = r.capacityAfter[0]; capA = r.capacityAfter[1]; }
    }
    return { a: a, b: b, capA: capA, capB: capB };
  }
  function metaHtml(log) {
    return '<div class="meta">seed <b>' + esc(log.seed) + '</b> · duel-log hash <b>' + log.hash + '</b> · ' +
      esc(B.botById(log.bots[0]).name) + ' vs ' + esc(B.botById(log.bots[1]).name) +
      ' · final ' + log.totals[0] + '–' + log.totals[1] +
      (log.winner ? ' · winner <b>' + esc(B.botById(log.winner).name) + '</b>' : ' · draw') + '</div>';
  }
  function versusHtml(log, k) {
    var t = totalsAt(log, k), done = k >= 60;
    function card(id, score, cap, seatNote) {
      var bot = B.botById(id);
      return '<div class="botcard' + (done && log.winner === id ? ' winner' : '') + '"><div class="name">' + esc(bot.name) + '</div>' +
        '<div class="score">' + score + '</div><div class="sub">points · ' + seatNote + '</div>' +
        '<div class="bar"><div style="width:' + Math.round(cap / 24 * 100) + '%"></div></div>' +
        '<div class="sub">capacity left ' + cap + ' / 24</div></div>';
    }
    var leg = k <= 30 ? 1 : 2;
    return '<div class="versus">' + card(log.bots[0], t.a, t.capA, leg === 1 ? 'seat 0 (tie priority)' : 'seat 1') +
      '<div class="vs">VS<br><span class="dim" style="font-size:15px">leg ' + leg + ' · order ' + Math.min(30, ((k - 1) % 30) + 1) + '/30</span></div>' +
      card(log.bots[1], t.b, t.capB, leg === 1 ? 'seat 1' : 'seat 0 (tie priority)') + '</div>';
  }
  function orderHtml(log, k) {
    if (k <= 0) return '<div class="ordercard">Press <b>Play</b> or <b>Step ▸</b> — both bots bid hidden, lowest valid bid wins the order.</div>';
    var item = flatRecords(log)[k - 1], r = item.r;
    var seatNames = item.leg === 1 ? log.bots : [log.bots[1], log.bots[0]];
    function bidText(seat) {
      var name = B.botById(seatNames[seat]).name;
      if (r.bids[seat] === null) return name + ' (seat ' + seat + '): <span class="dim">pass</span>';
      return name + ' (seat ' + seat + '): bid <b>' + r.bids[seat] + '</b>' + (r.valid[seat] ? '' : ' <span class="lose">invalid</span>');
    }
    var head = r.winnerSeat >= 0
      ? '<span class="win">' + esc(B.botById(r.winnerBot).name) + ' wins</span> +' + r.profit + ' pts (bid ' + r.bids[r.winnerSeat] + ' − cost ' + r.cost + '), capacity −' + r.size
      : '<span class="lose">Nobody wins</span> this order';
    return '<div class="ordercard"><b>Leg ' + item.leg + ' · Order #' + r.index + '</b> — size ' + r.size +
      ' capacity, ceiling ' + r.ceiling + ' pts, cost ' + r.cost + ' pts<br>' + bidText(0) + ' &nbsp;·&nbsp; ' + bidText(1) +
      '<br>' + head + '<div class="why">Why: ' + esc(r.reason) + '.</div></div>';
  }
  function recordsTable(log, k) {
    var rows = flatRecords(log).slice(0, k).map(function (item, i) {
      var r = item.r, seatNames = item.leg === 1 ? log.bots : [log.bots[1], log.bots[0]];
      return '<tr' + (i === k - 1 ? ' class="current"' : '') + '><td>L' + item.leg + ' #' + r.index + '</td><td>' + r.size + '</td><td>' + r.ceiling + '</td><td>' + r.cost + '</td>' +
        '<td>' + esc(B.botById(seatNames[0]).name) + ': ' + (r.bids[0] === null ? 'pass' : r.bids[0]) + '</td>' +
        '<td>' + esc(B.botById(seatNames[1]).name) + ': ' + (r.bids[1] === null ? 'pass' : r.bids[1]) + '</td>' +
        '<td>' + (r.winnerBot ? '<span class="win">' + esc(B.botById(r.winnerBot).name) + ' +' + r.profit + '</span>' : '<span class="dim">—</span>') + '</td>' +
        '<td>' + r.capacityAfter.join(' / ') + '</td><td>' + r.scoreAfter.join(' – ') + '</td></tr>';
    }).join('');
    return '<table><tr><th>Order</th><th>Size</th><th>Ceiling</th><th>Cost</th><th>Seat 0 bid</th><th>Seat 1 bid</th><th>Winner</th><th>Capacity after</th><th>Leg score</th></tr>' + rows + '</table>';
  }

  // ---------- Arena ----------
  var arena = { log: null, k: 0, timer: null };
  function renderArena() {
    var el = $('#screen-arena');
    el.innerHTML = '<h2>Arena — live duel</h2><div class="controls">' +
      '<label>Bot A<select id="a-bot">' + botOptions(params.get('a') || 'taktik-v2') + '</select></label>' +
      '<label>Bot B<select id="b-bot">' + botOptions(params.get('b') || 'sprint') + '</select></label>' +
      '<label>Seed<input type="text" id="seed" value="' + esc(params.get('seed') || 'arena-42') + '"></label>' +
      '<button class="act" id="new-duel">New duel</button>' +
      '<button class="ghost" id="play">▶ Play</button><button class="ghost" id="back">◂ Step back</button>' +
      '<button class="ghost" id="step">Step ▸</button><button class="ghost" id="finish">Finish ⏭</button></div><div id="arena-body"></div>';
    function newDuel() {
      arena.log = E.playDuel($('#seed').value || 'arena-42', B.botById($('#a-bot').value), B.botById($('#b-bot').value));
      arena.k = Math.min(60, parseInt(params.get('step') || '0', 10) || 0);
      draw();
    }
    function draw() {
      $('#arena-body').innerHTML = metaHtml(arena.log) + versusHtml(arena.log, arena.k) + orderHtml(arena.log, arena.k) + recordsTable(arena.log, arena.k);
      $('#back').disabled = arena.k <= 0; $('#step').disabled = arena.k >= 60;
    }
    function stop() { if (arena.timer) { clearInterval(arena.timer); arena.timer = null; $('#play').textContent = '▶ Play'; } }
    $('#new-duel').onclick = function () { stop(); arena.k = 0; params.delete('step'); newDuel(); };
    $('#step').onclick = function () { stop(); arena.k = Math.min(60, arena.k + 1); draw(); };
    $('#back').onclick = function () { stop(); arena.k = Math.max(0, arena.k - 1); draw(); };
    $('#finish').onclick = function () { stop(); arena.k = 60; draw(); };
    $('#play').onclick = function () {
      if (arena.timer) { stop(); return; }
      if (arena.k >= 60) arena.k = 0;
      $('#play').textContent = '⏸ Pause';
      arena.timer = setInterval(function () { arena.k++; draw(); if (arena.k >= 60) stop(); }, 650);
    };
    newDuel();
  }

  // ---------- Replay ----------
  var replay = { log: null, k: 0 };
  function renderReplay(imported) {
    var el = $('#screen-replay');
    el.innerHTML = '<h2>Replay — reopen a finished duel from its seed</h2><div class="controls">' +
      '<label>Bot A<select id="r-a">' + botOptions(params.get('a') || 'taktik-v2') + '</select></label>' +
      '<label>Bot B<select id="r-b">' + botOptions(params.get('b') || 'marge') + '</select></label>' +
      '<label>Seed<input type="text" id="r-seed" value="' + esc(params.get('seed') || 'arena-42') + '"></label>' +
      '<button class="act" id="r-load">Open replay</button>' +
      '<label>Step through orders<input type="range" id="r-slider" min="0" max="60" value="0"></label>' +
      '<button class="ghost" id="r-back">◂</button><button class="ghost" id="r-step">▸</button></div><div id="replay-body"></div>';
    function draw() {
      $('#r-slider').value = replay.k;
      $('#replay-body').innerHTML = metaHtml(replay.log) + versusHtml(replay.log, replay.k) +
        orderHtml(replay.log, replay.k) + recordsTable(replay.log, replay.k);
    }
    function load() {
      replay.log = imported || E.playDuel($('#r-seed').value || 'arena-42', B.botById($('#r-a').value), B.botById($('#r-b').value));
      replay.k = Math.min(60, parseInt(params.get('step') || '37', 10) || 0);
      draw();
    }
    $('#r-load').onclick = function () { imported = null; params.delete('step'); load(); replay.k = 0; draw(); };
    $('#r-slider').oninput = function () { replay.k = parseInt(this.value, 10); draw(); };
    $('#r-step').onclick = function () { replay.k = Math.min(60, replay.k + 1); draw(); };
    $('#r-back').onclick = function () { replay.k = Math.max(0, replay.k - 1); draw(); };
    load();
  }

  // ---------- Leaderboard ----------
  function renderLeaderboard() {
    var seeds = []; for (var i = 1; i <= 12; i++) seeds.push('league-' + i);
    var stats = {};
    B.bots.forEach(function (b) { stats[b.id] = { w: 0, d: 0, l: 0, pts: 0, score: 0, duels: 0 }; });
    var matrix = {};
    for (var x = 0; x < B.bots.length; x++) for (var y = 0; y < B.bots.length; y++) if (x !== y) {
      var A = B.bots[x], Bb = B.bots[y], key = A.id + '>' + Bb.id;
      matrix[key] = { w: 0, d: 0, l: 0 };
      seeds.forEach(function (seed) {
        var log = E.playDuel(seed, A, Bb); // each duel already plays both seat orders
        stats[A.id].duels++; stats[A.id].score += log.totals[0];
        if (log.winner === A.id) { stats[A.id].w++; stats[A.id].pts += 3; matrix[key].w++; }
        else if (log.winner === Bb.id) { stats[A.id].l++; matrix[key].l++; }
        else { stats[A.id].d++; stats[A.id].pts += 1; matrix[key].d++; }
      });
    }
    var ranked = B.bots.slice().sort(function (p, q) {
      return stats[q.id].pts - stats[p.id].pts || (stats[q.id].score / stats[q.id].duels) - (stats[p.id].score / stats[p.id].duels);
    });
    var rows = ranked.map(function (b, i) {
      var s = stats[b.id];
      return '<tr><td><b>' + (i + 1) + '. ' + esc(b.name) + '</b><br><span class="dim">' + esc(b.blurb) + '</span></td><td>' + s.w + '</td><td>' + s.d + '</td><td>' + s.l + '</td><td><b>' + s.pts + '</b></td><td>' + (s.score / s.duels).toFixed(1) + '</td></tr>';
    }).join('');
    var head = '<tr><th>Bot vs ↓ / →</th>' + B.bots.map(function (b) { return '<th>' + esc(b.name) + '</th>'; }).join('') + '</tr>';
    var mrows = B.bots.map(function (a) {
      return '<tr><td><b>' + esc(a.name) + '</b></td>' + B.bots.map(function (b) {
        if (a.id === b.id) return '<td class="dim">—</td>';
        var m = matrix[a.id + '>' + b.id];
        return '<td>' + m.w + 'W ' + m.d + 'D ' + m.l + 'L</td>';
      }).join('') + '</tr>';
    }).join('');
    $('#screen-leaderboard').innerHTML = '<h2>Leaderboard — round-robin league</h2>' +
      '<p class="dim">Every pair, both seat orders (each duel swaps seats for leg 2), 12 fixed seeds per pairing. League points: 3 per win, 1 per draw. Deterministic — reload and it is identical.</p>' +
      '<table><tr><th>Bot</th><th>Wins</th><th>Draws</th><th>Losses</th><th>League points</th><th>Avg score / duel</th></tr>' + rows + '</table>' +
      '<h2 style="margin-top:22px">Head-to-head matrix</h2><table>' + head + mrows + '</table>';
  }

  // ---------- Version comparison ----------
  function renderCompare() {
    var el = $('#screen-compare');
    el.innerHTML = '<h2>Version comparison — same opponents, same seeds</h2><div class="controls">' +
      '<label>Version X<select id="c-x">' + botOptions(params.get('x') || 'taktik-v1') + '</select></label>' +
      '<label>Version Y<select id="c-y">' + botOptions(params.get('y') || 'taktik-v2') + '</select></label>' +
      '<button class="act" id="c-run">Run comparison</button></div><div id="compare-body"></div>';
    function run() {
      var X = B.botById($('#c-x').value), Y = B.botById($('#c-y').value);
      var opponents = B.bots.filter(function (b) { return b.id !== X.id && b.id !== Y.id; }).slice(0, 3);
      var seeds = ['cmp-1', 'cmp-2', 'cmp-3', 'cmp-4', 'cmp-5', 'cmp-6'];
      var rows = '', changed = [], totX = 0, totY = 0, winsX = 0, winsY = 0;
      opponents.forEach(function (opp) {
        seeds.forEach(function (seed) {
          var lx = E.playDuel(seed, X, opp), ly = E.playDuel(seed, Y, opp);
          totX += lx.totals[0]; totY += ly.totals[0];
          if (lx.winner === X.id) winsX++; if (ly.winner === Y.id) winsY++;
          rows += '<tr><td>' + esc(opp.name) + '</td><td>' + seed + '</td><td>' + lx.totals[0] + '–' + lx.totals[1] + '</td><td>' + ly.totals[0] + '–' + ly.totals[1] + '</td>' +
            '<td class="' + (ly.totals[0] > lx.totals[0] ? 'win' : ly.totals[0] < lx.totals[0] ? 'lose' : 'dim') + '">' + (ly.totals[0] - lx.totals[0] >= 0 ? '+' : '') + (ly.totals[0] - lx.totals[0]) + '</td></tr>';
          [0, 1].forEach(function (leg) {
            lx.legs[leg].forEach(function (rx, i) {
              var ry = ly.legs[leg][i];
              var xWon = rx.winnerBot === X.id, yWon = ry.winnerBot === Y.id;
              if (xWon !== yWon || rx.profit !== ry.profit) {
                changed.push('<tr class="changed"><td>' + esc(opp.name) + ' · ' + seed + ' · L' + (leg + 1) + ' #' + rx.index + '</td><td>' + rx.size + ' / ceil ' + rx.ceiling + '</td>' +
                  '<td>' + esc(X.name) + ': ' + (rx.bids[leg === 0 ? 0 : 1] === null ? 'pass' : rx.bids[leg === 0 ? 0 : 1]) + (xWon ? ' <span class="win">won +' + rx.profit + '</span>' : '') + '</td>' +
                  '<td>' + esc(Y.name) + ': ' + (ry.bids[leg === 0 ? 0 : 1] === null ? 'pass' : ry.bids[leg === 0 ? 0 : 1]) + (yWon ? ' <span class="win">won +' + ry.profit + '</span>' : '') + '</td>' +
                  '<td>' + esc(ry.reason) + '</td></tr>');
              }
            });
          });
        });
      });
      $('#compare-body').innerHTML =
        '<div class="meta">' + esc(X.name) + ' total <b>' + totX + '</b> (' + winsX + ' duel wins) vs ' + esc(Y.name) + ' total <b>' + totY + '</b> (' + winsY + ' duel wins) · difference <b>' + (totY - totX >= 0 ? '+' : '') + (totY - totX) + '</b> for ' + esc(Y.name) + ' · opponents: ' + opponents.map(function (o) { return esc(o.name); }).join(', ') + ' · seeds cmp-1…cmp-6</div>' +
        '<table><tr><th>Opponent</th><th>Seed</th><th>' + esc(X.name) + ' duel</th><th>' + esc(Y.name) + ' duel</th><th>Δ own score</th></tr>' + rows + '</table>' +
        '<h2 style="margin-top:22px">Orders where the result changed (' + changed.length + ')</h2>' +
        '<table><tr><th>Order</th><th>Size / ceiling</th><th>' + esc(X.name) + '</th><th>' + esc(Y.name) + '</th><th>Why Y\'s order ended that way</th></tr>' + changed.slice(0, 40).join('') + '</table>' +
        (changed.length > 40 ? '<p class="dim">Showing first 40 of ' + changed.length + ' changed orders.</p>' : '');
    }
    $('#c-run').onclick = run;
    run();
  }

  // ---------- Developer ----------
  function renderDeveloper() {
    var sample = E.playDuel('arena-42', B.botById('taktik-v2'), B.botById('sprint'));
    $('#screen-developer').innerHTML = '<h2>Developer — bot interface &amp; duel-log JSON</h2>' +
      '<p>A bot is a plain JavaScript object. It receives only the visible state and returns an integer bid, or <code>null</code> to pass. ' +
      'Add one by appending it to the <code>bots</code> array in <code>game/bots.js</code> — it then appears in every screen, including the league.</p>' +
      '<pre>// state = {\n//   seed, leg (1|2), seat (0|1), order: { index, size, ceiling },\n//   ordersLeft, capacity, opponentCapacity, score, opponentScore,\n//   costPerUnit: 3, history: [records of earlier orders this leg]\n// }\nconst myBot = {\n  id: \'my-bot\', name: \'My Bot\', blurb: \'What it does\',\n  bid(state) {\n    const cost = state.costPerUnit * state.order.size;\n    if (state.capacity &lt; state.order.size) return null;      // pass\n    const bid = cost + 2;                                    // margin of 2\n    return bid &lt;= state.order.ceiling ? bid : null;          // must be &gt; cost, ≤ ceiling\n  }\n};</pre>' +
      '<h2>Export / import a full duel log</h2>' +
      '<p class="dim">Export writes the complete deterministic log (seed, bots, 30 orders, both legs, totals, hash). Import validates the schema and hash, then opens it in Replay.</p>' +
      '<div class="controls"><label>Bot A<select id="d-a">' + botOptions('taktik-v2') + '</select></label>' +
      '<label>Bot B<select id="d-b">' + botOptions('sprint') + '</select></label>' +
      '<label>Seed<input type="text" id="d-seed" value="arena-42"></label>' +
      '<button class="act" id="d-export">Export JSON</button>' +
      '<button class="ghost" id="d-download">Download .json</button></div>' +
      '<textarea id="d-json" spellcheck="false">' + esc(JSON.stringify(sample, null, 1)) + '</textarea>' +
      '<div class="row"><button class="act" id="d-import">Import &amp; open in Replay</button><span id="d-msg" class="dim"></span></div>';
    function current() { return E.playDuel($('#d-seed').value || 'arena-42', B.botById($('#d-a').value), B.botById($('#d-b').value)); }
    $('#d-export').onclick = function () { $('#d-json').value = JSON.stringify(current(), null, 1); $('#d-msg').textContent = 'Exported. Hash ' + current().hash; };
    $('#d-download').onclick = function () {
      var blob = new Blob([JSON.stringify(current(), null, 1)], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'botarena-duel-' + current().seed + '-' + current().hash + '.json'; a.click();
      URL.revokeObjectURL(a.href);
    };
    $('#d-import').onclick = function () {
      try {
        var log = JSON.parse($('#d-json').value);
        var err = E.validateDuelLog(log);
        if (err) { $('#d-msg').innerHTML = '<span class="lose">Import refused: ' + esc(err) + '</span>'; return; }
        $('#d-msg').textContent = 'Valid log, hash ' + log.hash + ' — opening Replay…';
        show('replay'); renderReplay(log);
      } catch (e) { $('#d-msg').innerHTML = '<span class="lose">Import refused: not valid JSON</span>'; }
    };
  }

  // ---------- Tabs ----------
  var rendered = {};
  function show(name) {
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('active', b.dataset.screen === name); });
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + name); });
    if (!rendered[name]) {
      rendered[name] = true;
      if (name === 'arena') renderArena();
      if (name === 'replay') renderReplay();
      if (name === 'leaderboard') renderLeaderboard();
      if (name === 'compare') renderCompare();
      if (name === 'developer') renderDeveloper();
    }
  }
  document.querySelectorAll('#tabs button').forEach(function (b) { b.onclick = function () { show(b.dataset.screen); }; });
  show(params.get('screen') || 'arena');
})();
