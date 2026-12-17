/* node test.js : checks the data and the game rules. */
'use strict';
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/data.js', 'utf8'), ctx);
const DATA = JSON.parse(JSON.stringify(ctx.window.DURDURAK_DATA));   // into this realm, for deepStrictEqual
const E = require('./engine.js');
const G = E.create(DATA);
let n = 0;
const t = (name, fn) => { fn(); n++; };

t('data: every station is complete', () => {
  const ids = new Set();
  for (const s of DATA.stations) {
    assert(!ids.has(s.id), 'duplicate id ' + s.id); ids.add(s.id);
    assert(s.name && s.lines.length, s.id);
    assert(Number.isInteger(s.year) && s.year >= 1870 && s.year <= 2026, s.id + ' year ' + s.year);
    assert(s.district && DATA.adjacency[s.district], s.id + ' district ' + s.district);
    assert(s.lat > 40.7 && s.lat < 41.4 && s.lng > 28.4 && s.lng < 29.6, s.id + ' position');
    for (const l of s.lines) assert(DATA.lines[l.id], s.id + ' line ' + l.id);
  }
  assert(DATA.stations.length > 290);
});

t('data: closed T3 and ferries are out, M12 opens on 19 Dec 2026', () => {
  assert(!DATA.lines.T3 && !Object.values(DATA.lines).some(l => l.kind === 'ferry'));
  const ys = G.byId.get('yenisahra');
  assert.deepStrictEqual(G.linesOn(ys, '2026-12-18'), ['M4']);
  assert.deepStrictEqual(G.linesOn(ys, '2026-12-19'), ['M4', 'M12']);
  assert(!G.open('2026-12-18').some(s => s.id === 'ataşehir' || s.id === 'atasehir'));
  assert(G.open('2026-12-19').some(s => s.id === 'atasehir'));
});

t('data: opening year is the earliest stop at the station', () => {
  const y = id => G.byId.get(id).year;
  assert.strictEqual(y('kozyatagi'), 2012);
  assert.strictEqual(y('yenikapi'), 2013);       // Marmaray 2013 before M1/M2 2014
  assert.strictEqual(y('kurtkoy'), 2022);
  assert.strictEqual(y('karakoy'), 1875);        // F2 Tünel
  assert.strictEqual(y('sultanciftligi'), 2007); // T4 stop added by hand
});

t('text: normalising ignores case, accents and punctuation', () => {
  assert.strictEqual(E.norm('Ayrılık Çeşmesi'), E.norm('ayrilik cesmesi'));
  assert.strictEqual(E.norm('İTÜ-Ayazağa'), 'ituayazaga');
  assert.strictEqual(E.norm('Kâzım Karabekir'), E.norm('kazim karabekir'));
});

t('search and resolve', () => {
  assert.strictEqual(G.search('kozy', '2026-12-17')[0].id, 'kozyatagi');
  assert.strictEqual(G.search('ayrılık', '2026-12-17')[0].id, 'ayrilik-cesmesi');
  assert.deepStrictEqual(G.resolve('KARTAL', '2026-12-17').map(s => s.id), ['kartal-m4', 'kartal-marmaray']);
  assert.strictEqual(G.resolve('Yeni Mahalle', '2026-12-17').length, 4);   // T4 Yeni Mahalle + three Yenimahalle
  assert.strictEqual(G.resolve('Şirinevler', '2026-12-17')[0].id, 'atakoy-sirinevler');   // spelling variant
  assert.strictEqual(G.resolve('xyz', '2026-12-17').length, 0);
});

t('compare: the answer itself is all green', () => {
  const r = G.compare('kozyatagi', 'kozyatagi', '2026-12-17');
  assert(r.win);
  for (const k of ['lines', 'kind', 'district', 'year']) assert.strictEqual(r[k].c, 'g', k);
  assert.strictEqual(r.dist.c, 'g'); assert.strictEqual(r.dist.text, '0');
});

t('compare: columns follow the rules', () => {
  const r = G.compare('ayrilik-cesmesi', 'kozyatagi', '2026-12-17');
  assert.strictEqual(r.lines.c, 'y');                 // M4 in common
  assert.deepStrictEqual(r.lines.ids.slice(0, 1), ['M4']);   // the shared line is shown first
  assert.strictEqual(r.kind.c, 'y');                  // metro in common, Marmaray extra
  assert.strictEqual(r.year.c, 'y'); assert.strictEqual(r.year.dir, 'down');   // 2013 vs 2012
  assert.strictEqual(r.dist.dir, 'GD');
  const far = G.compare('haciosman', 'kozyatagi', '2026-12-17');
  assert.strictEqual(far.lines.c, 'r'); assert.strictEqual(far.district.c, 'r');
  // adjacency is symmetric and drives yellow
  for (const [a, bs] of Object.entries(DATA.adjacency)) for (const b of bs) assert(DATA.adjacency[b].includes(a), a + '-' + b);
  const ky = G.byId.get('kozyatagi').district;
  const nb = DATA.stations.find(s => DATA.adjacency[ky].includes(s.district));
  assert.strictEqual(G.compare(nb.id, 'kozyatagi', '2026-12-17').district.c, 'y');
});

