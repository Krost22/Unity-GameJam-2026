// Pruebas de lógica pura (sin navegador): carga los sistemas en una VM de Node y comprueba
// fórmulas, límites, COBRAR, la PISTA, el plazo de la deuda, el fin de partida y el equilibrio.
// Uso: node tools/test/logic.test.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const FILES = [
  'js/core/sn.js', 'js/core/events.js', 'js/core/i18n.js',
  'js/data/markets.js', 'js/data/events.js', 'js/data/simulation.js', 'js/data/progression.js', 'js/data/luck.js',
  'js/data/cipher.js', 'js/data/academy.js', 'js/data/laundry.js', 'js/data/casino.js', 'js/data/story.js', 'js/data/chat.js', 'js/data/finale.js',
  'js/core/state.js',
  'js/systems/economy.js', 'js/systems/academy.js', 'js/systems/laundry.js', 'js/systems/casino.js', 'js/systems/life.js', 'js/systems/world.js', 'js/systems/time.js', 'js/systems/debt.js', 'js/systems/market-sim.js',
  'js/systems/trading.js', 'js/systems/unlocks.js', 'js/systems/upgrades.js', 'js/systems/save.js',
  'js/systems/cipher.js', 'js/systems/luck.js', 'js/systems/shopwatch.js', 'js/ui/keywords.js',
];
const SCRIPTS = FILES.map((f) => new vm.Script(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f }));

// opts.real: la partida empieza como en el juego, solo con ×1. Si no, las pruebas de fórmulas ya tienen
// el MULTIPLICADOR al máximo (×2, ×5 y ×10).
function load(opts = {}) {
  const store = {};
  const ctx = {
    console, Math, JSON, Date, Promise, setTimeout,
    location: { search: '' },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const s of SCRIPTS) s.runInContext(ctx);
  ctx.SN.__store = store; // para comprobar lo que se guarda
  if (!opts.real) {
    const st = ctx.SN.State, newRun = st.newRun;
    st.newRun = function (...a) { const r = newRun.apply(this, a); r.upgrades.multiplicador = 3; return r; };
  }
  return ctx.SN;
}

let failed = 0, passed = 0;
function ok(cond, msg) {
  if (cond) passed++;
  else { failed++; console.log('  FALLO:', msg); }
}
const near = (a, b, eps = 0.011) => Math.abs(a - b) <= eps;
// El mayor multiplicador comprado que no pase de `want` (×1 siempre está)
const bestLev = (SN, want) => SN.Data.sim.leverages.map((l) => l.value).filter((v) => v <= want && SN.Trading.leverageAvailable(v)).pop() || 1;

// 1) Fórmula de la operación y límites
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  ok(run.capital === 100 && run.debt.amount === 250 && run.debt.deadlineDay === 7, 'estado inicial: $100, deuda $250, 7 días');
  ok(SN.Unlocks.isUnlocked('salud') && !SN.Unlocks.isUnlocked('tecno'), 'solo Salud desbloqueado');
  run.form = { amount: 500, leverage: 1 };
  SN.Trading.clampForm();
  ok(run.form.amount === 100, 'no se puede invertir más que el capital');
  run.form = { amount: 5, leverage: 1 };
  SN.Trading.clampForm();
  ok(run.form.amount === SN.Data.sim.minInvestment, `la apuesta mínima es ${SN.Data.sim.minInvestment}`);
  run.form = { amount: 60, leverage: 2 };
  const p = SN.Trading.open(1);
  ok(p && run.capital === 40 && run.committed === 60 && p.amount === 60, 'el dinero queda comprometido al abrir');
  ok(SN.Trading.open(1) === null, 'no se pueden abrir dos operaciones a la vez');
  ok(p.total === SN.Data.markets[0].candles, 'la operación dura las velas del mercado');
  const expected = p.liquidated ? -60 : Math.round(Math.max(-60, 60 * ((p.exit - p.entry) / p.entry) * 1 * 2));
  const r = SN.Trading.close();
  ok(near(r.pnl, expected), `P/L según la fórmula, en dólares enteros (${r.pnl} vs ${expected.toFixed(2)})`);
  ok(near(run.capital, 100 + r.pnl) && run.committed === 0, 'capital final = inicial + P/L');
  ok(run.turn === 1, 'operar consume un turno');
  ok(SN.Trading.close() === null, 'cerrar dos veces no hace nada');
}

// 2) Regresión: la apuesta comprometida y la de la posición son la misma aunque el formulario se recalcule
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  run.form = { amount: 50, frac: 0.5, leverage: 2 };
  // La interfaz recalcula la apuesta (50% del capital) cada vez que cambia el capital
  SN.Events.on('capital:changed', () => { if (!run.position) run.form.amount = Math.floor(run.capital * run.form.frac * 100) / 100; });
  const p = SN.Trading.open(1);
  ok(p.amount === 50 && run.committed === 50, `apuesta comprometida = apuesta de la operación (${p.amount} / ${run.committed})`);
  SN.Trading.close();
  ok(run.committed === 0, 'no queda dinero comprometido fantasma');
}

// 3) BAJA gana si el precio baja; pérdida limitada a lo invertido; liquidación con x10
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  run.flags.debtPaid = true;
  let shortWins = 0, shortTrades = 0, minPnl = 0, liq = 0, negCapital = false;
  for (let i = 0; i < 400; i++) {
    run.capital = 100; run.position = null; run.committed = 0;
    run.form = { amount: 100, leverage: 10 };
    const p = SN.Trading.open(-1);
    const res = SN.Trading.close();
    shortTrades++;
    if (p.liquidated || res.pnl === 0 || (p.exit < p.entry) === (res.pnl > 0)) shortWins++; // 0 = movimiento de centavos
    minPnl = Math.min(minPnl, res.pnl);
    if (p.liquidated) liq++;
    if (run.capital < 0) negCapital = true;
  }
  ok(shortWins === shortTrades, 'en BAJA se gana cuando el precio baja');
  ok(minPnl >= -100, `la pérdida nunca supera lo invertido (mín ${minPnl})`);
  ok(liq > 0, `con x10 hay liquidaciones (${liq}/400)`);
  ok(!negCapital, 'el capital nunca es negativo');
}

// 4) COBRAR: el dinero entra al momento, al precio que se ve, y el mercado sigue sin ti
{
  const SN = load();
  SN.Luck.today = () => null; // sin días de la suerte: aquí se comprueba el dinero exacto
  SN.State.newRun();
  const run = SN.State.run;
  let allGood = true, compared = 0;
  for (let i = 0; i < 200; i++) {
    run.capital = 100; run.position = null; run.committed = 0;
    run.form = { amount: 50, leverage: 2 };
    const p = SN.Trading.open(1);
    const h = run.markets.salud.history;
    const seen = Math.min(5, p.candles - 1);
    const price = h[h.length - p.candles + seen - 1].c;
    const r = SN.Trading.cashOut(price, seen);
    const want = Math.round(Math.max(-50, 50 * (price - p.entry) / p.entry * 2));
    if (!r || !near(r.pnl, want) || !near(run.capital, 100 + want) || run.committed !== 0) allGood = false;
    const r2 = SN.Trading.close();
    if (r2.pnl !== r.pnl || !near(run.capital, 100 + want)) allGood = false;
    if (typeof r.stayPnl === 'number') compared++;
  }
  ok(allGood, 'COBRAR paga al precio visto, una sola vez, sin dejar dinero comprometido');
  ok(compared === 200, 'COBRAR guarda lo que habría pasado si te quedabas');
}

// 5) Giros: solo en la zona de peligro (últimas velas) y la cámara lenta se marca en ellas
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  SN.Data.markets[0].twist.chance = 1;
  let inDanger = true, marked = 0, n = 0;
  for (let i = 0; i < 150; i++) {
    run.capital = 100; run.position = null; run.committed = 0;
    run.form = { amount: 20, leverage: 1 };
    const p = SN.Trading.open(i % 2 ? 1 : -1);
    const h = run.markets.salud.history.slice(-p.candles);
    const tw = h.findIndex((c) => c.tw);
    if (!p.liquidated) { n++; if (tw >= 0 && tw < p.total - SN.Data.sim.dangerCandles) inDanger = false; if (p.climax >= p.total - SN.Data.sim.dangerCandles) marked++; }
    SN.Trading.close();
  }
  ok(inDanger, 'los giros solo caen en las últimas velas');
  ok(marked / n > 0.9, `las velas de giro activan la cámara lenta (${marked}/${n})`);
}

// 6) La PISTA predice de verdad: más flechas, más aciertos
{
  const SN = load();
  const acc = { 0: [0, 0], 1: [0, 0], 2: [0, 0], 3: [0, 0] };
  for (let r = 0; r < 60; r++) {
    SN.State.newRun();
    const run = SN.State.run;
    for (let t = 0; t < 50; t++) {
      run.capital = 100; run.committed = 0; run.position = null; run.debt.paid = true;
      const h = SN.Market.hint('salud');
      run.form = { amount: 50, leverage: 1 };
      SN.Trading.open(h.dir || 1);
      const res = SN.Trading.close();
      acc[h.power][1]++;
      if (res.pnl > 0) acc[h.power][0]++;
    }
  }
  const rate = (k) => acc[k][0] / Math.max(1, acc[k][1]);
  console.log(`  aciertos de la pista: sin señal ${(rate(0) * 100).toFixed(0)}% · ▲ ${(rate(1) * 100).toFixed(0)}% · ▲▲ ${(rate(2) * 100).toFixed(0)}% · ▲▲▲ ${(rate(3) * 100).toFixed(0)}%`);
  ok(rate(1) > 0.6 && rate(2) > rate(1) && rate(3) > rate(2), 'cuantas más flechas, más fiable es la pista');
  ok(rate(0) < 0.62, 'sin pista clara es casi una moneda al aire');
}

