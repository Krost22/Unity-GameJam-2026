// UIManager: actualiza todo lo que se ve dentro del monitor (FUTURO.exe) y recoge la entrada del jugador.
// Todo se puede hacer con el ratón; el teclado es un atajo y cada botón muestra su tecla.
// Escucha eventos del juego (capital, turnos, mercados...) y nunca calcula economía por su cuenta.
(function (SN) {
  'use strict';
  const U = SN.Util, S = SN.State, D = SN.Data, P = SN.PAL, T = SN.T;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const UI = SN.UI = {
    busy: false,
    allow: null,       // durante el tutorial: lista de acciones permitidas
    cap: { shown: 0, from: 0, to: 0, t: 1 },
    cln: { shown: 0, from: 0, to: 0, t: 1 }, // lo mismo para el dinero limpio
    spotEl: null, arrowEl: null, spotSel: null,
    live: null,        // marcador de la operación en curso
    daysKey: '',

    init() {
      $('screen').querySelector('.app-icon').style.backgroundImage = `url(${SN.Sprites.url('app', 1)})`;
      $('screen').querySelector('.app-icon').addEventListener('click', () => { if (!this.busy && SN.Game.state === 'GAMEPLAY' && !S.run.position) this.openWindow('about'); });
      this.renderTitle();
      document.querySelector('#hud-capital .coin').style.backgroundImage = `url(${SN.Sprites.url('coin0', 1)})`;
      document.querySelector('#hud-capital .drop').style.backgroundImage = `url(${SN.Sprites.url('drop', 1)})`;
      for (const [id, name] of [['mt-heat', 'eye'], ['mt-stress', 'head']]) $(id).querySelector('.ico').style.backgroundImage = `url(${SN.Sprites.url(name, 1)})`;
      // Iconos de los botones de navegación
      for (const [cls, name] of [['ico-up', 'wrench'], ['ico-news', 'news'], ['ico-shop', 'cart']]) { const el = document.querySelector('.' + cls); if (el) el.style.backgroundImage = `url(${SN.Sprites.url(name, 1)})`; }
      SN.Chart.init($('chart'));
      SN.FX.init($('fx'), $('layer-float'), $('screen'));
      SN.Dialog.init();
      SN.HeroSay.init();
      this.buildSegments();
      this.bindInput();
      this.bindEvents();
      SN.Chart.onPop = (candle) => this.onPop(candle);
    },

    // Posición de un elemento en píxeles de la pantalla del monitor (para efectos)
    posIn(el) {
      let x = 0, y = 0, e = el;
      const scr = $('screen');
      while (e && e !== scr) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    },

    allowed(action) { return !this.allow || this.allow.includes(action); },

    // Al cerrarse una vela fuerte: anillo, chispas y un golpecito a la gráfica (proporcional al tamaño)
    onPop(candle) {
      const p = SN.Chart.lastCandlePos();
      const up = candle.c >= candle.o;
      const k = Math.abs(candle.c - candle.o) / candle.o / SN.Market.def(SN.Chart.market).volatility; // en desviaciones típicas
      if (k < 1.6 || candle.tw) return;
      SN.FX.ring(p.x, p.y, up ? P.green : P.coral, 12 + k * 5, 0.4);
      SN.FX.burst(p.x, p.y, { n: Math.round(3 + k * 2), colors: [up ? P.green : P.coral, P.creamL], speed: 40 + k * 8, life: 0.45 });
      SN.Chart.kick = (up ? -1 : 1) * Math.min(3, k - 0.5);
      if (k > 2.4) SN.FX.shake(1.5, 0.15);
    },

    // ---------- Construcción ----------
    buildSegments() {
      const lv = $('leverages');
      D.sim.leverages.forEach((l, i) => {
        const b = U.el('button', l.value >= 10 ? 'max' : l.value >= 5 ? 'hot' : '', '×' + l.value);
        b.dataset.l = l.value;
        b.title = T('Multiplica el resultado ×{v} · tecla {k}', { v: l.value, k: i + 1 });
        // Uno que todavía no tienes te lleva a la Tienda, al MULTIPLICADOR
        b.addEventListener('click', () => {
          if (SN.Trading.leverageAvailable(l.value)) { this.setLeverage(l.value); return; }
          if (!this.canEditForm('leverage') || !this.allowed('window')) { SN.Audio.sfx('error'); return; }
          SN.Audio.sfx('select');
          this.openWindow('shop', { cat: 'mejoras', sel: { kind: 'up', id: 'multiplicador' } });
        });
        lv.appendChild(b);
      });
      $('risk').innerHTML = '<i></i>'.repeat(5);
    },

    bindInput() {
      $('btn-buy').addEventListener('click', () => this.trade(1));
      $('btn-sell').addEventListener('click', () => this.trade(-1));
      document.querySelectorAll('.quick button').forEach((b) => b.addEventListener('click', () => this.setFraction(+b.dataset.frac)));
      const slider = $('slider');
      let drag = false;
      const fromSlider = (e) => {
        const r = slider.getBoundingClientRect();
        this.setFraction(U.clamp((e.clientX - r.left) / r.width, 0, 1), true);
      };
      slider.addEventListener('pointerdown', (e) => { if (!this.canEditForm('amount')) return; drag = true; slider.setPointerCapture(e.pointerId); fromSlider(e); });
      slider.addEventListener('pointermove', (e) => { if (drag) fromSlider(e); });
      slider.addEventListener('pointerup', () => { drag = false; });
      $('nav-news').addEventListener('click', () => this.openWindow('news'));
      $('nav-shop').addEventListener('click', () => this.openWindow('shop'));
      $('btn-item').addEventListener('click', () => {
        const it = SN.Unlocks.pendingItem();
        if (it && !this.busy && !S.run.position) SN.Windows.offer(it.id, 'hud');
      });
      $('events').addEventListener('click', () => this.openWindow('news', { focus: this.eventsNews || null }));
      $('btn-skip-turn').addEventListener('click', () => this.skip());
      $('btn-pay').addEventListener('click', () => { if (!this.busy && this.allowed('pay')) SN.Game.payDebt(); });
      $('btn-soil').addEventListener('click', () => this.soil());
      // Tu dinero y la sospecha llevan a La Lavandería; el estrés dice cómo se quita
      $('hud-capital').addEventListener('click', () => { if (this.dual) this.openLaundry(); });
      $('mt-heat').addEventListener('click', () => this.openLaundry('apanos'));
      $('mt-stress').addEventListener('click', () => { if (!this.busy && this.allowed('window')) this.openWindow('shop', { cat: 'casa' }); });
      $('btn-sound').addEventListener('click', () => this.toggleSound());
      $('btn-settings').addEventListener('click', () => { if (this.allowed('settings')) this.openWindow('settings'); });
      $('btn-fast').addEventListener('click', (e) => { e.stopPropagation(); this.fast(); });
      $('chart-wrap').addEventListener('click', () => this.fast());
      $('btn-close').addEventListener('click', () => this.cashOut());

      // Las manos del escritorio siguen al cursor y a los clics
      const stage = $('stage');
      stage.addEventListener('pointermove', (e) => {
        const p = SN.Game.toStage(e.clientX, e.clientY);
        SN.Hands.pointAt(p.x, p.y);
      });
      // Clic en la habitación (fuera del monitor): hay cosas escondidas (gato, cuervo, póster...)
      stage.addEventListener('click', (e) => {
        if (e.target.closest('#monitor') || SN.Cine.running || SN.Bailout.active) return;
        const p = SN.Game.toStage(e.clientX, e.clientY);
        if (SN.Desk.hotspot) SN.Desk.hotspot(p.x / 2, p.y / 2);
      });
      $('monitor').addEventListener('pointerdown', (e) => {
        SN.Audio.unlock();
        SN.Hands.press();
        if (e.target.closest('button, .mcard, #slider, #events')) SN.Audio.sfx('click');
      });

      document.addEventListener('keydown', (e) => this.onKey(e));
    },

    onKey(e) {
      SN.Audio.unlock();
      if (!e.repeat) { SN.Hands.tapKey(e.code); SN.Audio.sfx('key'); }
      if (SN.Desktop.onKey(e)) return;
      if (SN.Dialog.active && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); SN.Dialog.advance(); return; }
      if (SN.Cine && SN.Cine.onKey(e)) return;
      if (SN.Game.state !== 'GAMEPLAY' && SN.Game.state !== 'TUTORIAL') return;
      // (la oferta de FUTURO.exe no se cierra: es el siguiente paso de la historia)
      if (e.code === 'Escape') { if (SN.Windows.current === 'offer') return; if (SN.Windows.current) SN.Windows.close(); else if (this.allowed('settings') && !this.busy) this.openWindow('settings'); return; }
      if (SN.Windows.current || SN.Dialog.active) return;
      if (this.onContinue && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); this.onContinue(); return; }
      // Durante una operación: ESPACIO cobra, F acelera
      if (S.run && S.run.position) {
        if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); this.cashOut(); }
        else if (e.code === 'KeyF') this.fast();
        return;
      }
      if (e.code === 'Space') { e.preventDefault(); return; }
      const lev = (i) => () => { const l = D.sim.leverages[i]; if (l) this.setLeverage(l.value); };
      const map = {
        ArrowUp: () => this.trade(1), KeyB: () => this.trade(1), KeyW: () => this.trade(1),
        ArrowDown: () => this.trade(-1), KeyV: () => this.trade(-1), KeyS: () => this.trade(-1),
        ArrowLeft: () => this.stepAmount(-1), ArrowRight: () => this.stepAmount(1),
        Digit1: lev(0), Digit2: lev(1), Digit3: lev(2), Digit4: lev(3),
        Tab: () => this.cycleMarket(e.shiftKey ? -1 : 1), KeyQ: () => this.cycleMarket(-1), KeyE: () => this.cycleMarket(1),
        KeyX: () => this.toggleTab(),
        KeyP: () => this.skip(), KeyR: () => this.soil(),
        KeyN: () => this.openWindow('news'), KeyT: () => this.openWindow('shop'),
      };
      if (map[e.code]) { e.preventDefault(); map[e.code](); }
    },

    bindEvents() {
      const E = SN.Events;
      E.on('capital:changed', (d) => this.onCapital(d));
      E.on('turn:advanced', () => this.renderAll());
      E.on('market:event', ({ market }) => {
        if (market === S.run.selected) { this.renderEvents(true); SN.Audio.sfx('notify'); }
        this.renderMarkets();
      });
      E.on('market:event-resolved', (n) => { if (n.market === S.run.selected) this.renderEvents(true); });
      E.on('market:unlocked', ({ market }) => {
        // Se enseña la pestaña donde está el mercado nuevo (el primer negro hace aparecer la pestaña Negro)
        this.tabSel = SN.Market.def(market).black ? 'negro' : 'legal';
        this.renderMarkets();
        const card = document.querySelector(`.mcard[data-id="${market}"]`);
        if (card) { card.classList.add('unlocking'); const p = this.posIn(card); SN.FX.burst(p.x + p.w / 2, p.y + p.h / 2, { n: 24, colors: [P.yellow, P.green, P.creamL] }); }
      });
      E.on('news:added', () => this.renderNav());
      E.on('news:read', () => this.renderNav());
      E.on('upgrade:bought', () => { this.renderForm(); this.renderHUD(); this.renderMarkets(); });
      E.on('debt:paid', () => this.renderAll());
      E.on('trade:opened', (d) => this.onTradeOpened(d));
      E.on('trade:closed', (r) => this.onTradeClosed(r));
      E.on('trade:rejected', (r) => this.note(r.reason));
      E.on('window:closed', () => this.renderAll());
      E.on('window:opened', () => { if (S.run) this.renderHUD(); // (desde el menú no hay partida)
        const t = document.querySelector('.msg-toast.shop'); if (t) t.remove(); });
      // Cosas que ya se pueden comprar: número rojo y aviso; la oferta de un objeto clave salta sola
      E.on('shop:seen', () => this.renderNav());
      E.on('shop:new', (d) => this.onShopNew(d));
      E.on('offer:prompt', (d) => this.onOfferPrompt(d));
      // Dinero limpio: cuenta hacia arriba (o hacia abajo) en su línea; lo que lava cada turno la lavadora, flotando
      E.on('clean:changed', (d) => this.onClean(d));
      E.on('laundry:washed', ({ clean }) => {
        if (SN.Desktop.open) return;
        const p = this.posIn($('clean'));
        SN.FX.float(T('+{v} limpio', { v: U.money(clean) }), p.x + 30, p.y + p.h + 8, 'clean small');
        SN.Audio.sfx('bubble');
      });
      E.on('life:changed', () => this.renderMeters());
      E.on('heat:level', ({ level }) => { this.heatUp = level; });
      E.on('home:bought', () => this.renderMeters());
      E.on('academy:bought', () => { this.renderNav(); this.renderHUD(); });
      E.on('academy:open', () => this.renderNav());
      E.on('cipher:found', (d) => this.onCipher(d));
      E.on('turn:ready', () => this.afterTurnTips());
    },

    // ---------- Render ----------
    // El nombre del programa, en el idioma secreto (se va leyendo según descubres letras)
    renderTitle() { const el = $('screen').querySelector('.app-name'); if (el && SN.Cipher) el.innerHTML = SN.Cipher.brand(true); },

    renderAll() {
      if (!S.run) return;
      this.renderTitle();
      this.renderClock();
      this.renderHUD();
      this.renderMarkets();
      this.renderHead();
      this.renderEvents();
      this.renderForm();
      this.renderNav();
      this.renderMeters();
      this.fitTrade();
    },

    renderClock() {
      const run = S.run;
      let pips = '';
      for (let i = 0; i < D.sim.turnNames.length; i++) pips += `<i class="pip ${i < run.turn ? 'on' : i === run.turn ? 'now' : ''}"></i>`;
      // Día de la suerte: estrellas en el reloj y FUTURO.exe se pone dorado
      const luck = SN.Luck.today();
      $('clock').innerHTML = `${luck ? `<b class="lk">${'★'.repeat(luck.k)}</b>` : ''}${SN.Time.turnName()} ${pips}`;
      $('app').classList.toggle('lucky', !!luck);
      $('clock').title = T('Cada apuesta gasta un turno · 3 turnos = 1 día');
    },

    // La meta de arriba: la deuda activa (amarilla), el objeto clave que toca comprar (cian) o la meta (verde)
    renderHUD() {
      const run = S.run, dual = this.dual;
      $('hud-capital').classList.toggle('dual', dual);
      if (this.cap.t >= 1) this.setCapitalText(run.capital);
      if (this.cln.t >= 1) this.setCleanText(run.clean);
      const goal = SN.Unlocks.currentGoal();
      const fill = $('goal-fill');
      if (goal) {
        $('goal-title').textContent = goal.type === 'debt' ? T('Deuda: {x}', { x: goal.label }) : goal.type === 'item' ? T('Oferta: {x}', { x: goal.label }) : T('Meta');
        // Con dos dineros, lo limpio (lo que de verdad paga) va relleno y lo sucio, a rayas, detrás.
        // La meta final es de patrimonio: tus dineros, tus empresas y tu casa.
        const E = SN.Economy, isGoal = goal.type === 'goal';
        const k = U.clamp((isGoal ? E.worth() : dual ? run.clean : run.capital) / goal.amount, 0, 1);
        fill.style.width = (k * 100).toFixed(1) + '%';
        $('goal-dirty').style.left = (k * 100).toFixed(1) + '%';
        $('goal-dirty').style.width = (dual && goal.type === 'debt' ? U.clamp((E.total() - run.clean) / goal.amount, 0, 1 - k) * 100 : 0).toFixed(1) + '%';
        fill.classList.toggle('clean', dual && goal.type === 'debt');
        if (isGoal && dual) $('goal-title').textContent = T('Meta: patrimonio');
        fill.classList.toggle('debt', goal.type === 'debt');
        fill.classList.toggle('item', goal.type === 'item');
        // A la derecha, solo lo que debes (o la meta): tu dinero ya sale a la izquierda, en grande.
        // La oferta no pide dinero: se enseña lo que dejará a deber.
        const amt = goal.amount >= 100000 ? U.short(goal.amount) : U.money(goal.amount);
        $('goal-text').textContent = goal.type === 'item' ? T('Hoy $0 · debes {v}', { v: U.short(goal.amount) }) : amt;
        if (goal.type === 'item') { fill.style.width = '100%'; $('goal-dirty').style.width = '0'; }
      } else {
        $('goal-dirty').style.width = '0';
        $('goal-title').textContent = T('Sin límites');
        fill.style.width = '100%';
        fill.classList.remove('debt', 'item', 'clean');
        $('goal-text').textContent = '';
      }
      $('hud-goal').title = goal && goal.type === 'item' ? T('Siguiente paso: la oferta de {x} (hoy $0; después debes {v})', { x: goal.item.name, v: U.money(goal.amount) }) : goal && goal.type === 'debt' ? T('Debes {v} por {x}', { v: U.money(goal.amount), x: goal.label }) : '';
      // (con una ventana abierta no se enseñan: quedarían por encima de ella)
      const canPay = SN.Debt.canPay() && !this.busy && !SN.Windows.current;
      $('btn-pay').classList.toggle('hidden', !canPay);
      $('btn-pay').classList.toggle('pulse', canPay);
      // La oferta de FUTURO.exe está esperando: un botón para verla (parpadea si ya te llega la entrada)
      const showItem = !canPay && goal && goal.type === 'item' && !this.busy && !SN.Windows.current;
      const canItem = showItem && SN.Unlocks.canBuyItem(goal.item.id).ok;
      $('btn-item').classList.toggle('hidden', !showItem);
      $('btn-item').classList.toggle('pulse', !!canItem);
      this.renderDays();
    },

    // Calendario del plazo de la deuda activa (del día que empezó al último, como mucho 7 casillas):
    // la de hoy parpadea y la última es roja. Sin deudas: "Libre".
    renderDays() {
      const run = S.run, box = $('hud-days'), d = run.debt;
      const owing = SN.Debt.active();
      const key = `${run.day}|${owing}|${d && d.id}|${d && d.deadlineDay}`;
      if (key === this.daysKey) return;
      this.daysKey = key;
      if (!owing) {
        box.innerHTML = SN.Luck.isLucky(run.day) ? `<span class="free lucky" title="${T('Día de la suerte')}">${T('★ Suerte')}<b>${run.day}</b></span>` : `<span class="free">${T('Libre · día')}<b>${run.day}</b></span>`;
        return;
      }
      let html = '';
      for (let day = Math.max(d.start || 1, d.deadlineDay - 6); day <= d.deadlineDay; day++) {
        const cls = [day < run.day ? 'past' : '', day === run.day ? 'now' : '', day === d.deadlineDay ? 'last' : '', SN.Luck.isLucky(day) ? 'lucky' : ''].join(' ');
        html += `<i class="${cls}">${day}</i>`;
      }
      box.innerHTML = html;
      box.classList.toggle('wide', d.deadlineDay >= 10);
    },

    setCapitalText(v) {
      const el = $('capital');
      const txt = U.money(v);
      el.textContent = txt;
      el.classList.remove('small');
      // Si la cifra no cabe en su casilla, se abrevia ($119,902 -> $120K); la exacta, al pasar el ratón
      const room = el.parentElement.clientWidth - 18;
      if (this.dual) { if (v >= 1e7) el.textContent = U.short(v); } else if (room > 0 && el.scrollWidth > room) {
        el.textContent = U.short(v);
        if (el.scrollWidth > room) el.classList.add('small');
      }
      el.title = txt;
      this.cap.shown = v;
    },
    setCleanText(v) {
      const el = $('clean');
      el.textContent = v >= 1e7 ? U.short(v) : U.money(v);
      el.title = U.money(v);
      this.cln.shown = v;
    },
    onClean(d) {
      const c = this.cln;
      c.from = c.shown; c.to = d.to; c.t = 0;
      const el = $('clean');
      el.classList.remove('bump', 'shrink'); void el.offsetWidth;
      el.classList.add(d.delta >= 0 ? 'bump' : 'shrink');
      this.renderHUD();
      if (!S.run.position) this.renderForm();
    },
    // Dos dineros en pantalla: desde que el encapuchado lo cuenta (js/systems/narrative.js, dirtyScene)
    get dual() { return !!(S.run && S.run.flags.dirtyIntro); },

    // SOSPECHA (ojo) y ESTRÉS (cabeza): dos barras en la barra lateral
    renderMeters() {
      const run = S.run, box = $('meters');
      if (!run) return;
      box.classList.toggle('hidden', !this.dual);
      if (!this.dual) return;
      const L = SN.Life, h = L.heatLevel(), s = L.stressLevel();
      const heat = $('mt-heat'), st = $('mt-stress');
      heat.className = 'mt h' + Math.min(3, h);
      heat.querySelector('b').style.width = run.heat + '%';
      heat.title = T('Sospecha: {n} de 100 · {x}. Baja sola; si esperas un turno, más.', { n: Math.round(run.heat), x: D.heat.names[h] });
      st.className = 'mt s' + s;
      st.querySelector('b').style.width = run.stress + '%';
      st.title = T('Estrés: {n} de 100 · {x}. Baja si descansas, pagas o mejoras tu casa.', { n: Math.round(run.stress), x: D.stress.names[s] });
      document.body.classList.toggle('stressed', s >= 3);
    },
    openLaundry(tab) {
      if (this.busy || !this.dual || !this.allowed('window') || (S.run && S.run.position)) { SN.Audio.sfx('error'); return; }
      SN.Desktop.minimize('laundry', { tab });
    },
    // Meter dinero limpio en FUTURO.exe cuando ya no te queda sucio para apostar
    soilAmount() {
      const run = S.run, min = D.sim.minInvestment;
      if (!this.dual || run.capital >= Math.max(min, 0.05 * run.clean) || run.clean < min) return 0;
      return Math.max(min, Math.round(run.clean * 0.25));
    },
    soil() {
      const v = this.canEditForm('amount') ? Math.min(S.run.clean, this.soilAmount()) : 0;
      if (!v) return;
      SN.Economy.soil(v);
      SN.Audio.sfx('mud');
      const p = this.posIn($('bet-box'));
      SN.FX.burst(p.x + p.w / 2, p.y + 20, { n: 16, colors: [P.orangeDD, P.yellowD, P.coalL], speed: 60 });
      SN.Save.saveRun();
      this.renderForm();
    },

    onCapital(d) {
      const c = this.cap;
      c.from = c.shown;
      c.to = d.to;
      c.t = 0;
      const el = $('capital');
      el.classList.remove('bump', 'shrink');
      void el.offsetWidth;
      el.classList.add(d.reason !== 'commit' && d.delta >= 0 ? 'bump' : 'shrink');
      this.renderHUD();
      if (!S.run.position) this.renderForm();
    },

    // Pestaña de la barra lateral: 'legal' o 'negro' (la de Negro aparece con el primer mercado negro)
    tab() {
      if (!SN.Unlocks.anyBlack()) return 'legal';
      if (!this.tabSel) this.tabSel = SN.Market.def(S.run.selected).black ? 'negro' : 'legal';
      return this.tabSel;
    },
    toggleTab(to) {
      if (!SN.Unlocks.anyBlack() || !this.allowed('market')) { SN.Audio.sfx('error'); return; }
      const t = to || (this.tab() === 'negro' ? 'legal' : 'negro');
      if (t === this.tab()) return;
      this.tabSel = t;
      SN.Audio.sfx('whoosh');
      this.renderMarkets();
    },

    renderMarkets() {
      const box = $('markets');
      box.innerHTML = '';
      const tab = this.tab(), hasBlack = SN.Unlocks.anyBlack();
      $('sidebar').classList.toggle('tabbed', hasBlack);
      if (hasBlack) {
        const tabs = U.el('div', 'mtabs');
        for (const [t, name] of [['legal', T('Legal')], ['negro', T('Negro')]]) {
          const b = U.el('button', 'mtab mtab-' + t + (t === tab ? ' on' : ''), name);
          b.title = t === 'negro' ? T('Mercado negro (X)') : T('Mercados legales (X)');
          const alert = D.markets.some((d) => !!d.black === (t === 'negro') && d.id !== S.run.selected && S.run.markets[d.id].unlocked && S.run.markets[d.id].newEvents);
          if (alert && t !== tab) b.insertAdjacentHTML('beforeend', '<b class="alert">!</b>');
          b.addEventListener('click', () => this.toggleTab(t));
          tabs.appendChild(b);
        }
        tabs.insertAdjacentHTML('beforeend', '<kbd>X</kbd>');
        box.appendChild(tabs);
      }
      for (const def of D.markets) {
        if (!!def.black !== (tab === 'negro')) continue;
        const m = S.run.markets[def.id];
        const card = U.el('div', 'mcard' + (def.black ? ' black' : ''));
        card.dataset.id = def.id;
        card.title = T('{name}: {desc} · Tope por apuesta: ±{v}', { name: def.name, desc: def.desc, v: U.money(SN.Trading.cap(def.id)) });
        const ico = SN.Sprites.node(def.icon, 1);
        ico.className = 'ico';
        card.appendChild(ico);
        if (!m.unlocked) {
          card.classList.add('locked');
          card.title = def.black ? T('{x} en la TIENDA para abrirlo', { x: def.unlock.label }) : T('Se abre al llegar a {x}', { x: def.unlock.label });
          card.insertAdjacentHTML('beforeend', `<span class="nm">${def.short}</span><span class="hint">${def.black ? T('Tienda') : def.unlock.label || ''}</span>`);
          const lock = SN.Sprites.node('lock', 1);
          lock.className = 'lock';
          card.appendChild(lock);
        } else {
          const live = S.run.position && S.run.position.market === def.id;
          let hint = `<span class="hint live">${T('En juego')}</span>`;
          if (!live) {
            const h = SN.Market.hint(def.id);
            hint = `<span class="hint ${h.dir > 0 ? 'up' : h.dir < 0 ? 'down' : 'flat'}">${h.dir ? (h.dir > 0 ? '▲' : '▼').repeat(h.power) : '?'}</span>`;
          }
          card.insertAdjacentHTML('beforeend', `<span class="nm">${def.short}</span>${hint}`);
          if (!live) card.appendChild(sparkline(m.history.slice(-20)));
          if (def.id === S.run.selected) card.classList.add('sel');
          // ESTRELLA DE LA SUERTE: hoy este mercado vale más (y la estrella esconde un símbolo)
          const luck = SN.Luck.today();
          if (luck && luck.star === def.id) {
            const star = U.el('b', 'star', '★');
            star.title = T('Estrella de la Suerte: hoy sus ganancias valen ×{v}', { v: D.luck.starMul });
            star.addEventListener('click', (e) => { e.stopPropagation(); SN.Cipher.discover('estrella'); });
            card.appendChild(star);
          }
          if (m.newEvents && def.id !== S.run.selected) card.insertAdjacentHTML('beforeend', '<b class="alert">!</b>');
          card.addEventListener('click', () => this.selectMarket(def.id));
        }
        box.appendChild(card);
      }
    },

    renderHead() {
      const def = SN.Market.def(S.run.selected);
      const app = $('app');
      app.style.setProperty('--mk', def.colors.main);
      app.style.setProperty('--mk2', def.colors.alt === P.coal ? P.creamM : def.colors.alt);
      app.style.setProperty('--mkD', def.colors.dark);
      app.style.setProperty('--mkInk', def.colors.ink);
      // En el mercado negro, toda la app se oscurece
      app.classList.toggle('black', !!def.black);
      const price = SN.Chart.anim && SN.Chart.market === def.id ? SN.Chart.livePrice : SN.Market.state(def.id).price;
      const head = $('mkt-head');
      const cap = SN.Trading.cap(def.id);
      head.title = T('{name} · {tag} · Tope por apuesta: ±{v}', { name: def.name, tag: def.tag, v: U.money(cap) });
      head.innerHTML = `<div class="ico-box"></div><span class="nm">${def.short}${def.black ? `<em class="blk">${T('· NEGRO')}</em>` : ''}<em class="cap${cap > def.cap ? ' own' : ''}">±${U.short(cap)}</em></span><span class="px-price">${fmt(price)}</span>`;
      const box = head.querySelector('.ico-box');
      box.appendChild(SN.Sprites.node(def.icon, 1));
      // La calavera del mercado negro: tres golpes y habla
      if (def.black) {
        box.classList.add('skull');
        box.addEventListener('click', () => {
          this.skullHits = (this.skullHits || 0) + 1;
          SN.Audio.sfx('tick');
          box.classList.remove('knock'); void box.offsetWidth; box.classList.add('knock');
          if (this.skullHits >= 3) { this.skullHits = 0; SN.Cipher.discover('calavera'); }
        });
      }
    },

    // Una letra del idioma secreto: mucho ruido, y todo lo que hay en pantalla se traduce un poco más
    onCipher(d) {
      SN.Audio.sfx('cipher');
      SN.FX.glitch(0.6, 1.4);
      SN.FX.flash(P.cyan, 0.25, 0.35);
      SN.Desk.led = 'alert';
      SN.after(1.2, () => { if (SN.Desk.led === 'alert') SN.Desk.led = 'idle'; });
      this.freshLetter = d.letter;
      SN.after(1.6, () => { this.freshLetter = null; });
      if (SN.Windows.current) SN.Windows.refresh();
      this.renderTitle();
      SN.Desktop.onCipher(d);
      const html = `<small>${T('Símbolo descifrado · {a}/{b}', { a: d.count, b: d.total })}</small><span class="cx-pair"><b class="cx">${d.glyph}</b> = <b class="cx-k">${d.letter}</b></span><small>${d.clue.where}</small>`;
      return this.card(html, 'stamp cx-stamp', 2.6);
    },

    // Bajo la gráfica: la noticia activa del mercado (o la última que hubo), con su foto
    renderEvents(animateNew) {
      const box = $('events');
      const run = S.run, id = run.selected;
      const m = run.markets[id];
      const ev = m.events[m.events.length - 1];
      let item = null, kicker = '', arrows = '';
      if (ev) {
        item = { title: ev.title, tone: ev.tone, art: ev.art };
        kicker = T('¡Última hora!');
        arrows = eventArrows(ev);
      } else {
        for (let i = run.news.length - 1; i >= 0; i--) if (run.news[i].market === id) { item = run.news[i]; break; }
        if (item) kicker = T('Día {d} · {t}', { d: item.day, t: D.sim.turnNames[item.turn] || '' });
      }
      // La noticia que se abrirá en primera plana al hacer clic (la última de este mercado)
      this.eventsNews = null;
      for (let i = run.news.length - 1; i >= 0; i--) if (run.news[i].market === id && !run.news[i].dark) { this.eventsNews = run.news[i]; break; }
      box.className = item ? `${item.dark ? 'neg' : item.tone}${ev ? '' : ' old'}${animateNew ? ' new' : ''}` : 'empty';
      box.title = item ? T('Ver todas las noticias (N)') : '';
      box.innerHTML = '';
      if (!item) { box.innerHTML = `<div class="tk" style="left:6px"><span class="tk-k">${T('Sin noticias')}</span><span class="tk-t">${T('La calma antes de la tormenta.')}</span></div>`; return; }
      box.appendChild(SN.NewsArt.node(item.art || 'ciudad', item.tone || 'neu', item.dark ? darkLevel() : 0, [52, 32]));
      box.insertAdjacentHTML('beforeend', `<div class="tk"><span class="tk-k">${kicker}</span><span class="tk-a">${arrows}</span><span class="tk-t">${item.title}</span></div>`);
      SN.KW.apply(box.querySelector('.tk-t'));
    },

    renderForm() {
      const run = S.run;
      if (!run || run.position) return;
      const f = run.form;
      const max = SN.Trading.maxAmount();
      if (f.frac != null) f.amount = Math.floor(max * f.frac);
      SN.Trading.clampForm();
      const amt = $('amount');
      amt.textContent = U.money(f.amount);
      amt.classList.toggle('small', U.money(f.amount).length > 9);
      const lim = SN.Trading.limit();
      $('bet-box').title = T('Máximo por apuesta: {a} · mínimo: {b} · este mercado gana o pierde como mucho {c}', { a: U.money(lim), b: U.money(D.sim.minInvestment), c: U.money(SN.Trading.cap(run.selected)) });
      const k = max > 0 ? U.clamp(f.amount / max, 0, 1) : 0;
      $('slider-fill').style.width = (k * 100) + '%';
      $('slider-knob').style.left = (k * 100) + '%';
      document.querySelectorAll('.quick button').forEach((b) => b.classList.toggle('on', f.frac != null && Math.abs(f.frac - +b.dataset.frac) < 0.001));
      document.querySelectorAll('#leverages button').forEach((b) => {
        const v = +b.dataset.l;
        const ok = SN.Trading.leverageAvailable(v);
        b.classList.toggle('locked', !ok);
        b.title = ok ? T('Multiplica el resultado ×{v} · tecla {k}', { v, k: D.sim.leverages.findIndex((l) => l.value === v) + 1 }) : T('×{v}: cómpralo en la Tienda (Multiplicador)', { v });
        b.classList.toggle('on', v === f.leverage);
      });
      // Riesgo de un vistazo: cuánto de tu dinero apuestas, multiplicado
      const r = f.amount / Math.max(1, run.capital) * f.leverage;
      const lvl = r <= 0.3 ? 1 : r <= 0.75 ? 2 : r <= 1.5 ? 3 : r <= 3 ? 4 : 5;
      const risk = $('risk');
      risk.className = 'r' + lvl;
      [...risk.children].forEach((i, n) => i.classList.toggle('on', n < lvl));
      // Sin sucio para apostar pero con limpio: el botón de ensuciar tapa los porcentajes
      const soil = this.soilAmount(), sb = $('btn-soil');
      sb.classList.toggle('hidden', !soil);
      if (soil) sb.querySelector('span').textContent = T('Ensuciar {v}', { v: U.short(soil) });
      const v = SN.Trading.validate();
      $('btn-buy').disabled = !v.ok || this.busy || !this.allowed('buy');
      $('btn-sell').disabled = !v.ok || this.busy || !this.allowed('sell');
    },

    // El botón grande de cobrar: "COBRAR" es bastante más largo en otros idiomas ("Încasează", "Kassieren")
    setCloseLabel(txt) {
      const el = $('close-lbl');
      if (el.textContent === txt && this.closeFit === txt) return;
      el.textContent = txt;
      this.closeFit = U.fit(el, $('btn-close').clientWidth) ? txt : null;
    },

    // SUBIRÁ / BAJARÁ: si la palabra es larga ("Wzrośnie"), la tecla se arrima a la esquina para no taparla
    fitTrade() {
      for (const id of ['btn-buy', 'btn-sell']) {
        const b = $(id), kbd = b.querySelector('kbd');
        if (kbd && kbd.offsetWidth) b.classList.toggle('tight', b.querySelector('span').offsetWidth > b.clientWidth - 2 * (kbd.offsetWidth + 4));
      }
    },

    // El número rojo de NOTICIAS y TIENDA: si taparía el nombre, se pone en la esquina del icono
    placeBadge(btn, badge) {
      btn.classList.remove('tight');
      if (badge.classList.contains('hidden') || !btn.offsetWidth) return;
      const r = document.createRange();
      r.selectNodeContents([...btn.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim()) || btn);
      btn.classList.toggle('tight', r.getBoundingClientRect().right > badge.getBoundingClientRect().left);
    },

    renderNav() {
      const run = S.run;
      if (!run) return;
      const unread = run.news.length - (run.newsSeen || 0);
      const badge = $('news-badge');
      badge.textContent = unread > 9 ? '9+' : unread;
      badge.classList.toggle('hidden', unread <= 0);
      // Lo que ya se puede comprar y todavía no has visto: número rojo en la Tienda (todo está en ella)
      const n = SN.ShopWatch.badge('shop'), sb = $('shop-badge');
      sb.textContent = n > 9 ? '9+' : n;
      sb.classList.toggle('hidden', n <= 0);
      this.placeBadge($('nav-news'), badge);
      this.placeBadge($('nav-shop'), sb);
      // La tienda se puede mirar siempre (los objetos clave solo se compran cuando toca)
      const shop = $('nav-shop');
      shop.disabled = false;
      shop.title = T('Tienda: mejoras, objetos clave, estilo de vida y la Academia');
      $('btn-skip-turn').disabled = this.busy || !!run.position || !this.allowed('skip');
      $('btn-skip-turn').title = T('No apostar: pasa el turno y el mercado sigue');
    },

    renderSound() {
      const st = S.profile.settings;
      $('btn-sound').classList.toggle('off', !st.sfx && !st.music);
    },

    // Algo nuevo que ya se puede comprar: aviso dentro de FUTURO.exe (clic: abre la ventana)
    onShopNew({ items }) {
      this.renderNav();
      if (SN.Tutorial.active || SN.Game.state !== 'GAMEPLAY' || SN.Windows.current || (SN.Finale && SN.Finale.active())) return;
      // Todo está en la Tienda: primero se avisa de las mejoras y la Academia, luego del resto
      const up = items.filter((x) => x.kind === 'upgrade' || x.kind === 'academy');
      const first = (up.length ? up : items)[0];
      const what = first.kind === 'upgrade' ? T('Mejora disponible') : first.kind === 'academy' ? T('Academia de Bravo Fines') : first.kind === 'gold' ? T('Mercado Dorado') : T('Ya puedes comprar');
      const more = items.length > 1 ? T(' (y {n} más)', { n: items.length - 1 }) : '';
      SN.Desktop.toast('', `<b>${what}:</b> ${esc(first.label)}${more}`, { icon: up.length ? 'wrench' : 'cart', kbd: 'T', onClick: () => this.openWindow(first.kind === 'academy' ? 'upgrades' : 'shop') });
      SN.Audio.sfx('select');
    },
    // La oferta de un objeto clave salta sola (si no hay otra ventana o un diálogo delante)
    onOfferPrompt({ item, why }) {
      if (SN.Tutorial.active || SN.Game.state !== 'GAMEPLAY' || SN.Dialog.active || SN.Desktop.open) return;
      if (SN.Windows.current && SN.Windows.current !== 'offer') return;
      SN.Windows.offer(item.id, why);
      this.renderHUD();
    },

    // ---------- Acciones ----------
    canEditForm(action) { return S.run && !S.run.position && !this.busy && this.allowed(action || 'form'); },

    note(text) {
      SN.Audio.sfx('error');
      const btns = $('trade-buttons');
      btns.classList.remove('shake'); void btns.offsetWidth; btns.classList.add('shake');
      const p = this.posIn(btns);
      SN.FX.float(text, p.x + p.w / 2, p.y - 10, 'loss small');
    },

    setFraction(frac, fromSlider) {
      if (!this.canEditForm('amount')) return;
      const f = S.run.form;
      f.frac = fromSlider ? Math.round(frac * 20) / 20 : frac;
      if (f.frac <= 0) f.frac = 0.05;
      if (!fromSlider) SN.Audio.sfx('select');
      this.renderForm();
      SN.Events.emit('form:changed', f);
    },

    stepAmount(dir) {
      if (!this.canEditForm('amount')) return;
      const f = S.run.form;
      const max = SN.Trading.maxAmount();
      const cur = f.frac != null ? f.frac : (max > 0 ? f.amount / max : 0);
      f.frac = U.clamp(Math.round(cur * 20 + dir) / 20, 0.05, 1);
      SN.Audio.sfx('select');
      this.renderForm();
      SN.Events.emit('form:changed', f);
    },

    setLeverage(v) {
      if (!this.canEditForm('leverage')) { SN.Audio.sfx('error'); return; }
      if (!SN.Trading.leverageAvailable(v)) { this.note(T('×{v}: CÓMPRALO EN LA TIENDA', { v })); return; }
      S.run.form.leverage = v;
      SN.Audio.sfx('select');
      this.renderForm();
    },

    selectMarket(id) {
      if (this.busy || S.run.position || !this.allowed('market')) return;
      if (!SN.Unlocks.isUnlocked(id)) { SN.Audio.sfx('error'); return; }
      if (S.run.selected === id) return;
      S.run.selected = id;
      this.tabSel = SN.Market.def(id).black ? 'negro' : 'legal';
      S.run.markets[id].newEvents = false;
      SN.Chart.setMarket(id);
      SN.Audio.sfx('whoosh');
      for (const sel of ['mkt-head', 'chart-wrap']) { const el = $(sel); el.classList.remove('switch'); void el.offsetWidth; el.classList.add('switch'); }
      this.renderAll();
    },

    // TAB: siguiente mercado abierto de la pestaña que se ve (Legal o Negro)
    cycleMarket(dir) {
      const black = this.tab() === 'negro';
      const ids = D.markets.filter((d) => !!d.black === black && SN.Unlocks.isUnlocked(d.id)).map((d) => d.id);
      if (!ids.length) return;
      const i = ids.indexOf(S.run.selected);
      this.selectMarket(ids[i < 0 ? 0 : (i + dir + ids.length) % ids.length]);
    },

    openWindow(kind, opts) {
      if (this.busy || !this.allowed('window')) return;
      if (SN.Finale && SN.Finale.active() && kind !== 'settings') { SN.Audio.sfx('error'); return; }
      SN.Windows.open(kind, opts);
    },

    toggleSound() {
      const st = S.profile.settings;
      const on = !(st.sfx || st.music);
      st.sfx = on; st.music = on;
      SN.Audio.setSfx(on); SN.Audio.setMusic(on);
      SN.Save.saveProfile();
      this.renderSound();
    },

    trade(dir) {
      if (this.busy || SN.Windows.current || SN.Dialog.active) return;
      if (!this.allowed(dir > 0 ? 'buy' : 'sell')) { SN.Audio.sfx('error'); return; }
      const v = SN.Trading.validate();
      if (!v.ok) { this.note(v.reason); return; }
      SN.Game.trade(dir);
    },

    skip() {
      if (this.busy || !S.run || S.run.position || !this.allowed('skip') || SN.Windows.current || SN.Dialog.active) return;
      SN.Game.skipTurn();
    },

    fast() { if (SN.Chart.anim && this.allowed('fast')) SN.Chart.fast(); },

    cashOut() {
      // Velas terminadas: el mismo botón (o ESPACIO) sirve para seguir sin esperar al resultado
      if (this.onContinue) { this.onContinue(); return; }
      const pos = S.run && S.run.position;
      if (!pos || pos.settled || !SN.Chart.anim || SN.Chart.anim.revealed >= SN.Chart.anim.total || $('btn-close').disabled) return;
      if (!this.allowed('cashout')) { SN.Audio.sfx('error'); return; }
      SN.Game.cashOut();
    },

    setBusy(b) {
      this.busy = b;
      this.renderForm();
      this.renderNav();
      this.renderHUD();
    },

    // ---------- Operación en curso ----------
    onTradeOpened({ position }) {
      const btn = $(position.direction > 0 ? 'btn-buy' : 'btn-sell');
      btn.classList.remove('squash'); void btn.offsetWidth; btn.classList.add('squash');
      const bp = this.posIn(btn);
      SN.FX.ring(bp.x + bp.w / 2, bp.y + bp.h / 2, position.direction > 0 ? P.green : P.coral, 50, 0.5);
      SN.FX.burst(bp.x + bp.w / 2, bp.y + bp.h / 2, { n: 14, colors: [P.cyan, P.creamL, position.direction > 0 ? P.green : P.coral], speed: 80 });
      SN.Audio.sfx(position.direction > 0 ? 'buy' : 'sell');
      SN.Hands.drumming = true;
      SN.Desk.led = 'busy';
      SN.Desk.glowTo(P.cyan, 0.9);
      $('trade-form').classList.add('hidden');
      $('trade-live').classList.remove('hidden');
      const dir = $('live-dir');
      dir.textContent = position.direction > 0 ? T('▲ Subirá') : T('▼ Bajará');
      dir.className = 'dir ' + (position.direction > 0 ? 'long' : 'short');
      $('live-bet').textContent = `${U.short(position.amount)} ×${position.leverage}`;
      const steps = $('live-steps');
      steps.innerHTML = '';
      for (let i = 0; i < position.total; i++) steps.appendChild(U.el('i', i >= position.total - D.sim.dangerCandles ? 'danger' : ''));
      steps.title = T('Las rayadas son las últimas velas: ahí puede haber giros');
      const close = $('btn-close');
      close.className = 'btn btn-yellow arming';
      close.disabled = true;
      // Medio segundo de margen: un doble clic en SUBE/BAJA no cobra sin querer al precio de entrada
      SN.after(0.5, () => { if (S.run && S.run.position === position && !position.settled) { close.disabled = false; close.classList.remove('arming'); } });
      this.setCloseLabel(T('Cobrar'));
      this.setLiveNote('');
      $('btn-fast').classList.remove('hidden');
      this.live = { shown: null, lastPnl: 0, warned: false };
      this.renderLive(0);
      this.renderHUD();
      this.renderMarkets();
      this.renderNav();
    },

    // Marcador grande y botón COBRAR / SALIR con el resultado si cerraras ahora
    renderLive(pnl) {
      const lv = this.live;
      if (!lv || (lv.shown != null && Math.abs(pnl - lv.shown) < 0.005)) return;
      lv.shown = pnl;
      // La habitación se tiñe del color de la operación (verde si ganas, rojo si pierdes)
      SN.Desk.glowTo(pnl >= 0 ? P.green : P.coral, Math.min(1.4, 0.7 + Math.abs(pnl) / Math.max(1, S.run.position ? S.run.position.amount : 1)));
      const pe = $('live-pnl');
      pe.textContent = U.money(pnl, { sign: true });
      pe.className = 'pnl ' + (pnl >= 0 ? 'up' : 'down');
      // TOPE del mercado: la operación no puede dar (ni quitar) más
      const p = S.run.position;
      const capped = !!p && !!p.cap && Math.abs(pnl) >= p.cap - 0.5;
      pe.classList.toggle('capped', capped);
      if (capped && !lv.capWarned) {
        lv.capWarned = true;
        const cp = this.posIn($('live-pnl'));
        SN.FX.float(pnl > 0 ? T('¡TOPE DEL MERCADO!') : T('TOPE: NO PIERDES MÁS'), cp.x + cp.w / 2, cp.y - 6, 'gold small');
        SN.Audio.sfx('tick');
      }
      const close = $('btn-close');
      if (close.classList.contains('done')) return;
      this.setCloseLabel(pnl >= 0 ? T('Cobrar') : T('Salir'));
      close.classList.toggle('losing', pnl < 0);
      close.classList.toggle('capped', capped && pnl > 0);
    },

    setLiveNote(text, cls = '') {
      const n = $('live-note');
      n.textContent = text;
      n.className = cls;
    },

    onCandle(i, candle) {
      const pos = S.run.position;
      if (!pos) return;
      SN.Market.flush(candle);
      const settled = !!pos.settled;
      const pnl = settled ? pos.result.pnl : SN.Trading.pnlAt(i === pos.candles && pos.liquidated ? pos.exit : candle.c);
      // La música sigue la operación: ganando, perdiendo y las últimas velas (js/systems/music.js)
      if (SN.Music) SN.Music.trade({ pnl, amount: pos.amount, settled, danger: i >= pos.total - D.sim.dangerCandles && i < pos.candles });
      // Cada vela suena más aguda cuanto mejor te va
      SN.Audio.sfx('candle', { up: candle.c >= candle.o, step: settled ? null : Math.round(pnl / Math.max(1, pos.amount) * 25), quiet: settled });
      const step = $('live-steps').children[i - 1];
      if (step) step.classList.add('done');
      if (settled) { if (step) step.classList.add('ghost'); this.renderHead(); return; }
      this.renderLive(pnl);
      // Zona de peligro: las últimas velas
      const danger = i >= pos.total - D.sim.dangerCandles && i < pos.candles;
      $('chart-wrap').classList.toggle('danger', danger);
      $('btn-close').classList.toggle('hot', danger && pnl > 0);
      if (danger && !this.live.warned) {
        this.live.warned = true;
        this.setLiveNote(T('¡Últimas velas!'), 'warn');
        SN.Audio.sfx('tick');
        this.tip('danger', T('Últimas velas: aquí puede pasar de todo. ¿Cobras o aguantas?'));
      }
      // Lo que acaba de ganar o perder esta vela, saltando junto a ella
      const d = pnl - this.live.lastPnl;
      if (Math.abs(d) >= pos.amount * 0.04) {
        const p = SN.Chart.lastCandlePos();
        SN.FX.float(U.money(d, { sign: true }), p.x, p.y - 10, (d >= 0 ? 'gain' : 'loss') + ' small');
        if (d > 0) SN.FX.sparkle(p.x, p.y - 4);
      }
      this.live.lastPnl = pnl;
      this.renderHead();
    },

    // Cobrado: el dinero entra ya; las velas que faltan se ven en gris (lo que habría pasado)
    onCashOut(r) {
      const close = $('btn-close');
      close.classList.remove('hot', 'losing');
      close.classList.add('done');
      close.disabled = true;
      this.setCloseLabel(r.pnl >= 0 ? T('¡Cobrado!') : T('Fuera'));
      const pe = $('live-pnl');
      pe.textContent = U.money(r.pnl, { sign: true });
      pe.className = 'pnl ' + (r.pnl >= 0 ? 'up' : 'down');
      $('chart-wrap').classList.remove('danger');
      this.setLiveNote(T('...y el mercado sigue sin ti'));
      if (SN.Music) SN.Music.trade({ pnl: r.pnl, amount: r.amount, settled: true });
      SN.Audio.sfx('cash');
      SN.Hands.drumming = false;
    },

    onTradeClosed(r) {
      const cap = this.posIn($('hud-capital'));
      const cx = cap.x + 60, cy = cap.y + 14;
      const big = r.ret >= 0.5 || r.pnl >= Math.max(100, S.run.capital * 0.4);
      if (SN.Music) SN.Music.tradeEnd(r.pnl);
      SN.Desk.flashGlow(r.pnl >= 0 ? P.green : P.coral, big ? 1.4 : 0.9);
      if (r.pnl >= 0) {
        SN.FX.win(r.pnl, cx, cy, big);
        const cp = SN.Chart.lastCandlePos();
        SN.FX.burst(cp.x, cp.y, { n: 14, colors: [P.green, P.yellow], speed: 70 });
        SN.FX.float(U.money(r.pnl, { sign: true }), cx + 10, cy + 10, 'gain');
        SN.Audio.sfx('win', { big });
        SN.Hands.celebrate(big);
        if (big) SN.Desk.windowEvent('fuegos');
      } else {
        SN.FX.loss(r.pnl, cx, cy, big || r.liquidated);
        SN.FX.float(U.money(r.pnl), cx + 10, cy + 6, 'loss');
        SN.Audio.sfx(r.liquidated ? 'liquidation' : 'loss', { big });
        SN.Hands.flinch(big || r.liquidated);
        if (r.liquidated) this.stamp(T('¡LIQUIDADO!'), 'coral', T('El mercado fue {n}% en tu contra', { n: Math.round(100 / r.leverage) }), 1.3);
      }
      SN.Hands.drumming = false;
      SN.Desk.led = 'idle';
    },

    // Al terminar las velas: si cobraste antes, qué te ahorraste o qué te perdiste
    onTradeDone(r) {
      $('chart-wrap').classList.remove('danger');
      // El botón deja de ser COBRAR y pasa a SEGUIR: clic o ESPACIO y vuelves a operar
      const close = $('btn-close');
      close.className = 'btn btn-green next';
      close.disabled = false;
      this.setCloseLabel(T('Seguir ▶'));
      if (!r || !r.cashed) return;
      const diff = r.stayPnl - r.pnl;
      if (diff < -0.5) this.setLiveNote(T('¡Te ahorraste {v}!', { v: U.money(-diff) }), 'good');
      else if (diff > 0.5) this.setLiveNote(T('Te perdiste {v} más', { v: U.money(diff) }), 'bad');
      else this.setLiveNote(T('Justo a tiempo'));
    },

    endTrade() {
      SN.Desk.glowTo(P.cyan, 0.5);
      $('trade-form').classList.remove('hidden');
      $('trade-live').classList.add('hidden');
      $('btn-fast').classList.add('hidden');
      $('chart-wrap').classList.remove('danger');
      this.live = null;
      if (SN.Music) SN.Music.trade(null);
      this.renderAll();
    },

    // La sospecha ha subido de nivel: se avisa una vez, cuando ya se ha visto el resultado (casino, lavandería, turno)
    heatNotice() {
      const lv = this.heatUp;
      this.heatUp = 0;
      if (!lv || !S.run || SN.Life.heatLevel() < lv || lv >= 4) return;
      const txt = [null, T('<b>Te vigilan.</b> Una patrulla pasa por tu calle.'), T('<b>Te siguen.</b> El casino te retira la ficha grande.'), T('<b>Van a por ti.</b> Tus empresas, a media máquina.')][lv];
      SN.Audio.sfx('notifyBad');
      SN.Desktop.toast('', txt, { icon: 'eye', kbd: 'D', onClick: () => this.openLaundry('apanos') });
      SN.Desk.windowEvent('ambulancia');
    },

    // Consejos de una sola vez, justo cuando hacen falta (nunca durante el tutorial)
    tip(id, text) {
      const prof = S.profile;
      prof.tips = prof.tips || {};
      // (con el escritorio abierto o durante un final no: se verían encima de otra cosa; ya saldrá luego)
      if (prof.tips[id] || SN.Tutorial.active || SN.Desktop.open || (SN.Finale && SN.Finale.active())) return;
      prof.tips[id] = true;
      SN.Save.saveProfile();
      const el = U.el('div', 'tip', text);
      const a = this.posIn($('chart-wrap'));
      el.style.left = (a.x + 6) + 'px';
      el.style.top = (a.y + 6) + 'px';
      $('layer-float').appendChild(el);
      SN.after(4.5, () => { el.classList.add('out'); SN.after(0.3, () => el.remove()); });
    },

    afterTurnTips() {
      const run = S.run;
      if (!run || run.position) return;
      const h = SN.Market.hint(run.selected);
      if (h.power === 0) this.tip('flat', T('Sin pista clara (?). Puedes esperar: el mercado sigue solo.'));
      else if (run.markets[run.selected].events.length) this.tip('news', T('Las noticias mueven el precio: ▲ sube, ▼ baja, ? rumor.'));
    },

    // ---------- Tutorial: resaltado ----------
    spot(selector) {
      this.clearSpot();
      if (!selector) return;
      const target = document.querySelector(selector);
      if (!target) return;
      const p = this.posIn(target);
      const layer = $('layer-dialog');
      const s = U.el('div', 'spot');
      Object.assign(s.style, { left: (p.x - 2) + 'px', top: (p.y - 2) + 'px', width: (p.w + 4) + 'px', height: (p.h + 4) + 'px' });
      layer.insertBefore(s, layer.firstChild);
      const a = U.el('div', 'spot-arrow', p.y > 40 ? '▼' : '▲');
      a.style.left = Math.round(p.x + p.w / 2 - 6) + 'px';
      a.style.top = (p.y > 40 ? p.y - 18 : p.y + p.h + 3) + 'px';
      layer.insertBefore(a, s.nextSibling);
      this.spotEl = s; this.arrowEl = a; this.spotSel = selector;
      return p;
    },
    clearSpot() {
      if (this.spotEl) this.spotEl.remove();
      if (this.arrowEl) this.arrowEl.remove();
      this.spotEl = this.arrowEl = this.spotSel = null;
    },

    // ---------- Tarjetas y sellos ----------
    // Un texto que sube y se va, sobre la habitación (coordenadas del escenario de 640x360)
    roomFloat(text, x, y, cls = '') {
      const el = U.el('div', 'room-float ' + cls, text);
      el.style.left = x + 'px'; el.style.top = y + 'px';
      $('stage-top').appendChild(el);
      SN.after(1.5, () => el.remove());
    },
    card(html, cls, time = 1.4) {
      return new Promise((resolve) => {
        const el = U.el('div', cls, html);
        SN.KW.apply(el);
        $(this.spotEl ? 'layer-dialog' : 'layer-top').appendChild(el); // (con un foco encendido, por encima de él)
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          el.classList.add('out');
          SN.after(0.3, () => { el.remove(); resolve(); });
        };
        el.addEventListener('click', finish);
        SN.after(time, finish);
      });
    },
    // Resultado de la apuesta, sin prisa: se queda sobre la gráfica hasta 2.6 s (clic o tecla para seguir antes)
    resultCard(r, skipP) {
      const win = r.pnl > 0, even = r.pnl === 0;
      const label = r.liquidated ? T('Liquidado') : even ? T('Te quedas igual') : win ? T('Ganaste') : T('Perdiste');
      const extra = (r.capped ? `<span class="rc-cap">${T('Tope del mercado')}</span>` : '') +
        (r.luckBonus ? `<span class="rc-luck">${T('★ Suerte: +{v}', { v: U.money(r.luckBonus) })}</span>` : '') +
        (r.academyBonus ? `<span class="rc-luck">${T('Tiburón: +{v}', { v: U.money(r.academyBonus) })}</span>` : '') +
        (r.halved ? `<span class="rc-luck">${T('Plan B: te ahorras {v}', { v: U.money(r.halved) })}</span>` : '');
      const html = `<span class="rc-l">${label}</span><b class="rc-v">${U.money(r.pnl, { sign: win })}</b>${extra}<span class="rc-t">${T('Ahora tienes {v}', { v: U.money(S.run.capital) })}</span><kbd>${T('clic')}</kbd>`;
      const p = this.posIn($('chart-wrap'));
      return new Promise((resolve) => {
        const el = U.el('button', 'result-card ' + (win ? 'rc-win' : even ? 'rc-even' : 'rc-lose'), html);
        el.style.left = (p.x + p.w / 2) + 'px';
        el.style.top = (p.y + p.h / 2) + 'px';
        $('layer-top').appendChild(el);
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          document.removeEventListener('keydown', onKey, true);
          el.classList.add('out');
          SN.after(0.25, () => { el.remove(); resolve(); });
        };
        const onKey = (e) => { if (!e.repeat) finish(); };
        el.addEventListener('click', finish);
        if (skipP) skipP.then(finish);
        SN.after(0.5, () => { if (!done) document.addEventListener('keydown', onKey, true); });
        SN.after(2.6, finish);
      });
    },
    // Día de la suerte: tarjeta dorada con sus sietes y lo que trae
    luckyCard(l) {
      SN.Audio.sfx('lucky');
      const cap = this.posIn($('hud-capital'));
      SN.FX.coins(cap.x + 60, cap.y + 14, 7 * l.k, 1.6);
      // Las estrellas van en su propia fila, encima: a los lados del título no caben (32 px ocupa casi todo el ancho)
      const stars = Array.from({ length: l.k * 2 + 1 }, (_, i) => `<i style="animation-delay:${(i % 2) * 0.4}s">★</i>`).join('');
      const evs = l.events.map((e) => D.luck.specials[e].name).join(' · ');
      return this.card(`<div class="lk-stars">${stars}</div><div class="d1">${T('¡DÍA DE LA SUERTE!')}</div><div class="d2">${evs}</div><div class="d3">${T('Los mercados crecen · +{n}% en cada ganancia', { n: 7 * l.k })}</div>`, 'daycard lucky', 3.2);
    },
    dayCard(day, sub, warn) { return this.card(`<div class="d1">${T('DÍA {n}', { n: day })}</div><div class="d2${warn ? ' warn' : ''}">${sub}</div>`, 'daycard', 1.3); },
    stamp(text, cls = '', sub = '', time = 1.6) { return this.card(`${text}${sub ? `<small>${sub}</small>` : ''}`, 'stamp ' + cls, time); },

    update(dt) {
      SN.HeroSay.update(dt);
      const c = this.cap;
      if (c.t < 1) {
        c.t = Math.min(1, c.t + dt / 0.7);
        this.setCapitalText(U.lerp(c.from, c.to, U.ease.outCubic(c.t)));
        if (c.t >= 1) this.setCapitalText(c.to);
      }
      const n = this.cln;
      if (n.t < 1) {
        n.t = Math.min(1, n.t + dt / 0.7);
        this.setCleanText(U.lerp(n.from, n.to, n.t >= 1 ? 1 : U.ease.outCubic(n.t)));
      }
      // Marcador en vivo: sigue al precio que se ve, también dentro de una vela
      const pos = S.run && S.run.position;
      if (pos && !pos.settled && this.live && SN.Chart.anim) this.renderLive(SN.Trading.pnlAt(SN.Chart.livePrice));
      // El resaltado sigue al elemento (por si se mueve)
      if (this.spotSel && this.spotEl) {
        const t = document.querySelector(this.spotSel);
        if (t) { const p = this.posIn(t); this.spotEl.style.left = (p.x - 2) + 'px'; this.spotEl.style.top = (p.y - 2) + 'px'; }
      }
    },
  };

  function fmt(p) { return String(Math.round(p)); }

  // Nivel de "rareza" de las fotos de noticias extrañas
  function darkLevel() { return Math.max(1, Math.min(8, (S.run && S.run.darkness) || 1)); }
  SN.UI.darkLevel = darkLevel;

  // Flechas de impacto de un evento: ▲▲ sube, ▼▼ baja, ? rumor, ≈ volatilidad
  function eventArrows(e) {
    if (e.kind === 'vol') return '≈';
    if (e.kind === 'rumor') return '?' + (e.prob * e.yes + (1 - e.prob) * e.no >= 0 ? '▲' : '▼');
    const v = e.kind === 'shock' ? (e.min + e.max) / 2 : e.trend;
    const n = e.kind === 'shock' && Math.abs(v) >= 0.08 ? 3 : 2;
    return (v >= 0 ? '▲' : '▼').repeat(n);
  }
  SN.UI.eventArrows = eventArrows;

  function sparkline(hist) {
    const c = SN.Px.canvas(28, 10), g = SN.Px.ctx(c);
    c.className = 'spark';
    if (hist.length < 2) return c;
    const closes = hist.map((h) => h.c);
    const lo = Math.min(...closes), hi = Math.max(...closes);
    const up = closes[closes.length - 1] >= closes[0];
    let prev = null;
    closes.forEach((v, i) => {
      const x = Math.round(i / (closes.length - 1) * 27), y = Math.round(9 - (v - lo) / ((hi - lo) || 1) * 9);
      if (prev) SN.Px.line(g, prev[0], prev[1], x, y, up ? P.greenD : P.coralD);
      prev = [x, y];
    });
    return c;
  }
})(window.SN);
