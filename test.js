// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'residue', 'exercise', 'draw', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const codes = (mode, n) => [1, 2, 3].flatMap((l) => Array.from({ length: n }, (_, i) => `${mode}${l}-${String(i).padStart(4, '0')}`));
const texts = (k) => assert.ok(k in TEXT.nl, `no text ${k}`);

test('classes: every combination of ASTM E1588, and extra elements do not change the class', () => {
  const want = { 'Pb Ba Sb': 'A', 'Gd Ti Zn': 'A', 'Ga Cu Sn': 'A', 'Pb Ba Ca Si': 'B', 'Ba Ca Si': 'B', 'Sb Ba': 'B', 'Pb Sb': 'B', 'Ba Al': 'B', 'Pb Ba': 'B', 'Ti Zn': 'B', Sr: 'B', Pb: 'one', Sb: 'one', Ba: 'one', Fe: 'none', 'Ca Si': 'none', 'Cu Zn': 'none', Ti: 'none', Zn: 'none', 'Ba S': 'one' };
  for (const [k, g] of Object.entries(want)) {
    assert.equal(Residue.classify(k.split(' ')).group, g, k);
    assert.equal(Residue.classify([...k.split(' ').reverse(), 'Fe', 'Cl']).group, g, k);
  }
});

// Finds the elements from the counts alone: a peak at the strongest line, and at a second line where two elements share the first.
function readSpectrum(y) {
  const { STEP } = Residue, near = (keV, w = 0.03) => { const i = Math.floor(keV / STEP), k = Math.round(w / STEP); const s = y.slice(i - k, i + k + 1); return s.reduce((a, b) => a + b, 0) / s.length; };
  const up = (keV, gap = 0.4) => { const base = Math.min(near(keV - gap), near(keV + gap)), v = near(keV); return (v - base) / Math.sqrt(base + 9); };
  return { Pb: up(10.551) > 6, Ba: up(4.828, 0.95) > 6 && near(4.828) - near(5.8) > 0.35 * (near(4.49) - near(5.8)), Gd: up(6.053, 0.35) > 6 && up(6.708, 0.6) > 6, Fe: up(6.405, 0.5) > 6 && up(6.053, 0.1) < 6 && up(6.708, 0.15) < 6, Sr: up(14.165, 0.6) > 6 };
}
test('spectrum: the elements can be read back from the counts', () => {
  for (const code of codes('P', 150)) {
    const ex = Exercise.build(code), y = Residue.spectrum(ex.els, ex.seed, ex.full), found = readSpectrum(y);
    assert.equal(y.length, Residue.CHANNELS);
    for (const e of ['Pb', 'Ba', 'Gd', 'Sr']) assert.equal(found[e], ex.elements.includes(e), `${code}: ${e} in ${ex.elements}`);
    // Every element stands well above the noise at its strongest line.
    const other = { ...ex.els };
    for (const e of ex.elements) {
      delete other[e];
      const i = Math.floor(Residue.LINES[e][0][0] / Residue.STEP), top = Math.max(...Object.values(ex.els)), rise = (ex.els[e] / top) * ex.full;
      assert.ok(rise > 5 * Math.sqrt(y[i] - rise + 30), `${code}: ${e} is lost in the noise`);
      other[e] = ex.els[e];
    }
  }
});

