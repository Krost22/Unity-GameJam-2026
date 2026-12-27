// DebtManager: la deuda activa (solo hay una a la vez), su plazo, el pago y el vencimiento.
// La primera es la Pleyzeta; después llegan los "regalos" del encapuchado y las ofertas de FUTURO.exe
// (ver js/data/progression.js). Todas funcionan igual: si vence el plazo y no te alcanza, embargo.
// Desde que hay dos dineros se pagan con el LIMPIO. Si vence el plazo y no te llega, el cobrador completa lo
// que falta con dinero sucio... que para él vale la mitad (D.dirty.collector).
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data;

  SN.Debt = {
    get current() { return S.run.debt; },
    // ¿Hay una deuda sin pagar?
    active() { const d = S.run && S.run.debt; return !!d && !d.paid; },
    get amount() { return this.active() ? S.run.debt.amount : 0; },
    daysLeft() { return this.active() ? Math.max(0, S.run.debt.deadlineDay - S.run.day + 1) : 0; },
    canPay() { return this.active() && !S.run.position && SN.Economy.wallet >= S.run.debt.amount; },
    // Dinero sucio que se llevaría el cobrador para completar el pago al vencer el plazo (0: no hace falta o
    // todavía no hay dos dineros; Infinity: ni así alcanza). También mira dentro de la lavadora.
    dirtyCost() {
      const d = S.run.debt, E = SN.Economy;
      if (!this.active() || !E.dual || E.clean >= d.amount) return 0;
      const cost = (d.amount - E.clean) * D.dirty.collector;
      return cost <= E.capital + S.run.wash.basket ? cost : Infinity;
    },

    // Turnos que quedan para operar antes de que venza el plazo
    turnsLeft() {
      const run = S.run;
      if (!this.active()) return 0;
      return Math.max(0, (run.debt.deadlineDay - run.day) * D.sim.turnNames.length + D.sim.turnNames.length - run.turn);
    },

    // Ya no hay forma de llegar: ni multiplicando el capital al máximo en cada turno que queda se alcanza.
    // Cada mercado tiene un tope por apuesta: un turno no puede dar más que el mejor tope abierto.
    // extra: lo que se sumaría a la deuda (para no dejar comprar a crédito algo que ya no podrías pagar)
    hopeless(extra = 0) {
      const run = S.run, d = run.debt;
      if (!this.active() || d.defaulted || run.position) return false;
      const cap = SN.Trading.bestCap(), goal = d.amount + extra;
      let c = SN.Economy.total();
      // Con el casino abierto siempre queda una bala: mientras un pleno en la ruleta pueda salvarte, no se acaba
      if (!extra && SN.Casino && c + SN.Casino.lastHope() >= goal) return false;
      for (let n = this.turnsLeft(); n > 0 && c < goal; n--) c += Math.min(c * (D.sim.maxTurnGrowth - 1), cap);
      return c < goal;
    },

    // Compra a crédito: suma a la deuda activa o, si no debes nada, abre una nueva (mismo plazo para todo)
    charge(amount, label) {
      const run = S.run;
      amount = Math.round(amount);
      if (this.active()) {
        run.debt.amount += amount;
        run.debt.extra = (run.debt.extra || 0) + amount;
        SN.Events.emit('debt:charged', { amount, debt: run.debt });
        return run.debt;
      }
      return this.open({ id: 'credito-' + run.day + '-' + run.turn, kind: 'credit', label, amount, days: D.credit.days });
    },

    // Abre una deuda nueva: { id, kind, label, amount, days }. "N días" cuenta el de hoy, como la Pleyzeta.
    open(o) {
      const run = S.run;
      if (run.debt) run.debts.push(run.debt);
      run.debt = {
        id: o.id, kind: o.kind, label: o.label, amount: Math.round(o.amount),
        start: run.day, deadlineDay: run.day + o.days - 1, paid: false, defaulted: false,
      };
      SN.Events.emit('debt:opened', { debt: run.debt });
      return run.debt;
    },

    pay(auto) {
      if (!this.canPay()) return false;
      const d = S.run.debt;
      SN.Economy.pay(d.amount, 'debt');
      this.settle(d, auto);
      return true;
    },
    // El plazo vence y no hay limpio suficiente: el cobrador coge todo el limpio y completa con sucio, al doble
    payDirty() {
      const d = S.run.debt, cost = this.dirtyCost();
      if (!cost || cost === Infinity) return false;
      if (cost > SN.Economy.capital) SN.Laundry.unload(cost - SN.Economy.capital);
      SN.Economy.spendClean(SN.Economy.clean, 'debt');
      SN.Economy.spend(cost, 'debt');
      d.dirty = cost;
      this.settle(d, true);
      return true;
    },
    // Deuda saldada: el bono queda pendiente hasta que lo entregue el encapuchado
    settle(d, auto) {
      d.paid = true;
      d.paidDay = S.run.day;
      if (d.id === 'pleyzeta') S.run.flags.debtPaid = true;
      // Bono por usar la app: nunca te quedas a cero al saldar una deuda. No llega todavía: lo entrega
      // el encapuchado en su escena (giveBonus, desde js/systems/narrative.js)
      d.bonus = D.payBonusFor(d.amount, SN.Unlocks.nextDebtAmount(), SN.Economy.total());
      d.bonusPending = true;
      SN.Events.emit('debt:paid', { auto: !!auto, amount: d.amount, debt: d, bonus: d.bonus });
    },

    // El encapuchado entrega el bono de una deuda saldada: ahora sí se suma al dinero
    giveBonus(d) {
      if (!d || !d.bonusPending) return 0;
      d.bonusPending = false;
      SN.Economy.add(d.bonus, 'reward');
      return d.bonus;
    },
    // Bonos ya ganados que todavía no te ha dado (cuentan como tuyos: no te arruinas esperándolos)
    pendingBonus() {
      const run = S.run;
      if (!run) return 0;
      return [run.debt, ...(run.debts || [])].reduce((t, d) => t + (d && d.bonusPending ? d.bonus : 0), 0);
    },
    // Partida cargada con un bono sin entregar (se cerró el juego en medio de la escena): se entrega ya
    flushBonuses() {
      const run = S.run;
      if (run) for (const d of [run.debt, ...(run.debts || [])]) this.giveBonus(d);
    },
  };

  // Al empezar un día después del plazo: si te alcanza se cobra sola (con el sucio al doble, si hace falta);
  // si no, embargo
  SN.Events.on('day:changed', ({ day }) => {
    const debt = S.run.debt;
    if (!debt || debt.paid || debt.defaulted || day <= debt.deadlineDay) return;
    if (SN.Debt.canPay()) SN.Debt.pay(true);
    else if (!SN.Debt.payDirty()) {
      debt.defaulted = true;
      SN.Events.emit('debt:defaulted', { amount: debt.amount, seized: SN.Economy.total(), debt });
    }
  });
})(window.SN);
