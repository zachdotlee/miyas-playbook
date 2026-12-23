/* Phone speed test: this copy of the game can neither read nor change a save. It starts empty, and everything it writes stays in this page's memory; its databases open under other names. */
(function () {
  var P = Storage.prototype, m = {}; P.getItem = function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; }; P.setItem = function (k, v) { m[String(k)] = String(v); }; P.removeItem = function (k) { delete m[String(k)]; }; P.clear = function () { m = {}; }; P.key = function () { return null; };
  var I = IDBFactory.prototype, o = I.open, d = I.deleteDatabase; I.open = function (n) { var a = [].slice.call(arguments); a[0] = 'phonetest-' + n; return o.apply(this, a); }; I.deleteDatabase = function (n) { return d.call(this, 'phonetest-' + n); };
  m['pocketreads.v2'] = JSON.stringify({ intro: false }); m['pocketreads.seenAbout'] = '1';
  m['pocketreads.body'] = JSON.stringify({ couch: true, head: 'off', throws: true, moves: false, voice: false, hands: false, signs: false, clap: false, calm: false, hv1: 1, th: { done: true } });
})();
