'use strict';
// Turns a code such as P2-4821 into an exercise and holds the right answers. No screen in here.
// P = one particle, S = a whole sample, C = a case; then the level (1 to 3) and a number of four digits.
const Exercise = (() => {
  const { random, classify, caution } = Residue;
  function parse(text) {
    const m = /^\s*([PSC])\s*([1-3])\s*-?\s*(\d{4})\s*$/i.exec(text);
    return m && { mode: m[1].toUpperCase(), level: Number(m[2]), code: `${m[1].toUpperCase()}${m[2]}-${m[3]}` };
  }
  const newCode = (mode, level) => `${mode}${level}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;
  function build(code) {
    const { mode, level } = parse(code), rnd = random(`residue ${code}`);
    return { code, mode, level, ...{ P: particle, S: sample, C: scene }[mode](rnd, level) };
  }

  // A particle: the main elements at a major level, the extras below 30% of the highest peak.
  function make(rnd, main, { extra = [], shape, seed } = {}) {
    const els = {};
    for (const e of main.split(' ')) els[e] = rnd.between(0.5, 1);
    for (const e of extra) els[e] = rnd.between(0.14, 0.24) * Math.max(...Object.values(els));
    shape ??= rnd() < 0.75 ? 'round' : 'lump';
    const size = shape === 'round' ? rnd.between(0.7, 5) : rnd.between(1.5, 9);
    return { els, shape, size, seed: seed ?? `${rnd()}`, ...classify(Object.keys(els)), caution: caution({ els, shape }) };
  }

  function particle(rnd, level) {
    const u = rnd(), main =
      u < 0.3 ? rnd.pick(level === 1 ? ['Pb Ba Sb', 'Pb Ba Sb', 'Gd Ti Zn'] : level === 2 ? ['Pb Ba Sb', 'Pb Ba Sb', 'Gd Ti Zn'] : ['Pb Ba Sb', 'Gd Ti Zn', 'Ga Cu Sn'])
      : u < 0.64 ? rnd.pick(level === 1 ? ['Pb Sb', 'Pb Ba', 'Sb Ba'] : ['Pb Sb', 'Pb Ba', 'Sb Ba', 'Ba Ca Si', 'Ba Al', 'Ti Zn', 'Sr'])
      : u < 0.82 ? rnd.pick(['Pb', 'Ba', 'Sb'])
      : rnd.pick(['Fe', 'Ca Si', 'Cl K', 'Cu Zn', 'Ti', 'Al Si K']);
    const { group } = classify(main.split(' ')), extra = [];
    let more = main, shape;
    if (level > 1 && group !== 'none') {
      const w = rnd(), ba = main.includes('Ba') && !main.includes('Pb'), heavy = /Ba Sb|Sb Ba/.test(main);
      if (w < 0.16) shape = 'crystal';
      else if (w < 0.45 && ba) more += ' S';
      else if (w < 0.45 && heavy) more += ' Fe';
      else if (w < 0.53 && /Pb|Ba/.test(main)) more += ' Zr';
      else if (w < 0.8 && /Pb|Sb|Ba/.test(main)) extra.push(...rnd.shuffle(['Cu', 'Al', ...(level === 3 ? ['Fe', 'Fe'] : [])].filter((e) => !(e === 'Al' && main === 'Ba'))).slice(0, 1));
    }
    if (group === 'none') shape = rnd.pick(['lump', 'crystal']);
    const p = make(rnd, more, { extra, shape });
    return { ...p, full: [4000, 2200, 1100][level - 1], elements: Object.keys(p.els) };
  }

  // What the search on a sample found: rows of particles with the same elements and shape.
  const SOURCES = ['primer', 'marked', 'both', 'brake', 'firework', 'none'];
  function sample(rnd, level) {
    const source = rnd.pick(level === 1 ? ['primer', 'marked', 'brake', 'none'] : level === 2 ? ['primer', 'marked', 'both', 'brake', 'firework', 'none'] : ['primer', 'marked', 'both', 'brake', 'firework', 'none', 'none']);
    const rows = [], add = (main, lo, hi, opt = {}) => { const n = rnd.whole(lo, hi); if (n > 0) rows.push({ n, ...make(rnd, main, opt) }); };
    const few = level === 3;
    if (source === 'primer' || source === 'both') {
      add('Pb Ba Sb', few ? 1 : 4, few ? 3 : 24, { shape: 'round' });
      if (level > 1) add('Pb Ba Sb', 1, 5, { extra: [rnd.pick(['Al', 'Cu'])], shape: rnd.pick(['round', 'lump']) });
      add('Sb Ba', 2, 14, { shape: 'round' });
      add('Pb Sb', 1, 12, { shape: 'round' });
      if (level > 1) add('Pb Ba', 0, 6, { shape: 'round' });
      add('Pb', 3, 30, { shape: 'round' });
    }
    if (source === 'marked' || source === 'both') {
      add('Gd Ti Zn', few ? 1 : 3, few ? 3 : 20, { shape: 'round' });
      add('Ti Zn', 6, 40, { shape: 'round' });
    }
    if (source === 'brake') {
      add('Fe', 60, 190, { shape: 'crystal' });
      add('Sb Ba Fe', 2, 12, { shape: 'crystal' });
      add('Sb Ba S', 2, 18, { shape: 'crystal' });
      add('Ba S', 4, 24, { shape: 'crystal' });
    }
    if (source === 'firework') {
      add('Mg Cl K', 40, 130, { shape: 'round' });
      add('Ba Cl K', 8, 30, { shape: 'round' });
      add('Ba Al Mg', 5, 24, { shape: 'round' });
      add('Sr Cl K', 4, 22, { shape: 'round' });
      add('Sb K', 0, 5, { shape: 'round' });
    }
    if (source === 'none') {
      if (level > 1) add(rnd.pick(['Pb Sb', 'Pb Ba', 'Ba Ca Si']), 0, 2, { shape: 'lump' });
      add('Pb', 1, 4, { shape: 'lump' });
      add('Ba S', 0, 5, { shape: 'crystal' });
    }
    // Everyday dust
    if (source !== 'brake') add('Fe', 2, few ? 60 : 25, { shape: 'lump' });
    add('Ca Si', 3, few ? 40 : 20, { shape: 'crystal' });
    if (level > 1) add('Cl K', 2, 25, { shape: 'crystal' });
    if (level > 1) add('Cu Zn', 0, 6, { shape: 'lump' });
    const count = (g) => rows.filter((r) => r.group === g).reduce((s, r) => s + r.n, 0);
    const A = count('A'), B = count('B'), one = count('one');
    const options = (right, ...wrong) => { // four different numbers in order, the right one among them
      const list = [right];
      for (const w of [...wrong, 0, right + 2, right + 5, right + 9]) if (list.length < 4 && !list.includes(w)) list.push(w);
      return list.sort((a, b) => a - b);
    };
    const mixed = rnd.shuffle(rows), dots = [];
    mixed.forEach((r, row) => { for (let i = 0; i < r.n; i++) { const a = rnd.between(0, 2 * Math.PI), q = Math.sqrt(rnd()) * 0.95; dots.push({ row, x: q * Math.cos(a), y: q * Math.sin(a) }); } });
    return { source, rows: mixed, dots, A, B, optionsA: options(A, A + B, A + B + one, B), optionsB: options(B, A + B, B + one, A), full: 2600 };
  }

  // A case: what happened when, what was on the stubs, and statements that do or do not follow from it.
  // PB = characteristic particles with lead, barium and antimony; GD = marked police ammunition.
  function scene(rnd, level) {
    const kind = rnd.pick([['plain', 'officer', 'marked', 'late', 'onlyB'], ['plain', 'officer', 'marked', 'late', 'washed', 'blank', 'car', 'club'], ['officer', 'marked', 'late', 'washed', 'blank', 'car', 'car', 'club', 'onlyB']][level - 1]);
    const some = () => (rnd() < (level === 3 ? 0.6 : 0.3) ? rnd.whole(1, 3) : rnd.whole(4, 22));
    const stub = (id, PB = 0, GD = 0) => ({ id, PB, GD, B: id === 'blank' ? 0 : rnd.whole(1, 9) + 2 * (PB > 0) });
    const empty = ['late', 'washed', 'onlyB'].includes(kind), type = kind === 'marked' ? 'GD' : 'PB';
    const on = (id) => stub(id, ...(type === 'PB' ? [some(), 0] : [0, some()]));
    const hands = empty ? [stub('right'), stub('left')] : [on('right'), rnd() < 0.3 ? stub('left') : on('left')];
    const carDirty = kind === 'car' || (level === 3 && !empty && rnd() < 0.25);
    const officerDirty = ['officer', 'marked'].includes(kind) || (level === 3 && rnd() < 0.3);
    const stubs = [...hands, stub('blank', kind === 'blank' ? rnd.whole(1, 4) : 0)];
    stubs.push(officerDirty ? on('officer') : stub('officer'));
    if (level > 1) stubs.push(carDirty ? stub('car', ...(type === 'PB' ? [some(), 0] : [0, some()])) : stub('car'));
    if (level === 1) stubs.forEach((s) => { if (s.id === 'blank') s.B = 0; });
    // Times in minutes after midnight; they may run into the next day.
    const shot = rnd.whole(17 * 12, 23 * 12) * 5, arrest = shot + rnd.whole(4, 14) * 5, bagged = level > 1 && rnd() < 0.5, drive = arrest + rnd.whole(2, 4) * 5;
    const taken = kind === 'late' ? shot + rnd.whole(80, 150) * 5 : Math.max(drive + 30, shot + rnd.whole(16, 62) * 5);
    const events = [{ at: shot, id: 'shot' }, { at: arrest, id: 'arrest' }];
    if (kind === 'club') events.unshift({ at: shot - rnd.whole(8, 20) * 5, id: 'club' });
    if (bagged) events.push({ at: drive - 5, id: 'bagged' });
    events.push({ at: drive, id: 'drive' });
    if (kind === 'washed') events.push({ at: drive + 20, id: 'washed' });
    events.push({ at: taken, id: 'taken' });

    const found = hands.some((s) => s.PB + s.GD > 0), at = (id) => stubs.find((s) => s.id === id), has = (id) => at(id)?.[type] > 0;
    const hours = (taken - shot) / 60, list = [{ id: 'found', ok: found }, { id: found ? 'shooter' : 'innocent', ok: false }];
    const rest = [{ id: 'blank', ok: !at('blank').PB }, { id: 'time', ok: hours <= 6, v: hours <= 6 ? 'yes' : 'no' }];
    if (found) {
      rest.push({ id: 'match', ok: type === 'PB' }, { id: 'officer', ok: has('officer') });
      if (at('car')) rest.push({ id: 'car', ok: has('car') && !bagged, v: has('car') ? (bagged ? 'bagged' : 'yes') : 'no' });
    } else rest.push({ id: 'onlyB', ok: false });
    if (level > 1) rest.push({ id: 'club', ok: kind === 'club' });
    // The statement that this case is about always comes along.
    const about = { officer: 'officer', marked: 'match', late: 'time', blank: 'blank', car: 'car', club: 'club', onlyB: 'onlyB', plain: 'match', washed: 'time' }[kind];
    const must = rest.filter((s) => s.id === about), others = rnd.shuffle(rest.filter((s) => s.id !== about));
    const chosen = [...list, ...must, ...others].slice(0, level + 3).map((s) => ({ v: s.ok ? 'yes' : 'no', ...s }));
    if (!chosen.some((s) => s.ok)) chosen[chosen.length - 1] = { v: 'yes', ...rest.find((s) => s.ok) };
    return { kind, type, found, bagged, hours, events, stubs, statements: rnd.shuffle(chosen) };
  }
  return { parse, newCode, build, SOURCES };
})();
if (typeof module !== 'undefined') globalThis.Exercise = Exercise;
