/* Live crowd counts. Each open showcase tab is one visitor; a visitor is "at" the booth they opened
   last, until they open another booth or close the tab. Data: /presence/<session id> = {booth, t}.
   Readers ignore entries older than three minutes, so a lost connection drops out by itself. */
(function () {
  var api = window.Presence = { on: false, counts: {}, offset: 0, listeners: [], enter: function () {}, leave: function () {} };
  var cfg = window.SHOWCASE_PRESENCE;
  if (!cfg || !cfg.databaseURL) return;
  var V = '10.14.1';
  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  load('https://www.gstatic.com/firebasejs/' + V + '/firebase-app-compat.js')
    .then(function () { return load('https://www.gstatic.com/firebasejs/' + V + '/firebase-database-compat.js'); })
    .then(start)
    .catch(function () { /* offline or blocked: counts stay hidden */ });

  function start() {
    firebase.initializeApp(cfg);
    var db = firebase.database();
    var sid = sessionStorage.getItem('showcase-sid');
    if (!sid) {
      sid = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + '-' + String(Math.random()).slice(2, 10);
      sessionStorage.setItem('showcase-sid', sid);
    }
    var me = db.ref('presence/' + sid), booth = null, beat = null;
    function write() { if (booth) me.set({ booth: booth, t: firebase.database.ServerValue.TIMESTAMP }); }
    api.enter = function (id) {
      booth = id; write(); me.onDisconnect().remove();
      if (beat) clearInterval(beat);
      beat = setInterval(write, 60000);
    };
    api.leave = function () { booth = null; me.remove(); if (beat) clearInterval(beat); };
    db.ref('.info/serverTimeOffset').on('value', function (s) { api.offset = s.val() || 0; });
    db.ref('presence').on('value', function (snap) {
      var now = Date.now() + api.offset, counts = {};
      snap.forEach(function (ch) {
        var v = ch.val() || {};
        if (v.booth && typeof v.t === 'number' && now - v.t < 3 * 60 * 1000) counts[v.booth] = (counts[v.booth] || 0) + 1;
      });
      api.counts = counts; api.on = true;
      api.listeners.forEach(function (f) { f(counts); });
    });
  }
})();