// 7) Plazo de la deuda: pago automático, embargo o "ya no llegas"
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  let defaulted = null;
  SN.Events.on('debt:defaulted', (d) => { defaulted = d; });
  for (let i = 0; i < 21; i++) SN.Trading.skipTurn();
  ok(run.day === 8 && defaulted && run.debt.defaulted, 'tras 7 días sin pagar llega el embargo');

  const SN2 = load();
  SN2.State.newRun();
  SN2.State.run.capital = 300;
  let paid = null;
  SN2.Events.on('debt:paid', (d) => { paid = d; });
  for (let i = 0; i < 21; i++) SN2.Trading.skipTurn();
  ok(paid && paid.auto && SN2.State.run.capital === 50 && SN2.Debt.pendingBonus() === 75, 'si te alcanza al vencer, se cobra sola (el bono llega luego, con el encapuchado)');
  SN2.Debt.giveBonus(paid.debt);
  ok(SN2.State.run.capital === 50 + 75, 'y al dártelo él, se suma');

  const SN3 = load();
  SN3.State.newRun();
  const r3 = SN3.State.run;
  ok(SN3.Debt.turnsLeft() === 21 && !SN3.Debt.hopeless(), 'al empezar quedan 21 turnos y se puede llegar');
  Object.assign(r3, { day: 7, turn: 1, capital: 20 });
  ok(SN3.Debt.turnsLeft() === 2 && SN3.Debt.hopeless(), 'día 7, tarde, con $20: ya no se llega (fin de partida)');
  Object.assign(r3, { day: 7, turn: 2, capital: 90 });
  ok(!SN3.Debt.hopeless(), 'día 7, noche, con $90: todavía hay una última oportunidad');
  r3.capital = 260;
  ok(SN3.Debt.pay() && r3.debt.paid && r3.capital === 10 && SN3.Debt.giveBonus(r3.debt) === 75 && r3.capital === 10 + 75 && !SN3.Debt.hopeless(), 'pago anticipado de la deuda (+ bono de $75 al dártelo el encapuchado)');
  // La escalera: Pleyzeta pagada -> paso completado -> primer regalo (LÍMITE + una deuda)
  let ev = SN3.Unlocks.check();
  ok(ev && ev.type === 'done' && ev.step.id === 'pleyzeta', 'pagar la Pleyzeta completa el primer paso');
  ev = SN3.Unlocks.check();
  ok(ev && ev.type === 'gift' && SN3.Upgrades.isUnlocked('limite') && SN3.Upgrades.level('limite') === 0 && SN3.Debt.active() && r3.debt.amount === SN3.Data.stepById('regalo1').debt,
    'el regalo desbloquea LÍMITE (sin darte ningún nivel) y trae una deuda');
  ok(SN3.Unlocks.check() === null, 'con una deuda pendiente la escalera no avanza');
}

// 8) Mejoras y eventos
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  ok(!SN.Upgrades.isUnlocked('suerte') && !SN.Upgrades.buy('suerte'), 'al empezar no hay mejoras: llegan como "regalo"');
  run.gifts.suerte = true;
  run.capital = 500;
  const cred = Math.round(400 * (1 + SN.Data.credit.interest));
  ok(SN.Upgrades.buy('suerte') && run.capital === 500 && SN.Upgrades.value('suerte') === 1 && run.debt.id === 'pleyzeta' && run.debt.amount === 250 + cred,
    `tras el regalo, Suerte nivel 1 se compra a crédito: hoy $0 y $${cred} ($400 + intereses) se suman a la deuda abierta`);
  ok(!SN.Upgrades.buy('limite'), 'Límite bloqueado hasta su regalo');
  ok(SN.Trading.limit() === 250, 'límite base de inversión: $250');
  run.capital = 30;
  run.debt.deadlineDay = run.day;
  ok(!SN.Upgrades.canBuy('suerte').ok && SN.Upgrades.canBuy('suerte').reason === 'YA NO PODRÍAS PAGAR A TIEMPO', 'no se compra a crédito lo que ya no se podría pagar a tiempo');
  run.debt.amount = 0; run.debt.paid = true;
  run.capital = 75;
  const m = run.markets.salud;
  const shock = SN.Market.addEvent(m, SN.Data.marketEvents.salud[1]); // shock
  ok(SN.Market.hint('salud').move > SN.Market.forecast('salud').move - 1, 'la pista incluye los eventos conocidos');
  let resolved = 0;
  SN.Events.on('market:event-resolved', (n) => { resolved++; if (!n.art) resolved = -99; });
  SN.Trading.skipTurn();
  // (por su uid: al acabar el turno puede salir otra vez la misma noticia, y es otro evento)
  ok(resolved >= 1 && !m.events.includes(shock), 'los shocks se aplican y se publican (con su foto) en las velas siguientes');
}

// 10b) MULTIPLICADOR: al empezar solo ×1; ×2, ×5 y ×10 se compran a crédito, en orden (el tutorial presta su ×2)
{
  const SN = load({ real: true });
  SN.State.newRun();
  const run = SN.State.run, T = SN.Trading, Up = SN.Upgrades;
  ok(T.leverageAvailable(1) && !T.leverageAvailable(2) && !T.leverageAvailable(5) && !T.leverageAvailable(10), 'al empezar solo hay ×1');
  ok(Up.isUnlocked('multiplicador') && Up.canBuy('multiplicador').ok, 'el MULTIPLICADOR se puede comprar desde el principio (no es un regalo)');
  run.form = { amount: 50, leverage: 5 };
  ok(!T.validate().ok && /MULTIPLICADOR/.test(T.validate().reason), 'no se puede operar con un multiplicador que no has comprado');
  T.clampForm();
  ok(run.form.leverage === 1, 'el formulario vuelve a ×1 si eliges uno que no tienes');
  const d0 = run.debt.amount, cr = Up.creditCost('multiplicador');
  ok(Up.buy('multiplicador') && T.leverageAvailable(2) && !T.leverageAvailable(5) && run.capital === 100 && run.debt.amount === d0 + cr,
    `el ×2 a crédito: hoy $0 y +$${cr} a la deuda`);
  ok(Up.buy('multiplicador') && T.leverageAvailable(5) && !T.leverageAvailable(10), 'después el ×5...');
  run.capital = 5000;
  ok(Up.buy('multiplicador') && T.leverageAvailable(10) && !Up.next('multiplicador'), '...y por último el ×10');
  ok(Up.def('multiplicador').levels.every((l, i, a) => !i || l.cost > a[i - 1].cost), 'cada multiplicador cuesta más que el anterior');
  // El tutorial presta el ×2 (y nada más)
  const SN2 = load({ real: true });
  SN2.State.newRun();
  SN2.Tutorial = { active: true };
  ok(SN2.Trading.leverageAvailable(2) && !SN2.Trading.leverageAvailable(5), 'durante el tutorial el ×2 va prestado');
  SN2.Tutorial.active = false;
  ok(!SN2.Trading.leverageAvailable(2), 'acabado el tutorial, se devuelve');
}

// 11) Escalera de progresión: una cadena de deudas (al pagar una llega la siguiente), objetos clave con la
// oferta de FUTURO.exe
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run, U = SN.Unlocks;
  const drain = () => { const out = []; let e; while ((e = U.check())) out.push(e.type); return out.join(); };
  run.capital = 5000; // con dinero de sobra tampoco se salta ningún paso
  ok(drain() === '', 'con la Pleyzeta sin pagar no avanza nada (aunque tengas $5,000)');
  ok(!U.canBuyItem('tele').ok && U.canBuyItem('tele').locked, 'la tele no se puede comprar antes de su paso');
  run.capital = 253;
  SN.Debt.pay();
  ok(run.capital === 3 && run.debt.bonus === 75 && run.debt.bonusPending && SN.Debt.pendingBonus() === 75, `al saldar la Pleyzeta con $253 te quedan $3: el bono todavía no ha llegado (${run.capital})`);
  ok(SN.Debt.giveBonus(run.debt) === 75 && run.capital === 3 + 75 && run.debts.length === 0 && !run.debt.bonusPending, `el bono (30%) llega cuando te lo da el encapuchado: $78 (${run.capital})`);
  ok(SN.Debt.giveBonus(run.debt) === 0 && run.capital === 78 && SN.Debt.pendingBonus() === 0, 'el bono solo se entrega una vez');
  run.capital = 5000;
  ok(drain() === 'done,gift', 'tras la Pleyzeta llega el primer regalo');
  ok(SN.Data.chain.slice(0, -1).every((st) => st.kind !== 'goal'), 'no hay metas de dinero entre deudas: solo la final');
  ok(!U.isUnlocked('tecno'), 'Tecnología no se abre antes de su regalo, aunque tengas el dinero');
  SN.Debt.pay();
  ok(drain() === 'done' && U.step().id === 'tele', 'pagado el regalo, el siguiente paso es comprar la tele');
  ok(!U.canBuyItem('movil').ok && U.canBuyItem('movil').locked, 'los objetos clave van en orden');
  // Comprobar si se puede comprar no cambia nada
  const before = JSON.stringify([run.capital, run.owned, run.debt, run.step]);
  ok(U.canBuyItem('tele').ok && before === JSON.stringify([run.capital, run.owned, run.debt, run.step]), 'mirar la oferta no cambia nada');
  const o = U.offer('tele'), teleDebt = Math.round(SN.Data.keyItemById('tele').price * 1.5);
  ok(o.now === 0 && o.debt === teleDebt && o.need === 0, `la oferta: $0 hoy, el 150% después ($${teleDebt}) y no pide dinero en la cuenta (${o.now} / ${o.debt} / ${o.need})`);
  run.capital = 12;
  ok(U.canBuyItem('tele').ok, 'la oferta se puede aceptar aunque casi no tengas dinero: la deuda se paga después');
  ok(U.acceptOffer('tele') && run.owned.tele && run.capital === 12 && SN.Debt.active() && run.debt.amount === o.debt && U.isUnlocked('salud_negro'),
    'aceptar la oferta: hoy no pagas nada, lo debes todo y se abre Salud negro');
  run.capital = 5000;
  ok(U.acceptOffer('tele') === null, 'no se puede comprar dos veces');
  SN.Debt.pay();
  ok(drain() === 'done,gift' && U.isUnlocked('tecno') && SN.Upgrades.isUnlocked('analisis') && SN.Debt.active(),
    'pagada la tele llega la siguiente deuda al momento: el regalo de ANÁLISIS, que abre Tecnología');
  // El resto de la escalera con dinero de sobra (sucio y limpio): termina en la meta final con los 8 mercados
  run.capital = run.clean = 1e7;
  for (let i = 0; i < 80 && U.step(); i++) {
    drain();
    const st = U.step();
    if (!st) break;
    if (SN.Debt.active()) SN.Debt.pay();
    else if (st.kind === 'item') U.acceptOffer(st.item);
  }
  drain();
  ok(!U.step() && SN.Data.markets.every((d) => U.isUnlocked(d.id)), 'la escalera se completa y abre los 8 mercados');
  ok(['limite', 'analisis', 'suerte', 'resistencia'].every((id) => SN.Upgrades.isUnlocked(id)), 'las 4 mejoras llegan como regalo');
  ok(run.debts.length === 8 && run.debts.every((d) => d.paid), `9 deudas en total, todas pagadas (${run.debts.length + 1})`);
}

