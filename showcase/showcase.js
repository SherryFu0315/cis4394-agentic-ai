/* Agents of Fall 2026: the sign-up sheet as a floor of booths. Data comes from data.js (built by
   showcase_build/build_showcase.py). Visited stamps live in this browser only. Crowd counts come
   from presence.js when a Firebase config is present, otherwise they are hidden. */
(function () {
  'use strict';
  var D = window.SHOWCASE_DATA || { sections: [], projects: [], generated: '' };
  var SEC = {}; D.sections.forEach(function (s) { SEC[s.id] = s; });
  var P = D.projects.slice();
  var LS_KEY = 'cis4394-showcase-visited';
  var visited = {};
  try { visited = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { visited = {}; }
  function saveVisited() { try { localStorage.setItem(LS_KEY, JSON.stringify(visited)); } catch (e) { /* private window */ } }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lastName(n) { var p = String(n).trim().split(/\s+/); return p[p.length - 1].toLowerCase(); }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  function count(id) { return (window.Presence && Presence.on && Presence.counts[id]) || 0; }
  function presenceOn() { return !!(window.Presence && Presence.on); }
  function pillText(secId) { var s = SEC[secId]; if (!s) return secId; var t = (s.label || '').split(' ')[1] || ''; return (s.short || secId) + (t ? ' ' + t : ''); }

  /* one shuffle per page load, stable while filtering */
  var seed = (Math.random() * 4294967296) >>> 0;
  function rng() { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  var order = P.map(function (_, i) { return i; });
  for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
  var shuffleRank = {}; order.forEach(function (idx, r) { shuffleRank[P[idx].id] = r; });

  var state = { section: 'all', liveOnly: false, q: '', sort: 'shuffle' };
  function rank(p) { return p.status === 'live' ? 0 : p.status === 'registered' ? 1 : 2; }
  function cmp(a, b) {
    if (state.sort === 'name') return lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name);
    if (state.sort === 'agent') return (a.agent || '￿').localeCompare(b.agent || '￿');
    var ra = rank(a), rb = rank(b); if (ra !== rb) return ra - rb;
    if (state.sort === 'crowd') { var ca = count(a.id), cb = count(b.id); if (ca !== cb) return ca - cb; }
    return shuffleRank[a.id] - shuffleRank[b.id];
  }
  function visible() {
    var q = state.q.trim().toLowerCase();
    return P.filter(function (p) {
      if (state.section !== 'all' && p.section !== state.section) return false;
      if (state.liveOnly && p.status !== 'live') return false;
      if (q && (p.name + ' ' + p.agent + ' ' + p.slogan).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(cmp);
  }

  function crowdHtml(p) {
    if (!presenceOn() || p.status !== 'live') return '';
    var c = count(p.id), dots = '';
    for (var k = 0; k < 5; k++) dots += '<i class="' + (k < c ? 'on' : '') + '"></i>';
    var label = c === 0 ? 'Quiet' : (c === 1 ? '1 here' : c + ' here');
    return '<span class="crowd' + (c >= 4 ? ' busy' : '') + '" title="People who opened this agent from this page and still have it open"><span class="dots">' + dots + '</span>' + label + '</span>';
  }
  function card(p) {
    var v = !!visited[p.id];
    var h = '<li class="booth ' + p.status + (v ? ' visited' : '') + '" data-id="' + esc(p.id) + '">';
    h += '<div class="top"><span class="pill ' + esc(p.section) + '">' + esc(pillText(p.section)) + '</span>' + crowdHtml(p) + '</div>';
    if (p.status === 'pending') {
      h += '<h3><span class="reserved">Booth reserved</span></h3><p class="by">' + esc(p.name) + '</p>';
      h += '<p class="note">Not registered yet. The sign-up sheet link is in the iCollege announcement.</p>';
    } else {
      h += '<h3>' + esc(p.agent || 'Untitled agent') + '</h3>';
      h += '<p class="slogan">' + esc(p.slogan) + '</p>';
      h += '<p class="by">by ' + esc(p.name) + '</p>';
      if (p.note) h += '<p class="note">Note from the builder: ' + esc(p.note) + '</p>';
    }
    h += '<div class="actions">';
    if (p.status === 'live') {
      h += '<a class="open' + (v ? ' again' : '') + '" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" data-open="' + esc(p.id) + '">' + (v ? 'Open again ↗' : 'Open the agent ↗') + '</a>';
      h += '<button class="mini" type="button" data-qr="' + esc(p.id) + '" aria-label="QR code for ' + esc(p.agent) + '">QR</button>';
      h += '<button class="mini" type="button" data-copy="' + esc(p.id) + '">Copy link</button>';
    } else if (p.status === 'registered') {
      h += '<span class="dim">Link coming</span>';
    }
    if (v) h += '<button class="mini" type="button" data-unvisit="' + esc(p.id) + '" aria-label="Remove the visited stamp">Unstamp</button>';
    h += '</div>';
    if (v) h += '<span class="stamp" aria-hidden="true">Visited</span>';
    return h + '</li>';
  }

  function fmtWhen(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(s || '');
    if (!m) return s || '';
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1];
    var h = +m[4], ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return mon + ' ' + (+m[3]) + ', ' + h + ':' + m[5] + ' ' + ap;
  }
  function renderStats() {
    var live = 0, reg = 0, pend = 0;
    P.forEach(function (p) { if (p.status === 'live') live++; else if (p.status === 'registered') reg++; else pend++; });
    $('#scStats').innerHTML = '<b>' + live + '</b> agent' + (live === 1 ? '' : 's') + ' live · <b>' + reg + '</b> registered, link coming · <b>' + pend + '</b> booth' + (pend === 1 ? '' : 's') + ' still open' + (D.generated ? ' · sheet synced ' + esc(fmtWhen(D.generated)) : '');
    $('#scHelp').textContent = presenceOn()
      ? 'The count on each booth is how many people have that agent open from this page right now. Pick a quiet one, or press Surprise me and the page picks a quiet booth you have not opened yet. Opened booths get a stamp, kept in this browser only.'
      : 'Press Surprise me and the page picks a booth you have not opened yet. Opened booths get a stamp, kept in this browser only.';
  }
  function renderPassport() {
    var live = P.filter(function (p) { return p.status === 'live'; });
    var seen = live.filter(function (p) { return visited[p.id]; }).length;
    $('#ppText').innerHTML = 'Your passport: <b>' + seen + '</b> of ' + live.length + ' live agents opened';
    $('#ppBar span').style.width = (live.length ? Math.round(100 * seen / live.length) : 0) + '%';
    $('#ppReset').hidden = seen === 0;
  }
  function renderTabs() {
    var tabs = [{ id: 'all', label: 'All', n: P.length }].concat(D.sections.map(function (s) { return { id: s.id, label: s.label, n: s.total }; }));
    $('#scTabs').innerHTML = tabs.map(function (t) {
      return '<button type="button" class="tab' + (state.section === t.id ? ' active' : '') + '" data-sec="' + esc(t.id) + '">' + esc(t.label) + ' <span class="n">(' + t.n + ')</span></button>';
    }).join('');
  }
  function renderCrowdBoard() {
    var box = $('#scCrowd');
    if (!presenceOn()) { box.hidden = true; return; }
    var live = P.filter(function (p) { return p.status === 'live'; });
    if (!live.length) { box.hidden = true; return; }
    var total = 0; live.forEach(function (p) { total += count(p.id); });
    var quiet = live.filter(function (p) { return count(p.id) === 0; });
    var busy = live.filter(function (p) { return count(p.id) >= 3; }).sort(function (a, b) { return count(b.id) - count(a.id); }).slice(0, 4);
    var h = '<b>' + total + '</b> ' + (total === 1 ? 'person is' : 'people are') + ' at a booth right now. ';
    if (busy.length) h += 'Crowded: ' + busy.map(function (p) { return esc(p.agent) + ' (' + count(p.id) + ')'; }).join(', ') + '. ';
    if (quiet.length) {
      var pick = quiet.slice().sort(function (a, b) { return shuffleRank[a.id] - shuffleRank[b.id]; }).slice(0, 8);
      h += '<br>Quiet right now: ' + pick.map(function (p) { return '<button type="button" class="chip" data-goto="' + esc(p.id) + '">' + esc(p.agent) + '</button>'; }).join('');
    }
    box.innerHTML = h; box.hidden = false;
  }
  function render() {
    var list = visible();
    $('#booths').innerHTML = list.length ? list.map(card).join('') : '';
    $('#scEmpty').hidden = list.length > 0;
    renderPassport();
    renderCrowdBoard();
  }
  function updateCrowdInPlace() {
    if (state.sort === 'crowd') { render(); return; }
    $$('.booth').forEach(function (el) {
      var p = byId(el.getAttribute('data-id')); if (!p) return;
      var old = el.querySelector('.crowd'); var html = crowdHtml(p);
      if (old) old.outerHTML = html; else if (html) el.querySelector('.top').insertAdjacentHTML('beforeend', html);
    });
    renderCrowdBoard();
  }

  function setSection(id) { state.section = id; renderTabs(); render(); }
  function goTo(id, flash) {
    var el = $('.booth[data-id="' + id + '"]');
    if (!el) { state.q = ''; $('#q').value = ''; state.liveOnly = false; $('#liveOnly').checked = false; state.section = 'all'; renderTabs(); render(); el = $('.booth[data-id="' + id + '"]'); }
    if (!el) return;
    $$('.booth.pick').forEach(function (b) { b.classList.remove('pick'); });
    if (flash) el.classList.add('pick');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var btn = el.querySelector('a.open'); if (btn) btn.focus({ preventScroll: true });
    setTimeout(function () { el.classList.remove('pick'); }, 6000);
  }
  function surprise() {
    var pool = visible().filter(function (p) { return p.status === 'live'; });
    if (!pool.length) pool = P.filter(function (p) { return p.status === 'live'; });
    if (!pool.length) return;
    var unv = pool.filter(function (p) { return !visited[p.id]; }); if (unv.length) pool = unv;
    if (presenceOn()) { var min = Math.min.apply(null, pool.map(function (p) { return count(p.id); })); pool = pool.filter(function (p) { return count(p.id) === min; }); }
    goTo(pool[Math.floor(Math.random() * pool.length)].id, true);
  }

  /* QR dialog */
  var qrLibP = null;
  function qrLib() {
    if (!qrLibP) qrLibP = new Promise(function (res, rej) {
      if (window.qrcode) return res();
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
    return qrLibP;
  }
  function showQR(p) {
    var dlg = $('#qr'); $('#qrTitle').textContent = p.agent; $('#qrUrl').textContent = p.url; $('#qrBox').innerHTML = '';
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    qrLib().then(function () {
      var q = window.qrcode(0, 'M'); q.addData(p.url); q.make();
      $('#qrBox').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2 });
      var svg = $('#qrBox svg');
      if (svg) { var w = svg.getAttribute('width'), h = svg.getAttribute('height'); if (w && h && !svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 ' + parseInt(w, 10) + ' ' + parseInt(h, 10)); svg.removeAttribute('width'); svg.removeAttribute('height'); }
    }).catch(function () { $('#qrBox').textContent = 'No QR offline. Type the link below instead.'; });
  }

  /* events */
  $('#scTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-sec]'); if (b) setSection(b.getAttribute('data-sec')); });
  $('#q').addEventListener('input', function (e) { state.q = e.target.value; render(); });
  $('#liveOnly').addEventListener('change', function (e) { state.liveOnly = e.target.checked; render(); });
  $('#sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
  $('#surprise').addEventListener('click', surprise);
  $('#ppReset').addEventListener('click', function () { visited = {}; saveVisited(); render(); });
  $('#scCrowd').addEventListener('click', function (e) { var b = e.target.closest('button[data-goto]'); if (b) goTo(b.getAttribute('data-goto'), true); });
  $('#qrClose').addEventListener('click', function () { $('#qr').close(); });
  $('#booths').addEventListener('click', function (e) {
    var a = e.target.closest('a[data-open]');
    if (a) {
      var id = a.getAttribute('data-open'); visited[id] = Date.now(); saveVisited();
      if (window.Presence) Presence.enter(id);
      var el = a.closest('.booth'); if (el) el.outerHTML = card(byId(id));
      renderPassport(); return;
    }
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-qr')) { showQR(byId(b.getAttribute('data-qr'))); }
    else if (b.hasAttribute('data-copy')) {
      var p = byId(b.getAttribute('data-copy'));
      var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy link'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(p.url).then(done, done); else { window.prompt('Copy this link', p.url); }
    }
    else if (b.hasAttribute('data-unvisit')) { delete visited[b.getAttribute('data-unvisit')]; saveVisited(); render(); }
  });
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); $('#q').focus(); }
    else if (e.key === 's' || e.key === 'S') { surprise(); }
  });
  if (window.Presence) {
    Presence.listeners.push(function () {
      var opt = $('#sort option[value="crowd"]'); if (opt) opt.hidden = false;
      renderStats(); updateCrowdInPlace();
    });
  }

  renderTabs(); renderStats(); render();
})();
