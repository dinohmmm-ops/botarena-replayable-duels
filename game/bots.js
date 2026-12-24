// Built-in deterministic bots. A bot is { id, name, blurb, bid(state) } where
// bid returns an integer bid or null to pass. State is the visible state only:
// order, ordersLeft, own/opponent capacity and score, seat, leg, history.
(function (global) {
  'use strict';
  function clampBid(state, bid) {
    var cost = state.costPerUnit * state.order.size;
    if (state.capacity < state.order.size) return null;
    bid = Math.round(bid);
    if (bid <= cost) bid = cost + 1;
    if (bid > state.order.ceiling) return null; // cannot bid profitably under ceiling
    return bid;
  }
  function marginRoom(state) { return state.order.ceiling - state.costPerUnit * state.order.size; }

  var bots = [
    { id: 'sprint', name: 'Sprint', blurb: 'Bids cost+1 to win volume; passes only when capacity is gone.',
      bid: function (s) { return clampBid(s, s.costPerUnit * s.order.size + 1); } },
    { id: 'marge', name: 'Marge', blurb: 'Bids for margin: takes ~70% of the room under the ceiling, skips thin orders.',
      bid: function (s) {
        if (marginRoom(s) < 4) return null;
        return clampBid(s, s.costPerUnit * s.order.size + Math.max(2, Math.round(marginRoom(s) * 0.7)));
      } },
    { id: 'taktik-v1', name: 'Taktik v1', blurb: 'Adapts to remaining capacity and orders left; spends faster late.',
      bid: function (s) {
        var pace = s.capacity / Math.max(1, s.ordersLeft); // capacity per remaining order
        var share = pace > 1.2 ? 0.25 : pace > 0.7 ? 0.45 : 0.65;
        if (marginRoom(s) < 2 && pace <= 0.7) return null;
        return clampBid(s, s.costPerUnit * s.order.size + Math.max(1, Math.round(marginRoom(s) * share)));
      } },
    { id: 'taktik-v2', name: 'Taktik v2', blurb: 'Taktik v1 reworked after league testing: margin-first (80% of room), skips thin orders, spends spare capacity late.',
      bid: function (s) {
        var cost = s.costPerUnit * s.order.size, room = marginRoom(s);
        if (s.capacity < s.order.size || room < 1) return null;
        // Thin orders waste capacity that fat orders need — skip until late.
        if (room < 8 && s.ordersLeft > 6) return null;
        var pace = s.capacity / Math.max(1, s.ordersLeft);
        var share = pace < 0.5 ? 0.9 : 0.8;
        var bid = cost + Math.max(1, Math.round(room * share));
        // Endgame: spare capacity is worthless after order 30 — bid to win.
        if (s.ordersLeft <= 3 && s.capacity >= s.order.size * 2) bid = cost + Math.max(1, Math.round(room * 0.3));
        return clampBid(s, bid);
      } },
    { id: 'zufall-fix', name: 'Zufall-fix', blurb: 'Seeded pseudo-random margin, same seed = same bids, every time.',
      bid: function (s) {
        var h = 2166136261 >>> 0, str = s.seed + ':' + s.leg + ':' + s.order.index + ':' + s.seat;
        for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        var r = ((h >>> 8) % 1000) / 1000;
        if (r < 0.15) return null;
        return clampBid(s, s.costPerUnit * s.order.size + 1 + Math.floor(r * Math.max(1, marginRoom(s))));
      } },
    { id: 'sparfuchs', name: 'Sparfuchs', blurb: 'Hoards capacity for fat orders: only bids when margin room is at least 8, then bids mid.',
      bid: function (s) {
        if (marginRoom(s) < 8 && s.ordersLeft > 6) return null;
        return clampBid(s, s.costPerUnit * s.order.size + Math.max(1, Math.round(marginRoom(s) * 0.4)));
      } },
  ];
  function botById(id) { return bots.filter(function (b) { return b.id === id; })[0] || bots[0]; }
  var api = { bots: bots, botById: botById };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.BotArenaBots = api;
})(typeof window !== 'undefined' ? window : globalThis);
