// Cálculos del simulador. Sin DOM: se puede probar con `npm test`.
// Índices de series: 0 cuenta, 1 plazo fijo, 2 UVA, 3 dólar, 4 préstamo reinvertido, 5 préstamo sin reinvertir, 6 inflación.
(function (root) {
  var LOAN2 = 5;

  // ---------- Cálculo ----------
  function schedule(P, r, n, type) {
    var out = P, list = [];
    var frCuota = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
    for (var k = 1; k <= n; k++) {
      var it = out * r, cp;
      if (type === 'fr') cp = frCuota - it;
      else if (type === 'al') cp = P / n;
      else cp = 0;
      if (k === n) cp = out;
      list.push({ cap: cp, int: it, cuota: cp + it });
      out -= cp;
    }
    return list;
  }

  function simulate(p) {
    var N = p.days, d;
    var dr = p.cuentaTna / 365, pfR = p.pfTna * 30 / 365, r = p.loanTna * 30 / 365;
    var dInfl = Math.pow(1 + p.infl, 1 / 30);
    function aporteAt(d) {
      if (p.ap <= 0 || d === 0 || d % 30 !== 0) return 0;
      return p.apInfl ? p.ap * Math.pow(1 + p.infl, d / 30) : p.ap;
    }

    var cuenta = [p.capital], pf = [p.capital], uva = [p.capital], usd = [p.capital], loan = [p.capital], loan2 = [p.capital], need = [p.capital];
    var contrib = [p.capital], contribReal = [p.capital], contribUsd = [p.capital / p.usd0];

    var b = p.capital;
    var inv = p.capital, cash = 0;
    var tranches = [{ ren: 0, base: p.capital }];
    var uvaGrow = Math.pow(1 + p.uvaM, p.uvaT / 30) * (1 + p.uvaTna * p.uvaT / 365);
    function uvaVal(t, d) { var e = d - t.ren; return t.base * Math.pow(1 + p.uvaM, e / 30) * (1 + p.uvaTna * e / 365); }
    function usdPrice(d) { return p.usd0 + (p.usd1 - p.usd0) * d / N; }
    var dollars = p.capital / p.usd0;

    var n = p.cuotas, sched = schedule(p.capital, r, n, p.ltype);
    var outstanding = p.capital, k = 0, defaulted = false;
    var potCuenta = 0, potInv = 0, potCash = 0, cashLoan = 0, rows = [];
    var nd = p.capital, c = p.capital, cr = p.capital, cu = p.capital / p.usd0;

    for (d = 1; d <= N; d++) {
      var a = aporteAt(d), defl = Math.pow(1 + p.infl, d / 30), pr = usdPrice(d);

      b *= 1 + dr; b += a;
      cuenta.push(b);

      if (d % 30 === 0) { var i = inv * pfR; if (p.pfAcc) inv += i; else cash += i; }
      inv += a;
      var frac = (d % 30) / 30;   // parte del período de 30 días ya transcurrida
      pf.push(inv + cash + inv * pfR * frac);

      if (!p._lo) {
        var uvaSum = 0;
        tranches.forEach(function (t) {
          var v = uvaVal(t, d);
          if (d - t.ren === p.uvaT) { t.base = v; t.ren = d; }
          uvaSum += v;
        });
        if (a > 0) { tranches.push({ ren: d, base: a }); uvaSum += a; }
        uva.push(uvaSum);
        if (a > 0 && pr > 0) dollars += a / pr;
        usd.push(dollars * pr);
      } else { uva.push(0); usd.push(0); }

      if (p.dest === 'cuenta') potCuenta *= 1 + dr;
      else if (d % 30 === 0) { var gi = potInv * pfR; if (p.pfAcc) potInv += gi; else potCash += gi; }
      if (d % 30 === 0 && k < n) {
        k++;
        var inDef = p.imp !== 'none' && k >= p.impFrom;
        var it, cp, status;
        if (!inDef) { it = outstanding * r; cp = k === n ? outstanding : sched[k - 1].cap; status = 'ok'; }
        else if (p.imp === 'int') { it = outstanding * r; cp = 0; status = 'int'; }
        else { it = 0; cp = 0; status = 'bad'; }
        if (inDef) defaulted = true;
        outstanding -= cp;
        if (Math.abs(outstanding) < 1e-9) outstanding = 0;
        var paid = it + cp;
        if (p.dest === 'cuenta') potCuenta += paid; else potInv += paid;
        cashLoan += paid;
        rows.push({ k: k, d: d, pact: sched[k - 1].cuota, it: it, cp: cp, paid: paid, owed: outstanding, status: status });
      }
      if (p.dest === 'cuenta') potCuenta += a; else potInv += a;
      cashLoan += a;
      var owedVal = defaulted ? outstanding * p.impRec : outstanding;
      // interés devengado de la próxima cuota (si el deudor todavía paga intereses)
      var nextPaysInt = k < n && !(p.imp === 'all' && k + 1 >= p.impFrom);
      var accr = nextPaysInt ? outstanding * r * frac : 0;
      var potAccr = p.dest === 'cuenta' ? 0 : potInv * pfR * frac;
      loan.push(owedVal + accr + potCuenta + potInv + potCash + potAccr);
      loan2.push(owedVal + accr + cashLoan);

      nd = nd * dInfl + a; need.push(nd);
      c += a; contrib.push(c);
      cr += a / defl; contribReal.push(cr);
      if (a > 0 && pr > 0) cu += a / pr / Math.pow(1 + (p.usdInfl || 0), d / 365);
      contribUsd.push(cu);
    }

    return {
      series: [cuenta, pf, uva, usd, loan, loan2, need], contrib: contrib, contribReal: contribReal, contribUsd: contribUsd,
      sched: sched, rows: rows, owed: outstanding, defaulted: defaulted,
      dr: dr, pfR: pfR, r: r, uvaGrow: uvaGrow, dollars: dollars
    };
  }

  // Tasa (TNA) mínima para que el préstamo sin reinvertir llegue a `target` al final; null si ninguna alcanza
  function needRate(p, target) {
    var q = Object.assign({}, p, { _lo: true });
    function val(t) { q.loanTna = t; return simulate(q).series[LOAN2][p.days]; }
    if (val(0) >= target) return 0;
    var lo = 0, hi = 1;
    while (val(hi) < target) { lo = hi; hi *= 2; if (hi > 200) return null; }
    for (var i = 0; i < 32; i++) { var m = (lo + hi) / 2; if (val(m) >= target) hi = m; else lo = m; }
    return hi;
  }


  var api = { schedule: schedule, simulate: simulate, needRate: needRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SimCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
