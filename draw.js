'use strict';
// Draws the electron image of a particle, the X-ray spectrum and the map of a stub.
const Draw = (() => {
  const { random, LINES, Z, spectrum, CHANNELS, STEP } = Residue;

  // ---------- the electron image: heavy elements are bright ----------
  function noise(rnd) { // smooth noise between 0 and 1
    const g = Array.from({ length: 1024 }, rnd), at = (x, y) => g[(((x * 73) ^ (y * 151)) + x * 7 + y * 13) & 1023];
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), f = (v) => v * v * (3 - 2 * v), u = f(x - i), v = f(y - j);
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
    };
  }
  // Brightness (0 to 255) of every pixel of an image of n by n. The width of the image is field micrometres.
  function image(p, n) {
    const rnd = random(`image ${p.seed}`), smooth = noise(rnd), field = p.size * 1.6, out = new Uint8ClampedArray(n * n);
    const list = Object.entries(p.els), sum = list.reduce((s, [, a]) => s + a, 0), mean = list.reduce((s, [e, a]) => s + Z[e] * a, 0) / sum;
    const bright = (z) => 60 + 170 * Math.sqrt(z / 82), base = bright(mean), hot = bright(Math.max(...list.map(([e]) => Z[e]))), cold = bright(Math.min(...list.map(([e]) => Z[e])));
    const round = p.shape === 'round', R = 0.5 / 1.6;
    // Lumps are melted together from a few balls; a crystal is cut by straight faces.
    const balls = round ? [[0, 0, R]] : Array.from({ length: 6 }, (_, i) => { const a = i * 1.1 + rnd(), d = i ? R * rnd.between(0.3, 0.58) : 0; return [Math.cos(a) * d, Math.sin(a) * d, R * (i ? rnd.between(0.28, 0.46) : 0.6)]; });
    const corners = 5 + Math.floor(rnd() * 3), turn = rnd() * 6, faces = Array.from({ length: corners }, (_, i) => { const a = turn + ((i + rnd.between(-0.25, 0.25)) / corners) * 2 * Math.PI; return [Math.cos(a), Math.sin(a), R * rnd.between(0.66, 0.9), rnd.between(0.6, 1.1)]; });
    const flat = rnd.between(0.3, 0.55); // the size of the top face
    const spots = Array.from({ length: list.length > 1 ? 9 : 0 }, () => { const a = rnd() * 6.3, d = R * 0.85 * Math.sqrt(rnd()); return [Math.cos(a) * d, Math.sin(a) * d, R * rnd.between(0.08, 0.24), rnd() < 0.6 ? hot : cold]; });
    const grain = random(`grain ${p.seed}`);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = i / n - 0.5, y = j / n - 0.46; // a little up, because of the scale bar
      let v = 20 + 16 * smooth(x * 9 + 40, y * 9 + 40) + 10 * smooth(x * 34 + 90, y * 34 + 90), h = -1, face = 1;
      if (p.shape === 'crystal') {
        let far = -9, which = 0;
        for (const [k, [a, b, d]] of faces.entries()) { const q = (x * a + y * b) / d; if (q > far) { far = q; which = k; } }
        if (far < 1) { h = 1; face = far < flat ? 1.08 : faces[which][3]; }
      } else for (const [bx, by, r] of balls) {
        const wobble = 1 + (round ? 0.04 : 0.22) * (smooth(x * 11 + bx * 9 + 200, y * 11 + 200) - 0.5), d = Math.hypot(x - bx, y - by) / (r * wobble);
        if (d < 1) h = Math.max(h, Math.sqrt(1 - d * d));
      }
      if (h >= 0) {
        let b = base;
        for (const [sx, sy, r, z] of spots) { const d = Math.hypot(x - sx, y - sy) / r; if (d < 1) b += (z - b) * Math.min(1, (1 - d) * 3); }
        v = p.shape === 'crystal' ? b * face * (0.94 + 0.08 * smooth(x * 30, y * 30)) : b * (0.62 + 0.38 * Math.min(1, h * 1.5)) * (0.92 + 0.14 * smooth(x * 22 + 300, y * 22 + 300));
      }
      out[j * n + i] = v + (grain() - 0.5) * 20;
    }
    return { out, field };
  }
  function picture(canvas, p, label) {
    const n = canvas.width, { out, field } = image(p, n), g = canvas.getContext('2d'), data = g.createImageData(n, n);
    out.forEach((v, i) => { data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = v; data.data[i * 4 + 3] = 255; });
    g.putImageData(data, 0, 0);
    const bar = [0.2, 0.5, 1, 2, 5, 10].filter((b) => b / field < 0.42).at(-1), w = (bar / field) * n; // a scale bar of a round size
    g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, n * 0.9, n, n * 0.1);
    g.fillStyle = '#fff'; g.fillRect(n * 0.04, n * 0.945, w, n * 0.012);
    g.font = `600 ${Math.round(n * 0.05)}px Barlow, sans-serif`; g.textBaseline = 'middle'; g.fillText(label(bar), n * 0.04 + w + n * 0.025, n * 0.953);
  }

  // ---------- the spectrum ----------
  const W = 720, H = 268, L = 6, FLOOR = 236, TOP = 14, MAX = CHANNELS * STEP;
  const px = (keV) => L + (keV / MAX) * (W - 2 * L);
  // chosen: elements whose lines are shown; labels: elements whose names stand at their peaks.
  function xray(p, { full, zoom = 1, chosen = [], labels = false, big = 1 }) {
    const y = spectrum(p.els, p.seed, full), high = (full * 1.12) / zoom, py = (v) => Math.max(TOP, FLOOR - (v / high) * (FLOOR - TOP));
    const line = y.map((v, i) => `${px((i + 0.5) * STEP).toFixed(1)} ${py(v).toFixed(1)}`).join('L');
    let s = '';
    for (let k = 0; k <= 16; k += big > 1 ? 4 : 2) s += `<path class="tick" d="M${px(k).toFixed(1)} ${FLOOR}v6"/><text class="axis" x="${px(k).toFixed(1)}" y="${FLOOR + 5 + 13 * big}">${k}${k === 16 ? ' keV' : ''}</text>`;
    s += `<path class="fill" d="M${px(0)} ${FLOOR}L${line}L${px(MAX)} ${FLOOR}Z"/><path class="line" d="M${line}"/>`;
    for (const e of chosen) for (const [i, [keV, h]] of LINES[e].entries()) {
      const x = px(keV).toFixed(1);
      s += `<path class="mark" d="M${x} ${FLOOR}V${(FLOOR - (FLOOR - TOP - 20) * Math.sqrt(h)).toFixed(1)}"/>`;
      if (!i && !labels) s += `<text class="name on" x="${x}" y="${TOP + 12}">${e}</text>`;
    }
    if (labels) {
      const names = [...Object.keys(p.els).flatMap((e) => LINES[e].filter(([, h], i) => !i || (h >= 0.13 && LINES[e][i][0] > 9)).map(([keV]) => [e, keV])), ['C', 0.277], ['O', 0.6]].sort((a, b) => a[1] - b[1]);
      const taken = [];
      for (const [e, keV] of names) {
        const x = px(keV), i = Math.round(keV / STEP), peak = Math.max(...y.slice(Math.max(0, i - 4), i + 5));
        let ty = Math.max(TOP + 11, py(peak) - 6);
        for (const o of taken) if (Math.abs(o[0] - x) < 21 * big && Math.abs(o[1] - ty) < 15 * big) ty = o[1] + (o[1] > TOP + 30 * big ? -15 : 15) * big;
        taken.push([x, ty]);
        s += `<text class="name" x="${x.toFixed(1)}" y="${ty.toFixed(1)}">${e}</text>`;
      }
    }
    return s;
  }
  const energy = (x) => Math.max(0, Math.min(MAX, ((x - L) / (W - 2 * L)) * MAX));

  // ---------- the stub, seen from above ----------
  function stub(dots, chosen) {
    const dot = (d) => `<circle class="${d.row === chosen ? 'dot on' : 'dot'}" cx="${(d.x * 100).toFixed(1)}" cy="${(d.y * 100).toFixed(1)}" r="${d.row === chosen ? 3 : 1.5}"/>`;
    return `<circle class="metal" r="112"/><circle class="tape" r="103"/>${dots.filter((d) => d.row !== chosen).map(dot).join('')}${dots.filter((d) => d.row === chosen).map(dot).join('')}`;
  }
  return { image, picture, xray, energy, stub, W, H };
})();
if (typeof module !== 'undefined') globalThis.Draw = Draw;
