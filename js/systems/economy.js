// EconomyManager: el dinero disponible, el comprometido en operaciones, ganancias, pérdidas y pagos.
// Al principio solo hay un dinero (run.capital). Desde el tercer regalo hay DOS:
//   SUCIO  (run.capital) -> todo lo que sale de FUTURO.exe: para apostar, para el casino y para comprar empresas
//   LIMPIO (run.clean)   -> lo único que aceptan fuera: deudas, tienda y casa
// Pasar de limpio a sucio es gratis; al revés, hay que lavarlo (js/systems/laundry.js y js/systems/casino.js).
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data;

  function changed(from, reason, extra) {
    const to = S.run.capital;
    SN.Events.emit('capital:changed', Object.assign({ from, to, delta: to - from, reason }, extra || {}));
    best();
  }
  function cleaned(from, reason) {
    const to = S.run.clean;
    SN.Events.emit('clean:changed', { from, to, delta: to - from, reason });
    best();
  }
  function best() {
    const v = SN.Economy.total();
    if (v > S.profile.bestCapital) S.profile.bestCapital = v;
  }

  const E = SN.Economy = {
    get capital() { return S.run ? S.run.capital : 0; },
    get clean() { return (S.run && S.run.clean) || 0; },
    get committed() { return S.run ? S.run.committed : 0; },
    // ¿Ya hay dos dineros?
    get dual() { return !!(S.run && S.run.flags.dirty); },

    canAfford(cost) { return S.run.capital >= cost; },

    add(amount, reason) {
      const from = S.run.capital;
      S.run.capital = Math.max(0, round2(from + amount));
      changed(from, reason);
    },

    spend(cost, reason) {
      if (!this.canAfford(cost)) return false;
      const from = S.run.capital;
      S.run.capital = round2(from - cost);
      changed(from, reason);
      return true;
    },

    // Reserva dinero para una operación abierta (no cuenta como bancarrota)
    commit(amount) {
      const from = S.run.capital;
      S.run.capital = round2(from - amount);
      S.run.committed = round2(S.run.committed + amount);
      changed(from, 'commit');
    },

    // Devuelve lo comprometido más el resultado (nunca deja capital negativo)
    settle(amount, pnl) {
      const from = S.run.capital;
      S.run.committed = Math.max(0, round2(S.run.committed - amount));
      S.run.capital = Math.max(0, round2(from + amount + pnl));
      changed(from, 'trade', { pnl });
    },

    // Capital disponible y liquidable (lo que realmente tienes si no hay operaciones abiertas)
    liquid() { return S.run.capital + S.run.committed; },

    // ---------- Dinero limpio ----------
    addClean(amount, reason) {
      const from = this.clean;
      S.run.clean = Math.max(0, round2(from + amount));
      cleaned(from, reason);
    },
    spendClean(cost, reason) {
      if (this.clean < cost) return false;
      const from = this.clean;
      S.run.clean = round2(from - cost);
      cleaned(from, reason);
      return true;
    },
    // Ensuciar: meter dinero limpio en FUTURO.exe (gratis; volver ya no lo es)
    soil(amount) {
      amount = Math.min(this.clean, round2(amount));
      if (!this.dual || amount <= 0) return 0;
      this.spendClean(amount, 'soil');
      this.add(amount, 'soil');
      return amount;
    },

    // ---------- Pagar fuera del ordenador (deudas, tienda, casa) ----------
    // Con un solo dinero, el de siempre; con dos, solo vale el limpio
    get wallet() { return this.dual ? this.clean : this.capital; },
    // ¿Alcanza sin quedarte por debajo de la apuesta mínima?
    affords(cost) {
      const keep = D.sim.bankruptcyThreshold;
      return this.dual ? this.clean >= cost && this.total() - cost >= keep : this.capital - cost >= keep;
    },
    pay(cost, reason) { return this.dual ? this.spendClean(cost, reason) : this.spend(cost, reason); },

    // Todo tu dinero, esté donde esté: sucio, limpio, apostado y dando vueltas en la lavadora
    total() {
      const run = S.run;
      return run ? run.capital + run.committed + this.clean + ((run.wash && run.wash.basket) || 0) : 0;
    },
    // PATRIMONIO: el dinero más lo que valen hoy tus empresas y tu casa
    worth() { return this.total() + (SN.Laundry ? SN.Laundry.value() : 0) + (SN.Life ? SN.Life.homeValue() : 0); },

    // La medida de lo que está en juego: la deuda de ahora (sin lo comprado a crédito) o la que viene.
    // De aquí salen las fichas del casino, el precio de los apaños y cuánto sospechan de ti.
    ref() {
      const run = S.run, d = run && run.debt, min = D.dirty.minRef;
      if (!run) return min;
      if (d && !d.paid && d.kind !== 'credit') return Math.max(min, d.amount - (d.extra || 0));
      const next = SN.Unlocks.nextDebtAmount(), goal = D.chain[D.chain.length - 1].amount;
      return Math.max(min, next || goal * D.dirty.goalRef);
    },

    // NULL.EXE se lo lleva todo: los dos dineros, lo que hay en la lavadora, tus empresas y tu casa
    wipe(reason) {
      const run = S.run;
      if (run.wash) { run.wash.basket = 0; if (reason === 'null') run.wash.cos = {}; }
      if (reason === 'null') run.home = 0;
      if (this.clean) this.spendClean(this.clean, reason);
      this.spend(run.capital, reason);
    },
  };
  void E;

  function round2(v) { return Math.round(v); } // dinero siempre en dólares enteros
})(window.SN);
