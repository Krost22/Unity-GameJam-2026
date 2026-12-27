// LaundryManager: La Lavandería (datos en js/data/laundry.js). Las formas de convertir dinero SUCIO en LIMPIO,
// aparte del casino:
//   EMPRESAS -> metes billetes en el cesto y, cada turno, tus empresas lavan los que pueden. Lentas pero seguras.
//   CONTABLE -> al momento y carísimo · SUBASTA -> un cuadro al día, se cobra mañana · CERDITO -> el de Timmy
// Las empresas también se compran y se venden (su valor sigue al mercado) y, al crecer, dan poder sobre él.
// No toca la interfaz: avisa con 'laundry:washed', 'company:bought', 'company:sold'...
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data, U = SN.Util, T = SN.T;
  const C = () => D.laundry;
  const LV = () => D.companyLevels;
  // Precios redondos: $8,430 -> $8,400
  const nice = (v) => { const k = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1)); return Math.round(v / k) * k; };

  const W = SN.Laundry = {
    st() { return S.run.wash; },
    unlocked() { return SN.Economy.dual; },
    sealed() { return !!S.run && this.st().sealed > 0; },

    // ---------- Las empresas ----------
    company(id) { return (S.run && this.st().cos[id]) || null; },
    level(id) { const c = this.company(id); return c ? c.lv : 0; },
    owned() { return D.companies.filter((c) => this.level(c.id)); },
    // El sector de un mercado (el negro comparte empresa con el normal)
    sector(market) { const d = D.marketById(market); return d ? d.parent || d.id : market; },
    name(id, lv = this.level(id)) { return D.companyById(id).names[Math.max(1, lv) - 1]; },
    // Cuánto valen hoy las empresas de ese sector: el precio del mercado frente al de siempre
    ratio(id) { const m = S.run.markets[id], [a, b] = C().swing; return U.clamp(m.price / m.anchor, a, b); },
    cost(id, lv) { return nice(LV()[lv - 1].cost * this.ratio(id)); },
    // Valor de tu empresa (la que te regalan no cuenta su primer nivel)
    valueOf(id) {
      const c = this.company(id);
      if (!c) return 0;
      let v = 0;
      for (let i = c.gift ? 1 : 0; i < c.lv; i++) v += LV()[i].cost;
      return nice(v * this.ratio(id));
    },
    value() { return S.run && this.unlocked() ? this.owned().reduce((s, c) => s + this.valueOf(c.id), 0) : 0; },
    // ¿Se ha llegado al paso que permite ese nivel?
    levelOpen(lv) { const d = LV()[lv - 1]; return !!d && S.run.step >= SN.Unlocks.index(d.step); },

    // Comprar la empresa o hacerla crecer (con dinero sucio: nadie pregunta)
    canBuy(id) {
      const lv = this.level(id) + 1, d = LV()[lv - 1], run = S.run;
      if (!this.unlocked()) return { ok: false };
      if (!d) return { ok: false, max: true };
      if (!run.markets[id].unlocked) return { ok: false, locked: true, reason: T('Mercado bloqueado') };
      if (!this.levelOpen(lv)) return { ok: false, locked: true, reason: T('Más tarde') };
      const cost = this.cost(id, lv);
      if (run.position || this.sealed()) return { ok: false, cost, lv };
      return { ok: run.capital >= cost && SN.Economy.total() - cost >= D.sim.bankruptcyThreshold, cost, lv };
    },
    buy(id) {
      const can = this.canBuy(id);
      if (!can.ok) return false;
      SN.Economy.spend(can.cost, 'company');
      const st = this.st(), c = st.cos[id] || (st.cos[id] = { lv: 0, paid: 0 });
      c.lv++; c.paid += can.cost; c.day = S.run.day;
      SN.Events.emit('company:bought', { id, lv: c.lv, cost: can.cost, name: this.name(id) });
      return true;
    },
    // La primera la regala el encapuchado: una lavandería de barrio, para que aprendas
    gift(id) { const st = this.st(); if (!st.cos[id]) st.cos[id] = { lv: 1, paid: 0, gift: true, day: S.run.day }; },

    // La oferta de El Magnate por una de tus empresas (solo hoy)
    bid(id) { const b = this.st().bid; return b && b.id === id && b.day === S.run.day ? b.k : 0; },
    salePrice(id) { return Math.round(this.valueOf(id) * (this.bid(id) || C().sell)); },
    // Vender: cobras limpio. No el mismo día que la compras (o que crece)
    canSell(id) {
      const c = this.company(id);
      if (!c || S.run.position || this.sealed()) return { ok: false };
      const v = this.salePrice(id);
      if (c.day === S.run.day) return { ok: false, value: v, reason: T('Hasta mañana no se puede vender') };
      return { ok: v > 0, value: v };
    },
    sell(id) {
      const can = this.canSell(id);
      if (!can.ok) return 0;
      const st = this.st(), name = this.name(id), gain = can.value - st.cos[id].paid;
      st.cos[id] = null;
      if (st.bid && st.bid.id === id) st.bid = null;
      SN.Economy.addClean(can.value, 'company');
      SN.Life.launder('venta', can.value);
      SN.Events.emit('company:sold', { id, name, value: can.value, gain });
      return can.value;
    },

    // ---------- El poder de las empresas ----------
    // ¿Alguna de tus empresas da ese poder en este mercado? ('hint', 'cap' o 'leak')
    power(market, kind) {
      const lv = this.level(this.sector(market));
      return LV().slice(0, lv).some((d) => d.power === kind);
    },
    hintMul(market) { return this.unlocked() && this.power(market, 'hint') ? C().hint : 1; },
    capMul(market) { return this.unlocked() && this.power(market, 'cap') ? C().cap : 1; },
    // Filtrar una noticia: una al día. dir: 1 la buena, -1 la mala. Es un evento más: la PISTA lo ve.
    canLeak(id) { return this.unlocked() && !this.sealed() && !S.run.position && this.power(id, 'leak') && this.st().leakDay !== S.run.day; },
    leak(id, dir) {
      if (!this.canLeak(id)) return null;
      const st = this.st(), c = C().leak, name = this.name(id);
      st.leakDay = S.run.day;
      const m = S.run.markets[id];
      // Si el mercado ya tiene todas las noticias que caben, la tuya tapa la más vieja
      while (m.events.length >= D.sim.maxEventsPerMarket) m.events.shift();
      return SN.Market.addEvent(m, {
        id: 'filtracion-' + dir, kind: 'trend', tone: dir > 0 ? 'pos' : 'neg', art: dir > 0 ? 'dinero' : 'juzgado',
        title: dir > 0 ? T('{co} bate todos los récords', { co: name }) : T('Escándalo en {co}', { co: name }),
        text: T('Lo dice una fuente muy cercana. Tan cercana que eres tú.'),
        more: T('El periódico no ha comprobado nada. El precio, tampoco.'),
        trend: dir * c.trend, candles: c.candles, mine: true,
      });
    },

    // ---------- El cesto y la lavadora ----------
    get basket() { return this.st().basket; },
    // Con la policía encima, las empresas trabajan a media máquina
    slow() { return SN.Life.heatLevel() >= 3 ? 0.5 : 1; },
    capacity() { return Math.round(this.owned().reduce((s, c) => s + LV()[this.level(c.id) - 1].wash, 0) * this.slow()); },
    load(amount) {
      amount = Math.min(S.run.capital, Math.round(amount));
      if (amount <= 0 || this.sealed() || S.run.position) return 0;
      this.st().basket += amount;
      SN.Economy.spend(amount, 'basket');
      return amount;
    },
    unload(amount = this.basket) {
      amount = Math.min(this.basket, Math.round(amount));
      if (amount <= 0) return 0;
      this.st().basket -= amount;
      SN.Economy.add(amount, 'basket');
      return amount;
    },
    // Lo que lavarían ahora mismo tus empresas con `amount` en el cesto (primero, las que cobran menos)
    quote(amount) {
      let left = amount, clean = 0;
      const list = this.owned().map((c) => LV()[this.level(c.id) - 1]).sort((a, b) => a.fee - b.fee);
      for (const d of list) { const w = Math.min(left, d.wash * this.slow()); left -= w; clean += w * (1 - d.fee); }
      return { washed: Math.round(amount - left), clean: Math.round(clean) };
    },
    turn() {
      if (!this.unlocked() || this.sealed() || this.basket <= 0) return null;
      const q = this.quote(this.basket);
      if (!q.washed) return null;
      this.st().basket -= q.washed;
      SN.Economy.addClean(q.clean, 'wash');
      SN.Life.launder('empresa', q.clean);
      SN.Events.emit('laundry:washed', q);
      return q;
    },

    // ---------- Otros apaños ----------
    used(id) { return this.st().used[id] === S.run.day; },
    part(frac) { return nice(SN.Economy.ref() * frac); },
    // El contable creativo: al momento, pero se queda un buen pellizco
    fee() { return SN.Academy.has('contable') ? C().contable.better : C().contable.fee; },
    contable(amount) {
      amount = Math.min(S.run.capital, Math.round(amount));
      if (amount <= 0 || this.sealed() || S.run.position) return 0;
      const clean = Math.round(amount * (1 - this.fee()));
      SN.Economy.spend(amount, 'contable');
      SN.Economy.addClean(clean, 'contable');
      SN.Life.launder('contable', clean);
      SN.Events.emit('laundry:deal', { id: 'contable', paid: amount, clean });
      return clean;
    },
    // La subasta: tres cuadros cada día (siempre los mismos ese día); compras uno y mañana se subasta
    gallery() {
      const run = S.run, names = C().arte.names;
      return C().arte.sizes.map((f, i) => { const k = (run.day * 3 + i * 5) % names.length; return { i, k, price: this.part(f), name: names[k] }; });
    },
    buyArt(i) {
      const a = this.gallery()[i], run = S.run;
      if (!a || this.st().art || this.used('arte') || this.sealed() || run.position || run.capital < a.price) return null;
      SN.Economy.spend(a.price, 'arte');
      this.st().used.arte = run.day;
      this.st().art = Object.assign({ day: run.day }, a);
      SN.Events.emit('laundry:deal', { id: 'arte', paid: a.price });
      return this.st().art;
    },
    auction() {
      const st = this.st(), a = st.art;
      if (!a || a.day >= S.run.day) return null;
      const list = C().arte.results;
      let u = S.rng.next() * list.reduce((s, x) => s + x.w, 0), res = list[list.length - 1];
      for (const x of list) { if (u < x.w) { res = x; break; } u -= x.w; }
      st.art = null;
      const clean = Math.round(a.price * res.k);
      SN.Economy.addClean(clean, 'arte');
      SN.Life.launder('arte', clean);
      const r = { art: a, k: res.k, clean };
      SN.Events.emit('laundry:auction', r);
      return r;
    },
    // Donar a la campaña de Trompa: no lava nada, pero la policía mira para otro lado
    campanaCost() { return this.part(C().campana.frac); },
    campana() {
      const cost = this.campanaCost();
      if (this.used('campana') || S.run.position || S.run.capital < cost || SN.Life.heat <= 0) return 0;
      SN.Economy.spend(cost, 'campana');
      this.st().used.campana = S.run.day;
      SN.Life.addHeat(-C().campana.drop, 'campana');
      SN.Events.emit('laundry:deal', { id: 'campana', paid: cost });
      return cost;
    },
    // El cerdito de Timmy: usarlo (poco, sin comisión ni sospecha, pero te sientes fatal) o llenárselo
    timmyMax() { return this.part(C().timmy.frac); },
    timmyUse() {
      const v = Math.min(this.timmyMax(), S.run.capital);
      if (this.used('timmy') || v <= 0 || S.run.position) return 0;
      SN.Economy.spend(v, 'timmy');
      SN.Economy.addClean(v, 'timmy');
      this.st().used.timmy = S.run.day;
      this.st().timmyUsed = (this.st().timmyUsed || 0) + 1;
      SN.Life.addStress(C().timmy.stress, 'timmy');
      SN.Events.emit('laundry:deal', { id: 'timmy', paid: v, clean: v });
      return v;
    },
    timmyDone() { return this.st().pig >= C().timmy.goal; },
    timmyGive() {
      const v = Math.min(C().timmy.give, C().timmy.goal - this.st().pig);
      if (this.used('timmyGive') || v <= 0 || !SN.Economy.affords(v)) return 0;
      SN.Economy.pay(v, 'timmy');
      this.st().pig += v;
      this.st().used.timmyGive = S.run.day;
      SN.Life.addStress(-C().timmy.calm, 'timmy');
      SN.Events.emit('laundry:deal', { id: 'timmyGive', paid: v, done: this.timmyDone() });
      return v;
    },
  };

  // Cada turno la lavadora da una vuelta; cada mañana se subasta el cuadro
  SN.Events.on('turn:advanced', () => { if (S.run && S.run.wash) W.turn(); });
  SN.Events.on('day:changed', () => { if (S.run && S.run.wash && W.unlocked()) W.auction(); });
})(window.SN);
