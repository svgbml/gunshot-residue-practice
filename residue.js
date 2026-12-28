'use strict';
// Elements, the classes of particles and an invented X-ray spectrum. No screen in here.
const Residue = (() => {
  function random(seed) { // the same seed always gives the same numbers
    let a = 2166136261;
    for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    const next = () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    next.between = (lo, hi) => lo + (hi - lo) * next();
    next.whole = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    next.pick = (list) => list[Math.floor(next() * list.length)];
    next.shuffle = (list) => { const b = [...list]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    return next;
  }

  // Lines per element: [keV, height against the strongest line of that element]. The energies come from xraydb (Elam tables);
  // the heights are rounded guesses for a 20 kV beam, good enough to practise with and not for measuring.
  const LINES = {
    Mg: [[1.254, 1]], Al: [[1.486, 1]], Si: [[1.74, 1]], S: [[2.309, 1], [2.465, 0.08]], Cl: [[2.622, 1], [2.812, 0.09]],
    K: [[3.314, 1], [3.59, 0.11]], Ca: [[3.692, 1], [4.013, 0.13]], Ti: [[4.512, 1], [4.933, 0.14]], Fe: [[6.405, 1], [7.059, 0.14]],
    Cu: [[8.046, 1], [8.904, 0.14], [0.93, 0.4]], Zn: [[8.637, 1], [9.57, 0.14], [1.012, 0.4]], Ga: [[9.251, 1], [10.267, 0.14], [1.1, 0.4]],
    Sr: [[1.806, 1], [14.165, 0.16], [15.835, 0.03]], Zr: [[2.044, 1], [15.775, 0.13]],
    Sn: [[3.444, 1], [3.663, 0.6], [3.904, 0.2], [4.131, 0.1]], Sb: [[3.604, 1], [3.842, 0.6], [4.1, 0.2], [4.347, 0.1]],
    Ba: [[4.466, 1], [4.828, 0.6], [5.154, 0.2], [5.531, 0.12]], Gd: [[6.053, 1], [6.708, 0.6], [7.1, 0.2], [7.787, 0.1], [1.185, 0.5]],
    Pb: [[2.342, 1], [2.444, 0.55], [10.551, 0.24], [12.614, 0.17], [14.766, 0.03]],
  };
  const Z = { Mg: 12, Al: 13, Si: 14, S: 16, Cl: 17, K: 19, Ca: 20, Ti: 22, Fe: 26, Cu: 29, Zn: 30, Ga: 31, Sr: 38, Zr: 40, Sn: 50, Sb: 51, Ba: 56, Gd: 64, Pb: 82 };
  const ALL = Object.keys(LINES);

  // The class of a composition, after ASTM E1588: A = characteristic, B = consistent, one = lead, antimony or barium alone, none.
  // The key says which rule was used, so that the explanation can name it.
  function classify(list) {
    const has = (...e) => e.every((x) => list.includes(x));
    const rules = [['A', 'Pb', 'Ba', 'Sb'], ['A', 'Gd', 'Ti', 'Zn'], ['A', 'Ga', 'Cu', 'Sn'],
      ['B', 'Pb', 'Sb'], ['B', 'Pb', 'Ba'], ['B', 'Sb', 'Ba'], ['B', 'Ba', 'Ca', 'Si'], ['B', 'Ba', 'Al'], ['B', 'Ti', 'Zn'], ['B', 'Sr'],
      ['one', 'Pb'], ['one', 'Ba'], ['one', 'Sb']];
    const hit = rules.find(([, ...e]) => has(...e));
    return hit ? { group: hit[0], key: hit.slice(1) } : { group: 'none', key: [] };
  }
  // The reason for caution in a particle: shape first, then what ASTM E1588 warns for.
  function caution({ els, shape }) {
    if (shape === 'crystal') return 'crystal';
    if (els.Zr) return 'Zr';
    if (els.Fe >= 0.3) return 'Fe'; // a major element
    if (els.S && els.Ba && !els.Pb) return 'S';
    return 'no';
  }

  // The counts in 850 channels of 20 eV. full is the height of the highest peak in counts.
  const CHANNELS = 850, STEP = 0.02;
  const sigma = (keV) => Math.sqrt(0.13 ** 2 + 0.0025 * (keV - 5.895)) / 2.355; // a detector of 130 eV at Mn K-alpha
  function spectrum(els, seed, full) {
    const rnd = random(`spectrum ${seed}`), y = new Array(CHANNELS).fill(0);
    const top = Math.max(...Object.values(els));
    const peaks = [[0.277, 0.5], [0.525, 0.35], ...Object.entries(els).flatMap(([e, a]) => LINES[e].map(([keV, h]) => [keV, (h * a) / top]))];
    for (const [keV, h] of peaks) {
      const s = sigma(keV);
      for (let i = Math.max(0, Math.floor((keV - 5 * s) / STEP)); i < Math.min(CHANNELS, (keV + 5 * s) / STEP); i++) y[i] += h * Math.exp(-(((i + 0.5) * STEP - keV) ** 2) / (2 * s * s));
    }
    return y.map((v, i) => {
      const keV = (i + 0.5) * STEP, brems = 0.05 * Math.min(4, (20 - keV) / keV / 2) * (1 - Math.exp(-((keV / 0.7) ** 3)));
      const mean = full * (v + brems), noise = Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
      return Math.max(0, Math.round(mean + Math.sqrt(mean) * noise));
    });
  }
  return { random, LINES, Z, ALL, classify, caution, spectrum, CHANNELS, STEP };
})();
if (typeof module !== 'undefined') globalThis.Residue = Residue;
