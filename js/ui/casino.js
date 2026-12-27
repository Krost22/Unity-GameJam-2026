// BETPLEY, el casino: la app del escritorio (js/ui/desktop.js la abre y la cierra). Aquí solo se enseña: la lógica, el
// dinero y las probabilidades son de js/systems/casino.js, que cobra cada ronda ANTES de la animación. Por eso los
// saldos y la sospecha de la barra de arriba no se mueven hasta que se ve el resultado (reveal).
// Cada juego es un objeto con el mismo contrato: enter(ui), leave(), main() -> botón grande, play(), opts(caja),
// key(e), update(w), draw(g). Se apuesta sucio y se cobra limpio; todo se puede hacer con el ratón.
(function (SN) {
  'use strict';
  const S = SN.State, D = SN.Data, U = SN.Util, P = SN.PAL, Px = SN.Px, T = SN.T, A = SN.CasinoArt;
  const R = Px.rect;
  const X = D.casino;
  const K = () => SN.Casino;
  const CW = 312, CH = 148, TAU = Math.PI * 2; // el lienzo de los juegos
  const mod = (a, m) => ((a % m) + m) % m;
  // Cifras cortas de las fichas: 2500 -> 2.5K · multiplicadores: ×1.84, ×12.5, ×240
  const chipTxt = (v) => (v >= 1000 ? v / 1000 + 'K' : String(v));
  const mulTxt = (m) => '×' + (m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2));
  // Número con la fuente de cifras del juego (siempre en píxeles enteros)
  function num(g, str, x, y, color, { size = 8, align = 'center', outline } = {}) {
    g.font = `${size}px SaldoNum, SaldoPixel`;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    str = String(str);
    const w = g.measureText(str).width, o = size / 8;
    const x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), y0 = Math.round(y);
    if (outline) { g.fillStyle = outline; for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [0, o * 2], [-o, o], [o, o]]) g.fillText(str, x0 + dx, y0 + dy); }
    g.fillStyle = color;
    g.fillText(str, x0, y0);
    return w;
  }
  // Texto centrado sin medios píxeles; si no cabe en `room`, se parte en dos líneas
  function label(g, str, x, y, color, { size = 8, outline, room = 0 } = {}) {
    const w = Px.textWidth(g, str, size);
    if (room && w > room && str.includes(' ')) {
      const words = str.split(' ');
      let best = 1, diff = Infinity;
      for (let i = 1; i < words.length; i++) { const d = Math.abs(Px.textWidth(g, words.slice(0, i).join(' '), size) - Px.textWidth(g, words.slice(i).join(' '), size)); if (d < diff) { diff = d; best = i; } }
      label(g, words.slice(0, best).join(' '), x, y - size * 0.6, color, { size, outline });
      label(g, words.slice(best).join(' '), x, y + size * 0.7, color, { size, outline });
      return;
    }
    Px.text(g, str, Math.round(x - w / 2), y, color, { size, outline });
  }

  const C = SN.CasinoUI = {
    w: null, canvas: null, g: null, game: 'ruleta', t: 0,
    playing: false,   // hay una animación en marcha: no se toca nada
    shown: { dirty: 0, clean: 0, heat: 0 },

    // ---------- La ventana ----------
    build(w) {
      this.w = w;
      this.playing = false;
      this.game = X.gameById(K().st().game) ? K().st().game : 'ruleta';
      const body = w.querySelector('.dt-body');
      body.innerHTML = `<div class="cz">
        <div class="cz-top"><b class="cz-logo">BET<em>PLEY</em></b>
          <span class="cz-m dirty" title="${T('Dinero sucio: con esto apuestas')}"><i></i><b></b></span><i class="cz-arr">▶</i>
          <span class="cz-m clean" title="${T('Dinero limpio: así sale lo que ganas')}"><i></i><b></b></span>
          <span class="cz-eye mt"><i class="ico"></i><span class="mbar"><b></b></span></span></div>
        <div class="cz-menu"></div>
        <div class="cz-stage"><canvas width="${CW}" height="${CH}"></canvas><div class="cz-ui"></div></div>
        <div class="cz-ctl"><div class="cz-chips"></div><div class="cz-opts"></div>
          <button class="btn btn-green cz-main"><span></span><small></small><kbd>${T('ESPACIO')}</kbd></button>
          <div class="cz-fine"><span class="cz-edge"></span><span class="cz-net"></span></div></div>
      </div>`;
      const q = (s) => body.querySelector(s);
      q('.cz-m.dirty i').appendChild(SN.Sprites.node('coin0', 1));
      q('.cz-m.clean i').appendChild(SN.Sprites.node('drop', 1));
      q('.cz-eye .ico').style.backgroundImage = `url(${SN.Sprites.url('eye', 1)})`;
      this.canvas = q('.cz-stage canvas');
      this.g = Px.ctx(this.canvas);
      X.games.forEach((gm, i) => {
        const b = U.el('button', 'cz-g ' + gm.color, `<i></i><span>${gm.short}</span><kbd>${i + 1}</kbd>`);
        b.dataset.g = gm.id;
        b.title = gm.name;
        b.querySelector('i').appendChild(SN.Sprites.node(gm.icon, 1));
        b.addEventListener('click', () => this.go(gm.id));
        q('.cz-menu').appendChild(b);
        U.fit(b.querySelector('span'), 40, ['fit1']);
      });
      K().chips().forEach((v, i) => {
        const b = U.el('button', 'cz-chip', `<i></i><span></span>`);
        b.querySelector('i').appendChild(nodeOf(A.ficha(i, 6)));
        b.addEventListener('click', () => this.setChip(i));
        q('.cz-chips').appendChild(b);
      });
      q('.cz-main').addEventListener('click', () => this.play());
      this.canvas.addEventListener('pointerdown', (e) => this.point('down', e));
      this.canvas.addEventListener('pointermove', (e) => this.point('move', e));
      this.canvas.addEventListener('pointerup', (e) => this.point('up', e));
      this.sync();
      this.go(this.game, true);
    },
    show() {},
    closed() {
      if (this.w) { const G = GAMES[this.game]; if (G.leave) G.leave(); }
      if (this.tense) this.relax();
      this.w = this.canvas = this.g = null;
      this.playing = false;
    },
    // En plena tirada, o con el pollo en mitad de la carretera, no se puede salir
    busy() { return !!this.w && (this.playing || !!(S.run && K().st().round)); },

    go(id, first) {
      if (!first && (this.busy() || id === this.game)) { if (this.busy()) SN.Desktop.appBusy(); return; }
      const old = GAMES[this.game];
      if (!first && old.leave) old.leave();
      this.game = id;
      K().st().game = id;
      this.w.querySelector('.cz-ui').innerHTML = '';
      this.canvas.classList.remove('clickable');
      GAMES[id].enter(this.w.querySelector('.cz-ui'));
      if (!first) SN.Audio.sfx('whoosh');
      this.render();
    },

    // ---------- Lo que se ve ----------
    sync(anim) {
      if (!this.w) return;
      const run = S.run, sh = this.shown;
      const set = (sel, v, was) => {
        const el = this.w.querySelector(sel);
        el.querySelector('b').textContent = v >= 1e6 ? U.short(v) : U.money(v);
        if (anim && v !== was) { el.classList.remove('bump', 'shrink'); void el.offsetWidth; el.classList.add(v > was ? 'bump' : 'shrink'); }
      };
      set('.cz-m.dirty', run.capital, sh.dirty);
      set('.cz-m.clean', run.clean, sh.clean);
      const L = SN.Life, h = L.heatLevel(), eye = this.w.querySelector('.cz-eye');
      eye.className = 'cz-eye mt h' + Math.min(3, h);
      eye.querySelector('.mbar b').style.width = run.heat + '%';
      eye.title = T('Sospecha: {n} de 100 · {x}. Baja sola; si esperas un turno, más.', { n: Math.round(run.heat), x: D.heat.names[h] });
      Object.assign(sh, { dirty: run.capital, clean: run.clean, heat: run.heat });
    },
    // La apuesta sale de tu bolsillo en cuanto pulsas (el premio, cuando se vea)
    staked(bet) {
      const el = this.w.querySelector('.cz-m.dirty');
      el.querySelector('b').textContent = U.money(Math.max(0, this.shown.dirty - bet));
      el.classList.remove('bump', 'shrink'); void el.offsetWidth; el.classList.add('shrink');
    },

    render() {
      if (!this.w) return;
      const q = (s) => this.w.querySelector(s), G = GAMES[this.game], gm = X.gameById(this.game);
      const st = K().st(), run = S.run, sealed = K().sealed(), lock = this.busy() || sealed;
      const cz = q('.cz');
      cz.className = 'cz ' + gm.color + (sealed ? ' sealed' : '');
      this.w.querySelectorAll('.cz-g').forEach((b) => b.classList.toggle('on', b.dataset.g === this.game));
      const v = K().chips(), cur = K().chip();
      this.w.querySelectorAll('.cz-chip').forEach((b, i) => {
        b.querySelector('span').textContent = chipTxt(v[i]);
        b.classList.toggle('on', v[i] === cur);
        b.classList.toggle('locked', K().chipLocked(i));
        b.classList.toggle('poor', run.capital < v[i]);
        b.disabled = lock;
        b.title = K().chipLocked(i) ? T('Con tanta sospecha, el casino te retira la ficha grande') : U.money(v[i]) + ' · ← →';
      });
      // El botón grande: qué hace y cuánto cuesta
      const m = G.main(), main = q('.cz-main');
      main.querySelector('span').textContent = m.label;
      main.querySelector('small').textContent = m.sub || '';
      main.disabled = sealed || this.playing || !m.ok;
      U.fit(main.querySelector('span'), 84);
      const box = q('.cz-opts');
      box.innerHTML = '';
      this.cashBtn = null;
      G.opts(box, lock);
      // La letra pequeña: lo que se queda la casa, y cómo te va
      q('.cz-edge').textContent = T('La casa se queda el {n}%', { n: K().edge(G.rtp ? G.rtp() : this.game) });
      const net = st.won - st.bet, el = q('.cz-net');
      el.textContent = this.playing ? el.textContent : st.rounds ? T('Llevas {v}', { v: U.money(net, { sign: true }) }) : '';
      el.className = 'cz-net ' + (net >= 0 ? 'up' : 'down');
      // Precintado por la Policía Fiscal
      let tape = q('.cz-tape');
      if (sealed && !tape) {
        tape = U.el('div', 'cz-tape', `<b>${T('PRECINTADO')}</b><span>${T('Policía Fiscal')}</span><small></small>`);
        q('.cz-stage').appendChild(tape);
      } else if (!sealed && tape) { tape.remove(); tape = null; }
      if (tape) tape.querySelector('small').textContent = T('Turnos que faltan: {n}', { n: run.wash.sealed });
      if (G.refresh) G.refresh();
    },
    // El botón de COBRAR de los juegos en los que se cobra en marcha: siempre lejos del botón grande
    cash(box, key, fn) {
      const b = U.el('button', 'btn btn-yellow cz-cash', `<span>${T('Cobrar')}</span><b></b><kbd>${key}</kbd>`);
      b.addEventListener('click', fn);
      box.appendChild(b);
      U.fit(b.querySelector('span'), 100);
      this.cashBtn = b;
      return b;
    },
    // Botones pequeños del centro (nivel, cobro automático, borrar...)
    choice(box, items, cur, fn, key) {
      const row = U.el('div', 'cz-ch');
      for (const it of items) {
        const b = U.el('button', it.v === cur ? 'on' : '', it.label);
        b.disabled = !!it.off;
        if (it.title) b.title = it.title;
        b.addEventListener('click', () => { SN.Audio.sfx('select'); fn(it.v); this.render(); });
        row.appendChild(b);
      }
      if (key) row.insertAdjacentHTML('beforeend', `<kbd>${key}</kbd>`);
      box.appendChild(row);
      return row;
    },

    setChip(i) {
      if (this.busy() || !K().setChip(i)) { SN.Audio.sfx('error'); return; }
      SN.Audio.sfx('chip');
      const G = GAMES[this.game];
      if (G.onChip) G.onChip();
      this.render();
    },
    stepChip(d) {
      const v = K().chips(), i = v.indexOf(K().chip()) + d;
      if (i >= 0 && i < v.length) this.setChip(i);
    },

    // Aviso corto encima del juego (no hay dinero, mesa llena...)
    note(text) {
      SN.Audio.sfx('error');
      const p = this.pos(CW / 2, CH - 16);
      SN.FX.float(text, p.x, p.y, 'loss small');
    },
    pos(x, y) { const p = SN.UI.posIn(this.canvas); return { x: p.x + x, y: p.y + y }; },
    point(kind, e) {
      const G = GAMES[this.game];
      if (!G.point || K().sealed()) return;
      const r = this.canvas.getBoundingClientRect();
      G.point(kind, (e.clientX - r.left) / r.width * CW, (e.clientY - r.top) / r.height * CH, e);
    },

    // ---------- Jugar ----------
    play() {
      if (!this.w || this.playing || K().sealed()) { SN.Audio.sfx('error'); return; }
      const G = GAMES[this.game], m = G.main();
      if (!m.ok) { this.note(m.why || (S.run.capital < K().chip() ? T('NO TE QUEDA DINERO SUCIO') : T('NO TE ALCANZA'))); return; }
      if (G.play() === false) return;
      SN.Save.saveRun();
    },
    begin(bet) { this.playing = true; if (bet) this.staked(bet); this.render(); },

    // ¿Es mucho para ti? (cámara lenta antes del resultado)
    heavy(bet) { return bet >= 0.25 * Math.max(1, this.shown.dirty + this.shown.clean); },
    tension(x, y, zoom = 1.45, dur = 0.9) {
      this.tense = true;
      const p = this.pos(x, y);
      SN.Game.slowTo(0.42, 0.25);
      SN.Game.focusOn(zoom, dur, p);
      SN.FX.cinema(0.7);
      SN.Audio.duck(true);
      SN.Audio.sfx('riser', { dur: 1.6 });
      this.beat = 0;
    },
    relax() {
      this.tense = false;
      SN.Game.slowTo(1, 0.3);
      SN.Game.focusOn(0, 0.6);
      SN.FX.cinema(0);
      SN.Audio.duck(false);
    },

    // Se ve el resultado: cifras, golpe y consecuencias. Un premio grande para el mundo un instante.
    async reveal(r, at) {
      if (!this.w) return;
      const p = this.pos(at.x, at.y), net = r.won - r.bet;
      const big = net > 0 && (r.won >= r.bet * 8 || r.won >= 0.3 * SN.Economy.ref());
      const hard = net < 0 && this.heavy(-net);
      if (big) {
        SN.Game.slowTo(0, 0);
        SN.Game.focusOn(1.5, 0.35, p);
        SN.FX.cinema(1);
        SN.Audio.sfx('jackpot');
        SN.FX.flash(P.yellowL, 0.35, 0.6);
        SN.Desk.flashGlow(P.yellow, 1.8);
        SN.FX.speedLines(p.x, p.y, P.yellow, 0.7);
        SN.FX.ring(p.x, p.y, P.yellow, 130, 0.9);
        SN.FX.coins(p.x, p.y, 18, 1.6);
        SN.FX.confetti(60);
        SN.FX.shake(5, 0.5);
        SN.FX.word(T('¡PREMIO!'), p.x, p.y - 26, 'gain');
        SN.Hands.celebrate(true);
        await SN.wait(0.14);
        SN.Game.slowTo(0.3, 0);
        await SN.wait(0.7);
      } else if (net > 0) {
        SN.Audio.sfx('cash');
        SN.FX.win(net, p.x, p.y, false);
        SN.Hands.celebrate(false);
      } else if (r.won > 0) SN.Audio.sfx('coin');
      else {
        SN.Audio.sfx(hard ? 'crash' : 'loss', { big: hard });
        SN.FX.loss(net, p.x, p.y, hard);
        if (hard) { SN.FX.cracks(p.x, p.y, 6); SN.Hands.flinch(true); }
      }
      if (!this.w) return;
      if (r.won > 0) SN.FX.float(T('+{v} limpio', { v: U.money(r.won) }), p.x, p.y - (big ? 2 : 14), 'clean');
      else SN.FX.float(U.money(-r.bet), p.x, p.y - 6, 'loss');
      if (r.back > 0) SN.after(0.5, () => { if (this.w) SN.FX.float(T('Bravo te devuelve {v}', { v: U.money(r.back) }), p.x, p.y + 20, 'gold small'); });
      this.sync(true);
      if (this.tense || big) this.relax();
      this.playing = false;
      this.render();
      SN.Save.saveRun();
      SN.Hands.drumming = false;
      await SN.wait(0.35);
      SN.UI.heatNotice();
      await SN.Game.afterWash();
    },

    // ---------- Teclado y bucle ----------
    onKey(e) {
      const n = /^Digit([1-5])$/.exec(e.code);
      if (n) { if (!e.repeat) this.go(X.games[+n[1] - 1].id); return true; }
      if (e.repeat) return true;
      const G = GAMES[this.game];
      if (G.key && G.key(e)) return true;
      if (e.code === 'Space' || e.code === 'Enter') { this.play(); return true; }
      if (e.code === 'ArrowLeft') { this.stepChip(-1); return true; }
      if (e.code === 'ArrowRight') { this.stepChip(1); return true; }
      return false;
    },
    update(w, dt) {
      if (!this.w || !this.g) return;
      this.t += w;
      // Latidos durante la cámara lenta
      if (this.tense) { this.beat -= dt; if (this.beat <= 0) { this.beat = 0.45; SN.Audio.sfx('heart'); SN.Game.pulse = 0.03; SN.FX.vignettePulse = 1; } }
      const G = GAMES[this.game];
      if (G.update) G.update(w, dt);
      if (!this.w) return;
      if (SN.Desktop.open) G.draw(this.g, this.t);
    },
  };
  function nodeOf(src) { const c = Px.canvas(src.width, src.height); Px.ctx(c).drawImage(src, 0, 0); return c; }

  // ======================================================================================
  // 1. RULETA DEL INFORTUNIO: el tablero son botones de verdad; la rueda, el lienzo
  // ======================================================================================
  const RL = X.ruleta, STEP = TAU / RL.wheel.length;
  const WX = 69, WY = 74;
  const ruleta = {
    bets: {}, prev: null, hist: [], rot: 0, speed: 0.2, sp: null, last: null, ball: { a: 0.7, r: 39 },

    enter(ui) {
      const t = U.el('div', 'rl');
      const cell = (key, cls, html, title) => {
        const b = U.el('button', 'rl-c ' + cls, `<span>${html}</span>`);
        b.dataset.k = key;
        b.title = title;
        b.addEventListener('click', () => this.put(key));
        return b;
      };
      const zc = U.el('div', 'rl-z');
      for (const z of ['000', '00', '0']) zc.appendChild(cell('n' + z, 'zero', z, T('Pleno: paga ×{k}', { k: RL.pays.n })));
      t.appendChild(zc);
      const nums = U.el('div', 'rl-n');
      for (let row = 3; row >= 1; row--) for (let c = 0; c < 12; c++) { const n = c * 3 + row; nums.appendChild(cell('n' + n, K().colorOf(n), n, T('Pleno: paga ×{k}', { k: RL.pays.n }))); }
      t.appendChild(nums);
      const doz = U.el('div', 'rl-d');
      [[1, '1-12'], [2, '13-24'], [3, '25-36']].forEach(([i, s]) => doz.appendChild(cell('d' + i, 'dz', s, T('Docena: paga ×{k}', { k: RL.pays.d }))));
      t.appendChild(doz);
      const half = U.el('div', 'rl-h'), hx = T('Paga ×{k}', { k: RL.pays.half });
      half.appendChild(cell('red', 'red', '', `${T('Rojo')} · ${hx}`));
      half.appendChild(cell('black', 'black', '', `${T('Negro')} · ${hx}`));
      half.appendChild(cell('odd', 'dz', '1·3·5', `${T('Impar')} · ${hx}`));
      half.appendChild(cell('even', 'dz', '2·4·6', `${T('Par')} · ${hx}`));
      t.appendChild(half);
      ui.appendChild(t);
      this.ui = t;
      this.bets = {};
      this.last = null;
    },
    total() { return Object.values(this.bets).reduce((s, v) => s + v, 0); },
    put(key) {
      if (C.busy()) return;
      const v = K().chip(), sum = this.total() + v;
      if (this.last) this.last = null;
      if (sum > S.run.capital) { C.note(S.run.capital < v ? T('NO TE QUEDA DINERO SUCIO') : T('NO TE ALCANZA')); return; }
      if (sum > K().tableMax()) { C.note(T('MESA LLENA: MÁXIMO {v}', { v: U.money(K().tableMax()) })); return; }
      this.bets[key] = (this.bets[key] || 0) + v;
      SN.Audio.sfx('chip');
      C.render();
    },
    clear() { this.bets = {}; this.last = null; SN.Audio.sfx('close'); C.render(); },
    repeat() {
      if (!this.prev) return;
      const sum = Object.values(this.prev).reduce((s, v) => s + v, 0);
      if (sum > S.run.capital || sum > K().tableMax()) { C.note(T('NO TE ALCANZA')); return; }
      this.bets = Object.assign({}, this.prev); this.last = null;
      SN.Audio.sfx('chip');
      C.render();
    },
    main() {
      const t = this.total();
      return { label: T('Girar'), sub: t ? U.money(t) : '', ok: t > 0 && K().canBet(t), why: t ? null : T('PON FICHAS EN LA MESA') };
    },
    opts(box, lock) {
      const b1 = U.el('button', 'cz-o', `${T('Borrar')}<kbd>Z</kbd>`), b2 = U.el('button', 'cz-o', `${T('Repetir')}<kbd>R</kbd>`);
      b1.disabled = lock || !this.total(); b2.disabled = lock || !this.prev || !!this.total();
      b1.addEventListener('click', () => this.clear());
      b2.addEventListener('click', () => this.repeat());
      box.appendChild(b1); box.appendChild(b2);
    },
    key(e) {
      if (C.busy()) return false;
      if (e.code === 'KeyZ' || e.code === 'Backspace' || e.code === 'Delete') { if (this.total()) this.clear(); return true; }
      if (e.code === 'KeyR') { if (!this.total()) this.repeat(); return true; }
      return false;
    },
    // Las fichas encima de cada casilla, y las que han ganado
    refresh() {
      const v = K().chips(), hits = this.last ? this.last.hits : [], n = this.last ? 'n' + this.last.n : '';
      this.ui.querySelectorAll('.rl-c').forEach((b) => {
        const k = b.dataset.k, amt = this.bets[k];
        const old = b.querySelector('i'); if (old) old.remove();
        if (amt) {
          let i = 0; v.forEach((x, j) => { if (amt >= x) i = j; });
          const c = U.el('i', ''); c.appendChild(nodeOf(A.ficha(i, 4))); c.title = U.money(amt);
          b.appendChild(c);
        }
        b.classList.toggle('hit', hits.includes(k) || k === n);
      });
      this.ui.classList.toggle('lock', C.busy());
    },
    play() {
      const bets = this.bets, r = K().spin(bets);
      if (!r) return false;
      this.prev = Object.assign({}, bets);
      this.last = null;
      this.heavy = C.heavy(r.bet);
      C.begin(r.bet);
      SN.Audio.sfx('ball');
      this.sp = { t: 0, T: 4.3, r, phi: (RL.wheel.indexOf(r.n) + 0.5) * STEP, turns: 4 + Math.random(), slot: null, slow: false };
    },
    update(w) {
      const sp = this.sp;
      this.speed += ((sp ? 1.5 - sp.t / sp.T : 0.2) - this.speed) * Math.min(1, w * 3);
      this.rot = mod(this.rot + this.speed * w, TAU);
      if (!sp) { if (this.phi != null) this.ball = { a: this.rot + this.phi, r: 39 }; return; }
      sp.t += w;
      const k = Math.min(1, sp.t / sp.T);
      // En el marco de la rueda la bola frena hasta su casilla; fuera, gira por la pista y cae a saltos
      const off = -sp.turns * TAU * Math.pow(1 - k, 2.3), q = U.clamp((k - 0.55) / 0.42, 0, 1);
      const hop = q > 0 && q < 1 ? Math.abs(Math.sin(q * Math.PI * 3.5)) * (1 - q) * 7 : 0;
      this.ball = { a: this.rot + sp.phi + off, r: U.lerp(52, 39, U.ease.outCubic(q)) + hop };
      const slot = Math.floor(mod(sp.phi + off, TAU) / (k > 0.55 ? STEP : TAU / 8));
      if (slot !== sp.slot) { sp.slot = slot; if (k < 0.97) SN.Audio.sfx('ball', { k: 0.4 + k * 0.5 }); }
      if (k > 0.72 && !sp.slow && (this.heavy || sp.r.won >= sp.r.bet * 8)) { sp.slow = true; C.tension(WX, WY, 1.5, 1); }
      if (k >= 1) this.land();
    },
    land() {
      const r = this.sp.r;
      this.phi = this.sp.phi;
      this.sp = null;
      this.last = r;
      this.hist.unshift(r.n); this.hist.length = Math.min(this.hist.length, 9);
      this.bets = {};
      SN.Audio.sfx('reel', { i: r.won ? 2 : 0 });
      C.reveal(r, r.won ? { x: 222, y: 66 } : { x: WX, y: WY });
    },
    draw(g, t) {
      const felt = A.felt || (A.felt = feltBg(P.greenDD, '#0F4A3A', '#17694F'));
      g.drawImage(felt, 0, 0);
      A.wheel(g, WX, WY, this.rot, this.ball, this.last && !this.sp ? this.last.n : null, t);
      const n = this.last ? this.last.n : null;
      if (n != null) {
        const col = K().colorOf(n);
        num(g, n, WX + 1, WY + 6, col === 'zero' ? P.greenL : col === 'red' ? P.coralL : P.creamL, { size: 16, outline: P.navyDD });
      }
      // Los últimos números
      this.hist.forEach((h, i) => {
        const c = K().colorOf(h), x = 144 + i * 18;
        Px.box(g, x, 5, 16, 11, c === 'zero' ? P.greenD : c === 'red' ? P.coralD : P.coalD, i ? P.navyDD : P.yellow);
        num(g, h, x + 8, 14, P.creamL);
      });
      if (!this.hist.length) label(g, T('Pon fichas y gira'), 226, 14, P.greenL);
      // Lo que hay en la mesa / lo que ha pasado
      const tot = this.total();
      if (this.last) {
        const r = this.last, win = r.won > 0;
        label(g, win ? T('Paga {v}', { v: U.money(r.won) }) : r.color === 'zero' ? T('Cero: gana la casa') : T('Gana la casa'), 224, 122, win ? P.yellow : P.creamM, { size: win ? 16 : 8, outline: P.navyDD, room: 164 });
      } else if (this.sp) label(g, T('No va más'), 224, 122, P.creamL, { outline: P.navyDD });
      else {
        label(g, tot ? T('Mesa: {v}', { v: U.money(tot) }) : T('Mesa vacía'), 224, 118, tot ? P.yellow : P.greenL, { outline: P.navyDD });
        label(g, T('Máximo {v}', { v: U.money(K().tableMax()) }), 224, 130, P.greenL);
      }
    },
  };
  // Tapete con un dibujo de rombos
  function feltBg(base, dark, light) {
    const c = Px.canvas(CW, CH), g = Px.ctx(c);
    R(g, 0, 0, CW, CH, base);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const a = (x + y) % 24, b = mod(x - y, 24);
      if (a === 0 || b === 0) R(g, x, y, 1, 1, dark); else if ((x * 5 + y * 3) % 17 === 0) R(g, x, y, 1, 1, light);
    }
    for (let y = 0; y < CH; y++) { const e = Math.min(y, CH - 1 - y); if (e < 6) for (let x = (y % 2); x < CW; x += 2) R(g, x, y, 1, 1, dark); }
    return c;
  }

  // ======================================================================================
  // 2. TRAGATODO 777
  // ======================================================================================
  const SL = X.slot, RX = [20, 72, 124], RY = 32, RH = 88, CELL = 48; // los tres rodillos
  const slot = {
    reels: null, r: null, t: 0, pull: 0, msg: null,
    enter() {
      C.canvas.classList.add('clickable');
      if (!this.reels) this.reels = [0, 1, 2].map((i) => ({ strip: shuffleStrip(i), pos: i * 3 + 1, v: 0, on: false }));
      this.msg = null;
    },
    main() { const b = K().chip(); return { label: T('Tirar'), sub: U.money(b), ok: K().canBet(b) }; },
    opts(box) { box.appendChild(U.el('div', 'cz-say', T('Tira de la palanca'))); },
    point(kind, x, y) {
      const hot = x > 178 && x < 204 && y > 14 && y < 130;
      C.canvas.classList.toggle('clickable', hot && !C.playing);
      if (kind === 'down' && hot) { SN.Audio.sfx('click'); C.play(); }
    },
    play() {
      const r = K().pull();
      if (!r) return false;
      this.r = r; this.t = 0; this.pull = 1; this.msg = null; this.done = 0; this.slow = false;
      C.begin(r.bet);
      SN.Audio.sfx('lever');
      // Dos iguales: el tercero se hace esperar
      this.wait = r.reels[0] === r.reels[1] && r.reels[0] !== 'cereza' || (r.prize && r.prize.k >= 5);
      this.stops = [0.75, 1.2, this.wait ? 2.9 : 1.65];
      this.reels.forEach((q) => { q.on = true; q.v = 0; q.to = null; });
    },
    update(w) {
      this.pull = Math.max(0, this.pull - w * 1.6);
      if (!this.r) return;
      this.t += w;
      this.reels.forEach((q, i) => {
        if (!q.on) return;
        if (q.to == null) {
          q.v = Math.min(i === 2 && this.t > this.stops[1] + 0.3 && this.wait ? 9 : 17, q.v + w * 60);
          const was = Math.floor(q.pos);
          q.pos += q.v * w;
          if (i === 0 && Math.floor(q.pos) !== was && Math.floor(q.pos) % 2 === 0) SN.Audio.sfx('tick');
          if (this.t >= this.stops[i]) {
            q.from = q.pos; q.to = Math.ceil(q.pos) + 2; q.k = 0;
            const L = q.strip.length, mid = this.r.reels[i];
            q.strip[mod(q.to, L)] = mid;
            // Arriba y abajo, otra cosa: distinta de la línea y de lo que asoma en el rodillo de al lado
            for (const d of [-1, 1]) {
              const side = i ? this.reels[i - 1] : null, not = side ? side.strip[mod(side.to + d, side.strip.length)] : '';
              q.strip[mod(q.to + d, L)] = U.pick(SL.symbols.filter((s) => s !== mid && s !== not));
            }
          }
        } else {
          q.k = Math.min(1, q.k + w / 0.34);
          q.pos = U.lerp(q.from, q.to, U.ease.outBack(q.k));
          if (q.k >= 1) {
            q.pos = q.to; q.on = false;
            SN.Audio.sfx('reel', { i });
            SN.FX.shake(1.2, 0.08);
            this.done++;
            if (this.done === 2 && this.wait) { this.slow = true; C.tension(96, 76, 1.4, 1.1); }
            if (this.done === 3) this.finish();
          }
        }
      });
    },
    finish() {
      const r = this.r;
      this.r = null;
      this.msg = r.prize ? { t: T('Paga {v}', { v: U.money(r.won) }), win: true, k: r.prize.k, syms: r.reels.map((s) => s === r.prize.sym) } : { t: r.near ? T('¡CASI!') : T('TRAGADO'), near: r.near };
      if (r.near) SN.Audio.sfx('near');
      C.reveal(r, { x: 96, y: 76 });
    },
    draw(g, t) {
      g.drawImage(A.slotBg || (A.slotBg = slotBody()), 0, 0);
      // Rodillos
      this.reels.forEach((q, i) => {
        const x = RX[i];
        g.save(); g.beginPath(); g.rect(x, RY, CELL, RH); g.clip();
        R(g, x, RY, CELL, RH, P.creamL);
        const mid = RY + RH / 2 - CELL / 2, j0 = Math.floor(q.pos) - 1;
        for (let j = j0; j <= j0 + 3; j++) g.drawImage(A.symbol(q.strip[mod(j, q.strip.length)]), x, Math.round(mid + (q.pos - j) * CELL), CELL, CELL);
        // Curvatura: sombra arriba y abajo
        for (let y = 0; y < 14; y++) { const d = y < 6 ? 1 : 2; for (let xx = (y % 2); xx < CELL; xx += d) { if (y < 6 || (xx + y) % 4 === 0) { R(g, x + xx, RY + y, 1, 1, P.coalL); R(g, x + xx, RY + RH - 1 - y, 1, 1, P.coalL); } } }
        g.restore();
      });
      // La línea que paga
      const on = this.msg && this.msg.win && Math.floor(t * 6) % 2;
      R(g, 16, RY + RH / 2 - 26, 160, 1, on ? P.yellowL : P.coralL); R(g, 16, RY + RH / 2 + 25, 160, 1, on ? P.yellowL : P.coralL);
      if (on) this.msg.syms.forEach((s, i) => { if (s) { R(g, RX[i], RY + RH / 2 - 26, CELL, 2, P.yellow); R(g, RX[i], RY + RH / 2 + 24, CELL, 2, P.yellow); R(g, RX[i], RY + RH / 2 - 26, 2, 52, P.yellow); R(g, RX[i] + CELL - 2, RY + RH / 2 - 26, 2, 52, P.yellow); } });
      // Bombillas
      for (let i = 0; i < 16; i++) { const lit = this.msg && this.msg.win ? Math.floor(t * 10 + i) % 2 : Math.floor(t * 3 + i) % 3 === 0; Px.ellipse(g, 17 + i * 10.5, 27, 1, 1, lit ? P.yellowL : P.yellowDD); }
      // Pantallita
      const m = this.msg;
      if (m) label(g, m.t, 96, 135, m.win ? P.yellow : m.near ? P.orange : P.coralL);
      else if (this.r) label(g, '· · ·', 96, 135, P.greenL); else label(g, T('Pierde a lo grande'), 96, 135, P.green, { room: 150 });
      // Palanca
      const k = Math.sin(Math.min(1, this.pull) * Math.PI), by = Math.round(U.lerp(36, 100, k)), lx = 193;
      R(g, 184, 70, 8, 16, P.creamDD); R(g, 184, 70, 8, 2, P.creamM); R(g, 190, 74, 5, 8, P.coalL);
      R(g, lx - 1, Math.min(by, 78), 3, Math.abs(by - 78) + 1, P.creamD); R(g, lx - 1, Math.min(by, 78), 1, Math.abs(by - 78) + 1, P.creamL);
      Px.ellipse(g, lx, by, 6, 6, P.coralDD); Px.ellipse(g, lx, by, 5, 5, P.coral); R(g, lx - 3, by - 3, 2, 2, P.creamL);
      // Tabla de premios
      const rows = SL.prizes.slice().reverse();
      rows.forEach((p, i) => {
        const y = 10 + i * 19, hit = m && m.win && m.k === p.k && Math.floor(t * 6) % 2;
        if (hit) R(g, 209, y - 2, 98, 17, P.yellowDD);
        for (let j = 0; j < 3; j++) { if (j < p.n) g.drawImage(A.symbolSmall(p.sym), 212 + j * 15, y); else R(g, 216 + j * 15, y + 6, 4, 1, P.creamDD); }
        num(g, '×' + p.k, 302, y + 11, p.k >= 25 ? P.yellow : P.creamL, { size: p.k >= 25 ? 16 : 8, align: 'right' });
      });
    },
  };
  function shuffleStrip(seed) {
    const s = [];
    for (let i = 0; i < 14; i++) s.push(SL.symbols[(i * [3, 2, 5][seed] + seed * 2) % 7]);
    return s;
  }
  function slotBody() {
    const s = new SN.PK.Sprite(CW, CH), g = s.g;
    g.drawImage(feltBg(P.violetDD, '#170A30', P.violetD), 0, 0);
    const red = [P.coralDD, P.coralD, P.coral, P.coralL], gold = [P.yellowDD, P.yellowD, P.yellow, P.yellowL];
    s.part(s.mask().rect(10, 8, 172, 138).rect(14, 4, 164, 4), red, { light: [-1, -1], lit: 3, sh: 3 });
    s.part(s.mask().rect(14, 4, 164, 19), gold, { light: [-1, -1], lit: 1, sh: 1, cast: 1 });
    R(g, 17, 7, 158, 13, P.coalDD);
    label(g, 'TRAGATODO 777', 96, 17, P.yellow);
    s.part(s.mask().rect(15, 28, 162, 97), gold, { light: [1, 1], lit: 1, sh: 1 });
    R(g, 18, 31, 156, 91, P.coalDD);
    s.part(s.mask().rect(15, 126, 162, 17), [P.coalDD, P.coal, P.coalL, P.creamDD], { light: [1, 1], lit: 1, sh: 1 });
    R(g, 17, 128, 158, 13, P.navyDD);
    s.part(s.mask().rect(207, 4, 102, 140), [P.navyDD, P.navyD, P.navyM, P.navyLL], { light: [-1, -1], lit: 1, sh: 1, dither: false });
    R(g, 208, 5, 100, 138, P.navyD);
    return s.c;
  }

  // ======================================================================================
  // 3. LOTERÍA: Rasca y Pierde (se rasca con el ratón) y El Flaco (cuatro cifras; sorteo mañana)
  // ======================================================================================
  const TX = 8, TY = 18, CX = 17, CY = 45, CWI = 54, CHE = 24, GAP = 3; // el billete y sus casillas
  const SW = CWI * 3 + GAP * 2, SH = CHE * 3 + GAP * 2;
  const loto = {
    mode: 'rasca', tk: null, num: '7777', drag: null,
    rtp() { return this.mode; },
    enter(ui) {
      const tabs = U.el('div', 'lt-tabs');
      for (const [m, name] of [['rasca', T('Rasca y Pierde')], ['flaco', T('El Flaco')]]) {
        const b = U.el('button', '', name);
        b.dataset.m = m;
        b.addEventListener('click', () => this.setMode(m));
        tabs.appendChild(b);
      }
      tabs.insertAdjacentHTML('beforeend', '<kbd>TAB</kbd>');
      ui.appendChild(tabs);
      const f = U.el('div', 'fl');
      for (let i = 0; i < X.flaco.digits; i++) {
        const col = U.el('div', 'fl-d', '<button>▲</button><b></b><button>▼</button>');
        const [up, dn] = col.querySelectorAll('button');
        up.addEventListener('click', () => this.turn(i, 1));
        dn.addEventListener('click', () => this.turn(i, -1));
        f.appendChild(col);
      }
      ui.appendChild(f);
      this.ui = ui;
    },
    leave() { this.finishTicket(true); this.drag = null; },
    setMode(m) {
      if (C.busy() || m === this.mode) return;
      this.mode = m;
      SN.Audio.sfx('whoosh');
      C.render();
    },
    turn(i, d) {
      const s = this.num.split('');
      s[i] = String(mod(+s[i] + d, 10));
      this.num = s.join('');
      SN.Audio.sfx('tick');
      C.render();
    },
    main() {
      const b = K().chip();
      if (this.mode === 'rasca') return { label: T('Comprar'), sub: U.money(b), ok: K().canBet(b) && !(this.tk && !this.tk.done) };
      const full = K().tickets().length >= X.flaco.max, dup = K().tickets().some((t) => t.num === this.num);
      return { label: T('Comprar'), sub: U.money(b), ok: K().canBet(b) && !full && !dup, why: full ? T('MÁXIMO {n} BILLETES', { n: X.flaco.max }) : dup ? T('ESE YA LO TIENES') : null };
    },
    opts(box) {
      if (this.mode === 'rasca') {
        const b = U.el('button', 'cz-o wide', `${T('Rascar todo')}<kbd>R</kbd>`);
        b.disabled = !(this.tk && !this.tk.done);
        b.addEventListener('click', () => this.scratchAll());
        box.appendChild(b);
      } else {
        const b = U.el('button', 'cz-o wide', `${T('Al azar')}<kbd>R</kbd>`);
        b.disabled = K().sealed();
        b.addEventListener('click', () => this.random());
        box.appendChild(b);
      }
    },
    random() { let s = ''; for (let i = 0; i < X.flaco.digits; i++) s += U.randi(0, 9); this.num = s; SN.Audio.sfx('select'); C.render(); },
    key(e) {
      if (e.code === 'Tab') { this.setMode(this.mode === 'rasca' ? 'flaco' : 'rasca'); return true; }
      if (e.code === 'KeyR') { if (this.mode === 'rasca') this.scratchAll(); else this.random(); return true; }
      return false;
    },
    refresh() {
      this.ui.querySelectorAll('.lt-tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.m === this.mode); });
      this.ui.querySelector('.fl').classList.toggle('hidden', this.mode !== 'flaco');
      this.ui.querySelectorAll('.fl-d b').forEach((b, i) => { b.textContent = this.num[i]; });
      C.canvas.classList.toggle('clickable', this.mode === 'rasca' && !!this.tk && !this.tk.done);
    },
    play() {
      if (this.mode === 'flaco') {
        const t = K().buyTicket(this.num);
        if (!t) return false;
        SN.Audio.sfx('printer', { dur: 0.35 });
        C.sync(true);
        this.stampT = 0.5;
        C.render();
        return true;
      }
      const r = K().scratch();
      if (!r) return false;
      C.begin(r.bet);
      SN.Audio.sfx('printer', { dur: 0.4 });
      const layer = A.plata(SW, SH);
      this.tk = { r, layer, g: Px.ctx(layer), open: Array(9).fill(0), done: false, in: 0, serial: U.randi(100000, 999999) };
      // (se puede rascar ya: `playing` solo bloquea el resto de la ventana)
      C.render(); // con el boleto en la mesa se enciende RASCAR TODO
      return true;
    },
    // Rascar: borra un círculo; una casilla está abierta cuando falta más de la mitad de su plata
    point(kind, x, y) {
      const tk = this.tk;
      if (this.mode !== 'rasca' || !tk || tk.done || tk.in < 1) return;
      if (kind === 'up') { this.drag = null; return; }
      const px = x - CX, py = y - CY;
      if (kind === 'down') { this.drag = { x: px, y: py }; this.rub(px, py, px, py); } else if (this.drag) { this.rub(this.drag.x, this.drag.y, px, py); this.drag = { x: px, y: py }; }
    },
    rub(x0, y0, x1, y1) {
      const tk = this.tk, g = tk.g, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3));
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i <= n; i++) Px.ellipse(g, U.lerp(x0, x1, i / n), U.lerp(y0, y1, i / n), 7, 6, '#000');
      g.globalCompositeOperation = 'source-over';
      const p = C.pos(CX + x1, CY + y1);
      SN.FX.burst(p.x, p.y, { n: 2, colors: [P.creamD, P.creamDD, P.creamM], speed: 26, up: 10, life: 0.4, size: 1 });
      if (!this.rubT || C.t - this.rubT > 0.06) { this.rubT = C.t; SN.Audio.sfx('scratch'); }
      this.count();
    },
    count() {
      const tk = this.tk, d = tk.g.getImageData(0, 0, SW, SH).data;
      let all = 0;
      for (let c = 0; c < 9; c++) {
        const bx = (c % 3) * (CWI + GAP) + 12, by = Math.floor(c / 3) * (CHE + GAP) + 5;
        let clear = 0, n = 0;
        for (let y = by; y < by + CHE - 10; y += 2) for (let x = bx; x < bx + CWI - 24; x += 2) { n++; if (d[(y * SW + x) * 4 + 3] === 0) clear++; }
        const was = tk.open[c];
        tk.open[c] = clear / n > 0.6 ? 1 : 0;
        if (tk.open[c] && !was) SN.Audio.sfx('coinBounce');
        all += tk.open[c];
      }
      if (all === 9) this.finishTicket();
    },
    scratchAll() {
      const tk = this.tk;
      if (!tk || tk.done || tk.auto) return;
      tk.auto = 0.01;
    },
    update(w) {
      const tk = this.tk;
      if (this.stampT > 0) this.stampT -= w;
      if (!tk) return;
      if (tk.in < 1) tk.in = Math.min(1, tk.in + w * 4);
      if (tk.auto && !tk.done) {
        // Rascar todo: la moneda va y viene por el billete
        const was = tk.auto;
        tk.auto += w * 2.2;
        const at = (a) => { const row = Math.min(5, Math.floor(a * 6)), k = a * 6 - row; return { x: (row % 2 ? 1 - k : k) * SW, y: 6 + row * (SH / 6) }; };
        const a = at(Math.min(0.999, was)), b = at(Math.min(0.999, tk.auto));
        this.rub(a.x, a.y, b.x, b.y);
        if (tk && !tk.done && tk.auto >= 1) this.finishTicket();
      }
    },
    finishTicket(quiet) {
      const tk = this.tk;
      if (!tk || tk.done) return;
      tk.done = true;
      this.drag = null;
      tk.open.fill(1);
      tk.g.clearRect(0, 0, SW, SH);
      if (quiet) { C.playing = false; this.tk = null; return; }
      C.reveal(tk.r, { x: TX + 95, y: 84 });
    },
    draw(g, t) {
      g.drawImage(A.lotoBg || (A.lotoBg = feltBg('#0F2F4D', '#0A2138', '#174C74')), 0, 0);
      if (this.mode === 'rasca') this.drawRasca(g, t); else this.drawFlaco(g, t);
    },
    drawRasca(g, t) {
      const tk = this.tk, dy = tk ? Math.round((1 - U.ease.outCubic(tk.in)) * -130) : 0;
      // El billete
      const y0 = TY + dy;
      Px.box(g, TX, y0, 190, 126, tk ? P.magentaD : P.navyM, P.navyDD);
      if (tk) {
        R(g, TX + 2, y0 + 2, 186, 2, P.magentaL); Px.dither(g, TX + 2, y0 + 4, 186, 18, P.magenta);
        label(g, T('RASCA Y PIERDE'), TX + 95, y0 + 16, P.yellow, { outline: P.magentaDD, room: 180 });
        for (let i = 0; i < 9; i++) {
          const x = CX + (i % 3) * (CWI + GAP), y = CY + dy + Math.floor(i / 3) * (CHE + GAP), k = tk.r.cells[i];
          const pr = tk.r.prize, same = pr && k === pr.k && tk.open[i];
          const hot = same && tk.r.cells.filter((c, j) => c === k && tk.open[j]).length >= 3;
          R(g, x, y, CWI, CHE, hot && Math.floor(t * 6) % 2 ? P.yellow : P.creamL); R(g, x, y + CHE - 1, CWI, 1, P.creamD);
          num(g, U.short(tk.r.bet * k), x + CWI / 2, y + CHE / 2 + 4, same ? P.greenD : P.coalL);
        }
        g.drawImage(tk.layer, CX, CY + dy);
        num(g, 'Nº ' + tk.serial, TX + 184, y0 + 123, P.magentaL, { align: 'right' });
        label(g, T('3 iguales = premio'), TX + 62, y0 + 123, P.creamL, { room: 0 });
      } else {
        for (let i = 0; i < 9; i++) R(g, CX + (i % 3) * (CWI + GAP), CY + Math.floor(i / 3) * (CHE + GAP), CWI, CHE, P.navy);
        label(g, T('Compra un billete y rasca'), TX + 95, 90, P.cyanL, { room: 150 });
      }
      // Los premios
      Px.box(g, 206, TY, 100, 126, P.navyD, P.navyLL);
      label(g, T('Premios'), 256, TY + 12, P.yellow);
      const bet = tk && !tk.done ? tk.r.bet : K().chip();
      X.rasca.prizes.slice().reverse().forEach((p, i) => {
        const y = TY + 30 + i * 20, hit = tk && tk.done && tk.r.prize && tk.r.prize.k === p.k && Math.floor(t * 6) % 2;
        if (hit) R(g, 208, y - 11, 96, 16, P.yellowDD);
        num(g, '×' + p.k, 212, y, P.cyanL, { align: 'left' });
        num(g, U.short(bet * p.k), 300, y, i ? P.creamL : P.yellow, { align: 'right' });
      });
    },
    drawFlaco(g) {
      const bob = Math.round(Math.sin(C.t * 3));
      g.drawImage(A.flaco(), 0, 22 + bob, 60, 124);
      // Su cartel
      Px.box(g, 58, 20, 116, 78, P.yellow, P.navyDD); Px.dither(g, 59, 21, 114, 10, P.yellowD);
      const mine = K().tickets(), st = K().st();
      Px.box(g, 58, 102, 116, 42, P.navyD, P.navyLL);
      label(g, mine.length ? T('Sorteo: mañana') : T('Sin billetes'), 116, 113, mine.length ? P.yellow : P.creamDD);
      mine.forEach((k, i) => {
        const x = 62 + i * 37;
        Px.box(g, x, 118, 35, 22, this.stampT > 0 && i === mine.length - 1 && Math.floor(C.t * 12) % 2 ? P.white : P.creamL, P.coal);
        num(g, k.num, x + 18, 128, P.coal); num(g, U.short(k.bet), x + 18, 137, P.greenD);
      });
      // Lo que paga cada cifra
      Px.box(g, 180, 20, 126, 124, P.navyD, P.navyLL);
      label(g, T('Aciertas por el final'), 243, 33, P.yellow, { room: 118 });
      for (let n = 4; n >= 1; n--) {
        const y = 60 + (4 - n) * 17;
        for (let i = 0; i < 4; i++) { const on = i >= 4 - n; R(g, 186 + i * 9, y - 8, 8, 10, on ? P.cyanD : P.navyL); num(g, on ? this.num[i] : '·', 190 + i * 9, y, on ? P.creamL : P.creamDD); }
        num(g, '×' + U.money(X.flaco.pays[n]).slice(1), 301, y, n === 4 ? P.yellow : P.creamL, { align: 'right' });
      }
      if (st.lastDraw) { label(g, T('Último: {n}', { n: st.lastDraw }), 243, 138, P.cyanL); }
    },
  };

  // ======================================================================================
  // 4. EL POLLO EVASOR: cruza la frontera carril a carril con el maletín de otro
  // ======================================================================================
  const PO = X.pollo, LW = 46, ACERA = 58, GY = 98; // ancho de carril, acera de salida y altura a la que cruza
  const laneX = (i, n) => (i <= 0 ? 30 : i > n ? ACERA + n * LW + 44 : ACERA + (i - 0.5) * LW);
  const pollo = {
    level: 'facil', step: 0, cam: 0, cars: [], hop: null, end: null, x: 30,
    enter() { this.reset(); C.canvas.classList.add('clickable'); },
    leave() { this.hop = null; },
    L() { return K().pollo(this.level); },
    n() { return this.L().lanes; },
    reset() {
      const r = K().st().round;
      if (r && r.game === 'pollo') { this.level = r.level; this.step = r.step; } else this.step = 0;
      this.end = null; this.hop = null; this.drops = {};
      this.x = laneX(this.step, this.n());
      this.cars = [];
      for (let i = 1; i <= this.n(); i++) this.cars.push(newCar(i, U.rand(-1.5, 1.6)));
    },
    main() {
      const r = K().st().round, b = K().chip(), next = K().polloMul(this.level, (r ? r.step : 0) + 1);
      if (r) return { label: T('Avanzar'), sub: mulTxt(next), ok: !this.hop };
      return { label: T('Avanzar'), sub: `${U.money(b)} · ${mulTxt(next)}`, ok: K().canBet(b) && !this.hop };
    },
    opts(box, lock) {
      const r = K().st().round;
      if (r) {
        const b = C.cash(box, 'C', () => this.collect());
        b.querySelector('b').textContent = U.money(r.bet * K().polloMul(r.level, r.step));
        b.disabled = !!this.hop || r.step < 1;
        return;
      }
      // El riesgo, en calaveras: una, dos o tres
      box.appendChild(U.el('div', 'cz-say one', this.L().name));
      C.choice(box, PO.levels.map((l, i) => ({ v: l.id, label: '<i class="sk"></i>'.repeat(i + 1), title: l.name, off: lock })), this.level, (v) => { this.level = v; this.reset(); }, 'Q');
      box.querySelectorAll('.sk').forEach((el) => { el.style.backgroundImage = `url(${SN.Sprites.url('skull', 1)})`; });
    },
    key(e) {
      if (e.code === 'KeyC') { if (K().st().round && !this.hop) this.collect(); return true; }
      if (e.code === 'KeyQ' && !C.busy()) { const i = PO.levels.findIndex((l) => l.id === this.level); this.level = PO.levels[(i + 1) % PO.levels.length].id; this.reset(); SN.Audio.sfx('select'); C.render(); return true; }
      return false;
    },
    // También se avanza pulsando la siguiente alcantarilla
    point(kind, x, y) {
      const tx = laneX(this.step + 1, this.n()) - this.cam, hot = !this.hop && !this.end && Math.abs(x - tx) < 20 && y > 60;
      C.canvas.classList.toggle('clickable', hot);
      if (kind === 'down' && hot) { SN.Audio.sfx('click'); C.play(); }
    },
    play() {
      if (this.hop) return false;
      if (this.end) this.reset();
      let r = K().st().round, bet = 0;
      if (!r) { r = K().polloStart(this.level); if (!r) return false; bet = r.bet; }
      const from = r.step, worth = r.bet * K().polloMul(r.level, Math.max(1, from));
      const res = K().polloStep();
      if (bet) C.begin(bet); else { C.playing = true; C.render(); }
      this.hop = { from, to: from + 1, t: 0, res, dead: !!res.dead };
      SN.Audio.sfx('hop');
      if (from > 1 && C.heavy(worth)) { this.slow = true; C.tension(laneX(from + 1, this.n()) - this.cam, GY - 10, 1.4, 0.5); SN.Game.slowTo(0.3, 0.05); }
    },
    collect() {
      const r = K().polloCash();
      if (!r) return;
      C.playing = true;
      this.end = { win: true, fate: r.fate, r };
      SN.Audio.sfx('cluck');
      SN.Save.saveRun();
      C.reveal(r, { x: this.x - this.cam, y: GY - 34 });
    },
    update(w) {
      const n = this.n();
      // Tráfico
      for (const c of this.cars) {
        const stop = c.lane <= this.step && !(this.end && this.end.dead && c.lane === this.step);
        if (c.hit) { c.y = Math.min(GY - 52, c.y + w * 420); continue; }
        if (stop) { if (c.y < 14 || c.y > CH) { if (c.y > CH) c.y = -60; c.y = Math.min(14, c.y + w * 210); } else if (c.y > 14) c.y += w * 260; continue; }
        if (c.wait > 0) { c.wait -= w; continue; }
        c.y += c.v * w;
        if (c.y > CH + 6) Object.assign(c, newCar(c.lane, U.rand(0.3, 1.7)));
      }
      const h = this.hop;
      if (h) {
        h.t += w / 0.36;
        const k = Math.min(1, h.t);
        this.x = U.lerp(laneX(h.from, n), laneX(h.to, n), k);
        this.y = -Math.sin(k * Math.PI) * 26;
        if (k >= 1) { this.y = 0; this.arrive(h); }
      }
      const target = U.clamp(this.x - 92, 0, Math.max(0, ACERA + n * LW + 92 - CW));
      this.cam += (target - this.cam) * Math.min(1, w * 5);
      for (const k of Object.keys(this.drops)) this.drops[k] = Math.min(1, this.drops[k] + w * 6);
    },
    arrive(h) {
      this.hop = null;
      this.step = h.to;
      const res = h.res, p = C.pos(this.x - this.cam, GY - 8);
      if (h.dead) {
        this.end = { dead: true };
        const c = this.cars.find((x) => x.lane === h.to);
        if (c) Object.assign(c, { kind: 'poli', y: -44, hit: true, wait: 0 });
        SN.Audio.sfx('horn'); SN.Audio.sfx('skid');
        SN.after(0.24, () => {
          SN.Audio.sfx('punch'); SN.Audio.sfx('cluck');
          SN.FX.burst(p.x, p.y, { n: 26, colors: [P.creamL, P.cream, P.white], speed: 90, up: 40, gravity: 60, life: 1.3 });
          SN.FX.word(T('¡PILLADO!'), p.x, p.y - 34, 'loss');
        });
        C.reveal(res, { x: this.x - this.cam, y: GY - 10 });
        return;
      }
      if (h.to <= this.n()) { this.drops[h.to] = 0; SN.Audio.sfx('thud'); SN.FX.burst(p.x, p.y + 10, { n: 5, colors: [P.creamD, P.coalL], speed: 30, life: 0.3 }); }
      if (this.slow) { this.slow = false; C.relax(); }
      // Al final de la carretera: el paraíso
      if (res.cashed) {
        this.end = { win: true, full: true, r: res };
        this.hop2 = true;
        this.x = laneX(this.n() + 1, this.n());
        SN.FX.word(T('¡PARAÍSO FISCAL!'), p.x, p.y - 40, 'gain');
        C.reveal(res, { x: 230, y: 70 });
        return;
      }
      SN.Audio.sfx('coin');
      C.playing = false;
      C.render();
      SN.Save.saveRun();
    },
    draw(g, t) {
      const n = this.n(), cam = Math.round(this.cam), r = K().st().round, lvl = this.level;
      // Suelo: acera, carretera y playa
      R(g, 0, 0, CW, CH, '#2B2A3F');
      const end = ACERA + n * LW;
      for (let x = 0; x < CW; x++) {
        const wx = x + cam;
        if (wx < ACERA - 4) { R(g, x, 0, 1, CH, wx % 18 === 0 ? P.creamDD : '#9A8FC0'); } else if (wx < ACERA) R(g, x, 0, 1, CH, wx === ACERA - 1 ? P.coalD : P.creamM);
        else if (wx >= end && wx < end + 5) R(g, x, 0, 1, CH, P.creamM); else if (wx >= end) R(g, x, 0, 1, CH, wx > end + 70 ? P.cyanD : '#F2C878');
      }
      for (let y = 0; y < CH; y += 18) R(g, 0, y, Math.max(0, ACERA - 4 - cam), 1, P.creamDD);
      for (let i = 0; i < 40; i++) { const wx = end + 8 + (i * 37) % 60, y = (i * 53) % CH; R(g, wx - cam, y, 1, 1, P.yellowDD); }
      if (end + 70 - cam < CW) for (let y = 0; y < CH; y++) { const w = Math.round(Math.sin(y / 9 + t * 2) * 2); R(g, end + 70 + w - cam, y, 2, 1, P.creamL); }
      for (let i = 0; i < 90; i++) { const wx = ACERA + (i * 71) % (n * LW), y = (i * 47) % CH; R(g, wx - cam, y, 1, 1, '#3A3852'); }
      for (let i = 1; i < n; i++) for (let y = -6; y < CH; y += 20) R(g, ACERA + i * LW - 1 - cam, y, 2, 11, P.creamDD);
      // El cartel de la frontera y la palmera
      g.drawImage(A.palmera(), end + 26 - cam, 4);
      // Alcantarillas con su multiplicador
      for (let i = 1; i <= n; i++) {
        const x = Math.round(laneX(i, n)) - cam;
        if (x < -24 || x > CW + 24) continue;
        const state = i < this.step || (i === this.step && this.end && this.end.win) ? 'done' : i === this.step + 1 && !this.end ? 'next' : 'far';
        const bob = state === 'next' && Math.floor(t * 3) % 2;
        g.drawImage(A.tapa(state), x - 15, GY - 9 - (bob ? 1 : 0));
        const m = K().polloMul(lvl, i);
        num(g, mulTxt(m), x, GY + 25, state === 'done' ? P.greenL : state === 'next' ? P.yellow : P.creamD, { outline: P.coalDD });
      }
      // Vallas y coches
      for (const c of this.cars) {
        const x = Math.round(laneX(c.lane, n)) - cam;
        if (x < -30 || x > CW + 30) continue;
        g.drawImage(A.coche(c.kind), x - 13, Math.round(c.y));
        if (c.kind === 'poli') { const on = Math.floor(t * 8) % 2; R(g, x - 6, Math.round(c.y) + 16, 5, 3, on ? P.coralL : P.coralD); R(g, x + 1, Math.round(c.y) + 16, 5, 3, on ? P.cyanD : P.cyanL); }
      }
      for (const [i, k] of Object.entries(this.drops)) { const x = Math.round(laneX(+i, n)) - cam; g.drawImage(A.valla(), x - 15, Math.round(U.lerp(30, 56, U.ease.outCubic(k)))); }
      // Si cobraste, se ve dónde te esperaban
      if (this.end && this.end.win && !this.end.full && this.end.fate <= n) {
        const x = Math.round(laneX(this.end.fate, n)) - cam;
        g.drawImage(A.coche('poli'), x - 13, 44);
        num(g, '!', x, 40, Math.floor(t * 4) % 2 ? P.coral : P.yellow, { size: 16, outline: P.coalDD });
      }
      // El pollo
      const pose = this.end ? (this.end.dead ? 'caught' : 'rich') : this.hop ? 'hop' : 'idle';
      const px = Math.round(this.x) - cam - 12, py = Math.round(GY - 24 + (this.y || 0)) - (pose === 'rich' && Math.floor(t * 5) % 2 ? 2 : 0);
      Px.ellipse(g, px + 12, GY + 1, 8, 2, 'rgba(7,10,23,.45)');
      g.drawImage(A.pollo(pose, this.hop ? 0 : 0), px, py + (pose === 'idle' && Math.floor(t * 2) % 2 ? 1 : 0));
      // Lo que llevas
      if (r && r.step > 0) { Px.box(g, 4, 4, 66, 20, P.navyDD, P.green); num(g, mulTxt(K().polloMul(r.level, r.step)), 37, 20, P.green, { size: 16 }); }
      else if (!this.end && !this.hop) { label(g, T('Cruza la frontera'), 226, 14, P.yellow, { outline: P.coalDD, room: 150 }); }
    },
  };
  function newCar(lane, wait) { return { lane, wait, y: -44, v: U.rand(120, 210), kind: U.pick(['taxi', 'furgon', 'coupe', 'poli', 'coupe', 'taxi']) }; }

  // ======================================================================================
  // 5. EL JET DE BRAVO: el multiplicador sube hasta que se acaba el alquiler
  // ======================================================================================
  const JT = X.jet;
  const jet = {
    auto: 0, fl: null, end: null, bots: [], clouds: null,
    enter() { this.end = null; this.fl = null; if (!this.clouds) this.clouds = [0, 1, 2, 3].map((i) => ({ x: i * 86, y: 14 + (i * 37) % 70, k: i % 3, v: 10 + i * 5 })); this.newBots(); },
    main() {
      const b = K().chip();
      return this.fl ? { label: T('En juego'), sub: U.money(this.fl.bet), ok: false } : { label: T('Despegar'), sub: U.money(b), ok: K().canBet(b) };
    },
    opts(box, lock) {
      if (this.fl && !this.fl.out) {
        const b = C.cash(box, T('ESPACIO'), () => this.collect());
        b.classList.toggle('arming', this.fl.t < 0.35);
        this.tickCash();
        return;
      }
      box.appendChild(U.el('div', 'cz-say one', T('Cobrar solo en')));
      C.choice(box, JT.autos.map((v) => ({ v, label: v ? '×' + v : T('No'), off: lock })), this.auto, (v) => { this.auto = v; }, 'Q');
    },
    key(e) {
      if (this.fl && !this.fl.out && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyC')) { this.collect(); return true; }
      if (e.code === 'KeyQ' && !C.busy()) { this.auto = JT.autos[(JT.autos.indexOf(this.auto) + 1) % JT.autos.length]; SN.Audio.sfx('select'); C.render(); return true; }
      return false;
    },
    // Los demás jugadores. Se llaman como se llaman.
    newBots() { this.bots = [1, 2, 3, 4, 5].map((i) => ({ name: 'BOT_0' + i, at: 1 + Math.pow(Math.random(), 2.2) * 9, out: 0 })); },
    play() {
      const r = K().jetStart();
      if (!r) return false;
      this.end = null;
      this.newBots();
      this.fl = { t: 0, bet: r.bet, crash: r.crash, m: 1, hum: 0, beat: 0 };
      C.begin(r.bet);
      SN.Audio.sfx('engine', { dur: 1.4 });
      SN.Hands.drumming = true;
    },
    tickCash() {
      const f = this.fl, b = C.cashBtn;
      if (!f || !b) return;
      b.querySelector('b').textContent = U.money(f.bet * f.m);
      b.classList.toggle('arming', f.t < 0.35);
    },
    collect(mul) {
      const f = this.fl;
      if (!f || f.out || (mul == null && f.t < 0.35)) return;
      const r = K().jetCash(mul || Math.floor(f.m * 100) / 100);
      if (!r) return;
      // Ya has cobrado: el jet sigue sin ti (para ver lo que te has perdido... o de lo que te has librado)
      f.out = r;
      f.fast = true;
      SN.Save.saveRun();
      SN.Audio.sfx('cash');
      C.w.querySelector('.cz-opts').innerHTML = '';
      this.endAt = { m: r.mul };
      C.reveal(r, { x: this.px, y: this.py - 10 }).then(() => { if (C.w && C.game === 'jet') C.render(); });
      C.playing = true; // hasta que el jet se vaya del todo
    },
    update(w) {
      for (const c of this.clouds) { c.x -= w * c.v * (this.fl ? 3.2 : 0.6); if (c.x < -60) { c.x = CW + U.rand(0, 50); c.y = U.rand(8, 88); } }
      if (this.end) this.end.t += w;
      const f = this.fl;
      if (!f) return;
      f.t += w * (f.fast ? 3 : 1);
      f.m = K().jetMul(f.t);
      if (!f.out && this.auto && f.m >= this.auto && this.auto <= f.crash) { f.m = this.auto; this.collect(this.auto); return; }
      if (f.m >= f.crash) { this.crash(); return; }
      for (const b of this.bots) if (!b.out && f.m >= b.at) b.out = b.at;
      f.hum -= w;
      if (f.hum <= 0) { f.hum = 0.26; SN.Audio.sfx('hum', { k: Math.min(1, f.m / 8) }); }
      // Cuanto más alto, más aprieta: latidos y la pantalla que tiembla
      if (!f.out && C.heavy(f.bet * f.m)) {
        f.beat -= w;
        if (f.beat <= 0) { f.beat = Math.max(0.28, 0.7 - f.m * 0.04); SN.Audio.sfx('heart'); SN.Game.pulse = 0.02; }
      }
      this.tickCash();
    },
    crash() {
      const f = this.fl, x = this.px, y = this.py;
      this.fl = null;
      this.end = { t: 0, T: f.t, m: f.crash, x, y, out: f.out };
      SN.Audio.sfx('gone');
      SN.FX.flash(P.coral, 0.2, 0.35);
      if (f.out) { C.playing = false; C.render(); return; } // ya habías cobrado
      const r = K().jetCrash();
      SN.FX.shake(4, 0.4);
      C.reveal(r, { x: 122, y: 74 });
    },
    draw(g, t) {
      const f = this.fl, e = this.end, T0 = f ? f.t : e ? e.T : 0;
      const alt = f || e ? 1 - Math.exp(-T0 / 6) : 0;
      sky(g, alt);
      for (let i = 0; i < 34; i++) { const x = mod((i * 97) - (f ? f.t * 14 : t * 2), CW), y = (i * 41) % 100; if ((i + Math.floor(t * 2)) % 7) R(g, x, y, 1, 1, i % 5 ? P.creamD : P.creamL); }
      for (const c of this.clouds) g.drawImage(A.nube(c.k), Math.round(c.x), Math.round(c.y + alt * 34));
      // La ciudad se queda abajo
      const cy = Math.round(alt * 70), sx = f ? f.t * 26 : 0;
      for (let i = 0; i < 26; i++) {
        const x = Math.round(mod(i * 15 - sx, 390)) - 20, h = 14 + (i * 29) % 26;
        if (x > 246 - 4 && x < -20) continue;
        R(g, x, CH - h + cy, 14, h, i % 2 ? '#1B1038' : '#23144A');
        for (let k = 0; k < 4; k++) if ((i * 7 + k * 3) % 4) R(g, x + 3 + (k % 2) * 6, CH - h + 4 + Math.floor(k / 2) * 7 + cy, 2, 2, P.yellowD);
      }
      R(g, 0, CH - 6 + cy, 246, 6, P.coal); for (let i = 0; i < 9; i++) R(g, mod(i * 32 - sx * 3, 280) - 20, CH - 4 + cy, 14, 1, P.yellow);
      // La curva y el avión
      const at = (s) => ({ x: 12 + 158 * (1 - Math.exp(-s / 2.4)), y: 132 - 74 * (1 - Math.exp(-s / 3.4)) });
      if (f) {
        const p = at(f.t);
        const N = Math.max(2, Math.round(p.x - 12));
        let prev = null;
        for (let i = 0; i <= N; i++) {
          const q = at(f.t * i / N), x = Math.round(q.x), y = Math.round(q.y);
          if (prev && x === prev.x) continue;
          for (let yy = y + (x % 2); yy < CH; yy += 2) R(g, x, yy, 1, 1, f.out ? P.greenD : P.magentaD);
          R(g, x, y, 1, 2, f.out ? P.green : P.yellow);
          prev = { x };
        }
        this.px = Math.round(p.x); this.py = Math.round(p.y + Math.sin(t * 5) * 1.5);
        for (let i = 0; i < 5; i++) R(g, this.px - 34 - i * 5 - Math.random() * 4, this.py - 4 + Math.random() * 5, 4 - i * 0.6, 2, i < 2 ? P.yellowL : i < 4 ? P.orange : P.coralD);
        g.drawImage(A.jet(), this.px - 30, this.py - 18);
        const m = f.m, col = f.out ? P.creamD : m < 2 ? P.creamL : m < 5 ? P.yellow : m < 12 ? P.orange : P.magentaL;
        num(g, mulTxt(m), 122, 48, col, { size: m >= 5 && !f.out ? 32 : 32, outline: P.navyDD });
        if (f.out) num(g, mulTxt(f.out.mul), 122, 64, P.green, { size: 16, outline: P.navyDD });
      } else if (e) {
        // Se va volando y Bravo baja en paracaídas
        const k = e.t;
        if (k < 1.1) g.drawImage(A.jet(), Math.round(e.x - 30 + k * k * 330), Math.round(e.y - 18 - k * k * 120));
        const by = e.y + 4 + k * 20;
        if (by < CH + 40) g.drawImage(A.paracaidas(), Math.round(e.x - 12 + Math.sin(k * 2) * 8), Math.round(by));
        num(g, mulTxt(e.m), 122, 48, P.coral, { size: 32, outline: P.navyDD });
        label(g, T('SE ACABÓ EL ALQUILER'), 122, 64, P.creamL, { outline: P.navyDD, room: 200 });
        if (e.out) label(g, T('Cobraste {x}', { x: mulTxt(e.out.mul) }), 122, 82, P.green, { outline: P.navyDD });
      } else {
        g.drawImage(A.jet(), 14, 116);
        num(g, '×1.00', 122, 48, P.creamL, { size: 32, outline: P.navyDD });
        label(g, T('Cobra antes de que se vaya'), 122, 66, P.yellow, { outline: P.navyDD, room: 200 });
      }
      // Los últimos vuelos
      // (si ya has cobrado, el de este no se enseña hasta que el jet se va)
      K().st().jet.slice(f && f.out ? 1 : 0).forEach((m, i) => {
        const x = 4 + i * 30;
        Px.box(g, x, 3, 28, 11, P.navyDD, i ? P.navyL : P.violetL);
        num(g, m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2), x + 14, 12, m < 1.5 ? P.coralL : m < 3 ? P.creamL : m < 10 ? P.yellow : P.magentaL);
      });
      // Los demás
      R(g, 250, 0, 62, CH, P.navyD); R(g, 249, 0, 1, CH, P.violetD);
      label(g, T('Jugadores'), 281, 12, P.creamDD);
      this.bots.forEach((b, i) => {
        const y = 28 + i * 23;
        R(g, 252, y - 9, 58, 20, b.out ? P.greenDD : P.navy);
        Px.text(g, b.name, 255, y, b.out ? P.greenL : P.creamD);
        num(g, b.out ? mulTxt(b.out) : e ? '$0' : '...', 307, y + 9, b.out ? P.green : e ? P.coral : P.creamDD, { align: 'right' });
      });
    },
  };
  // Cielo a franjas tramadas que se oscurece al subir
  const SKY = [P.navyDD, P.violetDD, P.violetD, '#5B2580', P.magentaD, P.coralD, P.orangeD, P.orange];
  let skyKey = '', skyC = null;
  function sky(g, alt) {
    const k = Math.round(alt * 24), key = String(k);
    if (key !== skyKey) {
      skyKey = key;
      if (!skyC) skyC = Px.canvas(CW, CH);
      const q = Px.ctx(skyC);
      for (let y = 0; y < CH; y++) {
        const f = U.clamp((y / CH) * 7.4 - alt * 6.2, 0, 6.99), i = Math.floor(f), d = f - i;
        R(q, 0, y, CW, 1, SKY[i]);
        q.fillStyle = SKY[i + 1];
        for (let x = 0; x < CW; x++) if (d > (BAY[(y % 4) * 4 + (x % 4)] + 0.5) / 16) q.fillRect(x, y, 1, 1);
      }
    }
    g.drawImage(skyC, 0, 0);
  }
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  const GAMES = C.games = { ruleta, slot, loto, pollo, jet };
})(window.SN);