// 12) Topes por mercado: ninguna operación gana ni pierde más que su tope; el negro es el doble que el suyo
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  const normal = SN.Data.markets.filter((d) => !d.black);
  let ladder = true;
  normal.forEach((d, i) => {
    const b = SN.Data.marketById(d.id + '_negro'), next = normal[i + 1];
    if (!b || b.cap !== d.cap * 2 || (next && b.cap >= next.cap)) ladder = false;
  });
  ok(ladder, 'cada mercado negro: el doble que el suyo y menos que el siguiente normal');
  ok(normal.every((d, i) => !i || d.cap > normal[i - 1].cap), 'cada mercado normal da más que el anterior');
  ok(SN.Data.markets.every((d) => (SN.Data.marketEvents[d.id] || []).length >= 5), 'todos los mercados (también los negros) tienen sus noticias');
  run.flags.debtPaid = true; run.debt.paid = true; // sin deuda: que no se cobre sola a mitad de la prueba
  SN.Luck.today = () => null; // ni bonificaciones de la suerte
  run.gifts.limite = true; run.upgrades.limite = 3; // apuestas de hasta $25,000
  let within = true, hit = 0;
  for (let i = 0; i < 300; i++) {
    run.capital = 100000; run.position = null; run.committed = 0;
    run.form = { amount: 5000, leverage: 10 };
    SN.Trading.open(i % 2 ? 1 : -1);
    const r = SN.Trading.close();
    if (Math.abs(r.pnl) > 300 || run.capital < 100000 - 300 || run.capital > 100000 + 300) within = false;
    if (r.capped) hit++;
  }
  ok(within, 'en Salud ninguna operación gana ni pierde más de $300');
  ok(hit > 50, `con apuestas grandes se llega al tope a menudo (${hit}/300)`);
}

// 13) Deudas posteriores: plazo, pago automático y embargo como la primera; "ya no llegas" cuenta los topes
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  const R1 = SN.Data.stepById('regalo1');
  run.capital = 300; SN.Debt.pay(); SN.Unlocks.check(); SN.Unlocks.check();
  ok(run.debt.id === 'regalo1' && run.debt.start === 1 && run.debt.deadlineDay === R1.days, `el regalo vence en ${R1.days} días contando hoy (día ${run.debt.deadlineDay})`);
  let defaulted = null;
  SN.Events.on('debt:defaulted', (d) => { defaulted = d; });
  run.capital = 40;
  for (let i = 0; i < 40 && !defaulted; i++) SN.Trading.skipTurn();
  ok(defaulted && run.debt.defaulted && run.day === R1.days + 1, 'si no pagas el regalo a tiempo: embargo');

  const SN2 = load();
  SN2.State.newRun();
  const r2 = SN2.State.run;
  Object.assign(r2, { capital: 2000, day: 7, turn: 1 });
  r2.debt.amount = 5000;
  ok(SN2.Debt.hopeless(), 'con el tope de Salud, $2,000 no llegan a $5,000 en dos turnos');
  r2.markets.mineria.unlocked = true;
  ok(!SN2.Debt.hopeless(), 'con un mercado de tope mayor, todavía se puede');

  const SN3 = load();
  SN3.State.newRun();
  const r3 = SN3.State.run;
  r3.capital = 300; SN3.Debt.pay(); SN3.Debt.flushBonuses(); SN3.Unlocks.check(); SN3.Unlocks.check();
  r3.capital = 900;
  let paid = null;
  SN3.Events.on('debt:paid', (d) => { paid = d; });
  for (let i = 0; i < 40 && !paid; i++) SN3.Trading.skipTurn();
  const owed = R1.debt, bonus = Math.max(60, Math.round(owed * SN3.Data.payBonus.frac));
  ok(paid && paid.auto && paid.debt.id === 'regalo1' && paid.bonus === bonus && r3.capital === 900 - owed && paid.debt.bonusPending,
    `si al vencer te alcanza, el regalo se cobra solo (el bono de la app, $${bonus}, queda pendiente)`);
  SN3.Debt.flushBonuses();
  ok(r3.capital === 900 - owed + bonus && SN3.Debt.pendingBonus() === 0, 'una partida cargada con bonos sin entregar los recibe al momento');
}

// 14) RESISTENCIA: menos giros en las últimas velas
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run, def = SN.Data.markets[0];
  def.twist.chance = 0.5;
  const count = () => { let n = 0; for (let i = 0; i < 600; i++) if (SN.Trading.planTwist(def, 12, false) >= 0) n++; return n; };
  const base = count();
  run.upgrades.resistencia = 3;
  const res = count();
  ok(res < base * 0.6, `RESISTENCIA 3 quita giros (${base} -> ${res} de 600)`);
}

// 9) Tutorial: la primera operación enseña a cobrar y luego enseña el susto desde fuera
{
  let allPositive = true, scared = 0;
  for (let i = 0; i < 120; i++) {
    const SN = load();
    SN.State.newRun();
    const run = SN.State.run;
    run.form = { amount: 50, leverage: 2 };
    const tp = SN.Data.sim.tutorial;
    const p = SN.Trading.open(1, { tutorial: true });
    const h = run.markets.salud.history.slice(-p.candles);
    const r = SN.Trading.cashOut(h[tp.holdAt - 1].c, tp.holdAt);
    SN.Trading.close();
    if (r.pnl <= 0) allPositive = false;
    if (r.stayPnl <= r.pnl) scared++; // en dólares enteros puede empatar si el giro es de centavos
    if (p.climax !== tp.twistAt) allPositive = false;
  }
  ok(allPositive, 'cobrar en el tutorial siempre deja ganancias (y el giro llega con cámara lenta)');
  ok(scared === 120, 'quedarse en el tutorial habría salido peor: se ve el susto');
}

// 10) Equilibrio: estrategias durante los 7 días
function strategy(name, pick, N = 500) {
  let paidCount = 0, ruined = 0;
  for (let i = 0; i < N; i++) {
    const SN = load({ real: true });
    SN.State.newRun();
    const run = SN.State.run;
    while (run.day <= 7 && !run.debt.paid) {
      if (SN.Debt.canPay()) { SN.Debt.pay(); break; }
      if (run.capital < SN.Data.sim.bankruptcyThreshold || SN.Debt.hopeless()) { ruined++; break; }
      const choice = pick(SN, run);
      if (!choice) { SN.Trading.skipTurn(); continue; }
      // ¿Quiere un multiplicador que no tiene? Lo compra a crédito si lo que tiene ya cubre lo que suma a la deuda
      const mc = SN.Upgrades.canBuy('multiplicador');
      if (!SN.Trading.leverageAvailable(choice.lev) && mc.ok && run.capital >= mc.debt) SN.Upgrades.buy('multiplicador');
      run.form = { amount: SN.Trading.maxAmount() * choice.frac, leverage: bestLev(SN, choice.lev) };
      SN.Trading.clampForm();
      SN.Trading.open(choice.dir);
      SN.Trading.close();
    }
    if (run.debt.paid) paidCount++;
  }
  console.log(`  ${name.padEnd(34)} paga la deuda: ${(paidCount / N * 100).toFixed(0).padStart(3)}%  fin de partida antes: ${(ruined / N * 100).toFixed(0)}%`);
  return paidCount / N;
}
console.log('Equilibrio de los 7 primeros días:');
const coin = strategy('al azar, 50%, x2', () => ({ dir: Math.random() < 0.5 ? 1 : -1, frac: 0.5, lev: 2 }));
const follow = strategy('sigue la pista, 50%, x2', (SN) => {
  const h = SN.Market.hint('salud');
  return h.power ? { dir: h.dir, frac: 0.5, lev: 2 } : null;
});
const sized = strategy('apuesta según la fuerza de la pista', (SN) => {
  const h = SN.Market.hint('salud');
  return h.power ? { dir: h.dir, frac: [0, 0.3, 0.6, 1][h.power], lev: [1, 2, 2, 5][h.power] } : null;
});
ok(coin < 0.2, 'jugar al azar casi nunca basta');
// (1.8: los multiplicadores se compran. Con el ×2 y la apuesta por defecto la Pleyzeta es difícil; quien compra
// el ×5 y ajusta la apuesta a la fuerza de la pista casi siempre llega)
ok(follow > 0.35 && follow < 0.65, `seguir la pista con ×2 y la apuesta por defecto a veces basta: el inicio es difícil (${(follow * 100).toFixed(0)}%, entre 35 y 65)`);
ok(sized > follow + 0.15, 'comprar el ×5 y ajustar la apuesta a la fuerza de la pista da mucha más ventaja');

