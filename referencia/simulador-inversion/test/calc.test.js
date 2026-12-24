// Pruebas de los cálculos. Los valores esperados salen de fórmulas cerradas escritas acá,
// no del propio simulador, así un error en calc.js no se valida a sí mismo.
const test = require('node:test');
const assert = require('node:assert/strict');
const { schedule, simulate, needRate } = require('../src/calc.js');

const BASE = {
  capital: 100, days: 90, infl: 0.02, ap: 0, apInfl: false,
  cuentaTna: 0.20, pfTna: 0.27, uvaTna: 0.01, loanTna: 0.36,
  usd0: 1450, usd1: 1530, usdInfl: 0.03, uvaT: 90, uvaM: 0.02,
  cuotas: 3, pfAcc: true, dest: 'cuenta', ltype: 'fr',
  imp: 'none', impFrom: 2, impRec: 0
};
const P = (o) => Object.assign({}, BASE, o, o && o.days ? { cuotas: Math.max(1, Math.floor(o.days / 30)) } : {});
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const [CUENTA, PF, UVA, USD, LOAN, LOAN2, INFL] = [0, 1, 2, 3, 4, 5, 6];
const last = (s, i) => s.series[i][s.series[i].length - 1];

test('todas las series arrancan en el capital y no tienen NaN', () => {
  for (const o of [{}, { ap: 10 }, { imp: 'int' }, { imp: 'all', impFrom: 1 }, { days: 365 }, { days: 17 }, { dest: 'plazo', pfAcc: false }]) {
    const s = simulate(P(o));
    s.series.forEach((arr, i) => {
      assert.equal(arr.length, P(o).days + 1);
      near(arr[0], 100);
      arr.forEach((v, d) => assert.ok(Number.isFinite(v), `serie ${i} día ${d}`));
    });
  }
});

test('cuenta remunerada: interés diario compuesto', () => {
  near(last(simulate(P()), CUENTA), 100 * Math.pow(1 + 0.20 / 365, 90));
});

test('plazo fijo acumulado y no acumulado', () => {
  const r = 0.27 * 30 / 365;
  near(last(simulate(P()), PF), 100 * Math.pow(1 + r, 3));
  near(last(simulate(P({ pfAcc: false })), PF), 100 * (1 + 3 * r));
});

test('plazo fijo: devengado entre pagos, sin saltos y sin bajar', () => {
  const r = 0.27 * 30 / 365, s = simulate(P());
  near(s.series[PF][15], 100 * (1 + r * 0.5));
  near(s.series[PF][30], 100 * (1 + r));
  near(s.series[PF][45], 100 * (1 + r) * (1 + r * 0.5));
  for (let d = 1; d <= 90; d++) {
    const step = s.series[PF][d] - s.series[PF][d - 1];
    assert.ok(step >= 0 && step < 0.2, `día ${d}: salto de ${step}`);
  }
});

test('plazo fijo UVA: al vencimiento y con renovación', () => {
  const g = Math.pow(1.02, 3) * (1 + 0.01 * 90 / 365);
  near(last(simulate(P()), UVA), 100 * g);
  near(simulate(P({ days: 180 })).series[UVA][180], 100 * g * g);
});

test('dólar: línea recta entre el precio de hoy y el estimado', () => {
  const s = simulate(P());
  near(s.series[USD][45], 100 / 1450 * 1490);
  near(last(s, USD), 100 / 1450 * 1530);
  near(s.dollars, 100 / 1450);
});

test('inflación: lo necesario para no perder', () => {
  near(last(simulate(P()), INFL), 100 * Math.pow(1.02, 3));
});

test('cronogramas: francés, alemán y americano devuelven todo el capital', () => {
  const r = 0.36 * 30 / 365;
  const fr = schedule(100, r, 3, 'fr');
  const cuota = 100 * r / (1 - Math.pow(1 + r, -3));
  fr.forEach((x) => near(x.cuota, cuota));
  const al = schedule(100, r, 3, 'al');
  al.forEach((x) => near(x.cap, 100 / 3));
  near(al[0].int, 100 * r); near(al[2].int, (100 / 3) * r);
  const am = schedule(100, r, 3, 'am');
  near(am[0].cuota, 100 * r); near(am[2].cuota, 100 + 100 * r);
  for (const L of [fr, al, am]) near(L.reduce((a, x) => a + x.cap, 0), 100);
  near(schedule(100, 0, 4, 'fr')[0].cuota, 25);
});

