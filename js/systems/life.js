// LifeManager: lo que el dinero le hace al protagonista (datos en js/data/laundry.js).
//   SOSPECHA -> sube con cada dólar que sacas limpio; a 100, redada de la Policía Fiscal ('heat:raid')
//   ESTRÉS   -> sube con las pérdidas, los plazos y las noches; a 100 te duermes y pierdes un turno ('stress:sleep')
//   LA CASA  -> seis etapas pagadas con dinero limpio: cada mañana quitan estrés
// Todo empieza con los dos dineros (run.flags.dirty). No toca la interfaz: avisa con 'life:changed'.
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data, U = SN.Util;

  const L = SN.Life = {
    on() { return SN.Economy.dual; },
    changed(what, from, why) {
      const to = S.run[what];
      if (to !== from) SN.Events.emit('life:changed', { what, from, to, why });
    },

    // ---------- Sospecha ----------
    get heat() { return (S.run && S.run.heat) || 0; },
    // 0 tranquilo · 1 te vigilan · 2 te siguen · 3 van a por ti · 4 redada
    heatLevel() { let n = 0; D.heat.levels.forEach((v, i) => { if (this.heat >= v) n = i; }); return n; },
    addHeat(points, why) {
      if (!this.on() || !points) return 0;
      const run = S.run, from = run.heat, was = this.heatLevel();
      run.heat = U.clamp(Math.round((from + points) * 10) / 10, 0, 100);
      this.changed('heat', from, why);
      const now = this.heatLevel();
      if (now > was && now < 4) SN.Events.emit('heat:level', { level: now });
      if (run.heat >= 100 && !run.wash.raid) { run.wash.raid = true; SN.Events.emit('heat:raid'); }
      return run.heat - from;
    },
    // Dinero que sale limpio: cuánto se nota (según de dónde sale y lo que está en juego)
    launder(how, clean) {
      const c = D.heat, k = how === 'casino' ? SN.Academy.casinoHeat() : 1;
      return this.addHeat(Math.min(c.round, c.rate[how] * k * clean / SN.Economy.ref()), how);
    },
    // La redada: se llevan parte del sucio (también el de la lavadora) y precintan casino y lavandería.
    // El abogado de Bravo lo deja en la mitad. Devuelve lo que se han llevado.
    raid() {
      const run = S.run, c = D.heat.raid;
      const part = SN.Academy.has('abogado') ? c.lawyer : c.take;
      const basket = Math.round(run.wash.basket * part), cash = Math.round(run.capital * part);
      run.wash.basket -= basket;
      if (cash) SN.Economy.spend(cash, 'raid');
      run.wash.sealed = c.sealed;
      run.wash.raids++;
      run.wash.raid = false;
      const from = run.heat;
      run.heat = c.after;
      this.changed('heat', from, 'raid');
      this.addStress(D.stress.raid, 'raid');
      SN.Events.emit('raid:done', { taken: cash + basket, raids: run.wash.raids });
      return cash + basket;
    },

    // ---------- Estrés ----------
    get stress() { return (S.run && S.run.stress) || 0; },
    // 0 en calma · 1 bien · 2 con nervios · 3 al límite
    stressLevel() { const v = this.stress, c = D.stress; return v <= c.calm ? 0 : v < (c.calm + c.high) / 2 ? 1 : v < c.high ? 2 : 3; },
    calm() { return this.on() && this.stressLevel() === 0; },
    addStress(points, why) {
      if (!this.on() || !points) return 0;
      const run = S.run, from = run.stress;
      run.stress = U.clamp(Math.round((from + points) * 10) / 10, 0, 100);
      this.changed('stress', from, why);
      if (run.stress >= 100 && !run.sleepy) { run.sleepy = true; SN.Events.emit('stress:sleep'); }
      return run.stress - from;
    },
    // Has perdido dinero: duele según la parte de lo tuyo que era
    lost(amount) {
      if (amount <= 0) return;
      const all = SN.Economy.total() + amount;
      this.addStress(D.stress.loss * U.clamp(amount / Math.max(1, all), 0, 1), 'loss');
    },
    // Te despiertas: descansado, pero con un turno menos (lo gasta js/core/game.js)
    wake() {
      const from = S.run.stress;
      S.run.sleepy = false;
      S.run.stress = D.stress.sleepTo;
      this.changed('stress', from, 'sleep');
    },
    // Un respiro al día por cada cosa: acariciar al gato, jugar a la Pleyzeta
    relax(what) {
      const run = S.run;
      if (!this.on()) return false;
      run.relaxed = run.relaxed || {};
      if (run.relaxed[what] === run.day || run.stress <= 0) return false;
      run.relaxed[what] = run.day;
      this.addStress(-D.stress[what], what);
      return true;
    },

    // ---------- La casa ----------
    home() { return D.homes[(S.run && S.run.home) || 0]; },
    nextHome() { return D.homes[((S.run && S.run.home) || 0) + 1] || null; },
    homeValue() { const n = (S.run && S.run.home) || 0; return D.homes.slice(0, n + 1).reduce((s, h) => s + h.cost, 0); },
    canBuyHome() {
      const h = this.nextHome();
      if (!this.on() || !h) return { ok: false, owned: !h };
      if (S.run.position) return { ok: false };
      return { ok: SN.Economy.affords(h.cost), cost: h.cost };
    },
    buyHome() {
      const can = this.canBuyHome();
      if (!can.ok || !SN.Economy.pay(can.cost, 'home')) return false;
      S.run.home++;
      this.addStress(-D.homes[S.run.home].calm, 'home');
      SN.Events.emit('home:bought', { home: this.home(), stage: S.run.home });
      return true;
    },
    // Lo que te quita cada mañana: la casa y tus cosas
    morningCalm() { return this.home().calm + D.shop.filter((s) => S.run.owned[s.id]).length * D.stress.item; },
  };

  // Cada turno: la sospecha baja (más si no has hecho nada) y el cuerpo lo nota
  SN.Events.on('turn:advanced', ({ turn, newDay, rested }) => {
    if (!L.on()) return;
    const run = S.run, c = D.stress;
    if (run.wash.sealed > 0) run.wash.sealed--;
    L.addHeat(-(rested ? D.heat.rest : D.heat.drop), rested ? 'rest' : 'turn');
    if (rested) L.addStress(-c.rest, 'rest');
    // (newDay: el turno que acaba de terminar era el de la noche)
    else L.addStress(c.trade + (newDay ? c.night : 0), 'work');
    if (newDay) {
      L.addStress(-L.morningCalm(), 'home');
      if (SN.Debt.active()) {
        const left = SN.Debt.daysLeft();
        if (left === 1) L.addStress(c.lastDay, 'deadline');
        else if (left === 2) L.addStress(c.lateDay, 'deadline');
      }
    }
    void turn;
  });
  SN.Events.on('trade:closed', (r) => {
    if (!L.on() || r.tutorial) return;
    if (r.pnl < 0) L.lost(-r.pnl);
    else if (r.pnl > 0) L.addStress(-D.stress.win, 'win');
  });
  SN.Events.on('debt:paid', () => L.addStress(-D.stress.paid, 'paid'));
})(window.SN);