// 15) La partida entera: un bot sensato (sigue la pista, opera en el mercado abierto de mayor tope, paga en
// cuanto puede, acepta las ofertas en cuanto FUTURO.exe le deja, compra alguna mejora y nodos de la Academia).
// Desde el tercer regalo hay que lavar para pagar, y se prueban tres maneras de jugar:
//   contable -> al momento y carísimo · casino -> a la ruleta hasta llegar
//   empresas -> al cesto lo que no cabe en una apuesta y, el último día, el contable
// Al perder hace lo mismo que el juego: el rescate bancario (una vez por paso) o vuelve al punto de
// control. Sirve para ajustar la cadena de deudas.
function launder(SN, how) {
  const run = SN.State.run, E = SN.Economy, L = SN.Laundry, C = SN.Casino, H = SN.Life;
  if (!E.dual || run.position) return;
  if (!SN.Debt.active()) { E.soil(E.clean); return; } // sin deudas, todo a operar
  if (L.sealed()) return;
  const owe = run.debt.amount, turns = SN.Debt.turnsLeft(), last = turns <= 1;
  const miss = () => Math.max(0, owe - E.clean);
  if (how === 'empresas') {
    const idle = () => Math.max(0, E.capital - SN.Trading.limit() * 1.3); // lo que no cabe en una apuesta
    for (const c of [...SN.Data.companies].reverse()) {
      const can = L.canBuy(c.id);
      if (can.ok && turns > 5 && can.cost <= idle() * 0.7) L.buy(c.id);
    }
    const late = turns <= 2; // (al final, lo que la lavadora pueda con ello)
    if (late && L.basket > L.capacity()) L.unload(L.basket - L.capacity());
    L.load(Math.max(0, Math.min(miss() * 1.07 - L.basket, late ? E.capital - 60 : idle(), L.capacity() * (late ? 1 : 2) - L.basket)));
  } else if (how === 'casino' && (last || E.clean + E.capital * 0.92 >= owe)) {
    // Al rojo, con la ficha que toca para lo que falta, hasta que la sospecha aconseja parar
    const v = C.chips();
    for (let n = 0; n < 400 && miss() > 0 && H.heat < (last ? 92 : 60); n++) {
      v.forEach((x, i) => { if (!i || x * 1.6 <= miss()) C.setChip(i); });
      if (!C.canBet(C.chip()) || !C.spin({ red: C.chip() })) break;
    }
  }
  // El contable: en cuanto llega (o, en las otras dos maneras de jugar, lo que falte el último día)
  if (miss() > 0 && (last || (how === 'contable' && E.clean + E.capital * (1 - L.fee()) >= owe)))
    L.contable(Math.min(E.capital, Math.ceil(miss() / (1 - L.fee()))));
}
function fullRun(maxDays, how) {
  const SN = load({ real: true });
  SN.State.newRun();
  const S = SN.State, U = SN.Unlocks, T = SN.Trading, E = SN.Economy;
  let run = S.run, last = -1, rewinds = 0, rescues = 0, raids = 0;
  const stepDay = {};
  const mark = () => { if (run.step !== last) { last = run.step; stepDay[run.step] = run.day; S.checkpoint('x'); } };
  // Al volver, un jugador no repite exactamente lo mismo: el bot tampoco (si no, las mismas velas)
  const rewind = () => { rewinds++; S.restoreCheckpoint(); run = S.run; S.rng.s = (S.rng.s + rewinds * 7919) | 0; };
  mark();
  for (let guard = 0; guard < 20000 && U.step() && run.day <= maxDays; guard++) {
    if (SN.Debt.canPay()) SN.Debt.pay();
    SN.Debt.flushBonuses(); // (también los de los pagos automáticos al vencer)
    while (U.check()) mark();
    mark();
    const st = U.step();
    if (!st) break;
    if (st.kind === 'item' && U.canBuyItem(st.item).ok) { U.acceptOffer(st.item); continue; }
    if (run.flags.debtPaid) run.flags.academy = true; // Bravo Fines se presenta tras la Pleyzeta
    // La Policía Fiscal y el sueño, como en el juego: a la tercera redada, vuelta al punto de control
    if (run.wash.raid) { SN.Life.raid(); raids++; if (run.wash.raids >= SN.Data.heat.raid.max) { rewind(); continue; } }
    if (run.sleepy) { SN.Life.wake(); T.skipTurn(); continue; }
    const have = E.total(), owe = SN.Debt.active() ? run.debt.amount : 0;
    for (const n of SN.Academy.buyable()) {
      if (n.branch === 'casino' && how !== 'casino') continue;
      if (E.total() - n.cost >= Math.max(owe, have * 0.6)) SN.Academy.buy(n.id);
    }
    // Mejoras a crédito: cuando lo que tiene ya cubre lo que la mejora suma a la deuda y, echando cuentas hasta
    // el plazo (cada turno gana una parte de lo apostado, como mucho medio tope), todavía paga con margen... o, si es
    // Límite o Multiplicador (hasta ×5, el que usa), le deja más dinero al final que no comprarla. Con dos dineros,
    // cada dólar de deuda cuesta algo más: hay que lavarlo.
    const tax = !E.dual ? 1 : how === 'contable' ? 1 / (1 - SN.Laundry.fee()) : 1.12;
    for (const id of ['multiplicador', 'limite', 'analisis', 'suerte', 'resistencia']) {
      const c = SN.Upgrades.canBuy(id);
      if (!c.ok || E.total() < c.debt || (id === 'multiplicador' && SN.Upgrades.level(id) >= 2)) continue;
      const nx = SN.Upgrades.next(id), L0 = bestLev(SN, 10), cap = T.bestCap();
      const L1 = id === 'multiplicador' ? nx.value : L0, lim0 = T.limit(), lim1 = id === 'limite' ? nx.value : lim0;
      const turns = SN.Debt.active() ? SN.Debt.turnsLeft() : SN.Data.credit.days * 3;
      const owed0 = owe * tax, owed1 = (owe + c.debt) * tax;
      const proj = (L, lim) => { let x = E.total(); for (let t = 0; t < turns; t++) x += Math.min(cap * 0.47, Math.min(x, lim) * L * 0.045) * 0.5; return x; };
      const p0 = proj(L0, lim0), p1 = proj(L1, lim1);
      const grows = (id === 'multiplicador' || id === 'limite') && p1 - owed1 > p0 - owed0 && (!E.dual || p1 > 1.1 * owed1);
      if (p1 >= 1.3 * owed1 || grows) SN.Upgrades.buy(id);
    }
    launder(SN, how);
    if (run.wash.raid || SN.Debt.canPay()) continue;
    // ¿Se ha perdido? Rescate (con 2 días más si era por el plazo) o vuelta al punto de control
    const late = (run.debt && run.debt.defaulted) || SN.Debt.hopeless();
    if (late || E.total() < SN.Data.sim.bankruptcyThreshold) {
      if (run.rescue === 'ready') {
        rescues++;
        E.add(S.rescueAmount(), 'rescue');
        run.rescue = 'used';
        if (late) { run.debt.deadlineDay = Math.max(run.debt.deadlineDay, run.day) + 2; run.debt.defaulted = false; }
      } else rewind();
      continue;
    }
    // Mercado: el de mayor tope entre los abiertos con pista clara
    let best = null;
    for (const d of SN.Data.markets) {
      if (!U.isUnlocked(d.id)) continue;
      const h = SN.Market.hint(d.id), c = T.cap(d.id);
      if (h.power && (!best || c > best.c || (c === best.c && h.power > best.h.power))) best = { d, h, c };
    }
    if (!best || (E.dual && SN.Life.stress > 88)) { T.skipTurn(); continue; } // (con los nervios así, descansa)
    run.selected = best.d.id;
    const p = best.h.power;
    // El multiplicador que quiere según la pista o, si todavía no lo ha comprado, el mayor que tenga por debajo
    const lev = bestLev(SN, [1, 2, 2, 5][p]);
    const want = Math.min(T.maxAmount() * [0, 0.3, 0.6, 1][p], best.c / (lev * 0.06));
    run.form = { amount: Math.max(SN.Data.sim.minInvestment, Math.floor(want)), leverage: lev };
    T.clampForm();
    if (!T.open(best.h.dir)) { T.skipTurn(); continue; }
    T.close();
  }
  return { how, done: !U.step(), day: run.day, rewinds, rescues, raids, reached: run.step, stepDay };
}
{
  const N = 60, MAX = 140, ways = ['contable', 'casino', 'empresas'], runs = [];
  for (let i = 0; i < N; i++) runs.push(fullRun(MAX, ways[i % ways.length]));
  const done = runs.filter((r) => r.done);
  const avg = (a, f) => a.reduce((s, r) => s + f(r), 0) / Math.max(1, a.length);
  console.log(`Partida entera (${N} bots, máximo ${MAX} días):`);
  console.log(`  la terminan: ${(done.length / N * 100).toFixed(0)}% · días de media: ${avg(done, (r) => r.day).toFixed(0)} · rescates: ${avg(runs, (r) => r.rescues).toFixed(1)} · vueltas al punto de control: ${avg(runs, (r) => r.rewinds).toFixed(1)}`);
  const by = SN0().Data.chain.map((st, i) => `${st.id}:${avg(runs.filter((r) => r.stepDay[i] != null), (r) => r.stepDay[i]).toFixed(0)}`);
  console.log('  día medio en que empieza cada paso: ' + by.join(' '));
  const days = ways.map((w) => {
    const mine = runs.filter((r) => r.how === w), d = avg(mine.filter((r) => r.done), (r) => r.day);
    console.log(`  lavando con ${w}: ${d.toFixed(0)} días · rescates ${avg(mine, (r) => r.rescues).toFixed(1)} · vueltas ${avg(mine, (r) => r.rewinds).toFixed(1)} · redadas ${avg(mine, (r) => r.raids).toFixed(1)}`);
    ok(mine.filter((r) => r.done).length / mine.length >= 0.5, `se puede terminar la partida lavando con ${w}`);
    return d;
  });
  ok(done.length / N >= 0.5, 'un jugador sensato puede terminar la escalera');
  ok(Math.max(...days) <= Math.min(...days) * 1.35, `ninguna manera de lavar deja a las otras en ridículo (${days.map((d) => d.toFixed(0)).join(' / ')} días)`);
  // (1.8: un jugador sensato pierde una vez cada una o dos partidas; 60 bots dan una media de ~0.9, con margen)
  ok(avg(runs, (r) => r.rewinds + r.rescues) >= 0.25, 'pero no es un paseo: alguna vez se pierde');
  ok(runs.every((r) => r.rewinds < 25), `nunca se queda atascado volviendo al mismo punto de control (máx. ${Math.max(...runs.map((r) => r.rewinds))})`);
}