test('particle: no pair of elements that hides the other, and one reason for caution at most', () => {
  const seen = {};
  for (const code of codes('P', 800)) {
    const ex = Exercise.build(code), has = (e) => ex.elements.includes(e);
    for (const [a, b] of [['Sb', 'Ca'], ['Sb', 'Sn'], ['Ba', 'Ti'], ['Pb', 'S'], ['Sr', 'Si'], ['K', 'Sb']]) assert.ok(!(has(a) && has(b)), `${code}: ${ex.elements}`);
    assert.ok(ex.size >= 0.5 && ex.size <= 10);
    if (ex.group === 'none') continue;
    const reasons = [ex.shape === 'crystal', has('Zr'), ex.els.Fe > 0.3, has('S') && has('Ba') && !has('Pb')].filter(Boolean).length;
    assert.ok(reasons <= 1, code);
    assert.equal(ex.caution === 'no', reasons === 0, code);
    if (ex.level === 1) assert.equal(reasons, 0, code);
    texts(`whyCaution_${ex.caution}`); texts(`c_${ex.caution}`); texts(`whyGroup_${ex.group}`);
    seen[ex.group] = (seen[ex.group] ?? 0) + 1; seen[ex.caution] = (seen[ex.caution] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(seen).sort(), ['A', 'B', 'Fe', 'S', 'Zr', 'crystal', 'no', 'one']);
});

test('particle: heavy elements are brighter than light ones and stand out from the tape', () => {
  const middle = (els) => { const { out } = Draw.image({ els, shape: 'round', size: 2, seed: 'x' }, 60); return out.filter((_, i) => Math.hypot((i % 60) - 30, Math.floor(i / 60) - 30) < 12).reduce((a, b) => a + b, 0); };
  assert.ok(middle({ Pb: 1 }) > middle({ Fe: 1 }) && middle({ Fe: 1 }) > middle({ Si: 1 }));
});

test('sample: numbers, answers and source agree with the rows', () => {
  const seen = {};
  for (const code of codes('S', 300)) {
    const ex = Exercise.build(code), has = (...e) => ex.rows.some((r) => e.every((x) => x in r.els)), n = (g) => ex.rows.filter((r) => Residue.classify(Object.keys(r.els)).group === g).reduce((s, r) => s + r.n, 0);
    assert.equal(ex.A, n('A')); assert.equal(ex.B, n('B'));
    assert.equal(ex.dots.length, ex.rows.reduce((s, r) => s + r.n, 0));
    for (const [list, right] of [[ex.optionsA, ex.A], [ex.optionsB, ex.B]]) assert.ok(list.length === 4 && new Set(list).size === 4 && list.includes(right), code);
    const lead = has('Pb', 'Ba', 'Sb'), marked = has('Gd', 'Ti', 'Zn');
    const read = lead && marked ? 'both' : lead ? 'primer' : marked ? 'marked' : has('Mg', 'Cl', 'K') ? 'firework' : has('Sb', 'Ba', 'Fe') ? 'brake' : 'none';
    assert.equal(ex.source, read, code);
    texts(`s_${read}`); texts(`whySource_${read}`);
    seen[read] = 1;
  }
  assert.equal(Object.keys(seen).length, 6);
});

test('case: every statement is judged again from the table and the timeline', () => {
  const seen = {};
  for (const code of codes('C', 700)) {
    const ex = Exercise.build(code), stub = (id) => ex.stubs.find((s) => s.id === id), when = (id) => ex.events.find((e) => e.id === id)?.at;
    const hands = [stub('right'), stub('left')], pb = hands.some((s) => s.PB), gd = hands.some((s) => s.GD), found = pb || gd;
    const same = (s) => !!s && ((pb && s.PB > 0) || (gd && s.GD > 0));
    const truth = { found, shooter: false, innocent: false, onlyB: false, blank: stub('blank').PB + stub('blank').GD === 0, time: when('taken') - when('shot') <= 360, match: pb && !gd,
      officer: same(stub('officer')) && when('arrest') < when('taken'), car: same(stub('car')) && !(when('bagged') < when('drive')), club: when('club') !== undefined };
    assert.equal(ex.statements.length, ex.level + 3, code);
    assert.equal(new Set(ex.statements.map((s) => s.id)).size, ex.statements.length, code);
    assert.ok(ex.statements.some((s) => s.ok) && ex.statements.some((s) => !s.ok), code);
    for (const s of ex.statements) {
      assert.equal(s.ok, truth[s.id], `${code}: ${s.id}`);
      if (['match', 'officer', 'car', 'shooter'].includes(s.id)) assert.ok(found, `${code}: ${s.id} without particles`);
      if (['innocent', 'onlyB'].includes(s.id)) assert.ok(!found && hands.some((h) => h.B), `${code}: ${s.id}`);
      texts(`q_${s.id}`); texts(`why_${s.id}_${s.v}`);
      seen[`${s.id} ${s.v}`] = 1;
    }
    for (let i = 1; i < ex.events.length; i++) assert.ok(ex.events[i].at > ex.events[i - 1].at, `${code}: order of events`);
    ex.events.forEach((e) => texts(`e_${e.id}`)); ex.stubs.forEach((s) => texts(`stub_${s.id}`));
  }
  assert.equal(Object.keys(seen).length, 18, Object.keys(seen).join());
});

test('codes: the same code gives the same exercise, a wrong code is refused', () => {
  for (const code of ['P3-0012', 'S3-0100', 'C3-0100']) assert.deepEqual(Exercise.build(code), Exercise.build(code));
  assert.equal(Exercise.parse(' s2 4821 ').code, 'S2-4821');
  for (const bad of ['', 'S4-0001', 'Q1-0001', 'S1-001', 'S1-00010']) assert.equal(Exercise.parse(bad), null);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html') + ['files', 'hint'].map((id) => ` id="${id}"`).join(''); // this tool opens no files, so it leaves those two out
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
