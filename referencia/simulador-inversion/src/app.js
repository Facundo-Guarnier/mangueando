(function () {
  var $ = function (id) { return document.getElementById(id); };
  var STORE = 'sim-config-v4';

  // ---------- Estado ----------
  var DEF_TNA = { 'r-cuenta': 0.20, 'r-pf': 0.27, 'r-uva': 0.01, 'r-loan': 0.36 };
  var state = {
    mode: 'tna',
    tna: Object.assign({}, DEF_TNA),
    visible: [true, true, true, true, true, true, true],   // cuenta, pf, uva, dólar, préstamo reinv., sin reinv., inflación
    open: {}
  };
  var RATE_IDS = ['r-cuenta', 'r-pf', 'r-uva', 'r-loan'];
  var FIELD_IDS = ['capital', 'aporte', 'days', 'infl', 'uva-var', 'usd-now', 'usd-end', 'usd-infl', 'imp-from', 'imp-rec'];
  var RADIOS = ['apmode', 'ratemode', 'view', 'metric', 'pfmode', 'uvaterm', 'uvasrc', 'ltype', 'dest', 'imp'];
  var NAMES = ['Cuenta remunerada', 'Plazo fijo', 'Plazo fijo UVA', 'Dólar', 'Préstamo reinvertido', 'Préstamo sin reinvertir', 'Inflación'];
  var KEYS = ['k-cuenta', 'k-pf', 'k-uva', 'k-usd', 'k-loan', 'k-loan2', 'k-infl'];
  var VARS = ['--c-cuenta', '--c-pf', '--c-uva', '--c-usd', '--c-loan', '--c-loan2', '--c-infl'];
  var LTYPE = { fr: 'Francés', al: 'Alemán', am: 'Americano' };
  var INFL = 6, LOAN2 = 5;

  function radio(name) { var el = document.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : null; }
  function setRadio(name, v) { var el = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (el) el.checked = true; }

  // Valores iniciales, para poder restablecer
  var DEFAULTS = { fields: {}, radios: {} };
  FIELD_IDS.forEach(function (id) { DEFAULTS.fields[id] = $(id).value; });
  RADIOS.forEach(function (n) { DEFAULTS.radios[n] = radio(n); });

  function save() {
    try {
      var cfg = { fields: {}, radios: {}, tna: state.tna, mode: state.mode, visible: state.visible, open: state.open };
      FIELD_IDS.forEach(function (id) { cfg.fields[id] = $(id).value; });
      RADIOS.forEach(function (n) { cfg.radios[n] = radio(n); });
      localStorage.setItem(STORE, JSON.stringify(cfg));
    } catch (e) {}
  }
  function load() {
    try {
      var cfg = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!cfg) return;
      FIELD_IDS.forEach(function (id) { if (cfg.fields && typeof cfg.fields[id] === 'string') $(id).value = cfg.fields[id]; });
      RADIOS.forEach(function (n) { if (cfg.radios && cfg.radios[n]) setRadio(n, cfg.radios[n]); });
      if (cfg.tna) RATE_IDS.forEach(function (id) { if (isFinite(cfg.tna[id])) state.tna[id] = cfg.tna[id]; });
      state.mode = radio('ratemode') || 'tna';
      if (Array.isArray(cfg.visible) && cfg.visible.length === 7) state.visible = cfg.visible.map(Boolean);
      if (cfg.open && typeof cfg.open === 'object') state.open = cfg.open;
    } catch (e) {}
  }

  // ---------- Lectura de números (acepta coma o punto decimal) ----------
  function parseNum(raw, money) {
    var s = String(raw).trim().replace(/[\s$%]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (money && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    return parseFloat(s);
  }
  function fmtInput(v) { return String(Number(v.toFixed(4))).replace('.', ','); }

  // Lee un campo; si es inválido lo marca en rojo y usa el valor por omisión
  function num(id, min, max, opts) {
    opts = opts || {};
    var el = $(id), v = parseNum(el.value, el.hasAttribute('data-money'));
    var bad = !isFinite(v) || v < min || v > max;
    el.closest('.wrap').classList.toggle('err', bad && el.value.trim() !== '');
    if (!isFinite(v)) v = opts.def != null ? opts.def : min;
    v = Math.min(Math.max(v, min), max);
    return opts.int ? Math.floor(v) : v;
  }

  function toDisplay(tna) { return state.mode === 'tna' ? tna * 100 : tna * 100 * 30 / 365; }
  function fromInput(v) { return state.mode === 'tna' ? v / 100 : v / 100 * 365 / 30; }
  function writeRateInputs() {
    RATE_IDS.forEach(function (id) { $(id).value = fmtInput(toDisplay(state.tna[id])); $(id).closest('.wrap').classList.remove('err'); });
    document.querySelectorAll('.rate-lbl').forEach(function (e) { e.textContent = e.dataset.name + (state.mode === 'tna' ? ' nominal anual' : ' mensual'); });
    document.querySelectorAll('.rate-unit').forEach(function (e) { e.textContent = state.mode === 'tna' ? '% TNA' : '% por mes'; });
  }

  function read() {
    var days = num('days', 1, 3650, { int: true, def: 90 }), infl = num('infl', -50, 100, { def: 0 }) / 100;
    return {
      capital: num('capital', 0, 1e12, { def: 0 }), days: days, infl: infl,
      ap: num('aporte', 0, 1e12, { def: 0 }), apInfl: radio('apmode') === 'infl',
      cuentaTna: state.tna['r-cuenta'], pfTna: state.tna['r-pf'], uvaTna: state.tna['r-uva'], loanTna: state.tna['r-loan'],
      usd0: num('usd-now', 0.01, 1e12, { def: 1 }), usd1: num('usd-end', 0.01, 1e12, { def: 1 }), usdInfl: num('usd-infl', -50, 1000, { def: 0 }) / 100,
      uvaT: +radio('uvaterm'), uvaM: radio('uvasrc') === 'infl' ? infl : num('uva-var', -50, 100, { def: 0 }) / 100,
      cuotas: Math.max(1, Math.floor(days / 30)), pfAcc: radio('pfmode') === 'acc', dest: radio('dest'), ltype: radio('ltype'),
      imp: radio('imp'), impFrom: num('imp-from', 1, 1000, { int: true, def: 1 }), impRec: num('imp-rec', 0, 100, { def: 0 }) / 100,
      view: radio('view') || 'nom', gain: radio('metric') === 'gain'
    };
  }

  // Los cálculos viven en src/calc.js
  var schedule = SimCalc.schedule, simulate = SimCalc.simulate, needRate = SimCalc.needRate;

  // ---------- Formato ----------
  function money(n, big) {
    var dg = big ? 0 : 2;
    return '$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: dg, maximumFractionDigits: dg }).format(n);
  }
  function signed(n, big) { return (n < -0.004 ? '−' : '+') + money(Math.abs(n), big); }
  function pct(n, dg) {
    dg = dg == null ? 1 : dg;
    return new Intl.NumberFormat('es-AR', { minimumFractionDigits: dg, maximumFractionDigits: dg }).format(n) + '%';
  }
  function pctShort(n) { return new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n) + '%'; }
  function rateTxt(tna) { return state.mode === 'tna' ? pctShort(tna * 100) + ' TNA' : pctShort(tna * 100 * 30 / 365) + ' mensual'; }
  function usdFmt(n, dg) { return 'US$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: dg, maximumFractionDigits: dg }).format(n); }
  var tipFmt = function (v) { return money(v, false); }, curView = 'nom';
  function usdAmt(n) { return 'US$ ' + new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n); }
  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }

  function cuotaText(p, s, big) {
    var L = s.sched, n = L.length;
    if (p.days < 30) return 'Con menos de 30 días no llegás a cobrar ninguna cuota.';
    var total = L.reduce(function (a, x) { return a + x.cuota; }, 0);
    var tail = ' Total pactado: <b>' + money(total, big) + '</b>.';
    if (p.ltype === 'fr') return '<b>' + n + (n === 1 ? ' cuota' : ' cuotas') + '</b> fijas de <b>' + money(L[0].cuota, big) + '</b>.' + tail;
    if (p.ltype === 'al') return n === 1 ? 'Una sola cuota de <b>' + money(L[0].cuota, big) + '</b>.'
      : '<b>' + n + ' cuotas</b> que bajan de <b>' + money(L[0].cuota, big) + '</b> a <b>' + money(L[n - 1].cuota, big) + '</b>.' + tail;
    return n === 1 ? 'Una sola cuota de <b>' + money(L[0].cuota, big) + '</b> con capital e interés.'
      : '<b>' + (n - 1) + (n === 2 ? ' cuota' : ' cuotas') + '</b> de solo interés de <b>' + money(L[0].cuota, big) + '</b> y una última de <b>' + money(L[n - 1].cuota, big) + '</b> con el capital.' + tail;
  }

  // ---------- Gráfico ----------
  var chart = null;
  function points(arr) { return arr.map(function (y, x) { return { x: x, y: y }; }); }

  function applyTheme() {
    if (!chart) return;
    var muted = css('--muted'), line = css('--line'), ink = css('--ink'), surface = css('--surface');
    chart.data.datasets.forEach(function (ds, i) { ds.borderColor = css(VARS[i]); ds.backgroundColor = css(VARS[i]); ds.pointHoverBorderColor = surface; });
    var o = chart.options;
    o.scales.x.ticks.color = muted; o.scales.y.ticks.color = muted;
    o.scales.y.grid.color = line; o.scales.x.border.color = line;
    o.scales.x.title.color = muted;
    o.plugins.tooltip.backgroundColor = ink; o.plugins.tooltip.titleColor = surface; o.plugins.tooltip.bodyColor = surface;
    chart.update('none');
  }

  function applyVisibility(hasChart) {
    if (chart) { state.visible.forEach(function (v, i) { chart.setDatasetVisibility(i, v); }); chart.update('none'); }
    $('t-infl').setAttribute('aria-pressed', String(state.visible[INFL]));
    if (hasChart) $('empty').hidden = state.visible.some(Boolean);
    $('t-all').hidden = state.visible.every(Boolean);
  }

  // ---------- Render ----------
  var CHECK = '<svg viewBox="0 0 10 10" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.2 4.2 7.4 8 2.8"/></svg>';
  var STATUS = { ok: null, int: ['int', 'Solo interés'], bad: ['bad', 'No paga'] };

  function render() {
    var p = read(), s = simulate(p), N = p.days, tnaMode = state.mode === 'tna';
    var big = p.capital >= 10000 || p.ap >= 10000;
    var impOn = p.imp !== 'none', impActive = impOn && p.impFrom <= p.cuotas;

    // ----- Datos base -----
    document.querySelectorAll('.preset').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.d === N)); });
    var meses = N / 30;
    $('days-hint').textContent = (meses >= 1 ? '≈ ' + new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(meses) + (meses < 1.05 ? ' mes' : ' meses') + ' · ' : '') +
      'inflación acumulada ' + pct((Math.pow(1 + p.infl, meses) - 1) * 100, 1);
    $('ap-mode-box').hidden = p.ap <= 0;
    $('ap-hint').textContent = p.apInfl
      ? 'Crece con la inflación: el último aporte sería de ' + money(p.ap * Math.pow(1 + p.infl, Math.floor(N / 30)), big) + '.'
      : 'Siempre el mismo monto, que con la inflación vale cada vez menos.';
    $('mode-hint').textContent = tnaMode ? 'Al pasar a mensual, cada tasa se convierte a su equivalente.' : 'Cada tasa mensual se aplica cada 30 días.';

    // ----- Alternativas: ayudas y resúmenes -----
    function tea(rp, n) { return (Math.pow(1 + rp, n) - 1) * 100; }
    $('cuenta-hint').textContent = (tnaMode ? 'Rinde ' + pct((Math.pow(1 + s.dr, 30) - 1) * 100, 2) + ' cada 30 días' : 'Equivale a TNA ' + pct(p.cuentaTna * 100, 2)) + ' · TEA ' + pct(tea(s.dr, 365));
    $('pf-rate-hint').textContent = (tnaMode ? 'Paga ' + pct(s.pfR * 100, 2) + ' cada 30 días' : 'Equivale a TNA ' + pct(p.pfTna * 100, 2)) + ' · TEA ' + pct(tea(s.pfR, 365 / 30));
    $('uva-rate-hint').textContent = (tnaMode ? 'Suma ' + pct(p.uvaTna * p.uvaT / 365 * 100, 2) + ' por cada plazo de ' + p.uvaT + ' días' : 'Equivale a TNA ' + pct(p.uvaTna * 100, 2)) + ', encima de la UVA';
    $('loan-rate-hint').textContent = (tnaMode ? 'Cobrás ' + pct(s.r * 100, 2) + ' cada 30 días sobre el saldo' : 'Equivale a TNA ' + pct(p.loanTna * 100, 2)) + ' · TEA ' + pct(tea(s.r, 365 / 30));
    $('pf-hint').textContent = p.pfAcc ? 'El interés se suma al capital y el mes siguiente rinde más.' : 'El interés se cobra aparte y el capital se mantiene igual.';
    $('ltype-hint').textContent = {
      fr: 'La cuota es la misma todos los meses. Al principio casi todo es interés y la parte de capital es chica; con los meses se invierte. Es el más común en créditos personales.',
      al: 'Te devuelven el mismo capital todos los meses y el interés se calcula sobre lo que queda, así que las cuotas arrancan más altas y bajan. Recuperás el capital más rápido y cobrás menos interés en total.',
      am: 'Cobrás solo el interés todos los meses y el capital vuelve completo en la última cuota. Es el que más interés total paga, pero recuperás la plata recién al final.'
    }[p.ltype];
    $('dest-hint').textContent = p.dest === 'cuenta'
      ? 'Cada cuota entra a la cuenta remunerada el día que la cobrás, con su tasa.'
      : 'Cada cuota arranca un plazo fijo el día que la cobrás, con la tasa y la modalidad del plazo fijo.';
    $('cuota-info').innerHTML = cuotaText(p, s, big);

    $('uva-own-box').hidden = radio('uvasrc') !== 'own';
    $('uva-info').innerHTML = 'Cada ' + p.uvaT + ' días el capital crece <b>' + pct((s.uvaGrow - 1) * 100, 2) + '</b> (UVA ' + pct((Math.pow(1 + p.uvaM, p.uvaT / 30) - 1) * 100, 2) + ' más la tasa) y se renueva.' +
      (N < p.uvaT ? ' Con ' + N + ' días no llegás al primer vencimiento: la curva muestra el valor devengado, pero si lo cancelás antes el banco puede pagarte menos.' : '');

    var usdVar = (p.usd1 / p.usd0 - 1) * 100;
    var usdMonthly = p.usd1 > 0 ? (Math.pow(p.usd1 / p.usd0, 30 / N) - 1) * 100 : -100;
    var realPesos = (p.usd1 / p.usd0 / Math.pow(1 + p.infl, N / 30) - 1) * 100;
    var evenPrice = p.usd0 * Math.pow(1 + p.infl, N / 30);
    var usdLoss = (1 / Math.pow(1 + p.usdInfl, N / 365) - 1) * 100;
    function sgnPct(v, dg) { return (v < 0 ? '−' : '+') + pct(Math.abs(v), dg); }
    function cls(v) { return v < -0.005 ? ' class="neg"' : v > 0.005 ? ' class="up"' : ''; }
    $('usd-info').innerHTML =
      '<div><dt>Comprás hoy</dt><dd>' + usdAmt(p.capital / p.usd0) + '</dd></div>' +
      '<div><dt>Variación del dólar</dt><dd>' + sgnPct(usdVar, 1) + '<small>' + pct(usdMonthly, 2) + ' por mes</small></dd></div>' +
      '<div><dt>Inflación en pesos</dt><dd>' + sgnPct((Math.pow(1 + p.infl, N / 30) - 1) * 100, 1) + '</dd></div>' +
      '<div><dt>Resultado en pesos de hoy</dt><dd' + cls(realPesos) + '>' + sgnPct(realPesos, 1) + '<small>empata a ' + money(evenPrice, evenPrice >= 1000) + '</small></dd></div>' +
      '<div><dt>Poder de compra del dólar</dt><dd' + cls(usdLoss) + '>' + sgnPct(usdLoss, 2) + '<small>por inflación en US$</small></dd></div>';

    $('imp-fields').hidden = !impOn;
    $('imp-box').classList.toggle('alert', impOn);
    $('imp-of').textContent = 'de ' + p.cuotas;
    $('imp-hint').textContent = {
      none: 'El deudor paga todas las cuotas en fecha.',
      int: 'Desde esa cuota te paga solo el interés y el capital queda adeudado.',
      all: 'Desde esa cuota no te paga más nada.'
    }[p.imp] + (impOn && !impActive ? ' Esa cuota cae después del final de la simulación.' : '');

    $('sum-cuenta').textContent = rateTxt(p.cuentaTna) + ' · interés diario';
    $('sum-pf').textContent = rateTxt(p.pfTna) + ' · ' + (p.pfAcc ? 'acumulado' : 'no acumulado');
    $('sum-uva').textContent = 'UVA ' + (radio('uvasrc') === 'infl' ? '= inflación' : pctShort(p.uvaM * 100) + ' por mes') + ' + ' + rateTxt(p.uvaTna) + ' · ' + p.uvaT + ' días';
    $('sum-usd').textContent = money(p.usd0, p.usd0 >= 1000) + ' → ' + money(p.usd1, p.usd1 >= 1000);
    $('sum-loan').textContent = rateTxt(p.loanTna) + ' · ' + LTYPE[p.ltype].toLowerCase() + ' · ' + p.cuotas + (p.cuotas === 1 ? ' cuota' : ' cuotas') +
      (impActive ? ' · impago desde cuota ' + p.impFrom : '');

    // ----- Series según la vista -----
    var D = function (d) { return Math.pow(1 + p.infl, d / 30); };
    var isReal = p.view === 'real', isUsd = p.view === 'usd';
    var P = function (d) { return p.usd0 + (p.usd1 - p.usd0) * d / N; };
    var U = function (d) { return Math.pow(1 + p.usdInfl, d / 365); };
    var conv = isReal ? function (v, d) { return v / D(d); } : isUsd ? function (v, d) { return v / P(d) / U(d); } : function (v) { return v; };
    var base = isReal ? s.contribReal : isUsd ? s.contribUsd : s.contrib;
    var view = s.series.map(function (arr) { return arr.map(conv); });
    var ud = Math.abs(base[N]) < 10 ? 4 : 2;
    var fv = isUsd ? function (v) { return usdFmt(v, ud); } : function (v) { return money(v, big); };
    var fs = function (v) { return (v < -1e-9 && fv(Math.abs(v)) !== fv(0) ? '−' : '+') + fv(Math.abs(v)); };
    tipFmt = isUsd ? fv : function (v) { return money(v, false); };
    curView = p.view;
    var chartSeries = p.gain ? view.map(function (arr) { return arr.map(function (v, d) { return v - base[d]; }); }) : view;

    // ----- Tarjetas -----
    var put = base[N];
    var finals = view.slice(0, 6).map(function (a) { return a[N]; });
    var max = -Infinity; finals.forEach(function (f, i) { if (state.visible[i] && f > max) max = f; });
    var tops = [];
    var tol = isUsd ? Math.abs(max) * 1e-5 : 0.005;
    finals.forEach(function (f, i) { if (state.visible[i] && Math.abs(f - max) < tol) tops.push(i); });
    var bestIdx = tops.length === 1 ? tops[0] : -1;
    var impTag = impActive ? ' · con impago' : '';
    var subs = [
      'Interés diario',
      p.pfAcc ? 'Interés acumulado' : 'Interés aparte',
      'UVA + ' + pctShort(p.uvaTna * 100) + ' · ' + p.uvaT + ' días',
      usdAmt(s.dollars) + ' a ' + money(p.usd1, p.usd1 >= 1000),
      LTYPE[p.ltype] + ' · en ' + (p.dest === 'cuenta' ? 'cuenta' : 'plazo fijo') + impTag,
      LTYPE[p.ltype] + ' · cuotas quietas' + impTag
    ];
    $('out-title').textContent = (isReal ? 'En pesos de hoy, día ' : isUsd ? 'En dólares de hoy, día ' : 'Capital al día ') + N + (p.ap > 0 ? ' · pusiste ' + money(s.contrib[N], big) : '');
    $('cards').innerHTML = finals.map(function (f, i) {
      var gain = f - put, g = put > 0 ? gain / put * 100 : 0;
      var eps = isUsd ? Math.max(put, 1e-9) * 1e-5 : 0.004;
      var neg = gain < -eps, up = gain > eps;
      return '<button type="button" class="card ' + KEYS[i] + (i === bestIdx ? ' best' : '') + '" data-i="' + i + '" aria-pressed="' + state.visible[i] + '">' +
        '<span class="top"><span class="sw">' + CHECK + '</span><span class="nm">' + esc(NAMES[i]) + '</span></span>' +
        '<span class="val">' + fv(f) + '</span>' +
        '<span class="gain' + (neg ? ' neg' : up ? ' up' : '') + '">' + fs(gain) + ' · ' + (neg ? '−' : '') + pct(Math.abs(g)) + '</span>' +
        '<span class="sub">' + esc(subs[i]) + '</span>' +
        (i === bestIdx ? '<span class="badge">Mayor</span>' : '') + '</button>';
    }).join('');

    // ----- Frase resumen -----
    var need = s.series[INFL][N];
    if (bestIdx >= 0) {
      $('verdict').innerHTML = 'A ' + N + ' días, lo que más rinde es <strong>' + esc(NAMES[bestIdx].toLowerCase()) + '</strong>: <strong class="num">' + money(s.series[bestIdx][N], big) + '</strong>' +
        (isReal || isUsd ? ' (<strong class="num">' + fv(finals[bestIdx]) + '</strong> en ' + (isUsd ? 'dólares' : 'pesos') + ' de hoy)' : '') + '. ' +
        (p.infl > 0 ? 'Para no perder contra la inflación necesitás <strong class="num">' + money(need, big) + '</strong>.' : '');
    } else {
      $('verdict').textContent = 'Compará cuánto crece tu plata día a día.';
    }

    // ----- Tasa mínima sin reinvertir -----
    $('be-day').textContent = N;
    if (N < 30) {
      $('be-list').innerHTML = '';
      $('be-sum').textContent = 'Con menos de 30 días no hay cuotas, así que la tasa no cambia nada.';
    } else {
      var targets = [[INFL, 'No perder contra la inflación'], [0, 'Igualar la cuenta remunerada'], [1, 'Igualar el plazo fijo'], [2, 'Igualar el plazo fijo UVA'], [3, 'Igualar el dólar']];
      var worst = null, anyNull = false;
      $('be-list').innerHTML = targets.map(function (t) {
        var nr = needRate(p, s.series[t[0]][N]);
        if (nr === null) {
          anyNull = true;
          return '<div class="be-row ' + KEYS[t[0]] + '"><span class="nm"><span class="dot"></span>' + t[1] + '</span><span class="rt">Ninguna tasa alcanza</span><span class="pill bad">Sin tasa</span></div>';
        }
        if (worst === null || nr > worst) worst = nr;
        var disp = Math.ceil(toDisplay(nr) * 100 - 1e-6) / 100;
        var useTna = fromInput(disp);
        var main = pct(disp, 2) + (tnaMode ? ' TNA' : ' mensual');
        var alt = tnaMode ? pct(nr * 100 * 30 / 365, 2) + ' mensual' : pct(nr * 100, 2) + ' TNA';
        var ok = p.loanTna >= nr - 1e-9;
        var gap = toDisplay(nr) - toDisplay(p.loanTna);
        var cur = Math.abs(p.loanTna - useTna) < 1e-9;
        return '<div class="be-row ' + KEYS[t[0]] + (cur ? ' cur' : '') + '"><span class="nm"><span class="dot"></span>' + t[1] + '</span>' +
          '<span class="rt">' + main + '<small>' + alt + '</small></span>' +
          (ok ? '<span class="pill ok">Alcanza</span>' : '<span class="pill bad">Faltan ' + pct(gap, 2).replace('%', '') + ' pts</span>') +
          '<button type="button" class="mini" data-v="' + useTna + '" aria-label="Usar ' + main + ' en el préstamo">Usar</button></div>';
      }).join('');
      $('be-sum').innerHTML = (worst === null ? 'Con este impago ninguna tasa compensa la pérdida.' :
        'Hoy cobrás <b>' + rateTxt(p.loanTna) + '</b>. ' + (p.loanTna >= worst - 1e-9 && !anyNull ? 'Sin reinvertir, el préstamo le gana a todas.' : 'Para ganarle a todas sin reinvertir necesitás <b>' + pct(Math.ceil(toDisplay(worst) * 100 - 1e-6) / 100, 2) + (tnaMode ? ' TNA' : ' mensual') + '</b>' + (anyNull ? ', salvo a las que ninguna tasa alcanza' : '') + '.')) +
        (impActive ? ' Ya incluye el impago que cargaste.' : '');
    }

    // ----- Cronograma -----
    var rows = s.rows, tot = { it: 0, cp: 0, paid: 0, pact: 0 };
    $('sched-sub').textContent = rows.length ? LTYPE[p.ltype] + ' · ' + rows.length + (rows.length === 1 ? ' cuota' : ' cuotas') + ' · ' + pct(s.r * 100, 2) + ' cada 30 días' : '';
    var withImp = rows.some(function (x) { return x.status !== 'ok'; });
    var cols = withImp ? 8 : 6;
    $('sched-head').innerHTML = '<tr><th>Cuota</th><th>Día</th>' + (withImp ? '<th>Pactada</th>' : '') +
      '<th>Interés</th><th>Capital</th><th>' + (withImp ? 'Recibís' : 'Cuota') + '</th><th>Saldo</th>' + (withImp ? '<th class="st">Impago</th>' : '') + '</tr>';
    $('sched-body').innerHTML = rows.length ? rows.map(function (x) {
      tot.it += x.it; tot.cp += x.cp; tot.paid += x.paid; tot.pact += x.pact;
      var st = STATUS[x.status];
      return '<tr><td>' + x.k + '</td><td>' + x.d + '</td>' + (withImp ? '<td class="dim">' + money(x.pact, big) + '</td>' : '') +
        '<td>' + money(x.it, big) + '</td><td>' + money(x.cp, big) + '</td><td>' + money(x.paid, big) + '</td><td>' + money(x.owed, big) + '</td>' +
        (withImp ? '<td class="st">' + (st ? '<span class="pill ' + st[0] + '">' + st[1] + '</span>' : '') + '</td>' : '') + '</tr>';
    }).join('') : '<tr><td colspan="' + cols + '" style="text-align:left;color:var(--muted)">Con menos de 30 días no hay cuotas.</td></tr>';
    $('sched-foot').innerHTML = rows.length ? '<tr><td>Total</td><td></td>' + (withImp ? '<td>' + money(tot.pact, big) + '</td>' : '') + '<td>' + money(tot.it, big) + '</td><td>' + money(tot.cp, big) + '</td><td>' + money(tot.paid, big) + '</td><td>' + money(s.owed, big) + '</td>' + (withImp ? '<td></td>' : '') + '</tr>' : '';
    var sum = rows.length ? 'En total recibirías <b>' + money(tot.it, big) + '</b> de interés y <b>' + money(tot.cp, big) + '</b> de capital.' : '';
    if (rows.length && s.owed > 0.004) {
      sum += ' Quedarían <b>' + money(s.owed, big) + '</b> de capital sin devolver' + (s.defaulted ? '; si recuperás el ' + pct(p.impRec * 100, 0) + ', perderías <b>' + money(s.owed * (1 - p.impRec), big) + '</b>.' : '.');
    }
    $('sched-sum').innerHTML = sum;

    // ----- Gráfico -----
    if (typeof Chart === 'undefined') {
      $('empty').hidden = false;
      $('empty').textContent = 'No se pudo cargar el gráfico. Revisá tu conexión y recargá la página.';
      applyVisibility(false);
      return;
    }
    var step = 30 * Math.max(1, Math.ceil(N / 30 / 7));
    if (!chart) {
      chart = new Chart($('chart'), {
        type: 'line',
        data: {
          datasets: NAMES.map(function (n, i) {
            var isInfl = i === INFL;
            return {
              label: n, data: points(chartSeries[i]), parsing: false,
              borderWidth: isInfl ? 1.5 : 2.25, borderDash: isInfl ? [5, 5] : undefined,
              pointRadius: 0, pointHoverRadius: isInfl ? 0 : 4.5, pointHoverBorderWidth: 2,
              tension: 0, order: isInfl ? 10 : i
            };
          })
        },
        options: {
          responsive: true, maintainAspectRatio: false, animation: false,
          interaction: { mode: 'index', intersect: false },
          layout: { padding: { top: 6, right: 6 } },
          scales: {
            x: { type: 'linear', min: 0, max: N, title: { display: true, text: 'Días', font: { size: 11 } },
                 ticks: { stepSize: step, maxRotation: 0, font: { size: 11 } }, grid: { display: false }, border: {} },
            y: { grace: '3%', ticks: { font: { size: 11 }, padding: 6, maxTicksLimit: 7, callback: function (val) { return curView === 'usd' ? new Intl.NumberFormat('es-AR', { maximumFractionDigits: Math.abs(val) < 10 ? 4 : 2 }).format(val) : new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 2 }).format(val); } }, grid: { drawTicks: false }, border: { display: false } }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              padding: 9, boxPadding: 4, usePointStyle: true, cornerRadius: 8, bodyFont: { size: 12 }, titleFont: { size: 12 },
              itemSort: function (a, b) { return b.parsed.y - a.parsed.y; },
              callbacks: {
                title: function (items) { return 'Día ' + items[0].parsed.x; },
                label: function (c) { return ' ' + NAMES[c.datasetIndex] + ': ' + (radio('metric') === 'gain' ? (c.parsed.y < 0 ? '−' : '+') + tipFmt(Math.abs(c.parsed.y)) : tipFmt(c.parsed.y)); },
                labelPointStyle: function () { return { pointStyle: 'rectRounded', rotation: 0 }; }
              }
            }
          }
        }
      });
    } else {
      chart.data.datasets.forEach(function (ds, i) { ds.data = points(chartSeries[i]); });
      chart.options.scales.x.max = N;
      chart.options.scales.x.ticks.stepSize = step;
    }
    $('chart').setAttribute('aria-label', (p.gain ? 'Ganancia' : 'Capital') + ' por día de cada alternativa');
    applyTheme();
    applyVisibility(true);
  }

  function toggle(i) { state.visible[i] = !state.visible[i]; save(); render(); }
  function syncAltsButton() {
    var all = Array.prototype.every.call(document.querySelectorAll('details.alt'), function (d) { return d.open; });
    $('toggle-alts').textContent = all ? 'Cerrar todas' : 'Abrir todas';
  }

  // ---------- Eventos ----------
  FIELD_IDS.forEach(function (id) { $(id).addEventListener('input', function () { render(); save(); }); });
  RATE_IDS.forEach(function (id) {
    $(id).addEventListener('input', function () {
      var v = parseNum($(id).value, false);
      var bad = !isFinite(v) || v < 0 || v > 100000;
      $(id).closest('.wrap').classList.toggle('err', bad && $(id).value.trim() !== '');
      if (!bad) { state.tna[id] = fromInput(v); render(); save(); }
    });
    $(id).addEventListener('blur', writeRateInputs);
  });
  document.querySelectorAll('input[name=ratemode]').forEach(function (el) {
    el.addEventListener('change', function () { state.mode = radio('ratemode'); writeRateInputs(); render(); save(); });
  });
  document.querySelectorAll('input[type=radio]:not([name=ratemode])').forEach(function (el) { el.addEventListener('change', function () { render(); save(); }); });

  $('presets').addEventListener('click', function (e) {
    var b = e.target.closest('.preset'); if (!b) return;
    $('days').value = b.dataset.d; render(); save();
  });
  $('cards').addEventListener('click', function (e) { var el = e.target.closest('.card'); if (el) toggle(+el.dataset.i); });
  $('t-infl').addEventListener('click', function () { toggle(INFL); });
  $('t-all').addEventListener('click', function () { state.visible = state.visible.map(function () { return true; }); save(); render(); });
  $('be-list').addEventListener('click', function (e) {
    var btn = e.target.closest('.mini'); if (!btn) return;
    state.tna['r-loan'] = +btn.dataset.v; writeRateInputs(); render(); save();
  });

  document.querySelectorAll('details.alt').forEach(function (d) {
    d.addEventListener('toggle', function () { state.open[d.dataset.key] = d.open; syncAltsButton(); save(); });
  });
  $('toggle-alts').addEventListener('click', function () {
    var ds = document.querySelectorAll('details.alt');
    var open = !Array.prototype.every.call(ds, function (d) { return d.open; });
    ds.forEach(function (d) { d.open = open; });
  });

  $('reset').addEventListener('click', function () {
    FIELD_IDS.forEach(function (id) { $(id).value = DEFAULTS.fields[id]; $(id).closest('.wrap').classList.remove('err'); });
    RADIOS.forEach(function (n) { setRadio(n, DEFAULTS.radios[n]); });
    state.mode = 'tna'; state.tna = Object.assign({}, DEF_TNA);
    state.visible = state.visible.map(function () { return true; });
    writeRateInputs(); render(); save();
  });

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', applyTheme);
  }
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------- Inicio ----------
  load();
  document.querySelectorAll('details.alt').forEach(function (d) { d.open = !!state.open[d.dataset.key]; });
  syncAltsButton();
  writeRateInputs();
  render();
})();
