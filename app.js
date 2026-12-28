'use strict';
// The screen. kit.js supplies $, el, t, num, recall, remember and start.
let mode = recall('mode', 'P'), level = recall('level', 1), ex = null, answer = {}, message = null, zoom = 1, row = 0;

function open(code) {
  ({ mode, level } = Exercise.parse(code));
  remember('mode', mode); remember('level', level);
  ex = Exercise.build(code);
  answer = { chosen: [], judged: [] };
  message = null; zoom = 1; row = 0;
  render();
}
const fresh = () => open(Exercise.newCode(mode, level));
function record(what, right) {
  const all = recall('results', {}), r = (all[what] ??= [0, 0]);
  r[0]++; if (right) r[1]++;
  remember('results', all);
}

// ---------- the questions ----------
const cell = (...kids) => el('div', { className: 'cell' }, ...kids.flat().filter(Boolean));
const say = (text, className = '') => el('p', { className }, text);
const button = (text, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, text);
const names = (list) => list.join(', ');
// One question with its answer buttons and, afterwards, the explanation.
function question(key, title, list, right, what, why, hint) {
  const given = answer[key], done = given !== undefined;
  return cell(el('h2', {}, title), hint && say(hint, 'dim'),
    el('div', { className: 'answers', role: 'group', ariaLabel: title }, ...list.map(([k, text]) => button(text, () => { answer[key] = k; record(what, k === right); render(); }, { disabled: done, className: !done ? '' : k === right ? 'right' : k === given ? 'wrong' : '' }))),
    done && [say(given === right ? t('right') : t('wrongWas', { a: list.find(([k]) => k === right)[1] }), given === right ? 'good' : 'bad'), ...why.filter(Boolean).map((x) => say(x))]);
}

function formElements() {
  const { chosen, elements: done } = answer, right = ex.elements;
  const grid = el('div', { className: 'elements', role: 'group', ariaLabel: t('askElements') }, ...Residue.ALL.map((e) => {
    const on = chosen.includes(e), b = button(e, () => { answer.chosen = on ? chosen.filter((x) => x !== e) : [...chosen, e]; render(); }, { disabled: !!done, className: !done ? '' : right.includes(e) ? 'right' : on ? 'wrong' : '' });
    if (!done) b.setAttribute('aria-pressed', on);
    return b;
  }));
  if (!done) return cell(el('h2', {}, t('askElements')), say(t('elementsHow'), 'dim'), grid, button(t('check'), () => { answer.elements = true; record('elements', chosen.length === right.length && right.every((e) => chosen.includes(e))); render(); }, { className: 'act', disabled: !chosen.length }));
  const missed = right.filter((e) => !chosen.includes(e)), extra = chosen.filter((e) => !right.includes(e));
  const twin = [['Sb', 'Ca'], ['Sb', 'Sn'], ['Ba', 'Ti'], ['Pb', 'S'], ['Sr', 'Si']].find((p) => p.some((e) => right.includes(e)) && p.some((e) => extra.includes(e)));
  return cell(el('h2', {}, t('askElements')), grid, missed.length || extra.length ? say([missed.length && t('missed', { list: names(missed) }), extra.length && t('extra', { list: names(extra) })].filter(Boolean).join(' '), 'bad') : say(t('right'), 'good'), twin && say(t(`twin_${twin.join('')}`)));
}
function formP() {
  const out = level > 1 ? [formElements()] : [];
  if (level > 1 && !answer.elements) return out;
  const key = names(ex.key);
  out.push(question('group', t('askGroup'), ['A', 'B', 'one', 'none'].map((k) => [k, t(`g_${k}`)]), ex.group, 'group', [t(`whyGroup_${ex.group}`, { key }), ex.key[0] === 'Ga' && t('whyGallium'), ex.key[0] === 'Gd' && t('whyMarked'), ['Ti', 'Sr'].includes(ex.key[0]) && t('whyLeadFree')]));
  if (level > 1 && answer.group && ex.group !== 'none') out.push(question('caution', t('askCaution'), ['no', 'crystal', 'Fe', 'S', 'Zr'].map((k) => [k, t(`c_${k}`)]), ex.caution, 'caution', [t(`whyCaution_${ex.caution}`), ex.caution === 'no' && ex.els.Fe && t('whyLittleIron')]));
  return out;
}
function formS() {
  const list = (g) => ex.rows.filter((r) => r.group === g).map((r) => t('sum', { n: r.n, e: names(Object.keys(r.els)) })).join('; ');
  const count = (g) => (list(g) ? t('counted', { list: list(g) }) : t('countedNone'));
  const out = [question('A', t('askA'), ex.optionsA.map((n) => [n, num(n)]), ex.A, 'countA', [count('A')])];
  if (answer.A !== undefined) out.push(question('B', t('askB'), ex.optionsB.map((n) => [n, num(n)]), ex.B, 'countB', [count('B')], t('hintB')));
  if (answer.B !== undefined) out.push(question('source', t('askSource'), Exercise.SOURCES.map((k) => [k, t(`s_${k}`)]), ex.source, 'source', [t(`whySource_${ex.source}`)]));
  return out;
}
function formC() {
  const { judged, done } = answer;
  const rows = ex.statements.map((s, i) => {
    const text = t(`q_${s.id}`), b = [[true, t('follows')], [false, t('not')]].map(([k, name]) => {
      const x = button(name, () => { judged[i] = k; render(); }, { disabled: !!done, className: !done ? '' : k === s.ok ? 'right' : k === judged[i] ? 'wrong' : '' });
      if (!done) x.setAttribute('aria-pressed', judged[i] === k);
      return x;
    });
    return el('div', { className: 'statement' }, el('p', {}, text), el('div', { className: 'answers', role: 'group', ariaLabel: text }, ...b), ...(done ? [say(t(`why_${s.id}_${s.v}`, { h: num(ex.hours, 1) }), 'why')] : []));
  });
  const n = ex.statements.filter((s, i) => s.ok === judged[i]).length, all = ex.statements.length;
  return [cell(el('h2', {}, t('askCase')), done ? say(t('score', { n: num(n), total: num(all) }), n === all ? 'good' : 'bad') : say(t('caseHow'), 'dim'), ...rows,
    !done && button(t('check'), () => { answer.done = true; ex.statements.forEach((s, i) => record(s.id === 'shooter' || s.id === 'innocent' ? 'beyond' : ['officer', 'car', 'club', 'match'].includes(s.id) ? 'route' : 'reading', s.ok === judged[i])); render(); }, { className: 'act', disabled: ex.statements.some((_, i) => judged[i] === undefined) }))];
}

