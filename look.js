// node look.js [0-3]    (needs Playwright, which is not part of the tool; a number does one of the four views, so that they can run side by side)
// Does exercises of each kind in a real browser, with mouse and keyboard, and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
const views = [['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1280, 800], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]];
for (const f of ['residue', 'exercise']) require(`./${f}.js`);
// One of each rare kind, found with the generator itself.
const find = (mode, ok, l = 3) => { for (let i = 0; ; i++) { const code = `${mode}${l}-${String(i).padStart(4, '0')}`; if (ok(Exercise.build(code))) return code; } };
const codes = ['P1-0001', 'P1-0002', find('P', (e) => e.key.length === 3 && e.shape === 'lump', 1), find('P', (e) => e.caution === 'crystal', 2), find('P', (e) => e.caution === 'S', 2), find('P', (e) => e.key[0] === 'Ga'), find('P', (e) => e.els.Fe && e.els.Fe < 0.3), find('P', (e) => e.group === 'none'),
  'S1-0001', ...Exercise.SOURCES.map((s) => find('S', (e) => e.source === s, 2)), 'S3-0003', 'C1-0001', find('C', (e) => e.kind === 'blank', 2), find('C', (e) => e.bagged && e.kind === 'car'), find('C', (e) => e.kind === 'club'), find('C', (e) => e.kind === 'washed')];
console.log(codes.join(' '));
(async () => {
  if (!process.argv[2]) execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  await Promise.all(views.filter((_, i) => !process.argv[2] || i === Number(process.argv[2])).map(async ([locale, colorScheme, width, height]) => {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 1 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const check = (ok, what) => { if (!ok) problems.push(`${name}: ${what}`); };
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(over <= 0, `${part}: ${over} px too wide`);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${part}.png`, fullPage: true });
    };
    for (const code of codes) {
      await page.fill('#code', code);
      await page.press('#code', 'Enter');
      check(await page.evaluate(() => ex.code) === code, `${code} did not open`);
      check(await page.evaluate(() => mode === 'C' || (() => { const c = $('image'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return d.some((v, i) => i % 4 === 0 && v > 90); })()), `${code}: empty image`);
      if (code[0] === 'P' && code[1] > 1) { // choose the elements one by one
        for (const e of await page.evaluate(() => ex.elements)) await page.locator('.elements button', { hasText: new RegExp(`^${e}$`) }).click();
        check(await page.locator('#xray .mark').count() > 0, `${code}: no lines`);
        await shot(`${code}-lines`);
        await page.locator('#task .act').click();
      } else await shot(code);
      if (code[0] === 'C') {
        const ok = await page.evaluate(() => ex.statements.map((s) => s.ok));
        for (const [i, k] of ok.entries()) await page.locator('.statement').nth(i).locator('button').nth(k ? 0 : 1).click();
        await page.locator('#task .act').click();
      } else for (let n = 0; n < 4; n++) { // press the right answer, found through the key
        const k = await page.evaluate(() => {
          const g = [...document.querySelectorAll('#task .answers')].find((x) => !x.querySelector('button:disabled'));
          if (!g) return null;
          if (ex.mode === 'P') return answer.group === undefined ? ['A', 'B', 'one', 'none'].indexOf(ex.group) : ['no', 'crystal', 'Fe', 'S', 'Zr'].indexOf(ex.caution);
          return answer.A === undefined ? ex.optionsA.indexOf(ex.A) : answer.B === undefined ? ex.optionsB.indexOf(ex.B) : Exercise.SOURCES.indexOf(ex.source);
        });
        if (k === null) break;
        await page.locator('#task .answers').last().locator('button').nth(k).click();
      }
      check(await page.locator('#task .bad').count() === 0 && await page.locator('#task .good').count() > 0, `${code}: not everything was right`);
      await shot(`${code}-done`);
    }
    // A wrong answer, the keyboard, the spectrum and the rows.
    await page.fill('#code', 'P1-0001'); await page.press('#code', 'Enter');
    await page.locator('#task .answers button').nth(await page.evaluate(() => (ex.group === 'A' ? 1 : 0))).focus();
    await page.keyboard.press('Enter');
    check(await page.locator('#task .bad').count() === 1, 'a wrong answer was not shown');
    await page.focus('#xray'); await page.keyboard.press('ArrowRight');
    check(/keV/.test(await page.locator('#read').textContent()), 'keyboard: no energy');
    const low = await page.locator('#xray .line').getAttribute('d');
    await page.locator('#zoom button').nth(2).click();
    check(await page.locator('#xray .line').getAttribute('d') !== low, 'zoom does nothing');
    await page.fill('#code', 'S2-0001'); await page.press('#code', 'Enter');
    await page.locator('#rows button').nth(2).focus(); await page.keyboard.press('Enter');
    check(await page.evaluate(() => row === 2 && document.activeElement === $('rows').querySelectorAll('button')[2]), 'rows: the keyboard lost its place');
    check(await page.locator('#stub .dot.on').count() === await page.evaluate(() => ex.rows[2].n), 'the stub shows another row');
    await page.fill('#code', 'X9'); await page.press('#code', 'Enter');
    check((await page.locator('#status').textContent()).includes('P2-4821'), 'no message for a bad code');
    await page.click('#help');
    await shot('help');
    check(await page.locator('#results tr').count() > 4, 'results are missing');
    await context.close();
  }));
  await browser.close();
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
