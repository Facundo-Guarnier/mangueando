// Pruebas de la interfaz en un navegador real: nada se superpone, nada se sale de la pantalla
// y los números de las tarjetas coinciden con los cálculos. Necesita Playwright (npm install).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { /* sin Playwright se saltean */ }

const PAGE = 'file://' + path.join(__dirname, '..', 'index.html');
const SIZES = [[400, 800], [700, 900], [1000, 800], [1280, 700], [1440, 1000]];

test('interfaz', { skip: !chromium && 'Playwright no está instalado' }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());

  for (const [w, h] of SIZES) {
    await t.test(`${w}×${h}: sin desborde horizontal ni paneles superpuestos`, async () => {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(PAGE);
      for (const open of [false, true]) {
        if (open) await page.click('#toggle-alts');
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y <= height; y += 200) {
          const r = await page.evaluate((y) => {
            scrollTo(0, y);
            const boxes = [...document.querySelectorAll('.panel')].map((e) => e.getBoundingClientRect());
            let overlap = false;
            for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
              const a = boxes[i], b = boxes[j];
              if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap = true;
            }
            return { overlap, sw: document.documentElement.scrollWidth, iw: innerWidth };
          }, y);
          assert.equal(r.overlap, false, `paneles superpuestos en scroll ${y} (alternativas ${open ? 'abiertas' : 'cerradas'})`);
          assert.ok(r.sw <= r.iw, `desborde horizontal: ${r.sw} > ${r.iw}`);
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
    });
  }

  await t.test('las tarjetas muestran los valores de referencia y cada vista responde', async () => {
    const page = await browser.newPage({ viewport: { width: 400, height: 800 } });
    await page.goto(PAGE);
    const vals = () => page.$$eval('.card .val', (els) => els.map((e) => e.textContent));
    assert.deepEqual(await vals(), ['$ 105,05', '$ 106,81', '$ 106,38', '$ 105,52', '$ 107,74', '$ 105,98']);
    await page.check('input[name=view][value=real]', { force: true });
    const ars = (n, dg) => '$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: dg, maximumFractionDigits: dg }).format(n);
    assert.equal((await vals())[0], ars(100 * Math.pow(1 + 0.20 / 365, 90) / Math.pow(1.02, 3), 2));
    await page.check('input[name=view][value=usd]', { force: true });
    assert.equal((await vals())[3], 'US$ 0,0685');
    await page.check('input[name=view][value=nom]', { force: true });
    await page.click('#toggle-alts');
    await page.fill('#capital', '1.000.000');
    await page.fill('#r-cuenta', '22,5');
    assert.equal((await vals())[0], ars(1e6 * Math.pow(1 + 0.225 / 365, 90), 0));
    assert.equal(await page.$$eval('.wrap.err', (e) => e.length), 0);
    await page.fill('#infl', 'abc');
    assert.equal(await page.$$eval('.wrap.err', (e) => e.length), 1);
    await page.close();
  });
});
