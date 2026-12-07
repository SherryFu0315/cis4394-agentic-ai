/* Agents of Fall 2026: the sign-up sheet as a floor of booths. Data comes from data.js (built by
   showcase_build/build_showcase.py). Visited stamps and the reviewer's own name live in this browser
   only. Crowd counts and peer reviews go through presence.js when a Firebase config is present;
   without one the page hides both. */
(function () {
  'use strict';
  var D = window.SHOWCASE_DATA || { sections: [], projects: [], generated: '' };
  var SEC = {}; D.sections.forEach(function (s) { SEC[s.id] = s; });
  var P = D.projects.slice();
  var RV = window.SHOWCASE_REVIEWS || { open: false, target: 'all' };
  var ALL = !RV.target || RV.target === 'all';
  var LS = { visited: 'cis4394-showcase-visited', rated: 'cis4394-showcase-rated', me: 'cis4394-showcase-me', rid: 'cis4394-showcase-rid' };
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lastName(n) { var p = String(n).trim().split(/\s+/); return p[p.length - 1].toLowerCase(); }
  function byLast(a, b) { return lastName(a.name).localeCompare(lastName(b.name)) || a.name.localeCompare(b.name); }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  var CROWD = false;   /* live "N here" counts: switched off after the showcase; set true to bring them back */
  function count(id) { return (CROWD && window.Presence && Presence.on && Presence.counts[id]) || 0; }
  function presenceOn() { return CROWD && !!(window.Presence && Presence.on); }
  function pillText(secId) { var s = SEC[secId]; if (!s) return secId; var t = (s.label || '').split(' ')[1] || ''; return (s.short || secId) + (t ? ' ' + t : ''); }

  var visited = lsGet(LS.visited, {}) || {};
  var ratedAll = lsGet(LS.rated, {}) || {};
  var me = lsGet(LS.me, null); if (!byId(me)) me = null;
  var rated = (me && ratedAll[me]) || {};
  var rid = lsGet(LS.rid, null);
  if (!rid || !/^[A-Za-z0-9]{12,40}$/.test(rid)) {
    rid = ''; var A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    for (var r = 0; r < 20; r++) rid += A.charAt(Math.floor(Math.random() * A.length));
    lsSet(LS.rid, rid);
  }
  var db = null, rcount = {};

  /* Interest log (SHOWCASE_TRACK): which booths get opened, rated, QR'd, copied, picked by Surprise me and
     hovered, in order, per browser tab. Written to /clicks/<tab id>/<push id>; the page never reads it. */
  var TRACK = window.SHOWCASE_TRACK === true, logN = 0;
  function logEv(action, id, extra) {
    if (!TRACK || !db || !window.Presence || !Presence.sid) return;
    var e = { action: action, booth: id || '-', t: firebase.database.ServerValue.TIMESTAMP, n: ++logN, tab: state.section, sort: state.sort };
    if (me) e.me = me;
    var p = id ? byId(id) : null; if (p) e.sec = p.section;
    var el = id ? $('.booth[data-id="' + id + '"]') : null;
    if (el && el.parentNode) e.pos = Array.prototype.indexOf.call(el.parentNode.children, el);
    if (extra) for (var k in extra) if (extra[k] != null) e[k] = extra[k];
    try { db.ref('clicks/' + Presence.sid).push().set(e).catch(function () {}); } catch (x) { /* rules not published yet */ }
  }
  function reviewsOn() { return !!(RV.open && db); }
  function rc(id) { return rcount[id] || 0; }
  function mySection() { var p = byId(me); return p ? p.section : null; }
  /* the booths this reviewer is expected to cover: every live agent in their own section except their own */
  function targetList() {
    var sec = mySection();
    return P.filter(function (p) { return p.status === 'live' && p.id !== me && (!sec || p.section === sec); });
  }
  function targetCount() { return ALL ? targetList().length : RV.target; }
  function saveVisited() { lsSet(LS.visited, visited); }
  function saveRated() { if (me) { ratedAll[me] = rated; lsSet(LS.rated, ratedAll); } }

  /* one shuffle per page load, stable while filtering */
  var seed = (Math.random() * 4294967296) >>> 0;
  function rng() { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  var order = P.map(function (_, i) { return i; });
  for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
  var shuffleRank = {}; order.forEach(function (idx, rk) { shuffleRank[P[idx].id] = rk; });

  /* default section: All; #wed and #thu force one */
  var hash = (location.hash || '').replace('#', '');
  var state = { section: SEC[hash] ? hash : 'all', liveOnly: false, q: '', sort: 'shuffle' };
  function rank(p) { return p.status === 'live' ? 0 : p.status === 'registered' ? 1 : 2; }
  /* default order: a hand-picked run of polished landing pages, then every booth with a screenshot, then the rest */
  var PICKS = ["thu-lauryn-white", "wed-justin-chen", "wed-ilma-ahmed", "wed-nayab-butt", "wed-lucky-dang", "wed-deborah-osime", "thu-arya-devkota", "wed-hanan-seid", "wed-joshua-brooks", "wed-katherine-marroquin", "wed-mozeed-animashaun", "thu-khaliyah-reynolds", "thu-micah-williams", "wed-ismahaan-ali", "wed-anaya-moore", "thu-camren-cobb", "wed-nhi-vu", "wed-sabrina-naseri", "wed-emma-zheng", "wed-aaliya-momin", "wed-ehiremen-ehikhamenor", "thu-emily-nguyen", "thu-kendrick-atamaya", "thu-jayla-thomas", "wed-daniella-mcgonigle", "thu-krislainy-delarosa", "wed-sarah-howington", "wed-kavin-kannan", "wed-jacky-tran", "wed-kimberly-sanchez-lozada"];
  function look(p) { var i = PICKS.indexOf(p.id); return i >= 0 ? i : (p.thumb ? 500 : 900); }
  function cmp(a, b) {
    if (!!a.local !== !!b.local) return a.local ? 1 : -1;   /* agents that run on the builder's laptop go last */
    if (state.sort === 'name') return byLast(a, b);
    if (state.sort === 'agent') return (a.agent || '￿').localeCompare(b.agent || '￿');
    var ra = rank(a), rb = rank(b); if (ra !== rb) return ra - rb;
    if (state.sort === 'crowd') { var ca = count(a.id), cb = count(b.id); if (ca !== cb) return ca - cb; }
    if (state.sort === 'fewest') { var fa = rc(a.id), fb = rc(b.id); if (fa !== fb) return fa - fb; }
    if (state.sort === 'shuffle') { var la = look(a), lb = look(b); if (la !== lb) return la - lb; }
    return shuffleRank[a.id] - shuffleRank[b.id];
  }
  function visible() {
    var q = state.q.trim().toLowerCase();
    return P.filter(function (p) {
      if (p.status === 'pending') return false;   /* empty booths are not shown */
      if (state.section !== 'all' && p.section !== state.section) return false;
      if (state.liveOnly && (p.status !== 'live' || p.local)) return false;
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
  function rcHtml(p) {
    if (!reviewsOn() || p.status !== 'live') return '';
    var n = rc(p.id);
    return '<span class="rc' + (n === 0 ? ' zero' : '') + '" title="Reviews saved for this agent so far">' + (n === 0 ? 'needs reviews' : n === 1 ? '1 review' : n + ' reviews') + '</span>';
  }
  function metaHtml(p) { return '<span class="meta">' + crowdHtml(p) + rcHtml(p) + '</span>'; }
  function thumbHtml(p) {
    if (p.thumb) return '<img class="thumb" src="' + esc(p.thumb) + '" alt="" width="120" height="75" loading="lazy">';
    var w = String(p.agent || p.name || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/);
    var ini = ((w[0] || '?').charAt(0) + (w.length > 1 ? w[1].charAt(0) : '')).toUpperCase();
    return '<span class="thumb mono" aria-hidden="true">' + esc(ini) + '</span>';
  }
  function card(p) {
    var v = !!visited[p.id], rv = reviewsOn() && p.status === 'live';
    var h = '<li class="booth ' + p.status + (v ? ' visited' : '') + (rv && rated[p.id] ? ' rated' : '') + '" data-id="' + esc(p.id) + '">';
    h += '<div class="top"><span class="pill ' + esc(p.section) + '">' + esc(pillText(p.section)) + '</span>' + metaHtml(p) + '</div>';
    if (p.status === 'pending') {
      h += '<h3><span class="reserved">Booth reserved</span></h3><p class="by">' + esc(p.name) + '</p>';
      h += '<p class="note">Not registered yet. The sign-up sheet link is in the iCollege announcement.</p>';
    } else {
      h += '<div class="head">' + thumbHtml(p) + '<div class="ttl"><h3>' + esc(p.agent || 'Untitled agent') + '</h3><p class="by">by ' + esc(p.name) + '</p></div></div>';
      h += '<p class="slogan">' + esc(p.slogan) + '</p>';
      if (p.local) h += '<p class="note local">This agent runs on the builder’s own laptop. To see it run, contact the instructor.</p>';
      if (p.note) h += '<p class="note">Note from the builder: ' + esc(p.note) + '</p>';
      if (p.images && p.images.length) {
        h += '<div class="shots">';
        p.images.forEach(function (src, i) { h += '<a href="' + esc(src) + '" target="_blank" rel="noopener" data-shot="' + esc(p.id) + '"><img src="' + esc(src) + '" alt="Screenshot ' + (i + 1) + ' of ' + esc(p.agent || 'the agent') + '" loading="lazy"></a>'; });
        h += '</div>';
      }
    }
    h += '<div class="actions">';
    if (p.status === 'live' && p.local) {
      if (rv && me === p.id) h += '<span class="dim">Your booth</span>';
    } else if (p.status === 'live') {
      h += '<a class="open' + (v ? ' again' : '') + '" href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer" data-open="' + esc(p.id) + '">' + (v ? 'Open again ↗' : 'Open the agent ↗') + '</a>';
      if (rv) {
        if (me === p.id) h += '<span class="dim">Your booth</span>';
        else if (rated[p.id]) h += '<span class="done">Reviewed</span><button class="mini" type="button" data-rate="' + esc(p.id) + '">Edit</button>';
        else h += '<button class="rate" type="button" data-rate="' + esc(p.id) + '">Rate this agent</button>';
      }
      h += '<button class="mini" type="button" data-qr="' + esc(p.id) + '" aria-label="QR code for ' + esc(p.agent) + '">QR</button>';
    } else if (p.status === 'registered') {
      h += '<span class="dim">Link coming</span>';
    }
    if (p.video) h += '<a class="mini" href="' + esc(p.video) + '" target="_blank" rel="noopener" data-video="' + esc(p.id) + '">Watch the demo ▶</a>';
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
    $('#scStats').innerHTML = '<b>' + (live + reg) + '</b> agents' + (D.generated ? ' · sheet synced ' + esc(fmtWhen(D.generated)) : '');
    var help = [];
    if (reviewsOn()) help.push((ALL ? 'Review every live agent in your section' : 'Review at least ' + RV.target + ' agents') + ': open one, give it a fair task and an unfair one, then press Rate this agent. Scores and comments go to Dr. Fu only. Each booth shows how many reviews it has, so start with the ones that need some.');
    if (presenceOn()) help.push('The count on each booth is how many people have that agent open from this page right now.');
    help.push('Press Surprise me and the page picks a ' + (presenceOn() ? 'quiet ' : '') + 'booth you have not ' + (reviewsOn() ? 'reviewed' : 'opened') + ' yet. Opened booths get a stamp, kept in this browser only.');
    $('#scHelp').textContent = help.join(' ');
  }
  function renderPassport() {
    var live = P.filter(function (p) { return p.status === 'live'; });
    var seen = live.filter(function (p) { return visited[p.id]; }).length;
    $('#ppText').innerHTML = 'Your passport: <b>' + seen + '</b> of ' + live.length + ' live agents opened';
    $('#ppBar span').style.width = (live.length ? Math.round(100 * seen / live.length) : 0) + '%';
    $('#ppReset').hidden = seen === 0;
    var pp2 = $('#pp2');
    if (!reviewsOn()) { pp2.hidden = true; return; }
    var who = me ? 'reviewing as <b>' + esc(byId(me).name) + '</b> <button type="button" id="ppWho">change</button>' : '<button type="button" id="ppWho">tell the page who you are</button>';
    var tl = targetList(), T = targetCount();
    var done = tl.filter(function (p) { return rated[p.id]; }).length;
    var extra = Object.keys(rated).filter(function (id) { return byId(id) && !tl.some(function (p) { return p.id === id; }); }).length;
    var text = me
      ? 'Reviews: <b>' + done + '</b> of ' + T + (ALL ? ' live agents in your section' : '') + (T > 0 && done >= T ? ', all done, thank you' : '') + (extra ? ' (and ' + extra + ' in the other section)' : '')
      : 'Reviews: <b>0</b>';
    pp2.innerHTML = text + ' · ' + who;
    pp2.hidden = false;
  }
  function renderTabs() {
    var shown = P.filter(function (p) { return p.status !== 'pending'; });
    var tabs = [{ id: 'all', label: 'All', n: shown.length }].concat(D.sections.map(function (s) { return { id: s.id, label: s.label, n: shown.filter(function (p) { return p.section === s.id; }).length }; }));
    $('#scTabs').innerHTML = tabs.map(function (t) {
      return '<button type="button" class="tab' + (state.section === t.id ? ' active' : '') + '" data-sec="' + esc(t.id) + '">' + esc(t.label) + ' <span class="n">(' + t.n + ')</span></button>';
    }).join('');
  }
  function renderCrowdBoard() {
    var box = $('#scCrowd');
    if (!presenceOn()) { box.hidden = true; return; }
    var live = P.filter(function (p) { return p.status === 'live' && !p.local; });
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
  function updateMetaInPlace() {
    if (state.sort === 'crowd' || state.sort === 'fewest') { render(); return; }
    $$('.booth').forEach(function (el) {
      var p = byId(el.getAttribute('data-id')); if (!p) return;
      var old = el.querySelector('.meta'); if (old) old.outerHTML = metaHtml(p);
    });
    renderCrowdBoard();
  }

  function setSection(id) {
    state.section = id; renderTabs(); render();
    logEv('tab', null);
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* file: URLs */ }
  }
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
    var pool = visible().filter(function (p) { return p.status === 'live' && !p.local && p.id !== me; });
    if (!pool.length) pool = P.filter(function (p) { return p.status === 'live' && !p.local && p.id !== me; });
    if (!pool.length) return;
    if (reviewsOn() && ALL && mySection()) { var own = pool.filter(function (p) { return p.section === mySection() && !rated[p.id]; }); if (own.length) pool = own; }
    var fresh = pool.filter(function (p) { return !visited[p.id] && !(reviewsOn() && rated[p.id]); }); if (fresh.length) pool = fresh;
    if (reviewsOn()) { var mn = Math.min.apply(null, pool.map(function (p) { return rc(p.id); })); pool = pool.filter(function (p) { return rc(p.id) === mn; }); }
    if (presenceOn()) { var mc = Math.min.apply(null, pool.map(function (p) { return count(p.id); })); pool = pool.filter(function (p) { return count(p.id) === mc; }); }
    var pickId = pool[Math.floor(Math.random() * pool.length)].id;
    logEv('surprise', pickId);
    goTo(pickId, true);
  }

  /* dialogs */
  function openDlg(d) { if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  var toastT = null;
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2800); }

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
    openDlg(dlg);
    qrLib().then(function () {
      var q = window.qrcode(0, 'M'); q.addData(p.url); q.make();
      $('#qrBox').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2 });
      var svg = $('#qrBox svg');
      if (svg) { var w = svg.getAttribute('width'), h = svg.getAttribute('height'); if (w && h && !svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 ' + parseInt(w, 10) + ' ' + parseInt(h, 10)); svg.removeAttribute('width'); svg.removeAttribute('height'); }
    }).catch(function () { $('#qrBox').textContent = 'No QR offline. Type the link below instead.'; });
  }

  var afterWho = null;
  function openWho(then) {
    var sel = $('#whoSel');
    sel.innerHTML = '<option value="">Choose your name</option>' + D.sections.map(function (s) {
      var list = P.filter(function (p) { return p.section === s.id; }).sort(byLast);
      return '<optgroup label="' + esc(s.label) + '">' + list.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === me ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
    $('#whoErr').hidden = true;
    whoPreview();
    afterWho = then || null;
    openDlg($('#who'));
  }
  function whoPreview() {
    var p = byId($('#whoSel').value), box = $('#whoPreview');
    if (!p) { box.hidden = true; return; }
    var sec = SEC[p.section] ? SEC[p.section].label : p.section;
    box.innerHTML = esc(p.name) + ' · ' + esc(sec) + ' · ' + (p.status === 'pending' ? 'no agent registered yet' : 'your agent: <b>' + esc(p.agent) + '</b>');
    box.hidden = false;
  }
  $('#whoSel').addEventListener('change', whoPreview);
  /* reviews saved under a wrong name follow the student to the right one: re-saved under the new
     reviewer id, then removed from the old path (same browser id, so the rules allow both) */
  function moveReviews(from, to) {
    var mine = ratedAll[from] || {}, ids = Object.keys(mine).filter(function (id) { return byId(id); });
    if (!db || !ids.length) return;
    var moved = 0, jobs = ids.map(function (id) {
      var v = mine[id];
      var p = (id === to || !v || typeof v !== 'object')
        ? Promise.resolve()
        : db.ref('reviews/' + id + '/' + to + '/' + rid).set({ works: v.works, unfair: v.unfair, useful: v.useful, improve: v.improve || '', liked: v.liked || '', t: firebase.database.ServerValue.TIMESTAMP }).then(function () { rated[id] = v; moved++; });
      return p.then(function () { return db.ref('reviews/' + id + '/' + from + '/' + rid).set(null); }).then(function () { delete mine[id]; }).catch(function () { /* keep the old copy if the move failed */ });
    });
    Promise.all(jobs).then(function () {
      if (!Object.keys(mine).length) delete ratedAll[from];
      ratedAll[me] = rated; lsSet(LS.rated, ratedAll);
      if (moved) toast(moved + (moved === 1 ? ' review moved to ' : ' reviews moved to ') + byId(to).name + '.');
      render();
    });
  }
  var rateBooth = null;
  function showErr(msg) { var e = $('#rateErr'); e.textContent = msg; e.hidden = false; }
  function openRate(id) {
    var p = byId(id); if (!p || !reviewsOn()) return;
    if (!me) { openWho(function () { openRate(id); }); return; }
    if (me === id) { toast('That is your own booth.'); return; }
    rateBooth = id;
    $('#rateTitle').textContent = p.agent; $('#rateBy').textContent = 'by ' + p.name; $('#rateMe').textContent = byId(me).name;
    var form = $('#rateForm'); form.reset();
    var prev = rated[id] && typeof rated[id] === 'object' ? rated[id] : null;
    ['works', 'unfair', 'useful'].forEach(function (k) { if (prev && prev[k]) { var el = form.querySelector('input[name="' + k + '"][value="' + prev[k] + '"]'); if (el) el.checked = true; } });
    form.improve.value = prev ? prev.improve || '' : ''; form.liked.value = prev ? prev.liked || '' : '';
    $('#rateErr').hidden = true; $('#rateSave').disabled = false;
    $('#rateSave').textContent = prev ? 'Update review' : 'Save review';
    openDlg($('#rate'));
  }

  /* events */
  $('#scTabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-sec]'); if (b) setSection(b.getAttribute('data-sec')); });
  $('#q').addEventListener('input', function (e) { state.q = e.target.value; render(); });
  $('#liveOnly').addEventListener('change', function (e) { state.liveOnly = e.target.checked; render(); });
  $('#sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
  $('#surprise').addEventListener('click', surprise);
  $('#ppReset').addEventListener('click', function () { visited = {}; saveVisited(); render(); });
  $('.sc-passport').addEventListener('click', function (e) { if (e.target.closest('#ppWho')) openWho(null); });
  $('#scCrowd').addEventListener('click', function (e) { var b = e.target.closest('button[data-goto]'); if (b) goTo(b.getAttribute('data-goto'), true); });
  $('#qrClose').addEventListener('click', function () { $('#qr').close(); });
  $('#whoCancel').addEventListener('click', function () { afterWho = null; $('#who').close(); });
  $('#rateCancel').addEventListener('click', function () { $('#rate').close(); });
  $('#whoForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('#whoSel').value;
    if (!byId(v)) { $('#whoErr').hidden = false; return; }
    var old = me;
    me = v; lsSet(LS.me, me); rated = ratedAll[me] || {};
    $('#who').close();
    if (old && old !== me && ratedAll[old] && Object.keys(ratedAll[old]).length) moveReviews(old, me);
    var sec = mySection();
    logEv('who', me);
    if (sec && state.section !== sec) setSection(sec); else render();
    if (afterWho) { var f = afterWho; afterWho = null; f(); }
  });
  $('#rateForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.target, v = {}, keys = ['works', 'unfair', 'useful'];
    for (var k = 0; k < keys.length; k++) { var c = form.querySelector('input[name="' + keys[k] + '"]:checked'); if (!c) { showErr('Pick a number on every line.'); return; } v[keys[k]] = +c.value; }
    v.improve = form.improve.value.trim(); v.liked = form.liked.value.trim();
    if (!v.improve) { showErr('Write one thing to improve. One sentence is enough.'); return; }
    if (v.improve.length > 300 || v.liked.length > 300) { showErr('Keep each comment under 300 characters.'); return; }
    if (!db || !me || !rateBooth || rateBooth === me) { showErr('Could not save. Reload the page and try again.'); return; }
    var id = rateBooth, isNew = !rated[id];
    $('#rateSave').disabled = true;
    var rec = { works: v.works, unfair: v.unfair, useful: v.useful, improve: v.improve, t: firebase.database.ServerValue.TIMESTAMP };
    if (v.liked) rec.liked = v.liked;
    db.ref('reviews/' + id + '/' + me + '/' + rid).set(rec).then(function () {
      rated[id] = { t: Date.now(), works: v.works, unfair: v.unfair, useful: v.useful, improve: v.improve, liked: v.liked };
      saveRated();
      if (isNew) db.ref('reviewcount/' + id).transaction(function (c) { return (c || 0) + 1; }).catch(function () { /* count only */ });
      $('#rate').close(); toast(isNew ? 'Review saved. Thank you.' : 'Review updated.');
      render();
    }).catch(function (err) {
      $('#rateSave').disabled = false;
      showErr('Could not save (' + (err && err.message ? err.message : 'no connection') + '). Try again, or tell Dr. Fu.');
    });
  });
  $('#booths').addEventListener('click', function (e) {
    var a = e.target.closest('a[data-open]');
    if (a) {
      var id = a.getAttribute('data-open'); visited[id] = Date.now(); saveVisited();
      logEv('open', id);
      if (CROWD && window.Presence) Presence.enter(id);
      var el = a.closest('.booth'); if (el) el.outerHTML = card(byId(id));
      renderPassport(); return;
    }
    var s = e.target.closest('a[data-shot]');
    if (s) { logEv('shot', s.getAttribute('data-shot')); return; }
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-rate')) { logEv('rate', b.getAttribute('data-rate')); openRate(b.getAttribute('data-rate')); }
    else if (b.hasAttribute('data-qr')) { logEv('qr', b.getAttribute('data-qr')); showQR(byId(b.getAttribute('data-qr'))); }
    else if (b.hasAttribute('data-copy')) {
      var p = byId(b.getAttribute('data-copy')); logEv('copy', p.id);
      var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy link'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(p.url).then(done, done); else { window.prompt('Copy this link', p.url); }
    }
    else if (b.hasAttribute('data-unvisit')) { delete visited[b.getAttribute('data-unvisit')]; saveVisited(); render(); }
  });
  /* mouse dwell on a card (1.5 s or more); touch screens have no hover and log nothing here */
  if (window.matchMedia && matchMedia('(hover: hover)').matches) {
    var hovId = null, hovT = 0;
    function hovEnd() { if (hovId) { var ms = Date.now() - hovT; if (ms >= 1500) logEv('hover', hovId, { ms: ms }); } hovId = null; }
    $('#booths').addEventListener('mouseover', function (e) {
      var el = e.target.closest('.booth'); var id = el ? el.getAttribute('data-id') : null;
      if (id === hovId) return;
      hovEnd(); if (id) { hovId = id; hovT = Date.now(); }
    });
    $('#booths').addEventListener('mouseleave', hovEnd);
    document.addEventListener('visibilitychange', function () { if (document.hidden) hovEnd(); });
  }
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) return;
    if ($('#rate').open || $('#who').open || $('#qr').open) return;
    if (e.key === '/') { e.preventDefault(); $('#q').focus(); }
    else if (e.key === 's' || e.key === 'S') { surprise(); }
  });
  if (window.Presence) {
    Presence.listeners.push(function () {
      var opt = $('#sort option[value="crowd"]'); if (opt && CROWD) opt.hidden = false;
      renderStats(); updateMetaInPlace();
    });
    if (Presence.ready) Presence.ready.then(function (d) {
      db = d;
      logEv('enter', null, { ua: /Mobi|Android|iPhone|iPad/.test(navigator.userAgent) ? 'mobile' : 'desktop' });
      if (!RV.open) return;
      var opt = $('#sort option[value="fewest"]'); if (opt) opt.hidden = false;
      var first = true;
      db.ref('reviewcount').on('value', function (snap) {
        rcount = snap.val() || {};
        renderStats();
        if (first) { first = false; render(); } else { updateMetaInPlace(); }
      });
    });
  }

  renderTabs(); renderStats(); render();
})();