// 19) La Academia de Bravo Fines: en orden, trucos que valen con mucho dinero y, con los dos dineros, sus contactos
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run, A = SN.Academy;
  SN.Luck.today = () => null; // sin bonificaciones de la suerte
  run.capital = 100000;
  ok(!A.canBuy('tiburon').ok, 'la Academia está cerrada hasta que Bravo se presenta');
  run.flags.academy = true;
  ok(!A.canBuy('planb').ok && A.canBuy('planb').locked, 'cada nodo necesita el anterior de su rama');
  ok(A.canBuy('vip').soon && !A.canBuy('vip').ok, 'los tratos con el casino no se venden antes del dinero sucio');
  ok(A.buy('tiburon') && A.buy('planb') && run.capital === 100000 - 500 - 3000, 'se compran con dinero, en orden');
  ok(A.buy('tiburon') === false, 'no se compra dos veces');
  ok(!SN.Data.academy.branches.some((b) => b.id === 'negocios') && A.nodes().every((n) => !n.income && !n.soon), 'ya no quedan negocios pequeños ni huecos de "Próximamente"');
  // Tiburón: +5% en cada ganancia; Plan B: la primera pérdida del día, a la mitad
  ok(A.bonus(1000) === 50 && A.bonus(-1000) === 0, 'Mentalidad de tiburón: +5% solo si ganas');
  run.planBDay = 0;
  ok(A.halve(-400) === -200 && A.halve(-400) === -400 && A.halve(300) === 300, 'Plan B: solo la primera pérdida del día, a la mitad');
  const before = SN.Unlocks.offer('tele').debt;
  A.buy('letrapeq');
  ok(SN.Unlocks.offer('tele').debt === Math.round(before * 0.9), 'leer la letra pequeña: las ofertas traen un 10% menos de deuda');
  // Con dos dineros
  run.flags.dirty = true; run.capital = 1e6; run.clean = 0;
  ok(A.buy('insider') && run.markets[A.insider()].unlocked, 'información privilegiada: hoy lo sabes todo de un mercado abierto');
  run.selected = A.insider();
  const h1 = SN.Market.hint(run.selected).z, f1 = SN.Market.forecast(run.selected).z;
  ok(near(h1, f1, 1e-9), 'en ese mercado, la PISTA no tiene error');
  ok(SN.Laundry.fee() === 0.3 && A.buy('contable') && SN.Laundry.fee() === 0.15, 'el contable creativo se queda la mitad');
  ok(A.buy('abogado') && A.buy('vip') && A.buy('gafas') && A.buy('amuleto') && run.clean === 0, 'se pagan con dinero sucio');
  ok(A.owned().length === A.nodes().length && !A.buyable().length, 'los nueve nodos se pueden tener');
  // Una partida de antes, con negocios comprados: Bravo devuelve lo que costaron
  const old = JSON.parse(JSON.stringify(run));
  old.academy = { limonada: true, chicles: true }; old.capital = 1000; old.flags.dirty = true;
  SN.State.upgrade(old);
  ok(old.capital === 1000 + 200 + 1200 && !old.academy.limonada, 'los negocios de una partida antigua se devuelven');
}

