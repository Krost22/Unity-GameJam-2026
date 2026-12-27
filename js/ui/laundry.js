// La Lavandería: la app del escritorio donde el dinero sucio sale limpio (js/ui/desktop.js la abre y la cierra).
// Izquierda, la lavadora: metes billetes en el cesto y cada turno tus empresas lavan los que pueden.
// Derecha, dos pestañas: EMPRESAS (comprarlas, hacerlas crecer, venderlas y filtrar noticias) y APAÑOS (el contable,
// la subasta, la campaña de Trompa y el cerdito de Timmy). Aquí solo se enseña: la lógica es de js/systems/laundry.js.
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data, U = SN.Util, P = SN.PAL, Px = SN.Px, T = SN.T, A = SN.LaundryArt;
  const W = () => SN.Laundry;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const copy = (src) => { const c = Px.canvas(src.width, src.height); Px.ctx(c).drawImage(src, 0, 0); return c; };
  // El paso de la historia que trae el siguiente nivel, en dos palabras («4º regalo», «la moto»)
  const stepShort = (step) => {
    const mk = D.markets.find((m) => m.unlock && m.unlock.step === step), it = D.keyItems.find((x) => x.id === step);
    return it ? it.short : mk && mk.unlock.label ? mk.unlock.label : T('Más tarde');
  };
  // Lo que da cada nivel sobre su mercado: etiqueta corta y, al pasar el ratón, la explicación
  const POWER = {
    hint: [T('Pista'), T('La PISTA de este mercado se lee mejor')],
    cap: [T('Tope'), T('Puedes ganar un 50% más por apuesta')],
    leak: [T('Noticias'), T('Una vez al día, filtras una noticia que mueve el precio')],
  };

  const L = SN.LaundryUI = {
    w: null, g: null, tab: 'empresas', t: 0, rot: 0, spin: 0, boost: 0,
    hold: {},       // botones que acaban de cambiar: un momento apagados (un doble clic no compra dos veces)
    asking: null,   // la empresa que has pedido vender (el segundo clic lo confirma)

    // ---------- La ventana ----------
    build(w, opts) {
      this.w = w;
      this.hold = {};
      this.asking = null;
      const body = w.querySelector('.dt-body');
      body.innerHTML = `<div class="lv">
        <div class="cz-top lv-top">
          <span class="cz-m dirty" title="${T('Dinero sucio: apuestas, casino y empresas')}"><i></i><b></b></span><i class="cz-arr">▶</i>
          <span class="cz-m clean" title="${T('Dinero limpio: deudas, tienda y casa')}"><i></i><b></b></span>
          <span class="cz-eye mt"><i class="ico"></i><span class="mbar"><b></b></span></span></div>
        <div class="lv-left">
          <canvas width="${A.WASHER.w}" height="${A.WASHER.h}"></canvas>
          <div class="lv-bk"><span>${T('En el cesto')}</span><b></b></div>
          <div class="lv-nx"></div>
          <div class="lv-ld"><button data-f="0.25">25%<kbd>1</kbd></button><button data-f="0.5">50%<kbd>2</kbd></button><button data-f="1">${T('Todo')}<kbd>3</kbd></button></div>
          <div class="lv-lo"><button class="lv-un">${T('Sacar')}<kbd>Z</kbd></button><button class="lv-so" title="${T('Vuelve a ensuciar una cuarta parte de lo limpio, para apostar')}">${T('Ensuciar')}<kbd>R</kbd></button></div>
        </div>
        <div class="lv-right">
          <div class="lv-tabs"><button data-t="empresas">${T('Empresas')}</button><button data-t="apanos">${T('Apaños')}</button><kbd>TAB</kbd></div>
          <div class="lv-body"></div>
        </div>
      </div>`;
      const q = (s) => body.querySelector(s);
      q('.cz-m.dirty i').appendChild(SN.Sprites.node('coin0', 1));
      q('.cz-m.clean i').appendChild(SN.Sprites.node('drop', 1));
      q('.cz-eye .ico').style.backgroundImage = `url(${SN.Sprites.url('eye', 1)})`;
      this.canvas = q('.lv-left canvas');
      this.g = Px.ctx(this.canvas);
      body.querySelectorAll('.lv-ld button').forEach((b) => b.addEventListener('click', () => this.load(+b.dataset.f)));
      q('.lv-un').addEventListener('click', () => this.unload());
      q('.lv-so').addEventListener('click', () => this.soil());
      body.querySelectorAll('.lv-tabs button').forEach((b) => b.addEventListener('click', () => this.setTab(b.dataset.t)));
      this.tab = opts.tab || this.tab;
      this.render();
    },
    show(opts) { if (opts.tab) this.setTab(opts.tab); },
    closed() { this.w = this.g = this.canvas = null; this.asking = null; },
    busy() { return false; },
    q(s) { return this.w.querySelector(s); },

    setTab(t) {
      if (!this.w || t === this.tab) return;
      this.tab = t;
      this.asking = null;
      SN.Audio.sfx('whoosh');
      this.render();
    },

    // ---------- Lo que se ve ----------
    render() {
      if (!this.w) return;
      const run = S.run, st = W().st(), sealed = W().sealed();
      const set = (sel, v) => { const b = this.q(sel + ' b'), old = b.dataset.v; b.textContent = v >= 1e6 ? U.short(v) : U.money(v); b.dataset.v = v; if (old != null && +old !== v) { const el = this.q(sel); el.classList.remove('bump', 'shrink'); void el.offsetWidth; el.classList.add(v > +old ? 'bump' : 'shrink'); } };
      set('.cz-m.dirty', run.capital);
      set('.cz-m.clean', run.clean);
      const h = SN.Life.heatLevel(), eye = this.q('.cz-eye');
      eye.className = 'cz-eye mt h' + Math.min(3, h);
      eye.querySelector('.mbar b').style.width = run.heat + '%';
      eye.title = T('Sospecha: {n} de 100 · {x}. Baja sola; si esperas un turno, más.', { n: Math.round(run.heat), x: D.heat.names[h] });
      this.q('.lv').classList.toggle('sealed', sealed);

      // La lavadora: lo que hay en el cesto y lo que saldrá limpio este turno
      this.q('.lv-bk b').textContent = U.money(st.basket);
      const k = W().quote(st.basket || Infinity), cap = W().capacity(), nx = this.q('.lv-nx');
      nx.className = 'lv-nx' + (sealed ? ' bad' : W().slow() < 1 ? ' slow' : '');
      nx.innerHTML = sealed ? T('Precintada: {n} turnos', { n: st.sealed }) : !cap ? T('Sin empresas no se lava') : st.basket ? T('Este turno: <b>{v}</b> limpio', { v: U.money(k.clean) }) : T('Lava <b>{v}</b> por turno', { v: U.money(cap) });
      const lock = sealed || !!run.position;
      this.w.querySelectorAll('.lv-ld button').forEach((b) => { b.disabled = lock || run.capital < 1; b.title = T('Meter {v} en el cesto', { v: U.money(Math.round(run.capital * +b.dataset.f)) }); });
      this.q('.lv-un').disabled = st.basket < 1 || !!run.position;
      this.q('.lv-so').disabled = run.clean < 4 || !!run.position;
      this.w.querySelectorAll('.lv-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === this.tab));
      const box = this.q('.lv-body');
      box.innerHTML = '';
      box.className = 'lv-body ' + this.tab;
      if (this.tab === 'empresas') {
        D.companies.forEach((c) => box.appendChild(this.card(c.id)));
        box.querySelectorAll('.nm').forEach((el) => { if (!/[ \u00AD]/.test(el.textContent)) U.fit(el, el.parentNode.clientWidth, ['fit1']); });
        box.querySelectorAll('.lv-row .mx').forEach((el) => U.fit(el, el.clientWidth, ['fit1']));
      } else this.deals(box);
      if (sealed) box.appendChild(U.el('div', 'cz-tape', `<b>${T('PRECINTADO')}</b><span>${T('Policía Fiscal')}</span><small>${T('Turnos que faltan: {n}', { n: st.sealed })}</small>`));
    },
    // Un botón con su precio; `id` lo deja apagado un momento cuando acaba de cambiar
    btn(cls, label, price, ok, fn, id) {
      const b = U.el('button', 'btn ' + cls, `<span>${label}</span>${price ? `<b>${price}</b>` : ''}`);
      b.disabled = !ok || (id && this.hold[id] > 0);
      if (id) b.dataset.hold = id;
      b.addEventListener('click', fn);
      return b;
    },

    // ---------- Empresas ----------
    card(id) {
      const lv = W().level(id), lock = S.run.markets[id] && !S.run.markets[id].unlocked;
      const el = U.el('div', `lv-co lv${lv}` + (lock ? ' locked' : ''));
      el.dataset.id = id;
      const pic = U.el('i', 'lv-b');
      pic.appendChild(copy(lv ? A.building(id, lv) : A.lot()));
      el.appendChild(pic);
      const next = W().canBuy(id), def = D.marketById(id), d = D.companyLevels[Math.max(1, lv) - 1];
      const tx = U.el('div', 'lv-tx');
      tx.innerHTML = `<b class="nm">${esc(W().name(id, Math.max(1, lv)))}</b><span class="se">${W().valueOf(id) ? '<i></i><b></b>' : esc(def.short)}</span><span class="pips">${D.companyLevels.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>
        <span class="cp" title="${T('Lo que lava por turno y lo que se queda')}"><i></i>$${d.wash * (lv ? W().slow() : 1) / 1000}K<em>−${Math.round(d.fee * 100)}%</em></span>`;
      tx.querySelector('.cp i').appendChild(SN.Sprites.node('drop', 1));
      // La tuya: cuánto vale hoy (sube y baja con su mercado)
      if (W().valueOf(id)) {
        const v = W().valueOf(id), k = W().ratio(id), se = tx.querySelector('.se');
        se.querySelector('i').appendChild(SN.Sprites.node(def.icon, 1));
        se.querySelector('b').textContent = U.short(v) + (k > 1.03 ? ' ▲' : k < 0.97 ? ' ▼' : '');
        se.className = 'se own ' + (k > 1.03 ? 'up' : k < 0.97 ? 'dn' : '');
        se.title = T('Lo que vale hoy: sigue al precio de {mk}', { mk: def.short });
      }
      el.appendChild(tx);
      // Lo que ganas con el siguiente nivel (o lo que ya tienes)
      const pw = U.el('div', 'lv-pw');
      D.companyLevels.forEach((x, i) => { if (!x.power) return; const e = U.el('i', i < lv ? 'on' : i === lv ? 'nx' : '', POWER[x.power][0]); e.title = POWER[x.power][1]; pw.appendChild(e); });
      if (lv >= 4) {
        pw.innerHTML = '';
        const can = W().canLeak(id);
        pw.appendChild(U.el('span', '', T('Filtrar noticia')));
        for (const dir of [1, -1]) {
          const b = U.el('button', dir > 0 ? 'up' : 'dn', dir > 0 ? '▲' : '▼');
          b.disabled = !can;
          b.title = dir > 0 ? T('Una buena noticia: el precio subirá') : T('Una mala noticia: el precio bajará');
          b.addEventListener('click', () => this.leak(id, dir, b));
          pw.appendChild(b);
        }
      }
      el.appendChild(pw);
      const row = U.el('div', 'lv-row');
      const ask = lv > 0 && this.asking === id;
      if (ask) { /* la pregunta ocupa toda la fila */ } else if (next.max) row.appendChild(U.el('span', 'mx', T('AL MÁXIMO')));
      else if (next.locked && !lv) row.appendChild(U.el('span', 'mx off', next.reason));
      else if (next.locked) {
        const e = U.el('span', 'mx off lk'); e.appendChild(SN.Sprites.node('lock', 1)); e.appendChild(U.el('span', '', esc(stepShort(D.companyLevels[lv].step))));
        e.title = T('El siguiente nivel llega con: {x}', { x: stepShort(D.companyLevels[lv].step) });
        row.appendChild(e);
      } else {
        const b = this.btn(lv ? 'btn-cyan' : 'btn-green', lv ? '▲' : T('Comprar'), U.short(next.cost), next.ok, () => this.buy(id), 'buy:' + id);
        if (lv) b.title = T('Crecer: {x}', { x: W().name(id, lv + 1) });
        row.appendChild(b);
      }
      if (lv && W().valueOf(id)) { // (la que te regalaron no se vende: hay que hacerla crecer)
        const s = W().canSell(id), bid = W().bid(id), v = s.value || W().salePrice(id);
        const b = this.btn((bid ? 'btn-yellow' : 'btn-coal') + ' lv-sell' + (ask ? ' ask' : ''), ask ? T('¿Seguro?') : T('Vender'), ask ? '+' + U.money(v) : '', s.ok, () => this.sell(id), 'sell:' + id);
        b.title = s.reason ? s.reason : bid ? T('El Magnate paga ×{k} de lo que vale. Solo hoy.', { k: bid }) : T('Vale {v}. Al vender cobras, limpio, el {n}%', { v: U.money(W().valueOf(id)), n: Math.round(D.laundry.sell * 100) });
        if (bid) b.appendChild(U.el('em', '', '×' + bid));
        row.appendChild(b);
      }
      el.appendChild(row);
      return el;
    },
    buy(id) {
      const was = W().level(id);
      if (!W().buy(id)) { SN.Audio.sfx('error'); return; }
      this.hold['buy:' + id] = 0.9; this.hold['sell:' + id] = 0.9;
      this.asking = null;
      this.render();
      const c = this.at(id), lv = was + 1;
      SN.Audio.sfx(was ? 'unlock' : 'cash');
      SN.FX.burst(c.x, c.y, { n: 24 + lv * 8, colors: [P.creamL, P.yellow, P.cyan], speed: 70 + lv * 10 });
      SN.FX.word(W().name(id), c.x, c.y - 20, 'gain');
      if (lv >= 3) {
        SN.Game.slowTo(0.3, 0); SN.FX.shake(4, 0.5); SN.FX.flash(P.yellowL, 0.3, 0.4); SN.FX.ring(c.x, c.y, P.yellow, 90, 0.8); SN.Desk.flashGlow(P.yellow, 1.4);
        SN.after(0.8, () => SN.Game.slowTo(1, 0.4));
      }
      this.pop(id);
      SN.Hands.celebrate(lv >= 3);
      SN.Save.saveRun();
    },
    sell(id) {
      if (this.asking !== id) { this.asking = id; this.hold['sell:' + id] = 0.45; this.askT = 3; SN.Audio.sfx('select'); this.render(); return; }
      const c = this.at(id), v = W().sell(id);
      if (!v) { SN.Audio.sfx('error'); return; }
      this.asking = null;
      this.hold['buy:' + id] = 0.9;
      SN.Audio.sfx('cash');
      SN.FX.coins(c.x, c.y, 10, 1.2);
      SN.FX.float(T('+{v} limpio', { v: U.money(v) }), c.x, c.y - 8, 'clean');
      this.after();
    },
    leak(id, dir) {
      const ev = W().leak(id, dir);
      if (!ev) { SN.Audio.sfx('error'); return; }
      const c = this.at(id);
      SN.Audio.sfx('notify');
      SN.FX.float(ev.title, c.x, c.y + 4, dir > 0 ? 'gain small' : 'loss small');
      SN.Events.emit('company:leak', { id, dir });
      this.after();
    },

    // ---------- Apaños ----------
    deals(box) {
      const run = S.run, lock = W().sealed() || !!run.position, C = D.laundry;
      const row = (art, title, text, cls) => {
        const r = U.el('div', 'lv-dl ' + (cls || ''));
        const i = U.el('i', 'lv-f'); i.appendChild(copy(art)); r.appendChild(i);
        const t = U.el('div', 'lv-dt', `<b>${title}</b><span>${text}</span>`);
        const a = U.el('div', 'lv-ac'); t.appendChild(a); r.appendChild(t);
        box.appendChild(r);
        return { r, a, t };
      };
      // El contable: al momento, y se queda un buen pellizco
      const fee = W().fee(), k = row(A.contable(), T('Contable creativo'), T('Al momento. Se queda el {n}%', { n: Math.round(fee * 100) }), 'contable');
      for (const f of [0.25, 0.5, 1]) {
        const v = Math.round(run.capital * f);
        const b = this.btn('btn-green', f === 1 ? T('Todo') : f * 100 + '%', U.short(Math.round(v * (1 - fee))), !lock && v > 0, () => this.contable(f), 'contable');
        b.title = T('{a} sucio → {b} limpio', { a: U.money(v), b: U.money(Math.round(v * (1 - fee))) });
        k.a.appendChild(b);
      }
      // La subasta: un cuadro al día, se cobra mañana
      const mine = W().st().art, g = W().gallery();
      const sub = U.el('div', 'lv-dl arte');
      sub.innerHTML = `<div class="lv-dt"><b>${T('Subasta de arte')}</b><span>${mine ? T('«{x}» se subasta mañana', { x: esc(mine.name) }) : T('Mañana puede valer más. O nada.')}</span></div>`;
      const pics = U.el('div', 'lv-pics');
      g.forEach((a) => {
        const own = mine && mine.i === a.i, b = U.el('button', 'lv-pic' + (own ? ' own' : ''));
        b.appendChild(copy(A.cuadro(a.k)));
        b.appendChild(U.el('b', '', own ? T('TUYO') : U.short(a.price)));
        b.title = `${a.name} · ${U.money(a.price)}`;
        b.disabled = lock || !!mine || W().used('arte') || run.capital < a.price;
        b.addEventListener('click', () => this.art(a.i));
        pics.appendChild(b);
      });
      sub.appendChild(pics);
      box.appendChild(sub);
      // La campaña de Trompa
      const cost = W().campanaCost(), ct = row(A.trompa(), T('Campaña de Trompa'), W().used('campana') ? T('Gracias por tu donación') : T('−{n} de sospecha', { n: C.campana.drop }), 'campana');
      ct.a.appendChild(this.btn('btn-yellow', T('Donar'), U.short(cost), !lock && !W().used('campana') && run.heat > 0 && run.capital >= cost, () => this.campana(), 'campana'));
      // El cerdito de Timmy
      const st = W().st(), done = W().timmyDone();
      const tm = row(done ? A.bici() : A.cerdito(st.pig / C.timmy.goal), T('El cerdito de Timmy'), done ? T('Ya tiene su bici. Gracias a ti.') : T('Para su bici: {a} de {b}', { a: U.money(st.pig), b: U.money(C.timmy.goal) }), 'timmy');
      const use = Math.min(W().timmyMax(), run.capital);
      const u = this.btn('btn-coal', T('Usarlo'), U.short(use), !lock && !W().used('timmy') && use > 0, () => this.timmyUse(), 'timmy');
      u.title = T('Nadie sospecha de un niño. Pero te vas a sentir fatal.');
      tm.a.appendChild(u);
      if (!done) {
        const give = Math.min(C.timmy.give, C.timmy.goal - st.pig);
        const b = this.btn('btn-green', T('Regalarle'), U.short(give), !run.position && !W().used('timmyGive') && SN.Economy.affords(give), () => this.timmyGive(), 'timmyGive');
        b.title = T('Dinero limpio para su bici. Te quita estrés.');
        tm.a.appendChild(b);
      }
    },
    contable(f) {
      const v = Math.round(S.run.capital * f), clean = W().contable(v);
      if (!clean) { SN.Audio.sfx('error'); return; }
      this.hold.contable = 0.8;
      SN.Audio.sfx('printer', { dur: 0.5 }); SN.Audio.sfx('cash');
      this.gain(clean, '.contable');
      this.after();
    },
    art(i) {
      const a = W().buyArt(i);
      if (!a) { SN.Audio.sfx('error'); return; }
      SN.Audio.sfx('thud'); SN.Audio.sfx('cash');
      const p = this.spot('.arte');
      SN.FX.float(a.name, p.x, p.y, 'gold small');
      this.after();
    },
    campana() {
      if (!W().campana()) { SN.Audio.sfx('error'); return; }
      SN.Audio.sfx('cheer');
      const p = this.spot('.campana');
      SN.FX.confetti(26);
      SN.FX.float(T('−{n} de sospecha', { n: D.laundry.campana.drop }), p.x, p.y, 'gain small');
      this.after();
    },
    timmyUse() {
      const v = W().timmyUse();
      if (!v) { SN.Audio.sfx('error'); return; }
      SN.Audio.sfx('coin');
      this.gain(v, '.timmy');
      SN.Events.emit('timmy:used', {});
      this.after();
    },
    timmyGive() {
      const v = W().timmyGive();
      if (!v) { SN.Audio.sfx('error'); return; }
      const done = W().timmyDone(), p = this.spot('.timmy');
      SN.Audio.sfx(done ? 'jackpot' : 'coin');
      SN.FX.coins(p.x, p.y, 6, 0.8);
      if (done) { SN.FX.confetti(70); SN.FX.word(T('¡LA BICI!'), p.x, p.y - 20, 'gain'); }
      SN.Events.emit('timmy:given', { done });
      this.after();
    },

    // ---------- La lavadora ----------
    load(f) {
      const v = W().load(S.run.capital * f);
      if (!v) { SN.Audio.sfx('error'); return; }
      SN.Audio.sfx('mud'); SN.Audio.sfx('bubble');
      const p = SN.UI.posIn(this.canvas);
      SN.FX.burst(p.x + 88, p.y + 62, { n: 12, colors: [P.green, P.greenD, P.greenL], speed: 50, up: 40 });
      this.boost = 0.8;
      this.after();
    },
    unload() {
      const v = W().unload();
      if (!v) { SN.Audio.sfx('error'); return; }
      SN.Audio.sfx('coin');
      this.after();
    },
    soil() {
      const v = SN.Economy.soil(Math.max(1, Math.round(S.run.clean * 0.25)));
      if (!v) { SN.Audio.sfx('error'); return; }
      SN.Audio.sfx('mud');
      const p = SN.UI.posIn(this.q('.cz-m.dirty'));
      SN.FX.burst(p.x + 20, p.y + 8, { n: 16, colors: [P.orangeDD, P.yellowD, P.coalL], speed: 60 });
      this.after();
    },

    // ---------- Ayudas ----------
    at(id) { const p = SN.UI.posIn(this.w.querySelector(`.lv-co[data-id="${id}"] .lv-b`)); return { x: p.x + p.w / 2, y: p.y + p.h / 2 }; },
    spot(sel) { const p = SN.UI.posIn(this.q(sel)); return { x: p.x + p.w / 2, y: p.y + p.h / 2 }; },
    pop(id) { const el = this.w.querySelector(`.lv-co[data-id="${id}"]`); if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } },
    gain(v, sel) { const p = this.spot(sel); SN.FX.float(T('+{v} limpio', { v: U.money(v) }), p.x, p.y, 'clean'); SN.FX.burst(p.x, p.y, { n: 14, colors: [P.cyanL, P.white, P.cyan], speed: 50, up: 30, gravity: 20, life: 0.9 }); },
    after() {
      this.render();
      SN.Save.saveRun();
      SN.UI.heatNotice();
      SN.Game.afterWash();
    },
    onKey(e) {
      if (e.repeat) return true;
      const m = { Digit1: () => this.load(0.25), Digit2: () => this.load(0.5), Digit3: () => this.load(1), KeyZ: () => this.unload(), KeyR: () => this.soil(), Tab: () => this.setTab(this.tab === 'empresas' ? 'apanos' : 'empresas') };
      if (!m[e.code]) return false;
      m[e.code]();
      return true;
    },
    update(w, dt) {
      if (!this.w || !this.g) return;
      this.t += w;
      let dirty = false;
      for (const k of Object.keys(this.hold)) if (this.hold[k] > 0) { this.hold[k] -= dt; if (this.hold[k] <= 0) dirty = true; }
      if (this.asking) { this.askT -= dt; if (this.askT <= 0) { this.asking = null; dirty = true; } }
      if (dirty) this.render();
      if (!SN.Desktop.open) return;
      const st = W().st(), cap = W().capacity(), run = st.basket > 0 && cap > 0 && !W().sealed();
      this.boost = Math.max(0, this.boost - w);
      this.spin += (((run ? 1 : 0) + this.boost) - this.spin) * Math.min(1, w * 3);
      this.rot += w * (0.3 + this.spin * 5);
      A.washer(this.g, this.t, { rot: this.rot, spin: this.spin > 0.3 ? 1 : 0, n: run ? 3 + Math.min(6, Math.round(st.basket / Math.max(1, cap) * 5)) : 0, heap: U.clamp(st.basket / Math.max(1, cap * 3), 0, 1), sealed: W().sealed(), slow: W().slow() < 1 });
    },
  };
  // Lo que cambia fuera (un turno, una redada) se ve al momento
  for (const ev of ['clean:changed', 'capital:changed', 'life:changed', 'raid:done']) SN.Events.on(ev, () => { if (L.w && !L.pending) { L.pending = true; SN.after(0.05, () => { L.pending = false; L.render(); }); } });
  // Las noticias que filtras: el titular ya sale en el periódico
  SN.Events.on('company:leak', () => { if (SN.UI && SN.UI.renderAll) SN.UI.renderAll(); });
})(window.SN);
