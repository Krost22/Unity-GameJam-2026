// Dinero sucio y limpio, BETPLEY (sus cinco juegos), La Lavandería, la casa y la redada, con clics REALES.
// Uso: node tools/test/e2e-casino.test.js [carpeta de capturas]
'use strict';
const path = require('path');
const fs = require('fs');
const { launch } = require('./cdp');

const OUT = process.argv[2] || path.join(__dirname, 'shots-casino');
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else fail++; console.log(`  ${c ? 'ok   ' : 'FALLO'}: ${msg}`); };

(async () => {
  const url = 'file:///' + path.join(__dirname, '..', '..', 'index.html').replace(/\\/g, '/');
  const b = await launch(url, { width: 1280, height: 720, port: 9408 });
  const ev = (js) => b.evaluate(js);
  const wait = async (js, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(js)) return true; await b.sleep(60); } return false; };
  const click = async (sel) => {
    const p = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; })()`);
    if (!p) return false;
    await b.click(p.x, p.y);
    return true;
  };
  const shot = (n) => b.screenshot(path.join(OUT, n + '.png'));
  const money = () => ev('({ d: SN.State.run.capital, l: SN.State.run.clean })');
  const idle = () => wait('!SN.CasinoUI.playing', 20000);
  const tab = async (g) => { await click(`.cz-g[data-g="${g}"]`); await b.sleep(400); return ev(`SN.CasinoUI.game === "${g}"`); };
  try {
    await wait('(document.querySelector("#boot .thanks button")?.click(), SN.Game && SN.Game.state === "MENU")');
    await ev(`localStorage.setItem('saldonegro.profile.v1', JSON.stringify({ introSeen: true, tutorialDone: true, tutorialV: 4, runs: 0, bestCapital: 0, settings: { music: false, sfx: false, lang: 'es' } })); SN.Save.loadProfile(); true`);
    await click('#btn-new');
    await wait('SN.Game.state === "INTRO"'); await ev('SN.Cine.skip(); true');
    await wait('SN.Game.state === "GAMEPLAY" && !SN.UI.busy');

    console.log('-- Antes del tercer regalo --');
    ok(await ev('!SN.Economy.dual && !SN.Casino.unlocked()'), 'al empezar solo hay un dinero');
    await ev('SN.Desktop.renderIcons(); true');
    ok(await ev('["casino", "laundry"].every((a) => document.querySelector(`.dt-icon[data-app="${a}"]`).classList.contains("hidden"))'), 'BETPLEY y La Lavandería todavía no están en el escritorio');

    console.log('-- Con las deudas grandes --');
    await ev(`(() => { const run = SN.State.run; run.capital = 60000; run.clean = 12000;
      Object.assign(run.flags, { debtPaid: true, academy: true, bravoQueued: true, dirty: true, dirtyIntro: true });
      for (const id of ['tecno', 'negocios', 'salud_negro', 'tecno_negro']) run.markets[id].unlocked = true;
      run.step = SN.Unlocks.index('regalo3'); run.stepOpen = true; run.day = 26; run.heat = 10; run.stress = 20;
      run.debt = { id: 'regalo3', kind: 'gift', label: 'el regalo (Suerte)', amount: 10000, start: 25, deadlineDay: 33, paid: false, defaulted: false };
      SN.Laundry.gift('negocios'); SN.UI.renderAll(); SN.Desktop.renderIcons(); return true; })()`);
    ok(await ev('SN.Economy.dual && SN.Economy.wallet === 12000'), 'las deudas miran el dinero limpio');
    await click('#btn-min');
    await wait('SN.Desktop.open', 3000); await b.sleep(500);
    ok(await click('.dt-icon[data-app="casino"]') && await wait('!!SN.CasinoUI.w', 3000), 'BETPLEY es una aplicación más del escritorio');
    await b.sleep(500);
    ok(await ev('document.querySelectorAll(".cz-g").length') === 5, 'tiene cinco juegos');

    // Ruleta
    let a = await money();
    await click('.rl-c[data-k="red"]'); await click('.rl-c[data-k="n17"]');
    ok(await ev('Object.keys(SN.CasinoUI.bets || SN.CasinoUI.games.ruleta.bets).length') === 2, 'ruleta: las fichas se ponen con clics en la mesa');
    await shot('1-ruleta');
    await click('.cz-main'); await b.sleep(300);
    ok(await ev('!!SN.CasinoUI.playing'), 'ruleta: gira');
    ok(await idle(), 'ruleta: termina'); await b.sleep(300);
    let c = await money();
    ok(c.d < a.d && c.l >= a.l, `se apuesta sucio y se cobra limpio (sucio ${a.d} → ${c.d}, limpio ${a.l} → ${c.l})`);

    // Tragaperras, rasca, pollo y jet
    ok(await tab('slot'), 'clic en la tragaperras');
    a = await money(); await click('.cz-main'); ok(await idle(), 'tragaperras: termina'); c = await money();
    ok(c.d < a.d && c.l >= a.l, 'tragaperras: entra sucio y sale limpio'); await shot('2-tragaperras');
    ok(await tab('loto'), 'clic en la lotería');
    a = await money(); await click('.cz-main'); await b.sleep(900); await click('.cz-opts .cz-o'); await wait('SN.CasinoUI.games.loto.tk.done', 6000); await idle(); await b.sleep(300); c = await money();
    ok(c.d < a.d, 'rasca: el boleto se paga con dinero sucio'); await shot('3-loteria');
    ok(await tab('pollo'), 'clic en el pollo');
    await ev('(() => { const o = SN.Casino.polloStart; SN.Casino.polloStart = function (l) { const r = o.call(this, l); if (r) SN.State.run.casino.round.fate = 99; return r; }; return true; })()');
    a = await money(); await click('.cz-main'); await b.sleep(1200); await click('.cz-main'); await b.sleep(1200); await shot('4-pollo');
    await click('.cz-cash'); await idle(); await b.sleep(300); c = await money();
    ok(c.d < a.d && c.l > a.l, `pollo: dos carriles y se cobra limpio (+$${c.l - a.l})`);
    ok(await tab('jet'), 'clic en el jet');
    await ev('(() => { const o = SN.Casino.jetStart; SN.Casino.jetStart = function () { const r = o.call(this); if (r) { r.crash = 9; SN.State.run.casino.round.crash = 9; } return r; }; return true; })()');
    a = await money(); await click('.cz-main'); await wait('SN.CasinoUI.games.jet.fl && SN.CasinoUI.games.jet.fl.m > 1.4 && !document.querySelector(".cz-cash").disabled', 15000); await shot('5-jet');
    await click('.cz-cash'); await idle(); await b.sleep(300); c = await money();
    ok(c.d < a.d && c.l > a.l, `jet: se cobra en pleno vuelo (+$${c.l - a.l})`);

    // Sin dinero sucio no se juega, aunque haya limpio
    await ev('window.__cap = SN.State.run.capital; SN.State.run.capital = 0; SN.CasinoUI.render && SN.CasinoUI.render(); true');
    a = await money(); await click('.cz-main'); await b.sleep(500); c = await money();
    ok(c.l === a.l && c.d === 0 && !(await ev('!!SN.CasinoUI.playing')), 'con dinero limpio no se puede jugar');
    await ev('SN.State.run.capital = window.__cap; true');
    await b.key('Escape'); await b.sleep(500);
    ok(await ev('!SN.CasinoUI.w'), 'Esc cierra BETPLEY');

    console.log('-- La Lavandería --');
    if (!(await ev('SN.Desktop.open'))) { await click('#btn-min'); await b.sleep(700); }
    ok(await click('.dt-icon[data-app="laundry"]') && await wait('!!SN.LaundryUI.w', 3000), 'La Lavandería se abre desde el escritorio');
    await b.sleep(600);
    a = await money();
    ok(await click('.lv-co[data-id="salud"] .lv-row .btn'), 'hay empresas en venta');
    await b.sleep(400);
    c = await money();
    ok(await ev('SN.Laundry.level("salud")') === 1 && c.d < a.d && c.l === a.l, 'una empresa se compra con dinero sucio');
    await b.sleep(900);
    await click('.lv-ld button:first-of-type'); await b.sleep(400);
    ok(await ev('SN.State.run.wash.basket') > 0, 'el cesto se llena'); await shot('6-lavanderia');
    a = await money();
    ok(await ev('!!SN.Laundry.turn()') !== undefined && (await money()).l > a.l, 'al pasar el turno sale dinero limpio');
    await click('.lv-tabs button:nth-child(2)'); await b.sleep(400);
    a = await money(); await click('.contable .btn:nth-child(1)'); await b.sleep(400); c = await money();
    ok(c.d < a.d && c.l > a.l && c.l - a.l < a.d - c.d, `el contable lava al momento y se queda su parte ($${a.d - c.d} → $${c.l - a.l})`);
    await shot('7-apanos');
    await b.key('Escape'); await b.sleep(500);
    for (let i = 0; i < 4 && await ev('SN.Desktop.open'); i++) { await b.key('Escape'); await b.sleep(400); }

    console.log('-- Deuda, casa y redada --');
    await ev('SN.State.run.clean = 30000; SN.UI.renderAll(); true'); await b.sleep(200);
    a = await money(); await click('#btn-pay'); await b.sleep(900); c = await money();
    ok(a.l - c.l === 10000 && await ev('!SN.Debt.active() || SN.State.run.debt.id !== "regalo3"'), 'la deuda se paga con dinero limpio');
    await wait('!SN.UI.busy', 20000);
    await ev('SN.Game.busy; SN.State.run.home = 0; SN.State.run.clean = 30000; true');
    ok(await ev('(() => { const r = SN.State.run, d = r.capital, l = r.clean; return SN.Life.buyHome() && r.home === 1 && r.capital === d && r.clean < l; })()'), 'la casa mejora con dinero limpio');
    ok(await ev('(() => { const r = SN.State.run, d = r.capital; r.heat = 100; SN.Life.raid(); return r.capital < d && SN.Casino.sealed() && SN.Laundry.sealed(); })()'), 'la redada se lleva dinero sucio y precinta el casino y la lavandería');
  } catch (e) {
    fail++;
    console.log('  ERROR:', e.message);
  }
  const errs = b.logs.filter((l) => /EXCEPTION|Uncaught|TypeError|ReferenceError/i.test(l));
  ok(errs.length === 0, 'sin errores en la consola' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`\n${pass} correctas, ${fail} fallos`);
  b.close();
  process.exit(fail ? 1 : 0);
})();