// 20) Palabras clave: dinero en dorado (con sus 7 en arcoíris), "siete", suerte en verde y FUTURO.exe cifrado
{
  const SN = load();
  SN.State.newRun();
  const K = SN.KW, h = (t) => K.html(t);
  ok(/<span class="kw kw-gold">\$250<\/span>/.test(h('Debes $250 hoy.')), 'una cantidad sale en dorado');
  ok(/kw-gold">\$1,<span class="kw-7 in"><i style="--i:0">7<\/i><\/span>50<\/span>/.test(h('Te faltan $1,750.')), 'el 7 de una cantidad sale en arcoíris dentro del dorado');
  ok(h('$60.').endsWith('</span>.'), 'el punto final no forma parte de la cantidad');
  ok(/kw-7/.test(h('Día 17')) && /kw-7/.test(h('Siete pavos')) && /kw-gold">pavos/.test(h('Siete pavos')), 'cada 7 y la palabra "siete" en arcoíris; "pavos" es dinero');
  ok(/kw-luck/.test(h('¡Qué suerte!')) && /kw-luck/.test(h('Estás afortunada')) && !/kw-luck/.test(h('suertes')), 'la suerte sale en verde');
  const gift1 = h('Toma un regalo de bienvenida: ya puedes comprar LÍMITE. Y un multiplicador ×10.');
  ok(/kw-gift/.test(gift1) && /kw-up">(<i[^>]*>.<\/i>){6}/.test(gift1) && /kw-up">.*×/.test(gift1), 'regalo en magenta; LÍMITE, multiplicador y ×10 como mejora');
  ok(/kw-risk/.test(h('Tienes una deuda con plazo')) && /kw-risk/.test(h('¡Liquidado!')) && /kw-gift/.test(h('Se abre el Mercado Dorado')), 'deuda, plazo y liquidado en peligro; el Mercado Dorado como regalo');
  ok(/kw-act/.test(h('Pulsa COBRAR ya')) && !/kw-act/.test(h('vas a cobrar mañana')), 'las acciones solo cuentan en mayúsculas, como el botón');
  ok(/kw-up/.test(h('apuesta x2')) && !/kw-up/.test(h('max2 y xbox')), 'x2 es un multiplicador; dentro de una palabra, no');
  ok(!/kw-gift|kw-up/.test(K.html('Regalo: Límite', { terms: false })), 'en la tienda y las mejoras solo se marca dinero, 7 y suerte');
  ok(!/kw/.test(h('EL DIARIO DEL FUTURO')) && !/kw/.test(h('Nada que pintar')), 'sin palabras clave, el texto no cambia');
  ok(h('<b>$5</b>').startsWith('&lt;b&gt;'), 'el texto se escapa (no se cuela HTML)');
  const brand = h('FUTURO.exe ha encontrado algo');
  ok(brand.includes('cx-brand') && !brand.includes('FUTURO') && brand.includes(SN.Data.cipher.alphabet.F), 'FUTURO.exe sale en el idioma secreto');
  ['F', 'U', 'T', 'R', 'O'].forEach((l) => { SN.Cipher.state().known[l] = true; });
  ok(SN.Cipher.brandText() === 'FUTURO.exe' && SN.Cipher.brandify('Abre FUTURO.EXE') === 'Abre FUTURO.EXE', 'con sus 5 letras descubiertas, FUTURO se lee');
  ok(SN.Cipher.clue('acerca') && SN.Cipher.clue('acerca').letter === 'F' && SN.Cipher.total() === 16, 'la F tiene su pista ("Acerca de"): 16 letras');
}

// 21) Números rojos: lo que se puede comprar y todavía no has visto; la oferta salta sola al quedar pendiente
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run, W = SN.ShopWatch;
  run.capital = 45;
  ok(W.badge('shop') === 1 && W.badge('upgrades') === 0, 'con $45 se puede comprar la taza: un número rojo en la Tienda');
  W.markSeen('shop');
  ok(W.badge('shop') === 0, 'al abrir la Tienda, lo visto deja de contar');
  run.capital = 130;
  ok(W.badge('shop') === 1, 'algo nuevo que ya te alcanza vuelve a contar');
  let news = null, prompt = null;
  SN.Events.on('shop:new', (d) => { news = d; });
  SN.Events.on('offer:prompt', (d) => { prompt = d; });
  W.afterTurn();
  ok(news && news.items.some((x) => x.key === 'shop:planta'), 'y se avisa (una vez)');
  news = null; W.afterTurn();
  ok(!news, 'el mismo aviso no se repite');
  run.capital = 500; SN.Debt.pay(); SN.Debt.flushBonuses(); while (SN.Unlocks.check());
  SN.Debt.pay(); SN.Debt.flushBonuses(); while (SN.Unlocks.check());
  W.afterTurn();
  ok(prompt && prompt.item.id === 'tele' && prompt.why === 'new', 'pagada la deuda anterior, la oferta de la tele salta sola');
  prompt = null; W.afterTurn();
  ok(prompt && prompt.why === 'insist', 'es el siguiente paso de la historia: vuelve a salir cada turno hasta que la aceptas');
  SN.Unlocks.acceptOffer('tele'); prompt = null; W.afterTurn();
  ok(!prompt, 'aceptada, ya no sale');
}

// 22) Noticias que se entienden: cada noticia de mercado tiene su foto propia (que existe), su texto de
// primera plana y palabras sencillas; y salen los presidentes de parodia
{
  const SN = load();
  const all = Object.entries(SN.Data.marketEvents).flatMap(([m, list]) => list.map((e) => Object.assign({ market: m }, e)));
  const art = fs.readFileSync(path.join(ROOT, 'js/render/news-art.js'), 'utf8');
  const scenes = new Set([...art.matchAll(/\n    (\w+)\(g\) \{/g)].map((m) => m[1]));
  ok(all.every((e) => e.more && e.more.length > 10), 'todas las noticias de mercado tienen su "más información"');
  ok(all.every((e) => scenes.has(e.art)), `todas las fotos existen (${all.filter((e) => !scenes.has(e.art)).map((e) => e.art).join(', ') || 'sí'})`);
  ok(new Set(all.map((e) => e.art)).size === all.length, `cada noticia tiene su propia foto (${new Set(all.map((e) => e.art)).size} de ${all.length})`);
  const hard = ['auditoría', 'financiación', 'censo', 'yacimiento', 'colectiva', 'suministro', 'reforma', 'patente', 'ensayos', 'filtración', 'escasez', 'redada', 'acontecimientos', 'alcaldía', 'fármaco', 'prometedor', 'investigador', 'encuestados', 'tesis', 'doctorado', 'autoridades'];
  const texts = all.flatMap((e) => [e.title, e.text, e.more, e.yesText, e.noText]).concat(SN.Data.story.fillerNews.flatMap((n) => [n.title, n.text, n.more]))
    .concat(Object.values(SN.Data.story.darkNews).flat()).filter(Boolean).map((t) => t.toLowerCase());
  const found = hard.filter((w) => texts.some((t) => t.includes(w)));
  ok(!found.length, `las noticias no usan palabras difíciles (${found.join(', ') || 'ninguna'})`);
  const pres = all.filter((e) => /Trompa|Patín/.test(e.title));
  ok(pres.length >= 5 && !all.some((e) => /Trump|Putin/i.test(e.title + e.text + e.more)), `noticias de Trompa y Patín, con nombres de parodia (${pres.length})`);
  ok(SN.Data.story.fillerNews.every((n) => scenes.has(n.art)) && SN.Data.luck.events.every((e) => scenes.has(e.art) && e.more), 'las de la ciudad y las de la suerte también tienen foto');
}

// 16) Puntos de control: nunca en un momento sin dinero para apostar
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  SN.State.checkpoint('inicio');
  run.capital = 250;
  SN.Debt.pay(); // te quedarías con $0... pero llega el bono de la app
  ok(run.capital === 0 && SN.Debt.pendingBonus() >= SN.Data.sim.bankruptcyThreshold, 'mientras el encapuchado no te lo da, el bono pendiente cuenta como tuyo (no es bancarrota)');
  SN.Debt.flushBonuses();
  ok(run.capital >= SN.Data.sim.bankruptcyThreshold, `pagar justo lo que debes ya no te deja a cero: el bono de la app (${run.capital})`);
  run.capital = 3;
  ok(SN.State.checkpoint('sin dinero') === false && run.checkpoint.label === 'inicio' && run.checkpoint.capital === 100,
    'sin dinero para apostar no se guarda un punto de control (sigue el anterior)');
}
function SN0() { return load(); }

// 17) Idioma secreto: traducción progresiva, tildes, se guarda en la partida (no pasa a una nueva) y todo texto cifrado tiene pistas
{
  const SN = load();
  SN.State.newRun();
  const C = SN.Cipher, X = SN.Data.cipher;
  ok(C.text('No le creas') === 'ИФ БД ЮЛДЖЯ', `sin pistas todo sale en cirílico (${C.text('No le creas')})`);
  let found = null;
  SN.Events.on('cipher:found', (d) => { found = d; });
  const clueA = X.clues.find((c) => c.letter === 'A');
  ok(C.discover(clueA.id) && found && found.letter === 'A' && found.glyph === 'Ж' && found.isNew, 'encontrar una pista avisa con su letra y su símbolo');
  ok(C.text('No le creas') === 'ИФ БД ЮЛДAЯ', 'la letra encontrada se traduce en todos los textos');
  ok(C.html('NO LE CREAS', 'A').includes('<span class="cx-k cx-new">A</span>') && C.html('NO').includes('<span class="cx">И</span>'), 'en HTML se marcan las letras (y la recién encontrada)');
  ok(C.discover(clueA.id) === null, 'una pista solo cuenta una vez');
  ok(C.text('Señor, está aquí') === C.text('SENOR, ESTA AQUI'), 'las tildes y la Ñ no cambian el cifrado');
  ok(JSON.parse(SN.__store['saldonegro.run.v1']).cipher.known.A && !JSON.parse(SN.__store['saldonegro.profile.v1']).cipher, 'lo descubierto se guarda en la partida, no en el perfil');
  SN.State.checkpoint('test');
  const clueB = X.clues.find((c) => c.letter !== 'A');
  C.discover(clueB.id);
  SN.State.restoreCheckpoint();
  ok(C.knows('A') && C.knows(clueB.letter) && C.found(clueB.id), 'volver a un punto de control no quita las letras encontradas');
  SN.State.newRun();
  ok(!C.knows('A') && C.count() === 0 && !C.found(clueA.id), 'una partida nueva empieza sin ninguna letra');
  ok(C.discover(clueA.id) && C.knows('A'), 'y sus pistas se pueden volver a encontrar');
  {
    // Partida guardada cuando las letras iban en el perfil: pasan a la partida
    const SNm = load();
    SNm.State.newRun();
    delete SNm.State.run.cipher;
    SNm.State.profile.cipher = { known: { A: true }, found: { [clueA.id]: true } };
    ok(SNm.Cipher.knows('A') && SNm.State.run.cipher.known.A && !SNm.State.profile.cipher, 'las letras de una partida guardada antes del cambio se conservan');
  }
  const letters = new Set(X.clues.map((c) => c.letter));
  const texts = [X.contact.name, ...X.messages.filter((m) => m.text).map((m) => m.text), ...X.news.map((n) => n.text), ...Object.values(X.hidden)];
  const bad = texts.filter((t) => C.letters(t).some((ch) => !letters.has(ch)));
  ok(!bad.length, 'todo texto cifrado usa solo letras que tienen pista ' + bad.join(' | '));
  ok(letters.size === Object.keys(X.alphabet).length && Object.keys(X.alphabet).every((l) => letters.has(l)), 'cada letra del alfabeto tiene su pista');
  ok(new Set(Object.values(X.alphabet)).size === Object.keys(X.alphabet).length, 'cada letra tiene un símbolo distinto');
  const w = C.wildcard(SN.State.rng);
  ok(w && w.letter !== 'A' && C.knows(w.letter), 'el comodín descubre una letra que faltaba');
  for (const c of X.clues) C.discover(c.id);
  ok(C.complete() && C.text('El de la capa miente') === 'EL DE LA CAPA MIENTE' && C.wildcard(SN.State.rng) === null, 'con las 15 pistas se lee todo');
}

// 18) Días de la suerte: los que llevan un 7; crecen los mercados, bonificación y estrella
{
  const SN = load();
  const L = SN.Luck;
  ok(L.sevens(7) === 1 && L.sevens(17) === 1 && L.sevens(77) === 2 && L.sevens(777) === 3 && L.sevens(8) === 0, 'cuenta los sietes del día');
  ok([7, 17, 27, 70, 79].every((d) => L.isLucky(d)) && ![1, 6, 8, 16, 80].some((d) => L.isLucky(d)), 'días de la suerte: los que llevan un 7');
  SN.State.newRun();
  const run = SN.State.run;
  run.debt.paid = true; run.flags.debtPaid = true;
  for (let i = 0; i < 18; i++) SN.Trading.skipTurn();
  ok(run.day === 7 && L.today() && L.k() === 1 && run.luck.events.length === 1, 'el día 7 es de la suerte, con un evento especial');
  for (let i = 0; i < 3; i++) SN.Trading.skipTurn();
  ok(run.day === 8 && !L.today(), 'el día 8 ya no');
  const s0 = SN.State.rng.s;
  const a = JSON.stringify(L.roll(77)); SN.State.rng.s = s0;
  const b = JSON.stringify(L.roll(77));
  ok(a === b, 'el sorteo del día sale igual con el mismo generador (recargar no lo cambia)');
  run.day = 77;
  const l2 = L.roll(77);
  ok(l2.k === 2 && l2.events.length >= 2 && l2.events.some((e) => SN.Data.luck.big.includes(e)), 'el 77 vale doble: más eventos y uno grande');
  run.day = 777;
  ok(L.roll(777).events.length === SN.Data.luck.big.length + SN.Data.luck.light.length, 'el 777: todos los eventos');
  // Crecimiento: 12 velas desde el precio de referencia, con y sin suerte
  const growth = (lucky) => {
    let sum = 0;
    const m = run.markets.salud;
    for (let i = 0; i < 700; i++) {
      run.day = 17; run.luck = null;
      if (lucky) L.roll(17);
      m.price = m.anchor; m.events = [];
      const p0 = m.price;
      for (let k = 0; k < 12; k++) SN.Market.step('salud', {});
      sum += Math.log(m.price / p0);
    }
    return sum / 700;
  };
  const g0 = growth(false), g1 = growth(true);
  console.log(`  rendimiento medio de 12 velas: normal ${(g0 * 100).toFixed(2)}% · día de la suerte ${(g1 * 100).toFixed(2)}%`);
  ok(g1 > g0 + 0.015, 'los días de la suerte los mercados crecen');
  run.day = 17; run.luck = null; L.roll(17);
  run.luck.star = 'salud';
  ok(L.starMul('salud') === 1.77 && L.starMul('tecno') === 1, 'la Estrella de la Suerte multiplica un solo mercado');
  ok(L.bonus(100) === 7 && L.bonus(-50) === 0, 'bonificación del 7% por siete en cada operación ganadora');
  ok(!SN.Data.luck.specials.ruleta && !SN.Data.luck.light.includes('ruleta') && !L.spin, 'ya no hay Ruleta de la Fortuna');
}

// 2.0) La historia del final: LOS DESFASADOS, NULL.EXE por partes, la despedida y la última oferta
{
  const SN = load();
  const X = SN.Data.cipher, chat = SN.Data.chat, F = SN.Data.finale;
  ok(X.contact.name === 'LOS DESFASADOS', 'quienes escriben en el idioma secreto se llaman LOS DESFASADOS');
  const gone = chat.convos.find((c) => c.gone), s6 = X.messages.find((m) => m.id === 's6');
  ok(gone && gone.when === s6.when && s6.delay > gone.delay, '"TU AMIGO ESTÁ CON NOSOTROS" llega justo después de que Kevo desaparezca');
  ok(X.messages.filter((m) => m.null).map((m) => m.null).join() === '1,2,3', 'NULL.EXE llega en tres partes, en orden');
  ok(!X.messages.some((m) => m.text === F.farewell) && /[HB]/.test(F.farewell), 'la despedida va en letras normales: lleva H o B, que no existen en el idioma secreto');
  ok(F.pact.lines.length === 4 && F.pact.turns === 3, 'la última oferta: cuatro frases y, a la tercera, la entidad elige por ti');
  ok(F.term.steps.length === 5 && /EXECUTE NULL\.EXE/.test(F.term.steps[4].cmd), 'NULL.EXE: cinco comandos, el último lo ejecuta');
  ok(SN.Data.story.hoodedEvents.kevoPaid.length === 3 && !SN.Data.story.endDemo, 'la revelación de Kevo existe y el cartel provisional del final ya no');
  // Todos los objetos que se puede llevar el embargo tienen su nombre para la lista del agente
  const ids = ['pleyzeta', ...SN.Data.keyItems.map((k) => k.id), ...SN.Data.shop.map((s) => s.id), ...SN.Data.luck.golden.map((g) => g.id)];
  ok(ids.every((id) => F.police.goods[id]), 'la Policía Fiscal sabe nombrar todo lo que se puede tener');
}

// 23) Dos dineros: desde el tercer regalo, el sucio es para apostar y el limpio para pagar fuera
const rich = (over) => {
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run;
  run.debt.paid = true; run.debts.push(run.debt); run.flags.debtPaid = run.flags.academy = true;
  run.step = SN.Unlocks.index('regalo3'); run.stepOpen = false;
  for (const id of ['tecno']) SN.Unlocks.unlock(id);
  SN.Unlocks.check();                       // el tercer regalo: los dos dineros y la lavandería
  Object.assign(run, { capital: 50000, clean: 0 }, over);
  SN.Luck.today = () => null;
  return SN;
};
{
  const SN = load();
  SN.State.newRun();
  const run = SN.State.run, E = SN.Economy;
  ok(!E.dual && !SN.Casino.unlocked() && !SN.Laundry.unlocked() && E.wallet === run.capital, 'hasta el tercer regalo hay un solo dinero, y ni casino ni lavandería');
  E.addClean(0); SN.Life.addHeat(50); SN.Life.addStress(50);
  ok(run.heat === 0 && run.stress === 0, 'antes del dinero sucio no hay sospecha ni estrés');
}
{
  const SN = rich(), run = SN.State.run, E = SN.Economy;
  ok(E.dual && run.debt.id === 'regalo3' && run.debt.amount === 10000 && SN.Laundry.level('negocios') === 1, 'el tercer regalo trae los dos dineros y una lavandería');
  ok(!SN.Debt.canPay() && E.wallet === 0 && !E.affords(45), 'con $50,000 sucios no se paga la deuda ni se compra en la tienda');
  E.addClean(10000);
  ok(SN.Debt.canPay() && SN.Debt.pay() && run.clean === 0 && run.capital === 50000, 'la deuda se paga con dinero limpio');
  E.addClean(3000);
  ok(E.soil(1000) === 1000 && run.clean === 2000 && run.capital === 51000, 'ensuciar es gratis: de limpio a sucio, dólar a dólar');
  ok(E.total() === 53000 && E.worth() === E.total() + SN.Laundry.value(), 'el patrimonio cuenta los dos dineros y las empresas');
}
{
  // Al vencer el plazo: el cobrador completa con sucio, que vale la mitad, y también mira en la lavadora
  const at = (over) => { const SN = rich(over), run = SN.State.run; run.day = run.debt.deadlineDay; run.turn = 2; run.wash.cos.negocios = null; return SN; };
  let SN = at({ capital: 9000, clean: 6000 });
  SN.Trading.skipTurn();
  ok(SN.State.run.debt.paid && SN.State.run.debt.dirty === 8000 && SN.State.run.clean === 0 && SN.State.run.capital === 1000, 'le faltan $4,000 limpios: el cobrador se lleva $8,000 sucios');
  SN = at({ capital: 5000, clean: 6000 }); SN.State.run.wash.basket = 4000;
  SN.Trading.skipTurn();
  ok(SN.State.run.debt.paid && SN.State.run.capital === 0 && SN.State.run.wash.basket === 1000, 'y lo que falte, de la lavadora');
  SN = at({ capital: 7999, clean: 6000 });
  SN.Trading.skipTurn();
  ok(SN.State.run.debt.defaulted, 'si ni así alcanza, embargo');
}

// 24) BETPLEY: cada juego devuelve de media lo que dice su letra pequeña, y siempre menos de lo que apuestas
{
  const SN = rich({ capital: 1e9 }), run = SN.State.run, C = SN.Casino, D = SN.Data.casino;
  SN.Life.addHeat = () => 0; SN.Life.addStress = () => 0; // (solo se mide el dinero)
  ok(['ruleta', 'slot', 'rasca', 'flaco', 'pollo', 'jet'].every((g) => D.rtp[g] < 0.95 && D.rtp[g] > 0.6), 'todos los juegos dan ventaja a la casa, sin ser un robo a mano armada');
  C.setChip(0);
  const chip = C.chip();
  const play = {
    ruleta: () => C.spin({ red: chip }),
    slot: () => C.pull(),
    rasca: () => C.scratch(),
    pollo: () => { C.polloStart('facil'); let r = C.polloStep(); for (let k = 0; k < 2 && !r.dead; k++) r = C.polloStep(); return r.dead ? r : C.polloCash(); },
    jet: () => { C.jetStart(); return C.jetCash(2) || C.jetCrash(); },
  };
  const N = 40000, out = [];
  for (const [g, f] of Object.entries(play)) {
    let won = 0;
    for (let i = 0; i < N; i++) won += f().won;
    const got = won / (N * chip);
    out.push(`${g} ${(got * 100).toFixed(1)}%`);
    // (la tragaperras y el rasca reparten premios raros y grandes: necesitan más margen)
    ok(Math.abs(got - D.rtp[g]) < (g === 'slot' || g === 'rasca' ? 0.12 : 0.04), `${g} devuelve lo que dice (${(got * 100).toFixed(1)}% de ${(D.rtp[g] * 100).toFixed(1)}%)`);
  }
  console.log('  BETPLEY devuelve: ' + out.join(' · '));
  ok(C.edge('ruleta') === 8 && C.edge('jet') === 8 && C.edge('pollo') === 10, 'la letra pequeña dice cuánto se queda la casa');
  // La ruleta: 36 números y tres ceros con los que solo gana la casa
  ok(D.ruleta.wheel.length === 39 && new Set(D.ruleta.wheel).size === 39 && D.ruleta.zeros.every((z) => D.ruleta.wheel.includes(z)), 'la rueda tiene los 36 números y tres ceros');
  ok(!['red', 'black', 'even', 'odd', 'd1'].some((k) => C.wins(k, '000')) && C.wins('n000', '000') && C.wins('n0', '0') && !C.wins('n0', '00'), 'con un cero pierden todas las apuestas menos la suya');
  ok(C.wins('d2', 13) && C.wins('d2', 24) && !C.wins('d2', 25) && C.wins('red', 7) && C.wins('odd', 7) && C.wins('n7', 7), 'docenas, colores, pares y números');
  // Tragaperras: los tres rodillos enseñan justo el premio que toca
  let bad = 0;
  for (let i = 0; i < 4000; i++) {
    const r = C.pull(), n = {}; for (const x of r.reels) n[x] = (n[x] || 0) + 1;
    const three = Object.keys(n).find((k) => n[k] === 3), pair = n.cereza === 2;
    if (r.prize ? (r.prize.n === 3 ? three !== r.prize.sym : !pair) : three || pair) bad++;
  }
  ok(!bad, 'los rodillos nunca enseñan un premio que no se paga, ni al revés');
  bad = 0;
  for (let i = 0; i < 2000; i++) {
    const r = C.scratch(), n = {}; for (const x of r.cells) n[x] = (n[x] || 0) + 1;
    const hit = Object.keys(n).filter((k) => n[k] >= 3);
    if (r.cells.length !== 9 || (r.prize ? hit.join() !== String(r.prize.k) : hit.length)) bad++;
  }
  ok(!bad, 'Rasca y Pierde: tres iguales si hay premio, y solo si lo hay');
  // El Flaco: el sorteo es por la mañana y paga por las cifras del final
  ok(C.match('1234', '9934') === 2 && C.match('1234', '1234') === 4 && C.match('1234', '1235') === 0, 'El Flaco cuenta las cifras acertadas por el final');
  const c0 = run.capital, w0 = run.clean;
  ok(C.buyTicket('0007') && !C.buyTicket('0007') && run.capital === c0 - chip, 'el billete se paga al comprarlo y el número no se repite');
  let draw = null; SN.Events.on('casino:draw', (r) => { draw = r; });
  C.number = () => '4107';
  for (let i = 0; i < 3; i++) SN.Trading.skipTurn();
  ok(draw && draw.win === '4107' && draw.tickets[0].hit === 2 && run.clean === w0 + chip * D.flaco.pays[2] && !C.tickets().length, 'el sorteo sale a la mañana siguiente y se cobra solo');
}
{
  // Solo con dinero sucio, y lo que se gana sale limpio
  const SN = rich({ capital: 1000, clean: 90000 }), run = SN.State.run, C = SN.Casino;
  ok(JSON.stringify(C.chips()) === '[100,250,500,1000]' && C.setChip(3) && C.chip() === 1000, 'las fichas van con la deuda de ahora');
  C.jetStart(); run.casino.round.crash = 9;
  const r = C.jetCash(3);
  ok(run.capital === 0 && run.clean === 93000 && r.won === 3000, 'se apuesta sucio y se cobra limpio');
  ok(!C.canBet(100) && C.pull() === null && C.spin({ red: 100 }) === null && C.jetStart() === null && C.polloStart('facil') === null && C.buyTicket('1111') === null, 'sin dinero sucio no se juega, aunque te sobre limpio');
  ok(run.heat > 0 && run.heat <= SN.Data.heat.round, 'cada premio levanta sospechas');
  run.capital = 5000; run.heat = 60;
  ok(C.chipLocked(3) && C.chip() === 500, 'con la sospecha alta, la ficha grande se retira');
  // Una ronda a medias al cerrar el juego: el pollo cobra lo que llevaba, el jet se va sin ti
  C.setChip(0); C.polloStart('facil'); run.casino.round.fate = 9; C.polloStep(); C.polloStep();
  const c1 = run.clean; C.recover();
  ok(run.clean === c1 + Math.round(100 * C.polloMul('facil', 2)) && !run.casino.round, 'recargar con el pollo en la carretera: cobra lo que llevaba');
  C.jetStart(); const c2 = run.clean; C.recover();
  ok(run.clean === c2 && !run.casino.round, 'recargar con el jet en el aire: se ha ido sin ti');
  // Dos ceros en la cuenta y un pleno por delante: todavía no se ha perdido
  run.capital = 3000; run.clean = 0; run.heat = 0; run.debt.amount = 90000; run.debt.deadlineDay = run.day; run.turn = 2;
  ok(!SN.Debt.hopeless(), 'mientras un pleno en la ruleta pueda salvarte, la partida sigue');
  run.wash.sealed = 2;
  ok(SN.Debt.hopeless() && !C.canBet(100), 'con el casino precintado, no');
}

// 25) La Lavandería: empresas que lavan cada turno y crecen, y los otros apaños
{
  const SN = rich(), run = SN.State.run, L = SN.Laundry, LV = SN.Data.companyLevels;
  SN.Life.addHeat = () => 0;
  L.load(4000);
  ok(L.basket === 4000 && run.capital === 46000 && L.capacity() === LV[0].wash, 'los billetes esperan en el cesto');
  SN.Trading.skipTurn();
  ok(L.basket === 4000 - LV[0].wash && run.clean === LV[0].wash * (1 - LV[0].fee), `cada turno salen limpios los que caben, menos la comisión ($${run.clean})`);
  ok(L.unload() === 4000 - LV[0].wash && L.basket === 0, 'y se pueden sacar cuando quieras');
  ok(L.canBuy('salud').ok && !L.canBuy('mineria').ok && L.canBuy('mineria').locked && !L.canBuy('negocios').ok, 'una empresa por mercado abierto; crecer, cuando toca');
  run.step = SN.Unlocks.index('reloj');
  const m = run.markets.salud; m.price = m.anchor;
  const c0 = run.capital = 1e6;
  for (let i = 0; i < 4; i++) L.buy('salud');
  const paid = LV.reduce((s, d) => s + d.cost, 0);
  ok(L.level('salud') === 4 && run.capital === c0 - paid && near(L.valueOf('salud'), paid, paid * 0.05), `de herbolario a farmacéutica ($${paid})`);
  ok(L.canBuy('salud').max && L.name('salud') === 'Farmacéutica', 'el nivel 4 es el último');
  ok(!L.canSell('salud').ok, 'no se vende el mismo día que se compra');
  run.day++;
  m.price = m.anchor * 1.2;
  ok(near(L.valueOf('salud'), paid * 1.2, paid * 0.05), 'si su mercado sube, la empresa vale más');
  // Poder: la PISTA, el tope y la noticia filtrada, también en el mercado negro del mismo sector
  ok(L.power('salud_negro', 'hint') && L.hintMul('salud') < 1 && SN.Trading.cap('salud') === 450 && L.hintMul('tecno') === 1, 'dan poder solo en su sector');
  m.events = []; const z0 = SN.Market.forecast('salud').z;
  ok(L.leak('salud', 1) && SN.Market.forecast('salud').z > z0 + 0.5 && !L.canLeak('salud'), 'filtrar una noticia empuja el precio, una vez al día');
  const w0 = run.clean, sale = L.salePrice('salud');
  ok(sale === Math.round(L.valueOf('salud') * 0.85) && L.sell('salud') === sale && run.clean === w0 + sale && L.level('salud') === 0, 'se vende cobrando limpio, con un 15% de descuento');
  // El contable, la subasta, la campaña y el cerdito de Timmy
  run.capital = 20000; run.clean = 0;
  ok(L.contable(10000) === 7000 && run.clean === 7000 && run.capital === 10000, 'el contable creativo: al momento, pero se queda el 30%');
  const g = L.gallery();
  ok(g.length === 3 && JSON.stringify(L.gallery()) === JSON.stringify(g) && L.buyArt(0) && !L.buyArt(1), 'la subasta: tres cuadros al día y se compra uno');
  let sold = null; SN.Events.on('laundry:auction', (r) => { sold = r; });
  for (let i = 0; i < 3; i++) SN.Trading.skipTurn();
  ok(sold && sold.clean === Math.round(g[0].price * sold.k) && !run.wash.art, 'a la mañana siguiente se subasta');
  const v = L.timmyMax(), st0 = run.stress;
  ok(L.timmyUse() === v && !L.timmyUse() && run.stress > st0, 'usar el cerdito de Timmy: gratis, una vez al día y con mucha culpa');
  run.clean = 1e5;
  for (let i = 0; i < 9 && !L.timmyDone(); i++) { L.timmyGive(); run.day++; }
  ok(L.timmyDone() && run.wash.pig === SN.Data.laundry.timmy.goal && L.timmyGive() === 0, 'llenárselo hasta su bici');
}

// 26) Sospecha, estrés y casa
{
  const SN = rich(), run = SN.State.run, H = SN.Life, D = SN.Data;
  const seen = []; SN.Events.on('heat:level', (d) => seen.push(d.level));
  let raid = 0; SN.Events.on('heat:raid', () => raid++);
  H.addHeat(26); H.addHeat(30); H.addHeat(25);
  ok(seen.join() === '1,2,3' && SN.Laundry.slow() === 0.5, 'la sospecha avisa por niveles; con la policía encima, las empresas van a medias');
  run.wash.basket = 1000;
  H.addHeat(50);
  ok(raid === 1 && run.wash.raid && run.heat === 100, 'a 100, redada');
  const got = H.raid();
  ok(got === 20400 && run.capital === 30000 && run.wash.basket === 600 && run.wash.sealed === 3 && run.heat === 30, 'se llevan el 40% del sucio (y de la lavadora) y lo precintan todo');
  ok(!SN.Casino.canBet(100) && SN.Laundry.load(100) === 0 && SN.Laundry.contable(100) === 0, 'precintado: ni casino ni lavandería');
  for (let i = 0; i < 3; i++) SN.Trading.skipTurn();
  ok(run.wash.sealed === 0 && SN.Casino.canBet(100), 'a los tres turnos se quita el precinto');
  run.academy.abogado = true; run.capital = 10000; run.wash.basket = 0;
  ok(H.raid() === 2000, 'con el abogado de guardia, la mitad');
  // La campaña baja la sospecha; esperar, también
  run.heat = 60; run.wash.used = {}; run.capital = 50000;
  ok(SN.Laundry.campana() > 0 && run.heat === 35, 'donar a la campaña de Trompa: 25 menos de sospecha');
  // Estrés
  run.stress = 0; run.sleepy = false;
  ok(H.calm() && SN.Upgrades.value('suerte') !== undefined, 'con 0 de estrés, en calma');
  H.lost(run.capital + run.clean);
  ok(run.stress > 0 && run.stress <= D.stress.loss, 'perder duele según lo que tenías');
  let slept = 0; SN.Events.on('stress:sleep', () => slept++);
  H.addStress(200);
  ok(slept === 1 && run.sleepy && run.stress === 100, 'a 100 te duermes');
  H.wake();
  ok(!run.sleepy && run.stress === D.stress.sleepTo, 'y te despiertas algo mejor');
  ok(H.relax('cat') && !H.relax('cat') && H.relax('console'), 'el gato y la consola: un respiro al día cada uno');
  // Casa
  run.clean = 0;
  ok(!H.canBuyHome().ok, 'la casa no se paga con dinero sucio');
  run.clean = 1e6;
  const w = SN.Economy.worth();
  while (H.canBuyHome().ok) H.buyHome();
  ok(run.home === D.homes.length - 1 && H.canBuyHome().owned, 'seis casas, en orden, hasta el ático');
  ok(near(SN.Economy.worth(), w, 2) && H.homeValue() === D.homes.reduce((s, h) => s + h.cost, 0), 'la casa cuenta como patrimonio: mudarse no aleja la meta');
  ok(H.morningCalm() >= 22, 'y cada mañana quita estrés');
}

// 27) Mercados que se contagian y rivales
{
  const SN = rich(), run = SN.State.run, D = SN.Data, W = SN.World;
  const all = new Set(Object.values(D.marketEvents).flat().map((e) => e.id));
  ok(Object.keys(D.links).length >= 6 && Object.entries(D.links).every(([id, l]) => all.has(id) && D.marketById(l.to) && Math.abs(l.dir) === 1), 'el efecto dominó une noticias que existen con mercados que existen');
  for (const d of D.markets) { run.markets[d.id].unlocked = true; run.markets[d.id].events = []; }
  const [id, link] = Object.entries(D.links)[0], from = Object.keys(D.marketEvents).find((m) => D.marketEvents[m].some((e) => e.id === id));
  SN.Market.addEvent(run.markets[from], D.marketEvents[from].find((e) => e.id === id));
  const ev = run.markets[link.to].events[0];
  ok(ev && ev.domino && Math.sign(ev.trend) === link.dir && Math.abs(ev.trend) === D.domino.trend, `una noticia en ${from} mueve ${link.to}`);
  ok(!run.markets[from].events.some((e) => e.domino), 'y el contagio no rebota');
  // Rivales
  for (const d of D.markets) run.markets[d.id].events = [];
  const news = []; SN.Events.on('rival:news', (n) => news.push(n));
  ok(W.rival('tiburon') && D.markets.some((d) => run.markets[d.id].events.some((e) => e.id === 'rival-tiburon')), 'El Tiburón compra y el precio lo nota');
  for (let i = 0; i < 30; i++) {
    W.rival('analista');
    const n = news.pop(), z = SN.Market.forecast(n.market).z;
    if ((n.tone === 'pos') !== (z >= 0)) { ok(false, 'La Analista siempre dice la verdad'); break; }
    if (i === 29) ok(true, 'La Analista siempre dice la verdad');
  }
  run.wash.cos = { salud: { lv: 2, paid: 9500, day: 1 } };
  W.rival('magnate');
  ok(SN.Laundry.bid('salud') > 1 && SN.Laundry.salePrice('salud') > SN.Laundry.valueOf('salud'), 'El Magnate paga más de lo que vale, solo hoy');
  run.day++;
  ok(SN.Laundry.bid('salud') === 0, 'mañana la oferta ya no está');
  const art = fs.readFileSync(path.join(ROOT, 'js/render/news-art.js'), 'utf8');
  ok(D.rivals.list.every((r) => new RegExp('\\n    ' + r.id + '\\(g\\) \\{').test(art)), 'los cuatro rivales tienen su foto');
  ok(D.chapters.slice(0, -1).every((c) => D.stepById(c.step)), 'cada capítulo empieza en un paso de la historia');
}

console.log(`\n${passed} correctas, ${failed} fallos`);
process.exit(failed ? 1 : 0);