// ---------- the instrument ----------
const shown = () => (mode === 'S' ? ex.rows[row] : ex);
const micron = (n) => `${num(n, 1)} µm`;
function drawXray() {
  const labels = mode === 'S' || level === 1 || !!answer.elements;
  $('xray').innerHTML = `${Draw.xray(shown(), { full: ex.full, zoom, chosen: mode === 'P' && !answer.elements ? answer.chosen : [], labels, big: innerWidth < 700 ? 1.8 : 1 })}<path class="cursor" d=""/>`;
  $('xray').ariaLabel = labels ? t('xrayKnown', { list: names(Object.keys(shown().els)) }) : t('xrayLabel');
  $('zoom').replaceChildren(...[1, 4, 16].map((z) => { const b = button(`×${z}`, () => { zoom = z; drawXray(); $('zoom').children[[1, 4, 16].indexOf(z)].focus({ preventScroll: true }); }, { ariaLabel: t('zoomLabel', { z }) }); b.setAttribute('aria-pressed', z === zoom); return b; }));
}
let at = null; // the energy under the cursor
function point(keV) {
  at = keV;
  $('read').textContent = keV === null ? '' : `${num(keV)} keV`;
  $('xray').querySelector('.cursor')?.setAttribute('d', keV === null ? '' : `M${6 + (keV / 17) * 708} 14V236`);
}
$('xray').onpointermove = $('xray').onpointerdown = (e) => point(Draw.energy(new DOMPoint(e.clientX, e.clientY).matrixTransform($('xray').getScreenCTM().inverse()).x));
$('xray').onpointerleave = $('xray').onblur = () => point(null);
$('xray').onkeydown = (e) => {
  const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!d) return;
  e.preventDefault();
  point(Math.max(0, Math.min(17, (at ?? 5) + d * (e.shiftKey ? 0.5 : 0.05))));
};
function renderMonitor() {
  const p = shown(), sample = mode === 'S';
  $('stubBox').hidden = !sample;
  $('monitor').classList.toggle('sample', sample);
  $('imageName').textContent = t(sample ? 'imageOne' : 'imageTitle', { size: micron(p.size) });
  Draw.picture($('image'), p, micron);
  $('image').ariaLabel = t(`shape_${p.shape}`);
  drawXray();
  if (sample) { $('stub').innerHTML = Draw.stub(ex.dots, row); $('stub').ariaLabel = t('stubLabel', { n: num(ex.dots.length) }); }
  $('rows').hidden = !sample;
  $('rows').replaceChildren(...(sample ? [el('p', {}, t('rowsHow')), el('div', { role: 'group', ariaLabel: t('stubTitle') }, ...ex.rows.map((r, i) => {
    const known = answer.B !== undefined || (answer.A !== undefined && r.group === 'A');
    const b = button('', () => { row = i; render(); }, {});
    b.append(el('b', {}, num(r.n)), el('span', {}, names(Object.keys(r.els))), el('small', {}, known ? t(`tag_${r.group}`) : t(`shape_${r.shape}`)));
    b.setAttribute('aria-pressed', i === row);
    return b;
  }))] : []));
}
function renderFile() {
  const clock = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  $('events').replaceChildren(...ex.events.map((e) => el('li', {}, el('time', {}, clock(e.at)), el('span', {}, t(`e_${e.id}`)))));
  $('stubs').replaceChildren(el('caption', {}, t('stubsTitle')), el('thead', {}, el('tr', {}, ...['colStub', 'colPB', 'colGD', 'colB'].map((k) => el('th', { scope: 'col' }, t(k))))),
    el('tbody', {}, ...ex.stubs.map((s) => el('tr', {}, el('th', { scope: 'row' }, t(`stub_${s.id}`)), ...[s.PB, s.GD, s.B].map((n) => el('td', { className: n ? '' : 'zero' }, num(n)))))));
  $('fileNote').textContent = t('fileNote');
}

