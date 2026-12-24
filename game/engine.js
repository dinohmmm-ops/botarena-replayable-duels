// BotArena engine — pure, deterministic, no DOM, no network.
// Rules (brief): 30 delivery orders, size 1-5 capacity, ceiling 8-28 points.
// Each bot starts a leg with 24 capacity. Cost is 3 points per capacity unit.
// A bid is valid only if cost < bid <= ceiling and capacity suffices.
// Lowest valid bid wins; equal bids go to the fixed seat priority (seat 0).
// Winner spends capacity, earns bid - cost. The same 30 orders are played
// twice with seats swapped; higher total wins, equal totals draw.
(function (global) {
  'use strict';
  var ORDERS_PER_DUEL = 30, START_CAPACITY = 24, COST_PER_UNIT = 3;

  function hashSeed(str) {
    var h = 2166136261 >>> 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function generateOrders(seed) {
    var rng = mulberry32(hashSeed('botarena-orders:' + seed));
    var orders = [];
    for (var i = 0; i < ORDERS_PER_DUEL; i++) {
      orders.push({ index: i + 1, size: 1 + Math.floor(rng() * 5), ceiling: 8 + Math.floor(rng() * 21) });
    }
    return orders;
  }
  function isValidBid(bid, order, capacity) {
    return Number.isInteger(bid) && bid > COST_PER_UNIT * order.size && bid <= order.ceiling && capacity >= order.size;
  }
  function bidProblem(bid, order, capacity) {
    if (bid === null || bid === undefined) return 'passed';
    if (!Number.isInteger(bid)) return 'not an integer bid';
    if (capacity < order.size) return 'not enough capacity (' + capacity + ' left, needs ' + order.size + ')';
    if (bid <= COST_PER_UNIT * order.size) return 'bid ' + bid + ' is not above cost ' + (COST_PER_UNIT * order.size);
    if (bid > order.ceiling) return 'bid ' + bid + ' is above ceiling ' + order.ceiling;
    return null;
  }
  // One leg: seatBots[0] holds seat priority. Returns per-order records.
  function playLeg(orders, seatBots, seed, leg) {
    var capacity = [START_CAPACITY, START_CAPACITY], score = [0, 0], history = [], records = [];
    orders.forEach(function (order, i) {
      var bids = seatBots.map(function (bot, seat) {
        var state = {
          seed: seed, leg: leg, seat: seat, order: order, ordersLeft: orders.length - i,
          capacity: capacity[seat], opponentCapacity: capacity[1 - seat],
          score: score[seat], opponentScore: score[1 - seat],
          costPerUnit: COST_PER_UNIT, history: history.slice(),
        };
        try { var b = bot.bid(state); return (b === null || b === undefined) ? null : b; }
        catch (e) { return null; }
      });
      var valid = bids.map(function (b, seat) { return isValidBid(b, order, capacity[seat]); });
      var winner = -1, reason;
      if (valid[0] && valid[1]) {
        if (bids[0] < bids[1]) { winner = 0; reason = 'lower bid (' + bids[0] + ' < ' + bids[1] + ')'; }
        else if (bids[1] < bids[0]) { winner = 1; reason = 'lower bid (' + bids[1] + ' < ' + bids[0] + ')'; }
        else { winner = 0; reason = 'equal bids ' + bids[0] + ' — seat priority (seat 0) decides'; }
      } else if (valid[0] || valid[1]) {
        winner = valid[0] ? 0 : 1;
        reason = 'only valid bid — opponent ' + bidProblem(bids[1 - winner], order, capacity[1 - winner]);
      } else {
        reason = 'no valid bid — seat 0 ' + bidProblem(bids[0], order, capacity[0]) +
                 ', seat 1 ' + bidProblem(bids[1], order, capacity[1]);
      }
      var profit = 0;
      if (winner >= 0) {
        profit = bids[winner] - COST_PER_UNIT * order.size;
        capacity[winner] -= order.size;
        score[winner] += profit;
      }
      var rec = {
        leg: leg, index: order.index, size: order.size, ceiling: order.ceiling,
        cost: COST_PER_UNIT * order.size, bids: bids, valid: valid,
        winnerSeat: winner, winnerBot: winner >= 0 ? seatBots[winner].id : null,
        profit: profit, reason: reason,
        capacityAfter: capacity.slice(), scoreAfter: score.slice(),
      };
      records.push(rec); history.push(rec);
    });
    return { records: records, score: score, capacityLeft: capacity };
  }
  // Full duel: leg 1 botA in seat 0, leg 2 seats swapped, same orders.
  function playDuel(seed, botA, botB) {
    var orders = generateOrders(seed);
    var leg1 = playLeg(orders, [botA, botB], seed, 1);
    var leg2 = playLeg(orders, [botB, botA], seed, 2);
    var totalA = leg1.score[0] + leg2.score[1];
    var totalB = leg1.score[1] + leg2.score[0];
    var log = {
      schema: 'botarena/duel-log/v1', seed: String(seed),
      bots: [botA.id, botB.id], orders: orders,
      legs: [leg1.records, leg2.records],
      legScores: [leg1.score, leg2.score],
      totals: [totalA, totalB],
      winner: totalA > totalB ? botA.id : totalB > totalA ? botB.id : null,
    };
    log.hash = duelHash(log);
    return log;
  }
  function duelHash(log) {
    var s = log.seed + '|' + log.bots.join('vs') + '|';
    log.legs.forEach(function (leg) {
      leg.forEach(function (r) { s += r.size + ',' + r.ceiling + ',' + r.bids.join('/') + ',' + r.winnerSeat + ';'; });
    });
    var h1 = hashSeed(s), h2 = hashSeed(s + '#2');
    return ('0000000' + h1.toString(16)).slice(-8) + ('0000000' + h2.toString(16)).slice(-8);
  }
  function validateDuelLog(log) {
    if (!log || log.schema !== 'botarena/duel-log/v1') return 'schema must be botarena/duel-log/v1';
    if (!Array.isArray(log.orders) || log.orders.length !== ORDERS_PER_DUEL) return 'orders must hold exactly 30 orders';
    if (!Array.isArray(log.legs) || log.legs.length !== 2) return 'legs must hold 2 legs';
    for (var l = 0; l < 2; l++) if (!Array.isArray(log.legs[l]) || log.legs[l].length !== ORDERS_PER_DUEL) return 'each leg must hold 30 records';
    if (duelHash(log) !== log.hash) return 'hash mismatch — log was edited or corrupted';
    return null;
  }
  var api = { ORDERS_PER_DUEL: ORDERS_PER_DUEL, START_CAPACITY: START_CAPACITY, COST_PER_UNIT: COST_PER_UNIT,
    hashSeed: hashSeed, mulberry32: mulberry32, generateOrders: generateOrders,
    isValidBid: isValidBid, playLeg: playLeg, playDuel: playDuel, duelHash: duelHash, validateDuelLog: validateDuelLog };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.BotArenaEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
