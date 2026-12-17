/* Durdurak: game logic (no DOM). Used by the page and by test.js under Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DurdurakEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Changing SEED or EPOCH changes every past and future answer.
  const SEED = 'durdurak-ist';
  const EPOCH = '2026-12-17';          // No.001
  const TRIES = 6;
  const YEAR_NEAR = 3;                 // ±3 years -> yellow
  const PAX_NEAR = 0.25;               // ±25 % -> yellow
  const KIND_NAME = { metro: 'Metro', tramvay: 'Tramvay', 'füniküler': 'Füniküler', teleferik: 'Teleferik', marmaray: 'Marmaray', 'metrobüs': 'Metrobüs' };
  const DIRS = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];

  // ---------------------------------------------------------------- text
  function norm(s) {
    return String(s).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '');
  }
  function words(s) {
    return String(s).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/).filter(Boolean);
  }

  // ---------------------------------------------------------------- dates (İstanbul, UTC+3 all year)
  function todayIst(now) {
    const t = (now === undefined ? Date.now() : now) + 3 * 3600e3;
    return new Date(t).toISOString().slice(0, 10);
  }
  function dayIndex(date) {
    return Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(EPOCH + 'T00:00:00Z')) / 864e5);
  }
  function addDays(date, n) {
    return new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  }
  function msToMidnight(now) {
    const t = (now === undefined ? Date.now() : now) + 3 * 3600e3;
    return 864e5 - (t % 864e5);
  }

  // ---------------------------------------------------------------- random
  function hash32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return h >>> 0;
  }

  // ---------------------------------------------------------------- geometry
  function distKm(a, b) {
    const R = 6371, r = Math.PI / 180;
    const dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function bearing(a, b) {   // degrees clockwise from north, a -> b
    const r = Math.PI / 180;
    const y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
    const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
    return (Math.atan2(y, x) / r + 360) % 360;
  }

  // ---------------------------------------------------------------- formatting
  function fmtKm(km) {
    if (km < 0.05) return '0';
    return (km < 10 ? km.toFixed(1) : String(Math.round(km))).replace('.', ',');
  }
  function fmtPax(n) {
    if (n == null) return '—';
    if (n < 1000) return '<1B';
    if (n < 10000) return (Math.round(n / 100) / 10).toFixed(1).replace('.', ',').replace(',0', '') + 'B';
    return Math.round(n / 1000) + 'B';
  }

  function create(data) {
    const lines = data.lines;
    const all = data.stations;
    const byId = new Map(all.map(s => [s.id, s]));
    const adj = data.adjacency;

    function opensOn(st, date) { return !st.from || st.from <= date; }
    function linesOn(st, date) { return st.lines.filter(l => !l.from || l.from <= date).map(l => l.id); }
    function kindsOn(st, date) {
      const out = [];
      for (const id of linesOn(st, date)) { const k = lines[id].kind; if (!out.includes(k)) out.push(k); }
      return out;
    }
    function open(date) { return all.filter(s => opensOn(s, date)); }

    // The answer for a day: walk from EPOCH, each day picking a not-yet-used open station; when every open
    // station has been used, start a new round. Depends only on the data for past days, so past answers stay put.
    const cache = new Map();
    function answerFor(date) {
      if (cache.has(date)) return byId.get(cache.get(date));
      const n = dayIndex(date);
      let used = new Set(), ans = null;
      for (let i = 0; i <= Math.max(0, n); i++) {
        const d = addDays(EPOCH, i);
        let cand = open(d).filter(s => !used.has(s.id)).map(s => s.id).sort();
        if (!cand.length) { used = new Set(); cand = open(d).map(s => s.id).sort(); }
        ans = cand[hash32(SEED + '|' + d) % cand.length];
        used.add(ans);
        if (!cache.has(d)) cache.set(d, ans);
      }
      return byId.get(cache.get(date) || ans);
    }

    // ------------------------------------------------------------ search and resolve
    const index = all.map(s => ({ s, keys: [s.name].concat(s.alt || []).map(norm), w: [s.name].concat(s.alt || []).map(words) }));
    function search(q, date, limit) {
      const k = norm(q);
      if (!k) return [];
      const qw = words(q);
      const res = [];
      for (const it of index) {
        if (!opensOn(it.s, date)) continue;
        let score = -1;
        it.keys.forEach((key, j) => {
          let sc = -1;
          if (key === k) sc = 100;
          else if (key.startsWith(k)) sc = 80;
          else if (it.w[j].some(w => w.startsWith(qw[0] || k)) && qw.every(x => it.w[j].some(w => w.startsWith(x)))) sc = 60;
          else if (key.includes(k)) sc = 40;
          if (j > 0 && sc > 0) sc -= 5;      // spelling variants rank under the main name
          score = Math.max(score, sc);
        });
        if (score > 0) res.push({ s: it.s, score });
      }
      res.sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name, 'tr') || a.s.id.localeCompare(b.s.id));
      return res.slice(0, limit || 8).map(r => r.s);
    }
    // Exact name (or spelling variant): every station it could mean.
    function resolve(q, date) {
      const k = norm(q);
      if (!k) return [];
      return index.filter(it => opensOn(it.s, date) && it.keys.includes(k)).map(it => it.s)
        .sort((a, b) => a.id.localeCompare(b.id));
    }

    // ------------------------------------------------------------ comparing a guess with the answer
    function setCmp(g, a) {
      const same = g.length === a.length && g.every(x => a.includes(x));
      if (same) return 'g';
      return g.some(x => a.includes(x)) ? 'y' : 'r';
    }
    function ordered(g, a) { return g.filter(x => a.includes(x)).concat(g.filter(x => !a.includes(x))); }

    function compare(guessId, answerId, date) {
      const g = byId.get(guessId), a = byId.get(answerId);
      const gl = linesOn(g, date), al = linesOn(a, date);
      const gk = kindsOn(g, date), ak = kindsOn(a, date);
      const lineCells = ordered(gl, al);
      const kindCells = ordered(gk, ak);
      const out = {
        win: g.id === a.id,
        lines: { c: setCmp(gl, al), ids: lineCells },
        kind: { c: setCmp(gk, ak), kinds: kindCells, text: KIND_NAME[kindCells[0]], more: kindCells.length - 1 },
        district: { c: g.district === a.district ? 'g' : (adj[g.district] || []).includes(a.district) ? 'y' : 'r', text: g.district },
        year: { c: g.year === a.year ? 'g' : Math.abs(g.year - a.year) <= YEAR_NEAR ? 'y' : 'r', text: String(g.year),
                dir: a.year > g.year ? 'up' : a.year < g.year ? 'down' : null },
        pax: null,
        dist: null,
      };
      if (g.pax == null || a.pax == null) out.pax = { c: 'n', text: fmtPax(g.pax), dir: null };
      else {
        const gt = fmtPax(g.pax), at = fmtPax(a.pax);
        const near = Math.abs(g.pax - a.pax) <= PAX_NEAR * a.pax;
        out.pax = { c: gt === at ? 'g' : near ? 'y' : 'r', text: gt, dir: gt === at ? null : a.pax > g.pax ? 'up' : 'down' };
      }
      const km = distKm(g, a);
      if (out.win || km < 0.05) out.dist = { c: out.win ? 'g' : 'n', text: '0', deg: null, dir: null, km: 0 };
      else {
        const b = bearing(g, a), oct = Math.round(b / 45) % 8;
        out.dist = { c: 'n', text: fmtKm(km), deg: oct * 45, dir: DIRS[oct], km };
      }
      return out;
    }

    // ------------------------------------------------------------ result and share
    function transfers(guessCount) { return guessCount - 1; }   // the first ride is not a transfer
    function resultLine(won, guessCount) {
      if (!won) return 'Yetersiz bakiye';
      const t = transfers(guessCount);
      return t === 0 ? 'Aktarmasız ulaştın' : t + ' aktarmada ulaştın';
    }
    const SQ = { g: '🟩', y: '🟨', r: '🟥', n: '⬛' };
    const ARROW = { K: '⬆️', KD: '↗️', D: '➡️', GD: '↘️', G: '⬇️', GB: '↙️', B: '⬅️', KB: '↖️' };
    function shareText(date, rows, won, url) {
      const no = String(dayIndex(date) + 1).padStart(3, '0');
      const t = won ? transfers(rows.length) : null;
      const head = 'Durdurak No.' + no + ' · ' + (won ? (t === 0 ? 'Aktarmasız ulaştım' : t + ' aktarmada ulaştım') : 'Yetersiz bakiye');
      const body = rows.map(r => [r.lines, r.kind, r.district, r.year, r.pax].map(x => SQ[x.c]).join('') +
        (r.win ? '📍' : r.dist.dir ? ARROW[r.dist.dir] : '📍')).join('\n');
      return head + '\n' + body + (url ? '\n' + url : '');
    }

    return {
      TRIES, lines, stations: all, byId, adjacency: adj, linesOn, kindsOn, open, answerFor, search, resolve, compare,
      resultLine, transfers, shareText,
    };
  }

  return { create, norm, words, todayIst, dayIndex, addDays, msToMidnight, distKm, bearing, fmtKm, fmtPax, hash32,
           SEED, EPOCH, TRIES, KIND_NAME };
});