function renderResults() {
  const all = recall('results', {}), rows = ['elements', 'group', 'caution', 'countA', 'countB', 'source', 'reading', 'route', 'beyond'].filter((k) => all[k]);
  $('results').replaceChildren(...(rows.length ? rows.map((k) => el('tr', {}, el('th', { scope: 'row' }, t('r_' + k)), el('td', {}, t('ofTotal', { n: num(all[k][1]), total: num(all[k][0]) })))) : [el('tr', {}, el('td', {}, t('noResults')))]));
  $('clear').hidden = !rows.length;
  showProgress($('results'), rows.map((k) => [...bothNames('r_' + k), all[k][1], all[k][0]]));
}
function render() {
  document.querySelectorAll('#modes button').forEach((b) => b.setAttribute('aria-current', b.dataset.mode === mode));
  document.querySelectorAll('#levels input').forEach((i) => { i.checked = Number(i.value) === level; });
  for (const k of ['rules', 'sources']) $(k).replaceChildren(...TEXT[lang][k].map((x) => el('li', {}, ...(Array.isArray(x) ? [el('a', { href: x[1], target: '_blank', rel: 'noreferrer' }, x[0])] : [x]))));
  $('status').textContent = message ? t(message) : '';
  renderResults();
  if (!ex) return;
  $('code').value = ex.code;
  const active = document.activeElement, box = active?.closest('#task, #rows'), held = box && [...box.querySelectorAll('button')].indexOf(active);
  $('monitor').hidden = mode === 'C'; $('file').hidden = mode !== 'C';
  if (mode === 'C') renderFile(); else renderMonitor();
  $('task').replaceChildren(...{ P: formP, S: formS, C: formC }[mode]());
  const { group, caution, source, done } = answer;
  $('next').className = done || source || caution || (group && (level === 1 || ex.group === 'none')) ? 'act' : '';
  if (box && held >= 0) { // everything is built again after a click: keep the keyboard where it was
    const list = [...box.querySelectorAll('button')], same = list[held];
    (same && !same.disabled ? same : list.slice(held).find((b) => !b.disabled) ?? $('next')).focus({ preventScroll: true });
  }
}

document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { if (b.dataset.mode !== mode) open(Exercise.newCode(b.dataset.mode, level)); }; });
document.querySelectorAll('#levels input').forEach((i) => { i.onchange = () => open(Exercise.newCode(mode, Number(i.value))); });
$('codeForm').onsubmit = (e) => {
  e.preventDefault();
  const c = Exercise.parse($('code').value);
  if (c) open(c.code); else { message = 'badCode'; $('status').textContent = t(message); }
};
$('next').onclick = () => { fresh(); scrollTo(0, 0); };
start();
$('clear').onclick = () => { remember('results', {}); render(); };
fresh();
document.fonts.ready.then(() => { if (mode !== 'C') renderMonitor(); }); // the scale bar needs the font
