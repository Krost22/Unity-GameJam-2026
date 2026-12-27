// CasinoManager: la lógica de BETPLEY (datos en js/data/casino.js). Una de las formas de lavar: se apuesta con
// dinero SUCIO y lo que ganas sale LIMPIO. No gasta turnos, pero cada premio levanta sospechas (js/systems/life.js).
// El resultado se decide con el generador de la partida y se cobra ANTES de la animación (como las operaciones
// de FUTURO.exe): recargar la página no deshace una tirada. No toca la interfaz: js/ui/casino.js lo cuenta.
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data;
  const C = () => D.casino;

  const K = SN.Casino = {
    st() { return S.run.casino; },
    // Abierto desde que hay dos dineros, y mientras no esté precintado por una redada
    unlocked() { return SN.Economy.dual; },
    sealed() { return !!S.run && S.run.wash.sealed > 0; },

    // ---------- Fichas ----------
    chips() { const r = SN.Economy.ref(); return C().chips.find((c) => r <= c.upTo).v; },
    // Con la sospecha alta, el casino te retira la ficha grande
    chipLocked(i) { return i === 3 && SN.Life.heatLevel() >= 2; },
    chip() {
      const st = this.st(), v = this.chips();
      let i = SN.Util.clamp(st.chip | 0, 0, v.length - 1);
      if (this.chipLocked(i)) i--;
      return v[i];
    },
    setChip(i) { if (i >= 0 && i < this.chips().length && !this.chipLocked(i)) { this.st().chip = i; return true; } return false; },
    // Lo máximo en la mesa de la ruleta
    tableMax() { const v = this.chips(); return v[this.chipLocked(3) ? 2 : 3] * C().roundMax; },
    canBet(amount) { return this.unlocked() && !this.sealed() && !S.run.position && amount > 0 && S.run.capital >= amount; },

    // La última bala: lo que daría un pleno con todo lo que se puede poner en la mesa (SN.Debt.hopeless)
    lastHope() {
      if (!this.unlocked() || this.sealed()) return 0;
      const can = Math.min(SN.Economy.total(), this.tableMax());
      return can >= this.chips()[0] ? can * (C().ruleta.pays.n - 1) : 0;
    },
    // Lo que se queda la casa de cada $100 (la letra pequeña)
    edge(game) { return Math.round((1 - C().rtp[game]) * 100); },

    // ---------- El dinero ----------
    stake(amount) {
      const st = this.st();
      SN.Economy.spend(amount, 'casino');
      st.bet += amount;
      st.rounds++;
    },
    // Cierra una ronda: paga en limpio lo ganado, sube la sospecha y, si has perdido, aprieta el estrés.
    // Los tratos de Bravo con la casa (Academia) devuelven parte de lo perdido.
    pay(game, bet, won) {
      const st = this.st(), run = S.run;
      won = Math.round(won);
      if (won > 0) {
        st.won += won;
        st.best = Math.max(st.best, won);
        SN.Economy.addClean(won, 'casino');
        SN.Life.launder('casino', won);
      }
      const lost = Math.max(0, bet - won);
      let back = 0;
      if (lost > 0) {
        const free = Math.min(lost, SN.Academy.casinoFree());
        if (free) run.casinoFree = run.day;
        back = free + Math.round((lost - free) * SN.Academy.cashback());
        if (back) SN.Economy.add(back, 'cashback');
        SN.Life.lost(lost - back);
      }
      const r = { game, bet, won, back, net: won + back - bet };
      SN.Events.emit('casino:round', r);
      return r;
    },

    // ---------- 1. Ruleta del Infortunio ----------
    // Casillas: números 1-36, '0', '00' y '000' (la casa). Apuestas: { 'n7': 100, red: 250, d1: 100... }
    colorOf(n) { return typeof n === 'string' ? 'zero' : C().ruleta.red.includes(n) ? 'red' : 'black'; },
    wins(key, n) {
      if (key[0] === 'n') return key.slice(1) === String(n);
      if (typeof n === 'string') return false; // con los ceros solo gana la casa (o quien apueste al cero)
      if (key === 'red' || key === 'black') return this.colorOf(n) === key;
      if (key === 'even') return n % 2 === 0;
      if (key === 'odd') return n % 2 === 1;
      if (key[0] === 'd') return Math.ceil(n / 12) === +key.slice(1);
      return false;
    },
    paysFor(key) { const p = C().ruleta.pays; return key[0] === 'n' ? p.n : key[0] === 'd' ? p.d : p.half; },
    spin(bets) {
      const total = Object.values(bets).reduce((s, v) => s + v, 0);
      if (!this.canBet(total) || total > this.tableMax()) return null;
      this.stake(total);
      const n = S.rng.pick(C().ruleta.wheel);
      let won = 0;
      const hits = [];
      for (const [k, v] of Object.entries(bets)) if (this.wins(k, n)) { won += v * this.paysFor(k); hits.push(k); }
      return Object.assign(this.pay('ruleta', total, won), { n, color: this.colorOf(n), hits });
    },

    // ---------- 2. TRAGATODO 777 ----------
    pull() {
      const bet = this.chip(), T = C().slot;
      if (!this.canBet(bet)) return null;
      this.stake(bet);
      const lucky = SN.Luck && SN.Luck.today() ? 2 : 1;
      let u = S.rng.next(), prize = null;
      for (const p of T.prizes) { const q = p.id === 'siete' ? p.p * lucky : p.p; if (u < q) { prize = p; break; } u -= q; }
      const reels = prize ? this.reelsFor(prize) : this.reelsLost();
      const near = !prize && reels[0] === reels[1];
      return Object.assign(this.pay('slot', bet, prize ? bet * prize.k : 0), { reels, prize, near });
    },
    reelsFor(p) {
      if (p.n === 3) return [p.sym, p.sym, p.sym];
      const other = S.rng.pick(C().slot.symbols.filter((s) => s !== p.sym));
      const r = [p.sym, p.sym, p.sym];
      r[S.rng.int(0, 2)] = other;
      return r;
    },
    // Una tirada que no paga: a veces se queda "a una" (dos iguales delante). Nunca dos cerezas, que sí pagan.
    reelsLost() {
      const T = C().slot, syms = T.symbols.filter((s) => s !== 'cereza');
      if (S.rng.next() < T.near) {
        const a = S.rng.pick(syms);
        return [a, a, S.rng.pick(T.symbols.filter((s) => s !== a))];
      }
      const a = S.rng.pick(T.symbols), b = S.rng.pick(T.symbols.filter((s) => s !== a));
      return [a, b, S.rng.pick(T.symbols.filter((s) => s !== a && s !== b))];
    },

    // ---------- 3. Lotería: Rasca y Pierde, y El Flaco ----------
    // El rasca: 9 casillas; tres importes iguales = premio (ese importe)
    scratch() {
      const bet = this.chip();
      if (!this.canBet(bet)) return null;
      this.stake(bet);
      let u = S.rng.next(), prize = null;
      const all = C().rasca.prizes;
      for (const p of all) { if (u < p.p) { prize = p; break; } u -= p.p; }
      const pool = all.map((p) => p.k).concat(100);
      const cells = [];
      if (prize) cells.push(prize.k, prize.k, prize.k);
      // El resto, sin que ningún otro importe llegue a tres
      while (cells.length < 9) {
        const k = S.rng.pick(pool);
        if (cells.filter((x) => x === k).length < 2 && !(prize && k === prize.k)) cells.push(k);
      }
      for (let i = 8; i > 0; i--) { const j = S.rng.int(0, i); [cells[i], cells[j]] = [cells[j], cells[i]]; }
      return Object.assign(this.pay('rasca', bet, prize ? bet * prize.k : 0), { cells, prize });
    },
    number() { let s = ''; for (let i = 0; i < C().flaco.digits; i++) s += S.rng.int(0, 9); return s; },
    tickets() { return this.st().tickets.filter((t) => !t.drawn); },
    buyTicket(num) {
      const bet = this.chip(), st = this.st();
      if (!this.canBet(bet) || this.tickets().length >= C().flaco.max || this.tickets().some((t) => t.num === num)) return null;
      this.stake(bet);
      st.tickets = this.tickets();
      const t = { num, bet, day: S.run.day };
      st.tickets.push(t);
      SN.Events.emit('casino:ticket', t);
      return t;
    },
    // Cuántas cifras aciertas, contando desde el final
    match(num, win) { let n = 0; while (n < num.length && num[num.length - 1 - n] === win[win.length - 1 - n]) n++; return n; },
    // El sorteo: cada mañana, si llevas algún billete
    draw() {
      const st = this.st(), mine = this.tickets();
      if (!mine.length) return null;
      const win = this.number();
      st.lastDraw = win;
      let won = 0, bet = 0;
      for (const t of mine) {
        t.drawn = true; t.hit = this.match(t.num, win);
        t.won = t.bet * C().flaco.pays[t.hit];
        won += t.won; bet += t.bet;
      }
      const r = Object.assign(this.pay('flaco', bet, won), { win, tickets: mine });
      SN.Events.emit('casino:draw', r);
      return r;
    },

    // ---------- 4. El Pollo Evasor ----------
    // round = { game, bet, level, step, fate }: fate = carril en el que lo pillan (o más allá del último: llega)
    pollo(level) { return C().pollo.levels.find((l) => l.id === level) || C().pollo.levels[0]; },
    polloMul(level, step) { return step > 0 ? C().pollo.rtp / Math.pow(this.pollo(level).p, step) : 0; },
    polloStart(level) {
      const bet = this.chip(), st = this.st();
      if (st.round || !this.canBet(bet)) return null;
      this.stake(bet);
      const L = this.pollo(level);
      let fate = 1;
      while (fate <= L.lanes && S.rng.next() < L.p) fate++;
      st.round = { game: 'pollo', bet, level: L.id, step: 0, fate };
      return st.round;
    },
    polloStep() {
      const st = this.st(), r = st.round;
      if (!r || r.game !== 'pollo') return null;
      r.step++;
      if (r.step >= r.fate) { st.round = null; return Object.assign(this.pay('pollo', r.bet, 0), { dead: true, step: r.step }); }
      if (r.step >= this.pollo(r.level).lanes) return this.polloCash(); // cruzó la carretera entera
      return { step: r.step, mul: this.polloMul(r.level, r.step) };
    },
    polloCash() {
      const st = this.st(), r = st.round;
      if (!r || r.game !== 'pollo' || r.step < 1) return null;
      st.round = null;
      const mul = this.polloMul(r.level, r.step);
      return Object.assign(this.pay('pollo', r.bet, r.bet * mul), { cashed: true, step: r.step, mul, fate: r.fate, full: r.step >= this.pollo(r.level).lanes });
    },

    // ---------- 5. El Jet de Bravo ----------
    // P(llegar a ×m) = rtp / m: da igual cuándo cobres, de media siempre pierdes lo mismo.
    jetMul(t) { return Math.min(C().jet.max, Math.exp(C().jet.speed * t)); },
    jetStart() {
      const bet = this.chip(), st = this.st(), J = C().jet;
      if (st.round || !this.canBet(bet)) return null;
      this.stake(bet);
      const crash = SN.Util.clamp(Math.floor(J.rtp / (1 - S.rng.next()) * 100) / 100, 1, J.max);
      st.round = { game: 'jet', bet, crash };
      return st.round;
    },
    jetCash(mul) {
      const st = this.st(), r = st.round;
      if (!r || r.game !== 'jet' || mul > r.crash || (r.crash <= 1)) return null;
      st.round = null;
      this.jetLog(r.crash);
      return Object.assign(this.pay('jet', r.bet, r.bet * mul), { cashed: true, mul, crash: r.crash });
    },
    jetCrash() {
      const st = this.st(), r = st.round;
      if (!r || r.game !== 'jet') return null;
      st.round = null;
      this.jetLog(r.crash);
      return Object.assign(this.pay('jet', r.bet, 0), { crashed: true, mul: r.crash, crash: r.crash });
    },
    jetLog(x) { const st = this.st(); st.jet.unshift(x); st.jet.length = Math.min(st.jet.length, C().jet.hist); },

    // Partida cargada con una ronda a medias: el pollo cobra lo que llevaba; el jet se fue sin ti
    recover() {
      const r = S.run && this.st().round;
      if (!r) return null;
      if (r.game === 'jet') return this.jetCrash();
      if (r.step > 0) return this.polloCash();
      this.st().round = null;
      SN.Economy.add(r.bet, 'casino'); // no llegó a salir de la acera
      return null;
    },
  };

  // El sorteo de El Flaco, cada mañana
  SN.Events.on('day:changed', () => { if (S.run && S.run.casino && !K.sealed()) K.draw(); });
})(window.SN);
