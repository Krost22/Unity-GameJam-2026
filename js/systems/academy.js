// AcademyManager: el árbol de habilidades de Bravo Fines (datos en js/data/academy.js). Se abre cuando Bravo
// se presenta (run.flags.academy). Lo comprado se guarda en run.academy. Efectos:
//   tiburón -> un extra en cada operación ganadora (SN.Trading.settle)
//   Plan B -> la primera pérdida de cada día, a la mitad (SN.Trading.settle)
//   información privilegiada -> cada mañana, un mercado con la PISTA exacta (SN.Market.hint)
//   letra pequeña -> menos deuda en las ofertas de FUTURO.exe (SN.Unlocks.offer)
//   contable y abogado -> mejor trato en La Lavandería y en las redadas (SN.Laundry, SN.Life)
//   VIP, gafas y pata de conejo -> tratos con el casino (SN.Casino)
// No toca la interfaz.
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data, T = SN.T;
  const A = () => D.academy;

  const Ac = SN.Academy = {
    open() { return !!(S.run && S.run.flags.academy); },
    nodes() { return A().branches.flatMap((b) => b.nodes.map((n) => Object.assign({ branch: b.id }, n))); },
    node(id) { return this.nodes().find((n) => n.id === id); },
    has(id) { return !!(S.run && S.run.academy && S.run.academy[id]); },
    owned() { return this.nodes().filter((n) => this.has(n.id)); },

    // ¿Se puede comprar? Abierta, que ya toque (dirty), con el anterior de su rama y con dinero (sin quedarte
    // por debajo de la apuesta mínima)
    canBuy(id) {
      const run = S.run, n = this.node(id);
      if (!run || !n) return { ok: false };
      if (!this.open()) return { ok: false, reason: T('BRAVO TODAVÍA NO TE CONOCE'), locked: true };
      if (this.has(id)) return { ok: false, reason: T('YA ES TUYO'), owned: true };
      if (n.dirty && !SN.Economy.dual) return { ok: false, reason: T('TODAVÍA NO'), locked: true, soon: true };
      const br = A().branches.find((b) => b.id === n.branch), i = br.nodes.findIndex((x) => x.id === id);
      if (i > 0 && !this.has(br.nodes[i - 1].id)) return { ok: false, reason: T('PRIMERO: {x}', { x: br.nodes[i - 1].name.toLocaleUpperCase(SN.I18n.lang) }), locked: true };
      if (run.position) return { ok: false, reason: T('HAY UNA OPERACIÓN EN CURSO') };
      if (run.capital < n.cost) return { ok: false, reason: T('NO TE ALCANZA') };
      if (SN.Economy.total() - n.cost < D.sim.bankruptcyThreshold) return { ok: false, reason: T('TE QUEDARÍAS SIN NADA') };
      return { ok: true, cost: n.cost };
    },
    // Lo que se puede comprar ahora mismo (para los números rojos)
    buyable() { return this.open() ? this.nodes().filter((n) => this.canBuy(n.id).ok) : []; },

    buy(id) {
      const can = this.canBuy(id);
      if (!can.ok) return false;
      const run = S.run;
      SN.Economy.spend(can.cost, 'academy');
      if (!run.academy) run.academy = {};
      run.academy[id] = true;
      SN.Events.emit('academy:bought', { node: this.node(id) });
      return true;
    },

    // ---------- Efectos ----------
    // Extra de la Mentalidad de tiburón en una operación ganadora
    bonus(pnl) { return pnl > 0 ? Math.round(pnl * this.owned().reduce((s, n) => s + (n.bonus || 0), 0)) : 0; },
    // Plan B: la primera pérdida del día, a la mitad (devuelve la pérdida que queda)
    halve(pnl) {
      const run = S.run;
      if (pnl >= 0 || !this.owned().some((n) => n.halve) || run.planBDay === run.day) return pnl;
      run.planBDay = run.day;
      return Math.round(pnl / 2);
    },
    offerMul() { return this.owned().reduce((k, n) => k * (n.offer || 1), 1); },
    // Información privilegiada: el mercado del que hoy lo sabes todo (o null)
    insider() { const i = S.run && S.run.insider; return i && i.day === S.run.day && this.owned().some((n) => n.insider) ? i.market : null; },
    rollInsider() {
      const run = S.run;
      if (!run || !this.owned().some((n) => n.insider)) return;
      const open = D.markets.filter((d) => run.markets[d.id] && run.markets[d.id].unlocked);
      run.insider = { day: run.day, market: S.rng.pick(open).id };
      SN.Events.emit('academy:insider', run.insider);
    },
    // Tratos con el casino
    cashback() { return this.owned().reduce((s, n) => s + (n.cashback || 0), 0); },
    casinoHeat() { return this.owned().reduce((k, n) => k * (n.quiet || 1), 1); },
    // Pata de conejo: cada día vuelve la primera ficha que pierdes (como mucho, la segunda ficha más pequeña)
    casinoFree() { return this.owned().some((n) => n.amulet) && S.run.casinoFree !== S.run.day ? SN.Casino.chips()[1] : 0; },
  };

  // Cada mañana, un soplo nuevo (y en cuanto lo compras, el de hoy)
  SN.Events.on('day:changed', () => Ac.rollInsider());
  SN.Events.on('academy:bought', ({ node }) => { if (node.insider) Ac.rollInsider(); });
})(window.SN);