test('préstamo sin reinvertir: termina en la suma de las cuotas', () => {
  for (const ltype of ['fr', 'al', 'am']) {
    const total = schedule(100, 0.36 * 30 / 365, 3, ltype).reduce((a, x) => a + x.cuota, 0);
    near(last(simulate(P({ ltype })), LOAN2), total);
  }
});

test('préstamo reinvertido en cuenta: cada cuota rinde desde que se cobra', () => {
  const r = 0.36 * 30 / 365, c = 100 * r / (1 - Math.pow(1 + r, -3)), g = 1 + 0.20 / 365;
  near(last(simulate(P()), LOAN), c * (Math.pow(g, 60) + Math.pow(g, 30) + 1));
});

test('préstamo reinvertido en plazo fijo acumulado', () => {
  const r = 0.36 * 30 / 365, c = 100 * r / (1 - Math.pow(1 + r, -3)), f = 1 + 0.27 * 30 / 365;
  near(last(simulate(P({ dest: 'plazo' })), LOAN), c * (f * f + f + 1));
});

test('préstamo: devengado entre cuotas, sin saltos', () => {
  const r = 0.36 * 30 / 365, s = simulate(P());
  near(s.series[LOAN2][15], 100 * (1 + r * 0.5));
  for (let d = 1; d <= 90; d++) {
    const step = Math.abs(s.series[LOAN2][d] - s.series[LOAN2][d - 1]);
    assert.ok(step < 0.2, `día ${d}: salto de ${step}`);
  }
});

test('impago "solo interés": el capital queda adeudado y vale lo que se recupera', () => {
  const r = 0.36 * 30 / 365, fr = schedule(100, r, 3, 'fr');
  const owed = 100 - fr[0].cap;
  const s0 = simulate(P({ imp: 'int', impRec: 0 }));
  near(s0.owed, owed);
  assert.deepEqual(s0.rows.map((x) => x.status), ['ok', 'int', 'int']);
  near(last(s0, LOAN2), fr[0].cuota + 2 * owed * r);
  near(last(simulate(P({ imp: 'int', impRec: 1 })), LOAN2), fr[0].cuota + 2 * owed * r + owed);
});

test('impago total desde la primera cuota: no se cobra nada', () => {
  const s = simulate(P({ imp: 'all', impFrom: 1 }));
  near(last(s, LOAN2), 0);
  assert.equal(needRate(P({ imp: 'all', impFrom: 1 }), 100), null);
});

test('aportes: se suman cada 30 días en todas las alternativas', () => {
  const s = simulate(P({ ap: 10 }));
  near(s.contrib[90], 130);
  const g = 1 + 0.20 / 365;
  near(last(s, CUENTA), 100 * Math.pow(g, 90) + 10 * (Math.pow(g, 60) + Math.pow(g, 30) + 1));
  near(last(s, USD), (100 / 1450 + 10 / (1450 + 80 / 3) + 10 / (1450 + 160 / 3) + 10 / 1530) * 1530);
  const si = simulate(P({ ap: 10, apInfl: true }));
  near(si.contrib[90], 100 + 10 * (1.02 + 1.02 ** 2 + 1.02 ** 3));
});

test('tasa mínima sin reinvertir: con esa tasa se llega justo al objetivo', () => {
  const s = simulate(P());
  for (const i of [INFL, CUENTA, PF, UVA, USD]) {
    const target = last(s, i), nr = needRate(P(), target);
    near(last(simulate(P({ loanTna: nr })), LOAN2), target, 1e-4);
  }
  assert.equal(needRate(P(), 100), 0);
});

test('con la duración en múltiplos de 30 no queda nada devengado sin cobrar', () => {
  const s = simulate(P({ days: 180 }));
  near(last(s, PF), 100 * Math.pow(1 + 0.27 * 30 / 365, 6));
});
