// Estado del juego: la partida en curso (run) y el perfil persistente (intro vista, tutorial, ajustes).
// Los sistemas leen y escriben aquí; el SaveManager lo serializa tal cual.
(function (SN) {
  'use strict';
  const D = SN.Data, U = SN.Util;

  SN.State = {
    run: null,
    rng: null,
    profile: {
      introSeen: false,
      tutorialDone: false,
      runs: 0,
      bestCapital: 0,
      settings: { music: true, sfx: true, volume: 1 },
      endings: {},   // finales vistos (A: el avatar perfecto, B: NULL.EXE, C: el colapso, S: el préstamo de Timmy)
      pala: false,   // LA PALA: se gana con el final B y se queda en el cuarto para siempre
    },

    newRun() {
      const seed = (Math.random() * 2 ** 31) >>> 0;
      this.rng = new SN.RNG(seed);
      const run = {
        v: 4,
        lang: SN.I18n ? SN.I18n.lang : 'es', // idioma de sus textos guardados (noticias, chats...)
        seed,
        rngState: 0,
        capital: D.sim.startCapital, // desde el tercer regalo, el dinero SUCIO (js/systems/economy.js)
        clean: 0,                    // el LIMPIO: deudas, tienda y casa
        committed: 0,
        // Deuda activa (solo hay una a la vez). Las pagadas pasan a `debts`.
        debt: { id: 'pleyzeta', kind: 'debt', label: SN.T('la Pleyzeta'), amount: D.sim.startDebt, start: 1, deadlineDay: D.sim.deadlineDays, paid: false, defaulted: false },
        debts: [],
        day: 1,
        turn: 0,
        totalTurns: 0,
        stats: { trades: 0, wins: 0, losses: 0, best: 0, worst: 0, earned: 0 },
        markets: {},
        upgrades: { multiplicador: 0, suerte: 0, limite: 0, analisis: 0, resistencia: 0 },
        gifts: {},       // mejoras que ya llegaron como "regalo" (se pueden comprar)
        step: 0,         // paso actual de la escalera de progresión (js/data/progression.js)
        stepOpen: true,  // el paso actual ya abrió su deuda (la Pleyzeta, desde el principio)
        flags: { debtPaid: false, payHintShown: false, endDemo: false, dirty: false }, // dirty: ya hay dos dineros
        news: [],
        darkness: 0,
        darkUsed: {},
        owned: {},
        academy: {},     // nodos comprados en la Academia de Bravo Fines
        wash: this.newWash(),     // La Lavandería: el cesto, las empresas y los apaños (js/systems/laundry.js)
        casino: this.newCasino(), // BETPLEY: estadísticas, billetes de lotería (js/systems/casino.js)
        heat: 0,         // SOSPECHA (0-100) y ESTRÉS (0-100): js/systems/life.js
        stress: 0,
        home: 0,         // etapa de la vivienda (D.homes)
        seen: {},        // lo que ya se vio en Mejoras y Tienda (para los números rojos)
        offer: null,     // cuándo se enseñó la oferta pendiente de FUTURO.exe ({ step, shown, aff, day })
        storySeen: {},
        cipher: { known: {}, found: {} }, // letras del idioma secreto encontradas en esta partida
        selected: 'salud',
        form: { amount: 50, frac: 0.5, leverage: 1 },
        position: null,
        uid: 1,
      };
      this.run = run;
      delete this.profile.cipher; // (antes las letras iban en el perfil y pasaban de una partida a otra)
      for (const def of D.markets) run.markets[def.id] = SN.Market.create(def, this.rng);
      run.rngState = this.rng.s;
      return run;
    },

    newWash() { return { basket: 0, cos: {}, art: null, pig: 0, used: {}, sealed: 0, raids: 0 }; },
    newCasino() { return { bet: 0, won: 0, rounds: 0, best: 0, chip: 1, jet: [], tickets: [], round: null }; },

    // Restaura una partida guardada
    adopt(run) {
      this.upgrade(run);
      this.run = run;
      this.rng = new SN.RNG(run.seed);
      this.rng.s = run.rngState;
    },
    // Partidas (y puntos de control) de antes del dinero sucio: se completa lo que les falta
    upgrade(run) {
      if (run.clean == null) run.clean = 0;
      run.wash = Object.assign(this.newWash(), run.wash);
      run.casino = Object.assign(this.newCasino(), run.casino);
      for (const k of ['heat', 'stress', 'home']) if (run[k] == null) run[k] = 0;
      // Los negocios de la Academia ya no existen: Bravo devuelve lo que costaron (raro en él)
      const gone = D.academy.retired;
      for (const id of Object.keys(gone)) if (run.academy && run.academy[id]) { run.capital += gone[id]; run.academy[id] = false; }
      // Si la partida ya pasó del tercer regalo, hay dos dineros: la mitad de lo que tenías cuenta como limpio
      const at = D.chain.findIndex((s) => s.id === D.dirty.step);
      if (!run.flags.dirty && (run.step > at || (run.step === at && run.stepOpen))) {
        run.flags.dirty = true;
        run.clean = Math.round(run.capital / 2);
        run.capital -= run.clean;
        // (y la lavandería que regala el encapuchado)
        if (!run.wash.cos.negocios) run.wash.cos.negocios = { lv: 1, paid: 0, gift: true, day: run.day };
      }
    },

    // Antes de guardar: copia el estado del generador aleatorio dentro de la partida
    sync() {
      if (this.run && this.rng) this.run.rngState = this.rng.s;
    },

    nextUid() { return this.run.uid++; },

    // Punto de control: al empezar cada paso de la escalera (la deuda, cada regalo, cada compra, cada meta)
    // se guarda la partida tal cual. Si pierdes del todo, vuelves aquí con los fondos que tenías entonces.
    // El rescate vuelve a estar disponible. Los chats y las letras del idioma secreto no se rebobinan.
    checkpoint(label) {
      const run = this.run;
      // Nunca se guarda un punto de control sin dinero para apostar (volver ahí sería perder otra vez):
      // si acabas de pagar y te has quedado sin nada, sigue valiendo el anterior.
      const money = SN.Economy.total();
      if (run.checkpoint && money < D.sim.bankruptcyThreshold) return false;
      this.sync();
      const copy = Object.assign({}, run, { checkpoint: null, chat: null, chatSer: null, chatBravo: null, cipher: null });
      run.checkpoint = { label, capital: money, data: JSON.stringify(copy) };
      run.rescue = 'ready';
    },
    restoreCheckpoint() {
      const old = this.run, cp = old.checkpoint;
      if (!cp) return false;
      const run = JSON.parse(cp.data);
      run.checkpoint = cp;
      run.chat = old.chat;
      run.chatSer = old.chatSer;
      run.chatBravo = old.chatBravo;
      run.cipher = old.cipher;
      run.rescue = 'ready';
      run.retries = (old.retries || 0) + 1;
      run.chatFlags = Object.assign({}, run.chatFlags || {}, old.chatFlags || {});
      run.over = false;
      this.adopt(run);
      // La Policía Fiscal te da otra oportunidad: queda, como mucho, una redada en tu ficha
      const h = D.heat;
      run.wash.raids = Math.min(run.wash.raids, h.raid.max - 2);
      run.wash.raid = run.sleepy = false;
      run.heat = Math.min(run.heat, h.raid.after);
      run.stress = Math.min(run.stress, D.stress.sleepTo);
      return true;
    },
    // Lo que da el rescate: para la Pleyzeta, $60; después, una parte de lo que tenías al empezar el paso
    rescueAmount() {
      const cp = this.run.checkpoint;
      const base = cp ? cp.capital : 100;
      return this.run.flags.debtPaid ? U.clamp(Math.round(base * 0.2), 60, 5000) : 60;
    },
  };
})(window.SN);
