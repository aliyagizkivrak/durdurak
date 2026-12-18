/* Durdurak: page. Needs data.js (window.DURDURAK_DATA) and engine.js (DurdurakEngine). */
(function () {
  'use strict';
  const E = window.DurdurakEngine;
  const DATA = window.DURDURAK_DATA;
  const G = E.create(DATA);
  const SITE = location.origin + location.pathname.replace(/index\.html$/, '');
  const KEY = 'durdurak:v1';
  const KIND = E.KIND_NAME;

  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const up = s => String(s).toLocaleUpperCase('tr');
  const pad = n => String(n).padStart(3, '0');

  // ---------------------------------------------------------------- state
  let date = E.todayIst();
  let answer = G.answerFor(date);
  let store = load();
  let day = store.days[date] || (store.days[date] = { g: [], done: false, won: false });
  const ui = { sugg: [], sel: -1, alert: null, moment: null, momentTimer: 0, kalkis: false, newRow: -1, showTable: false };

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.days) return s;
    } catch (e) { /* storage off or broken: start empty */ }
    return { v: 1, days: {} };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private mode: play without saving */ }
  }

  const no = () => 'No.' + pad(E.dayIndex(date) + 1);
  const left = () => G.TRIES - day.g.length;
  const rows = () => day.g.map(id => Object.assign({ id }, G.compare(id, answer.id, date)));

  // ---------------------------------------------------------------- small pieces
  function lum(hex) {
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function chip(id) {
    const l = G.lines[id];
    return '<span class="chip' + (lum(l.color) > 150 ? ' dk' : '') + '" style="background:' + l.color + '">' + esc(l.label) + '</span>';
  }
  const ARROW = deg => '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style="transform:rotate(' + deg + 'deg)"><path d="M6 1.5v9M2.5 5L6 1.5 9.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PIN = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  function clock() {
    const t = new Date(Date.now() + 3 * 3600e3);
    return String(t.getUTCHours()).padStart(2, '0') + ':' + String(t.getUTCMinutes()).padStart(2, '0');
  }
  function untilText(ms) {
    const m = Math.max(0, Math.floor(ms / 60000));
    return Math.floor(m / 60) + ' sa ' + (m % 60) + ' dk';
  }
  function ticker(text, cls) {
    const t = '<span>' + esc(text) + '</span>';
    return '<div class="tk" aria-hidden="true"><div class="tick ' + cls + '">' + t + t + '</div></div>';
  }
  function describe(st) {
    const kinds = G.kindsOn(st, date).map(k => KIND[k].toLocaleLowerCase('tr'));
    return kinds.join(', ') + ' · ' + st.district;
  }

  // ---------------------------------------------------------------- the line strip
  const X = i => 'calc(60px + (100% - 100px) * ' + (i / 5) + ')';
  function strip(names, mode, sign, signCls, signPos, aria) {
    const n = names.length;
    let h = '<div class="hat" role="img" aria-label="' + esc(aria) + '"><span class="badge" aria-hidden="true">' + pad(E.dayIndex(date) + 1) + '</span>';
    const seg = (a, b, css) => '<i class="ln" style="left:' + X(a) + ';width:calc((100% - 100px) * ' + ((b - a) / 5) + ');' + css + '"></i>';
    const GREEN = 'background:#36E06A;box-shadow:0 0 6px rgba(54,224,106,.6)';
    if (mode === 'oyun') {
      if (n > 1) h += seg(0, n - 1, GREEN);
      h += seg(Math.max(0, n - 1), 5, 'background:#5E1915');
      for (let i = 0; i < 6; i++) h += '<i class="st ' + (i < n ? 'on' : i === n ? 'kr yan' : 'kr') + '" style="left:' + X(i) + '"></i>';
      names.forEach((nm, i) => { h += '<span class="lb" style="left:calc(' + X(i) + ' - 2px)">' + esc(nm) + '</span>'; });
      if (n < 6) h += '<span class="lb q" style="left:calc(' + X(n) + ' - 2px)">?</span>';
    } else if (mode === 'son') {
      if (n > 1) h += seg(0, n - 1, GREEN);
      if (n < 6) h += seg(n - 1, 5, 'background:#222327');
      for (let i = 0; i < 6; i++) h += '<i class="st ' + (i < n - 1 ? 'on' : i === n - 1 ? 'vr' : 'of') + '" style="left:' + X(i) + '"></i>';
      names.forEach((nm, i) => { h += '<span class="lb' + (i === n - 1 ? ' dst' : '') + '" style="left:calc(' + X(i) + ' - 2px)">' + esc(nm) + '</span>'; });
    } else {   // kac: every ride used, no arrival
      h += seg(0, 5, GREEN);
      for (let i = 0; i < 6; i++) h += '<i class="st on" style="left:' + X(i) + '"></i>';
      names.forEach((nm, i) => { h += '<span class="lb" style="left:calc(' + X(i) + ' - 2px)">' + esc(nm) + '</span>'; });
    }
    if (sign) h += '<span class="sg ' + signCls + '" style="' + (signPos === 'r' ? 'right' : 'left') + ':11px">' + esc(sign) + '</span>';
    return h + '</div>';
  }
  const guessNames = () => day.g.map(id => G.byId.get(id).name);

  // ---------------------------------------------------------------- top of the game screen
  function renderTop() {
    const top = $('#top');
    if (ui.moment === 'varis') {
      const side = E.hash32(answer.id) % 2 ? 'sağ' : 'sol';
      top.innerHTML = '<button class="led anons" style="width:100%;text-align:left;cursor:pointer" data-skip aria-label="Gelecek istasyon ' + esc(answer.name) + '. Geç">' +
        '<span class="lg" style="font-size:15px">Gelecek istasyon</span><span class="lw big">' + esc(answer.name) + '</span>' +
        ticker('Kapılar ' + side + ' taraftan açılacaktır ·', 'lo') + '</button>';
      return;
    }
    if (ui.moment === 'bakiye') {
      top.innerHTML = '<button class="led val" style="width:100%;text-align:left;cursor:pointer" data-skip aria-label="Yetersiz bakiye. Gizemli durak ' + esc(answer.name) + '. Geç">' +
        '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#FF4136" stroke-width="2.8" stroke-linecap="round" aria-hidden="true" style="flex:none;filter:drop-shadow(0 0 5px rgba(255,65,54,.7))"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/></svg>' +
        '<span><span class="lr l1" style="display:block">Yetersiz bakiye</span><span class="lo l2" style="display:block">Gizemli durak: ' + esc(answer.name) + '</span></span></button>';
      return;
    }
    if (!day.g.length) {
      top.innerHTML = '<div class="led" role="img" aria-label="' + esc(no()) + ' peronda. Kartta 6 biniş. Bakalım bugünkü yolculuğun nereye? Tahmin et.">' +
        '<div class="prow"><span class="lg">' + esc(no()) + '</span><span class="lo t">Peronda</span><span class="lg">' + G.TRIES + '-Biniş</span><span class="lw clk" data-clock>' + clock() + '</span></div>' +
        ticker('Bakalım bugünkü yolculuğun nereye? · Tahmin et ·', 'lr') + '</div>';
      return;
    }
    const l = left();
    const sign = ui.kalkis ? 'Kapılar kapanıyor' : l + '-Biniş';
    top.innerHTML = strip(guessNames(), 'oyun', sign, ui.kalkis || l === 1 ? 'lr' : 'lg', ui.kalkis ? 'r' : 'l',
      'Yolculuk: ' + guessNames().join(', ') + '. Kartta ' + l + ' biniş kaldı.');
  }

  // ---------------------------------------------------------------- alert
  function renderAlert() {
    const a = $('#alert');
    if (!ui.alert) { a.innerHTML = ''; return; }
    a.innerHTML = '<div class="alert" role="alert"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F2A93B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>' +
      '<div style="display:flex;flex-direction:column;gap:3px"><span class="cap h">' + esc(ui.alert[0]) + '</span><span class="b">' + esc(ui.alert[1]) + '</span></div></div>';
  }
  function setAlert(h, b) { ui.alert = h ? [h, b] : null; renderAlert(); }

  // ---------------------------------------------------------------- table
  function districtCls(t) { return t.length >= 13 ? ' s4' : t.length >= 11 ? ' s3' : t.length >= 9 ? ' s2' : ''; }
  function cells(r, animate) {
    const st = G.byId.get(r.id);
    const fl = (c, inner, label, i) => '<div class="f ' + (c === 'n' ? '' : c) + (animate ? ' flip' : '') + '"' +
      (animate ? ' style="animation-delay:' + (i * 110) + 'ms"' : '') + ' aria-label="' + esc(label) + '">' + inner + '</div>';
    const word = { g: 'aynı', y: 'yakın', r: 'uzak', n: '' };
    const dirWord = d => d === 'up' ? ', cevap daha büyük' : d === 'down' ? ', cevap daha küçük' : '';
    const ids = r.lines.ids;
    const lineHtml = '<div class="cc">' + ids.slice(0, 2).map(chip).join('') + '</div>' + (ids.length > 2 ? '<span class="sm">+' + (ids.length - 2) + '</span>' : '');
    const kindHtml = '<span class="d' + districtCls(r.kind.text) + '">' + esc(up(r.kind.text)) + '</span>' + (r.kind.more ? '<span class="sm">+' + r.kind.more + '</span>' : '');
    const yearHtml = '<span>' + r.year.text + '</span>' + (r.year.dir ? ARROW(r.year.dir === 'up' ? 0 : 180) : '');
    const paxHtml = '<span>' + esc(r.pax.text) + '</span>' + (r.pax.dir ? ARROW(r.pax.dir === 'up' ? 0 : 180) : '');
    const distHtml = '<span>' + esc(r.dist.text) + '</span>' + (r.dist.deg == null ? PIN : ARROW(r.dist.deg));
    return [
      fl(r.lines.c, lineHtml, 'Hatlar: ' + ids.map(i => G.lines[i].label).join(', ') + ', ' + word[r.lines.c], 0),
      fl(r.kind.c, kindHtml, 'Tür: ' + r.kind.kinds.map(k => KIND[k]).join(', ') + ', ' + word[r.kind.c], 1),
      fl(r.district.c, '<span class="d' + districtCls(r.district.text) + '">' + esc(up(r.district.text)) + '</span>', 'İlçe: ' + r.district.text + ', ' + word[r.district.c], 2),
      fl(r.year.c, yearHtml, 'Açılış: ' + r.year.text + ', ' + word[r.year.c] + dirWord(r.year.dir), 3),
      fl(r.pax.c, paxHtml, 'Günlük yolcu: ' + (r.pax.text === '—' ? 'veri yok' : r.pax.text.replace('B', ' bin')) + (r.pax.c === 'n' ? '' : ', ' + word[r.pax.c]) + dirWord(r.pax.dir), 4),
      fl(r.win ? 'g' : 'n', distHtml, 'Mesafe: ' + r.dist.text + ' km' + (r.dist.dir ? ', gizemli durak ' + ({ K: 'kuzeyde', KD: 'kuzeydoğuda', D: 'doğuda', GD: 'güneydoğuda', G: 'güneyde', GB: 'güneybatıda', B: 'batıda', KB: 'kuzeybatıda' })[r.dist.dir] : ''), 5),
    ].join('');
  }
  function table() {
    const rs = rows();
    let h = '<div class="heads cap" aria-hidden="true"><span>Hat</span><span>Tür</span><span>İlçe</span><span>Yıl</span><span>Yolcu</span><span>Mesafe</span></div><div class="rows">';
    for (let i = rs.length - 1; i >= 0; i--) {
      const st = G.byId.get(rs[i].id);
      h += '<section class="grow" aria-label="Tahmin ' + (i + 1) + ': ' + esc(st.name) + '"><div class="rh"><span class="n">' + String(i + 1).padStart(2, '0') + '</span><span>' + esc(up(st.name)) + '</span></div>' +
        '<div class="cells">' + cells(rs[i], i === ui.newRow) + '</div></section>';
    }
    return h + '</div>';
  }
  function renderBody() {
    const b = $('#body');
    if (!day.g.length) {
      b.innerHTML = '<div class="empty">' +
        '<div class="card" aria-hidden="true"><i class="ring"></i><span class="cap cn">Durdurak</span><span class="tag">ABONMAN</span><i class="chipc"></i>' +
        '<span class="bal">' + G.TRIES + ' BİNİŞ</span><span class="dt">' + date.split('-').reverse().join('.') + ' · GÜNLÜK</span>' +
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#151515" stroke-width="2" stroke-linecap="round"><path d="M8 7.5a6 6 0 0 1 0 9M12 5a9.5 9.5 0 0 1 0 14M16 2.5a13 13 0 0 1 0 19"/></svg></div>' +
        '<span class="cap ttl">Bakalım bugünkü yolculuğun nereye?</span>' +
        '<span class="ds">Kartına ' + G.TRIES + ' binişlik abonman yüklendi. Her tahmin bir biniş düşer. Gizemli durağa en az aktarmayla ulaşmaya çalış.</span></div>';
      return;
    }
    b.innerHTML = table();
  }
  function renderAsk() {
    const l = left();
    const lbl = $('#qlabel');
    lbl.textContent = l === 1 ? 'Son istasyon' : 'Gelecek istasyon';
    lbl.classList.toggle('last', l === 1);
  }

  // ---------------------------------------------------------------- suggestions
  function renderSugg() {
    const ul = $('#sugg'), q = $('#q');
    if (!ui.sugg.length) { ul.hidden = true; ul.innerHTML = ''; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); return; }
    ul.innerHTML = ui.sugg.map((s, i) => {
      const used = day.g.includes(s.id);
      const twin = G.stations.some(o => o !== s && E.norm(o.name) === E.norm(s.name));
      return '<li role="option" id="o' + i + '" data-i="' + i + '" aria-selected="' + (i === ui.sel) + '"' + (used ? ' aria-disabled="true"' : '') + '>' +
        '<span class="nm">' + esc(s.name) + (twin || used ? '<small>' + (used ? 'Denendi' : esc(describe(s))) + '</small>' : '') + '</span>' +
        '<span class="chips">' + G.linesOn(s, date).slice(0, 3).map(chip).join('') + (G.linesOn(s, date).length > 3 ? '<span class="chip" style="background:#3A3B40">+' + (G.linesOn(s, date).length - 3) + '</span>' : '') + '</span></li>';
    }).join('');
    ul.hidden = false;
    q.setAttribute('aria-expanded', 'true');
    if (ui.sel >= 0) q.setAttribute('aria-activedescendant', 'o' + ui.sel); else q.removeAttribute('aria-activedescendant');
  }
  function updateSugg() {
    const v = $('#q').value;
    ui.sugg = v.trim() ? G.search(v, date, 8) : [];
    const exact = G.resolve(v, date);
    const free = ui.sugg.filter(s => !day.g.includes(s.id));
    ui.sel = -1;
    if (exact.length === 1 && free.includes(exact[0])) ui.sel = ui.sugg.indexOf(exact[0]);
    else if (free.length === 1 && ui.sugg.length === 1) ui.sel = 0;
    renderSugg();
  }
  function moveSel(d) {
    if (!ui.sugg.length) return;
    let i = ui.sel;
    for (let k = 0; k < ui.sugg.length; k++) {
      i = (i + d + ui.sugg.length) % ui.sugg.length;
      if (!day.g.includes(ui.sugg[i].id)) break;
    }
    ui.sel = i; renderSugg();
    const li = document.getElementById('o' + i); if (li) li.scrollIntoView({ block: 'nearest' });
  }
  function closeSugg() { ui.sugg = []; ui.sel = -1; renderSugg(); }

  // ---------------------------------------------------------------- guessing
  function submitText() {
    if (day.done) return;
    const q = $('#q').value;
    if (ui.sel >= 0 && ui.sugg[ui.sel]) return tryGuess(ui.sugg[ui.sel].id);
    if (!q.trim()) { $('#q').focus(); return; }
    const hits = G.resolve(q, date);
    if (!hits.length) {
      setAlert('Geçersiz istasyon adı', 'Listeden bir istasyon seç. Bakiyen düşmedi.');
      return;
    }
    if (hits.length === 1) return tryGuess(hits[0].id);
    chooser(hits);
  }
  function tryGuess(id) {
    if (day.g.includes(id)) {
      setAlert('Bu durağa zaten gittin', G.byId.get(id).name + ' denendi. Bakiyen düşmedi.');
      return;
    }
    closeOverlay();
    setAlert(null);
    $('#q').value = '';
    closeSugg();
    day.g.push(id);
    ui.newRow = day.g.length - 1;
    const won = id === answer.id;
    if (won || day.g.length >= G.TRIES) {
      day.done = true; day.won = won;
      save();
      renderBody(); renderAsk();
      moment(won ? 'varis' : 'bakiye', won ? 3400 : 3000);
      return;
    }
    save();
    if (day.g.length === 1) {
      ui.kalkis = true;
      setTimeout(() => { ui.kalkis = false; renderTop(); }, 2400);
    }
    renderAll();
    $('#q').focus();
  }
  function moment(kind, ms) {
    ui.moment = kind;
    $('#ask').hidden = true;
    renderTop();
    clearTimeout(ui.momentTimer);
    ui.momentTimer = setTimeout(endMoment, ms);
  }
  function endMoment() {
    clearTimeout(ui.momentTimer);
    ui.moment = null;
    ui.newRow = -1;
    renderAll();
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- "which one?" sheet
  function chooser(hits) {
    const name = hits[0].name;
    const ov = $('#overlay');
    ov.innerHTML = '<div class="scrim" data-close><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="wh">' +
      '<h2 class="cap" id="wh">Hangi ' + esc(name) + '?</h2><p class="ds">Bu adı taşıyan ' + hits.length + ' ayrı istasyon var. Tahminin hangisi?</p>' +
      hits.map(s => '<button class="opt" data-id="' + esc(s.id) + '"' + (day.g.includes(s.id) ? ' disabled' : '') + '><span class="chips">' + G.linesOn(s, date).slice(0, 2).map(chip).join('') + '</span>' +
        '<span><span class="nm">' + esc(s.name) + '</span><span class="sub">' + (day.g.includes(s.id) ? 'Denendi' : esc(describe(s))) + '</span></span></button>').join('') +
      '<button class="cancel cap" data-close>Vazgeç</button></div></div>';
    const first = ov.querySelector('.opt:not([disabled])'); if (first) first.focus();
  }
  function closeOverlay() { $('#overlay').innerHTML = ''; }

  // ---------------------------------------------------------------- result screen
  function flaps(name) {
    const t = up(name);
    if (t.length <= 11) {
      return '<h2 class="flaps" aria-label="' + esc(name) + '" style="grid-template-columns:repeat(' + Math.max(t.length, 8) + ',minmax(0,1fr))">' +
        [...t].map(ch => '<span class="fl' + (ch === ' ' ? ' sp' : '') + '" aria-hidden="true">' + esc(ch) + '</span>').join('') + '</h2>';
    }
    return '<h2 class="bigname">' + esc(name) + '</h2>';
  }
  function miniMap(st) {
    const W = 340, H = 124, R = 230;                 // R: half-width of the view in decametres (2.3 km)
    const s = W / (2 * R), cx = st.xy[0], cy = st.xy[1];
    const px = p => ((p[0] - cx) * s + W / 2).toFixed(1) + ' ' + ((p[1] - cy) * s + H / 2).toFixed(1);
    const near = pts => pts.some(p => Math.abs(p[0] - cx) < R * 1.6 && Math.abs(p[1] - cy) < R);
    let land = '';
    for (const poly of DATA.geo.land)   // one path per polygon: its later rings are lakes
      land += '<path d="' + poly.map(r => 'M' + r.map(px).join('L') + 'Z').join('') + '" fill="#17181C" fill-rule="evenodd"/>';
    const mine = G.linesOn(st, date);
    let grey = '', col = '';
    for (const l of DATA.geo.lines) {
      const segs = l.w.filter(near);
      if (!segs.length) continue;
      const d = segs.map(seg => 'M' + seg.map(px).join('L')).join('');
      if (mine.includes(l.id)) col += '<path d="' + d + '" fill="none" stroke="' + G.lines[l.id].color + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>';
      else grey += '<path d="' + d + '" fill="none" stroke="#2C2D32" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    const lx = W / 2 + 14, anchor = 'start';
    return '<svg class="map" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(st.name) + ' haritada">' +
      land + grey + col +
      '<circle cx="' + W / 2 + '" cy="' + H / 2 + '" r="8" fill="#111214" stroke="#F2A93B" stroke-width="3"/>' +
      '<text x="' + lx + '" y="' + (H / 2 - 8) + '" text-anchor="' + anchor + '" fill="#ECE7DA" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" paint-order="stroke" stroke="#0E0F11" stroke-width="4">' + esc(up(st.name)) + '</text></svg>';
  }
  function nextBoard() {
    const ms = E.msToMidnight();
    return '<div class="led" role="timer" aria-label="Sıradaki bulmaca ' + untilText(ms) + ' sonra">' +
      '<div class="nb"><div class="grid"><span class="lg">No.' + pad(E.dayIndex(date) + 2) + '</span><span class="lo t" data-until="0">' + untilText(ms) + '</span><span class="lg">' + G.TRIES + '-Biniş</span>' +
      '<span class="lg">No.' + pad(E.dayIndex(date) + 3) + '</span><span class="lo t" data-until="1">' + untilText(ms + 864e5) + '</span><span class="lg">' + G.TRIES + '-Biniş</span></div>' +
      '<span class="lw clk" data-clock>' + clock() + '</span></div>' + ticker('Durdurak iyi yolculuklar diler · Sonucunu paylaşmayı unutma ·', 'lr') + '</div>';
  }
  function renderResult() {
    const r = $('#result');
    const ls = G.linesOn(answer, date);
    const t = G.transfers(day.g.length);
    const journeyCap = day.won ? (t === 0 ? 'Yolculuğun · aktarmasız ulaştın' : 'Yolculuğun · ' + t + ' aktarmada ulaştın') : 'Yolculuğun · ' + G.TRIES + ' binişte ulaşamadın';
    const names = guessNames();
    const jr = day.won ? strip(names, 'son', t === 0 ? 'Aktarmasız' : t + ' aktarma', t === 0 ? 'lg' : 'lw', names.length === 1 ? 'r' : 'l', journeyCap + ': ' + names.join(', '))
      : strip(names, 'kac', '0-Biniş', 'lr', 'l', journeyCap + ': ' + names.join(', '));
    const head = day.won ? '<span class="cap cap13">Bugünün gizemli durağı</span>'
      : '<span class="cap cap13"><span style="color:var(--warn)">Yetersiz bakiye</span><span style="color:#6B6860"> · </span>Bugünün gizemli durağı</span>';
    r.innerHTML =
      '<section class="sec">' + head + flaps(answer.name) +
      '<div class="facts">' +
      '<div class="row"><span class="cap k">Hat</span><span class="chips">' + ls.map(chip).join('') + '</span></div>' +
      '<div class="row"><span class="cap k">İlçe</span><span class="v">' + esc(answer.district) + '</span></div>' +
      '<div class="row"><span class="cap k">Açılış</span><span class="v">' + answer.year + '</span></div>' +
      '<div class="row"><span class="cap k">Tür</span><span class="v">' + G.kindsOn(answer, date).map(k => esc(KIND[k])).join(', ') + '</span></div>' +
      (answer.pax != null ? '<div class="row"><span class="cap k">Günlük yolcu</span><span class="v">~' + E.fmtPax(answer.pax).replace('B', ' bin') + '</span></div>' : '') +
      '</div></section>' +
      '<section class="sec" style="gap:8px"><span class="cap cap13">' + esc(journeyCap) + '</span>' + jr + '</section>' +
      miniMap(answer) +
      '<div class="btns"><button class="btn pri cap" id="bShare">Sonucu paylaş</button><button class="btn cap" id="bStats2">İstatistikler</button></div>' +
      '<section class="sec" style="gap:8px"><span class="cap cap13">Sıradaki bulmaca</span>' + nextBoard() + '</section>' +
      '<button class="link toggle" id="bTable">' + (ui.showTable ? 'TAHMİN TABLOSUNU GİZLE' : 'TAHMİN TABLOSUNU GÖSTER') + '</button>' +
      (ui.showTable ? '<div class="sec">' + table() + '</div>' : '');
  }

  // ---------------------------------------------------------------- stats and help
  function computeStats() {
    const days = Object.keys(store.days).filter(d => store.days[d].done).sort();
    const won = days.filter(d => store.days[d].won);
    const dist = [0, 0, 0, 0, 0, 0];
    let tsum = 0;
    for (const d of won) { const t = store.days[d].g.length - 1; dist[t]++; tsum += t; }
    // streak: consecutive won days ending today (or yesterday, if today is not finished yet)
    let streak = 0, d = date;
    if (!(store.days[d] && store.days[d].done)) d = E.addDays(d, -1);
    while (store.days[d] && store.days[d].won) { streak++; d = E.addDays(d, -1); }
    let best = 0, run = 0, prev = null;
    for (const x of days) {
      run = store.days[x].won ? (prev && E.addDays(prev, 1) === x ? run + 1 : 1) : 0;
      prev = store.days[x].won ? x : null;
      best = Math.max(best, run);
    }
    return { played: days.length, won: won.length, pct: days.length ? Math.round(100 * won.length / days.length) : 0,
             streak, best, dist, fail: days.length - won.length, avg: won.length ? tsum / won.length : null };
  }
  function modal(title, inner, labelId) {
    const ov = $('#overlay');
    ov.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="' + labelId + '"><div class="frame"><div class="board">' +
      '<header class="top"><h2 class="cap" id="' + labelId + '">' + esc(title) + '</h2>' +
      '<button class="ib" data-close aria-label="Kapat"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>' +
      '<main>' + inner + '</main></div></div></div>';
    ov.querySelector('[data-close]').focus();
  }
  function openStats() {
    const s = computeStats();
    const today = day.done && day.won ? day.g.length - 1 : null;
    const max = Math.max(1, ...s.dist, s.fail);
    const labels = ['Aktarmasız', '1 aktarma', '2 aktarma', '3 aktarma', '4 aktarma', '5 aktarma'];
    const bar = (lbl, v, cls) => '<div class="hr' + cls + '"><span class="cap">' + lbl + '</span><div class="bar" style="width:' + Math.max(8, Math.round(100 * v / max)) + '%">' + v + '</div></div>';
    const tile = (n, l) => '<div class="tile"><span class="num">' + n + '</span><span class="cap">' + l + '</span></div>';
    modal('İstatistikler',
      '<div class="tiles">' + tile(s.played, 'Yolculuk') + tile('%' + s.pct, 'Ulaşma') + tile(s.streak, 'Kesintisiz sefer') +
      tile(s.avg == null ? '—' : s.avg.toFixed(1).replace('.', ','), 'Ortalama aktarma') + '</div>' +
      '<span class="ds" style="margin-top:-6px">En uzun kesintisiz sefer: <b style="color:var(--text)">' + s.best + ' gün</b></span>' +
      '<section class="sec" style="gap:6px"><span class="cap cap13" style="margin-bottom:4px">Kaç aktarmada ulaştın</span><div class="hist">' +
      labels.map((l, i) => bar(l, s.dist[i], i === today ? ' today' : '')).join('') + bar('Yetersiz bakiye', s.fail, ' fail') + '</div></section>' +
      '<section class="sec" style="gap:8px"><span class="cap cap13">Sıradaki bulmaca</span>' + nextBoard() + '</section>', 'mst');
  }
  function openHelp() {
    const ex = Object.assign({ id: 'ayrilik-cesmesi' }, { lines: { c: 'y', ids: ['M4', 'Marmaray'] }, kind: { c: 'y', kinds: ['metro', 'marmaray'], text: 'Metro', more: 1 },
      district: { c: 'g', text: 'Kadıköy' }, year: { c: 'g', text: '2013', dir: null }, pax: { c: 'r', text: '45B', dir: 'down' },
      dist: { c: 'n', text: '6,3', deg: 135, dir: 'GD' }, win: false });
    modal('Nasıl oynanır',
      '<div class="help">' +
      '<p>Her gün herkese aynı <b>gizemli durak</b> sorulur. Kartına <b>' + G.TRIES + ' binişlik abonman</b> yüklenir; her tahmin bir biniş düşer. Gizemli durağa <b>en az aktarmayla</b> ulaşmaya çalış: ilk tahminde bilirsen aktarmasız ulaşırsın.</p>' +
      '<h3 class="cap">Her tahmin altı şeyi karşılaştırır</h3><ul>' +
      '<li><b>Hat:</b> hepsi aynıysa yeşil, en az bir ortak hat varsa sarı.</li>' +
      '<li><b>Tür:</b> metro, tramvay, Marmaray, Metrobüs, füniküler, teleferik; kural hatlardakiyle aynı.</li>' +
      '<li><b>İlçe:</b> aynı ilçe yeşil, komşu ilçe sarı.</li>' +
      '<li><b>Yıl:</b> durağın açıldığı yıl. 3 yıl içindeyse sarı; ok gizemli durağın daha yeni mi eski mi olduğunu gösterir.</li>' +
      '<li><b>Yolcu:</b> 2025’te günde ortalama kaç kişinin girdiği (bütün hatlar toplamı). %25 içindeyse sarı; ok gizemli durakta daha çok mu az mı olduğunu gösterir. Metrobüs ve bu yıl açılan duraklar için veri yok; orada “—” yazar.</li>' +
      '<li><b>Mesafe:</b> kuş uçuşu km; ok gizemli durağın yönünü gösterir.</li></ul>' +
      '<h3 class="cap">Örnek</h3>' +
      '<div class="grow"><div class="rh"><span class="n">01</span><span>AYRILIK ÇEŞMESİ</span></div><div class="cells">' + cells(ex, false) + '</div></div>' +
      '<p>Gizemli durak M4 ya da Marmaray hatlarından birinde ama ikisinde birden değil; o da Kadıköy’de, o da 2013’te açılmış; daha az yolcusu var ve güneydoğuda, 6,3 km uzakta.</p>' +
      '<p>Aynı adı taşıyan farklı duraklarda (Kartal M4 ile Kartal Marmaray gibi) hangisini kastettiğin sorulur. Listede olmayan bir ad yazarsan bakiyen düşmez.</p>' +
      '<p>Klavyeyle oynarken listede ok tuşlarıyla ya da Tab ile gezin; Tab öneriyi kutuya yazar, Enter gönderir.</p>' +
      '<p>Yeni bulmaca her gece yarısı (İstanbul saati) gelir.</p>' +
      '<p class="src">Veri: istasyon ve hatlar © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap katkıcıları</a> (ODbL); yolcu sayıları İBB Açık Veri, 2025 (İBB Açık Veri Lisansı); ilçe sınırları OpenStreetMap; açılış yılları hat ve istasyon sayfalarından derlendi. Ağ verisi ' + esc(DATA.built) + ' tarihli.</p>' +
      '</div>', 'mhelp');
  }

  // ---------------------------------------------------------------- share
  function share() {
    const text = G.shareText(date, rows(), day.won, SITE);
    if (navigator.share && matchMedia('(pointer:coarse)').matches) {
      navigator.share({ text }).catch(() => {});
      return;
    }
    const done = () => toast('Sonuç panoya kopyalandı');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text));
    else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Sonuç panoya kopyalandı'); } catch (e) { toast('Kopyalanamadı'); }
    ta.remove();
  }
  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  // ---------------------------------------------------------------- render all
  function renderAll() {
    $('#no').textContent = no().toUpperCase() + ' · ' + date.split('-').reverse().join('.');
    const finished = day.done && !ui.moment;
    $('#game').hidden = finished;
    $('#result').hidden = !finished;
    if (finished) { renderResult(); return; }
    $('#ask').hidden = day.done;
    renderTop(); renderAlert(); renderAsk(); renderBody();
  }

  // ---------------------------------------------------------------- events
  $('#q').addEventListener('input', () => { if (ui.alert) setAlert(null); updateSugg(); });
  $('#q').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
    else if (e.key === 'Escape') closeSugg();
    else if (e.key === 'Tab' && !e.shiftKey && !e.isComposing) {
      // Like a search bar: Tab only selects. It writes the highlighted suggestion (or the first
      // one not yet tried) into the box and keeps it highlighted; Enter then sends it. Pressing Tab
      // again moves on to the next suggestion. With no usable suggestion, Tab moves focus as usual.
      const q = $('#q'), free = i => i >= 0 && !!ui.sugg[i] && !day.g.includes(ui.sugg[i].id);
      let i = free(ui.sel) ? ui.sel : ui.sugg.findIndex(s => !day.g.includes(s.id));
      if (i < 0) return;
      e.preventDefault();
      if (i === ui.sel && q.value === ui.sugg[i].name) { moveSel(1); i = ui.sel; }
      ui.sel = i; q.value = ui.sugg[i].name; renderSugg();
      q.setSelectionRange(q.value.length, q.value.length);
      const li = document.getElementById('o' + i); if (li) li.scrollIntoView({ block: 'nearest' });
    }
  });
  $('#q').addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== $('#q')) closeSugg(); }, 150));
  $('#q').addEventListener('focus', () => { if ($('#q').value.trim()) updateSugg(); });
  $('#ask').addEventListener('submit', e => { e.preventDefault(); submitText(); });
  $('#sugg').addEventListener('mousedown', e => e.preventDefault());
  $('#sugg').addEventListener('click', e => {
    const li = e.target.closest('li'); if (!li) return;
    const s = ui.sugg[+li.dataset.i];
    if (s && !day.g.includes(s.id)) tryGuess(s.id);
  });
  document.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-skip]')) { endMoment(); return; }
    const opt = t.closest('.opt'); if (opt && !opt.disabled) { tryGuess(opt.dataset.id); return; }
    if (t.matches('[data-close]') || (t.closest('[data-close]') && !t.closest('.sheet'))) { closeOverlay(); return; }
    if (t.closest('#bShare')) share();
    else if (t.closest('#bStats2')) openStats();
    else if (t.closest('#bTable')) { ui.showTable = !ui.showTable; renderResult(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#overlay').innerHTML) closeOverlay(); });
  $('#bHelp').addEventListener('click', openHelp);
  $('#bHelp2').addEventListener('click', openHelp);
  $('#bStats').addEventListener('click', openStats);

  // clocks, countdowns, and the new day at midnight
  setInterval(() => {
    if (E.todayIst() !== date) { location.reload(); return; }
    document.querySelectorAll('[data-clock]').forEach(n => { n.textContent = clock(); });
    const ms = E.msToMidnight();
    document.querySelectorAll('[data-until]').forEach(n => { n.textContent = untilText(ms + (+n.dataset.until) * 864e5); });
  }, 15000);

  renderAll();
  if (!Object.keys(store.days).some(d => store.days[d].g.length) && !day.g.length) {
    try { if (!localStorage.getItem('durdurak:seen')) { localStorage.setItem('durdurak:seen', '1'); openHelp(); } } catch (e) { /* no storage */ }
  }
})();