t('compare: passengers', () => {
  const fake = JSON.parse(JSON.stringify(DATA));
  fake.stations.find(s => s.id === 'kadikoy').pax = 60000;
  fake.stations.find(s => s.id === 'kozyatagi').pax = 50000;
  fake.stations.find(s => s.id === 'uskudar').pax = 90000;
  const F = E.create(fake);
  let r = F.compare('kadikoy', 'kozyatagi', '2026-12-17');
  assert.strictEqual(r.pax.c, 'y'); assert.strictEqual(r.pax.dir, 'down'); assert.strictEqual(r.pax.text, '60B');
  r = F.compare('uskudar', 'kozyatagi', '2026-12-17');
  assert.strictEqual(r.pax.c, 'r');
  r = F.compare('zincirlikuyu', 'kozyatagi', '2026-12-17');   // Metrobüs: not in İBB's rail data
  assert.strictEqual(r.pax.c, 'n'); assert.strictEqual(r.pax.text, '—');
  assert.strictEqual(E.fmtPax(4250), '4,3B'); assert.strictEqual(E.fmtPax(4000), '4B'); assert.strictEqual(E.fmtPax(512), '<1B');
});

t('data: passengers from İBB 2025', () => {
  const p = id => G.byId.get(id).pax;
  assert(p('yenikapi') > 150000, 'Yenikapı sums M1, M2, Marmaray and T6');
  assert(p('uskudar') > p('kadikoy'));
  assert.strictEqual(p('zincirlikuyu'), null);   // Metrobüs only
  assert.strictEqual(p('atasehir'), null);       // M12 opens Dec 2026
  assert(DATA.stations.filter(s => s.pax != null).length > 240);
});

t('geometry: distance and direction', () => {
  const k = G.byId.get('kadikoy'), u = G.byId.get('uskudar');
  const km = E.distKm(k, u);
  assert(km > 3 && km < 6, 'Kadıköy–Üsküdar ' + km);
  const b = E.bearing(k, u);
  assert(b > 330 || b < 30, 'Üsküdar is north of Kadıköy: ' + b);
  assert.strictEqual(E.fmtKm(6.36), '6,4'); assert.strictEqual(E.fmtKm(12.4), '12');
});

t('daily answer: stable, no repeats within a round, only open stations', () => {
  const a = E.EPOCH;
  assert.strictEqual(G.answerFor(a).id, 'veysel-karani');        // No.001; changing this breaks every past day
  assert.strictEqual(G.answerFor(E.addDays(a, 3)).id, 'bostanci-m4');
  const seen = new Set();
  for (let i = 0; i < 250; i++) {
    const d = E.addDays(a, i), s = G.answerFor(d);
    assert(!seen.has(s.id), 'repeat on ' + d); seen.add(s.id);
    assert(!s.from || s.from <= d, s.id + ' not open on ' + d);
  }
  const fresh = E.create(DATA);   // recomputing from scratch gives the same days
  for (let i = 0; i < 40; i += 7) assert.strictEqual(fresh.answerFor(E.addDays(a, i)).id, G.answerFor(E.addDays(a, i)).id);
});

t('dates: İstanbul midnight', () => {
  assert.strictEqual(E.todayIst(Date.parse('2026-12-17T20:59:00Z')), '2026-12-17');
  assert.strictEqual(E.todayIst(Date.parse('2026-12-17T21:00:00Z')), '2026-12-18');
  assert.strictEqual(E.dayIndex('2026-12-17'), 0);
  assert.strictEqual(E.msToMidnight(Date.parse('2026-12-17T20:00:00Z')), 3600e3);
});

t('result and share text', () => {
  assert.strictEqual(G.resultLine(true, 1), 'Aktarmasız ulaştın');
  assert.strictEqual(G.resultLine(true, 4), '3 aktarmada ulaştın');
  assert.strictEqual(G.resultLine(false, 6), 'Yetersiz bakiye');
  const ans = G.answerFor(E.EPOCH).id;
  const rows = ['kozyatagi', ans].map(id => Object.assign({ id }, G.compare(id, ans, E.EPOCH)));
  const txt = G.shareText(E.EPOCH, rows, true, 'https://example.org/');
  const lines = txt.split('\n');
  assert.strictEqual(lines[0], 'Durdurak No.001 · 1 aktarmada ulaştım');
  assert.strictEqual(lines.length, 4);
  assert(lines[2].startsWith('🟩🟩🟩🟩') && lines[2].endsWith('📍'));
  assert(!txt.includes('Kozyatağı'), 'no station names in the share text');
});

console.log('Tüm testler geçti (' + n + ').');
