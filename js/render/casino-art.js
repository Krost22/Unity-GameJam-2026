// El arte de BETPLEY (js/ui/casino.js), dibujado por código: la ruleta (píxel a píxel, para que gire nítida),
// los símbolos de la tragaperras, la carretera del Pollo Evasor y el jet de Bravo. Todo en píxeles de monitor (1x).
(function (SN) {
  'use strict';
  const P = SN.PAL, Px = SN.Px, K = SN.PK, U = SN.Util;
  const R = Px.rect;
  const TAU = Math.PI * 2;
  const rgb = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

  const A = SN.CasinoArt = {};
  const memo = {};
  const once = (k, fn) => memo[k] || (memo[k] = fn());

  // ---------- Símbolos de la tragaperras (24x24) ----------
  const SYM = {
    cereza() {
      const s = new K.Sprite(24, 24);
      s.line(8, 14, 13, 4, P.leafD, 1); s.line(17, 13, 13, 4, P.leafD, 1); s.line(9, 14, 14, 4, P.leafL, 1);
      s.part(s.mask().ellipse(17, 5, 5, 2.6), [P.leafDD, P.leafD, P.leaf, P.leafL], { light: [-1, -1] });
      const red = [P.coralDD, P.coralD, P.coral, P.coralL];
      s.part(s.mask().ellipse(7, 17, 5.2, 5), red, { light: [-1, -1], cast: 1 });
      s.part(s.mask().ellipse(17, 16, 5.2, 5), red, { light: [-1, -1], cast: 1 });
      s.rect(4, 14, 2, 2, P.creamL).rect(14, 13, 2, 2, P.creamL);
      return s.c;
    },
    limon() {
      const s = new K.Sprite(24, 24);
      const m = s.mask().ellipse(12, 13, 9, 7).ellipse(3.5, 14, 2, 2).ellipse(20.5, 11, 2, 2);
      s.part(m, [P.yellowDD, P.yellowD, P.yellow, P.yellowL], { light: [-1, -1], lit: 4 });
      s.rect(7, 9, 4, 1, P.white).rect(6, 10, 2, 2, P.white);
      s.part(s.mask().ellipse(18, 5, 4, 2), [P.leafDD, P.leafD, P.leaf, P.leafL], { light: [-1, -1] });
      return s.c;
    },
    campana() {
      const s = new K.Sprite(24, 24);
      const gold = [P.yellowDD, P.yellowD, P.yellow, P.yellowL];
      s.part(s.mask().ellipse(12, 21, 2.6, 2.2), [P.orangeDD, P.orangeD, P.orange, P.orangeL], { light: [-1, -1] });
      s.part(s.mask().poly([[9, 4], [15, 4], [18, 9], [19, 16], [22, 19], [2, 19], [5, 16], [6, 9]]), gold, { light: [-1, -1], lit: 4 });
      s.part(s.mask().rect(11, 1, 3, 3), gold, { light: [-1, -1] });
      s.rect(3, 17, 18, 1, P.yellowDD).rect(8, 7, 1, 7, P.white);
      return s.c;
    },
    billete() {
      const s = new K.Sprite(24, 24);
      const green = [P.greenDD, P.greenD, P.green, P.greenL];
      s.part(s.mask().poly([[4, 4], [22, 7], [20, 15], [2, 12]]), green, { light: [-1, -1], base: 1 });
      s.part(s.mask().rect(1, 9, 21, 11), green, { light: [-1, -1], cast: 2 });
      s.rect(3, 11, 17, 7, P.greenD);
      s.part(s.mask().ellipse(11.5, 14.5, 3.4, 3.2), [P.greenDD, P.green, P.greenL, P.creamL], { light: [-1, -1], outline: false });
      Px.text(s.g, '$', 9, 18, P.greenDD);
      s.rect(4, 12, 1, 1, P.greenL).rect(18, 12, 1, 1, P.greenL).rect(4, 16, 1, 1, P.greenL).rect(18, 16, 1, 1, P.greenL);
      // Está sucio
      s.rect(15, 15, 2, 1, P.yellowDD).rect(5, 18, 3, 1, P.yellowDD).rect(17, 10, 2, 1, P.yellowDD);
      return s.c;
    },
    calavera() {
      const s = new K.Sprite(24, 24);
      const bone = [P.creamDD, P.creamD, P.cream, P.creamL];
      s.part(s.mask().ellipse(12, 10, 9, 8).rect(6, 14, 12, 7), bone, { light: [-1, -1], lit: 4 });
      s.rect(6, 9, 4, 4, P.coalD).rect(14, 9, 4, 4, P.coalD).rect(7, 8, 2, 1, P.coalD).rect(15, 8, 2, 1, P.coalD);
      s.rect(7, 10, 1, 1, P.coral).rect(15, 10, 1, 1, P.coral);
      s.rect(11, 14, 2, 2, P.coalD).rect(8, 18, 1, 3, P.coalL).rect(11, 18, 1, 3, P.coalL).rect(14, 18, 1, 3, P.coalL);
      return s.c;
    },
    bravo() {
      const c = Px.canvas(24, 24), g = Px.ctx(c);
      Px.box(g, 0, 0, 24, 24, P.violet, P.yellow);
      g.drawImage(SN.Chars.bravoFace(), 1, 1, 22, 22, 1, 1, 22, 22);
      g.fillStyle = P.yellow;
      for (const [x, y] of [[0, 0], [23, 0], [0, 23], [23, 23]]) g.clearRect(x, y, 1, 1);
      return c;
    },
    siete() {
      const s = new K.Sprite(24, 24);
      const m = s.mask().poly([[3, 2], [21, 2], [21, 7], [13, 22], [6, 22], [14, 8], [3, 8]]);
      s.part(m, [P.coralDD, P.coralD, P.coral, P.coralL], { light: [-1, -1], cast: 1 });
      s.rim(m, P.yellow, [0, -1]); s.rim(m, P.yellow, [-1, 0]);
      s.rect(5, 4, 9, 1, P.creamL);
      return s.c;
    },
  };
  A.symbol = (id) => once('sym:' + id, () => SYM[id]());
  // En pequeño, para la tabla de premios (12x12)
  A.symbolSmall = (id) => once('syms:' + id, () => {
    const src = A.symbol(id), c = Px.canvas(12, 12), g = Px.ctx(c);
    g.drawImage(src, 0, 0, 12, 12);
    return c;
  });

  // ---------- La ruleta: 39 casillas, dibujada píxel a píxel ----------
  const WR = 63, WS = WR * 2 + 1;
  let wheel = null;
  function wheelInit() {
    const n = WS * WS, rad = new Float32Array(n), ang = new Float32Array(n), lit = new Float32Array(n);
    for (let y = 0; y < WS; y++) for (let x = 0; x < WS; x++) {
      const dx = x - WR, dy = y - WR, i = y * WS + x;
      rad[i] = Math.hypot(dx, dy);
      ang[i] = Math.atan2(dy, dx);
      lit[i] = rad[i] ? (-dx * 0.6 - dy * 0.8) / rad[i] : 0; // luz de arriba a la izquierda
    }
    const c = Px.canvas(WS, WS), g = Px.ctx(c), img = g.createImageData(WS, WS);
    const ramp = (...cs) => cs.map(rgb);
    wheel = { rad, ang, lit, c, g, img,
      rim: ramp(P.woodDD, P.woodD, P.woodM, P.wood, P.orange, P.orangeL),
      track: ramp('#1C0A18', P.woodDD, '#3F1A28', P.woodD),
      red: ramp(P.coralDD, P.coralD, P.coral), black: ramp(P.coalDD, P.coalD, P.coalM), zero: ramp(P.greenDD, P.greenD, P.green),
      gold: ramp(P.yellowDD, P.yellowD, P.yellow, P.yellowL), cone: ramp(P.woodDD, P.woodD, P.woodM, P.wood), plate: ramp(P.navyDD, P.navyD) };
    return wheel;
  }
  const mod = (a, m) => ((a % m) + m) % m;
  // rot: giro de la rueda · ball: { a, r } ángulo y radio de la bola · mark: casilla ganadora que parpadea
  A.wheel = function (g, cx, cy, rot, ball, mark, t) {
    const w = wheel || wheelInit(), D = SN.Data.casino.ruleta, N = D.wheel.length, step = TAU / N;
    const px = w.img.data, set = (i, c) => { px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
    for (let k = 0, i = 0; k < w.rad.length; k++, i += 4) {
      const r = w.rad[k];
      if (r > WR + 0.3) { px[i + 3] = 0; continue; }
      const l = w.lit[k], dith = ((k % WS) + Math.floor(k / WS)) % 2 ? 0.16 : -0.16;
      if (r > 57.5) { set(i, w.rim[U.clamp(Math.floor((l + dith) * 2.4 + (r > 61.5 ? 1.2 : 2.6)), 0, 5)]); continue; }
      if (r > 56.5) { set(i, w.gold[l > 0.4 ? 0 : l < -0.4 ? 3 : 1]); continue; }
      if (r > 47.5) { set(i, w.track[U.clamp(Math.floor((-l + dith) * 1.7 + 1.6), 0, 3)]); continue; }
      const a = mod(w.ang[k] - rot, TAU);
      if (r > 32.5) {
        const f = a / step, id = Math.floor(f), fr = f - id, edge = fr * step * r;
        if (r > 46.5 || edge < 0.95) { set(i, w.gold[l > 0.2 ? 2 : 1]); continue; }
        const n = D.wheel[id], ramp = typeof n === 'string' ? w.zero : D.red.includes(n) ? w.red : w.black;
        const hot = mark === n && Math.floor(t * 8) % 2;
        set(i, hot ? w.gold[3] : ramp[r < 37 ? 0 : r > 43 && l > 0 ? 2 : 1]);
        continue;
      }
      if (r > 31.5) { set(i, w.gold[l > 0 ? 3 : 1]); continue; }
      if (r > 13.5) {
        // El cono, con ocho radios de latón que giran con la rueda
        const q = mod(a, TAU / 8) * r;
        if (q < 1.4 && r > 17) set(i, w.gold[l > 0 ? 2 : 1]);
        else set(i, w.cone[U.clamp(Math.floor((l + dith) * 1.6 + 1.9), 0, 3)]);
        continue;
      }
      if (r > 12.2) { set(i, w.gold[l > 0 ? 3 : 1]); continue; }
      set(i, w.plate[0]);
    }
    w.g.putImageData(w.img, 0, 0);
    // Sombra en el tapete
    g.fillStyle = 'rgba(7, 10, 23, .45)';
    for (let y = -WR; y <= WR; y++) { const h = Math.round(Math.sqrt(WR * WR - y * y)); g.fillRect(cx - h + 3, cy + y + 4, h * 2 + 1, 1); }
    g.drawImage(w.c, cx - WR, cy - WR);
    // Topes de la pista
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + 0.2, x = Math.round(cx + Math.cos(a) * 52), y = Math.round(cy + Math.sin(a) * 52); R(g, x - 1, y, 3, 1, P.yellowD); R(g, x, y - 1, 1, 3, P.yellow); }
    if (ball) {
      const x = Math.round(cx + Math.cos(ball.a) * ball.r), y = Math.round(cy + Math.sin(ball.a) * ball.r);
      R(g, x, y + 1, 4, 3, 'rgba(7,10,23,.5)');
      R(g, x - 1, y - 2, 3, 5, P.creamD); R(g, x - 2, y - 1, 5, 3, P.creamL); R(g, x - 1, y - 1, 1, 1, P.white);
    }
  };
  A.WHEEL_R = WR;

  // ---------- El Pollo Evasor ----------
  // Lleva antifaz y un maletín: está cruzando la frontera con el dinero de alguien. pose: idle | hop | caught | rich
  A.pollo = (pose, f = 0) => once('pollo:' + pose + f, () => {
    const s = new K.Sprite(26, 26);
    const white = [P.creamDD, P.creamD, P.cream, P.creamL], red = [P.coralDD, P.coralD, P.coral, P.coralL];
    const up = pose === 'hop';
    // Patas
    const leg = P.orange, legD = P.orangeD;
    if (up) { s.line(10, 20, 7, 23, leg, 1).line(14, 20, 12, 23, legD, 1).rect(5, 23, 3, 1, leg).rect(10, 23, 3, 1, legD); }
    else { s.rect(10, 20, 1, 4, legD).rect(14, 20, 1, 4, leg).rect(9, 24, 4, 1, legD).rect(13, 24, 4, 1, leg); }
    // Cola, cuerpo, cabeza
    s.part(s.mask().poly([[1, 9], [6, 10], [8, 17], [3, 16]]), white, { light: [1, -1], base: 1 });
    s.part(s.mask().ellipse(11, 15.5, 7.4, 5.8), white, { light: [1, -1] });
    s.part(s.mask().rect(13, 6, 6, 8).ellipse(16, 7, 4, 4), white, { light: [1, -1], outline: true });
    s.part(s.mask().rect(13, 1, 2, 3).rect(16, 0, 2, 4).rect(18, 2, 2, 2), red, { light: [1, -1] });
    s.rect(19, 10, 2, 3, P.coral).rect(20, 13, 1, 1, P.coralD); // papada
    s.part(s.mask().poly([[19, 7], [24, 8.6], [19, 10.4]]), [P.orangeDD, P.orangeD, P.orange, P.orangeL], { light: [1, -1] });
    // Antifaz (o los ojos en blanco si lo han pillado)
    if (pose === 'caught') s.rect(14, 5, 6, 4, P.creamL).rect(15, 6, 2, 2, P.coalD).rect(18, 6, 2, 2, P.coalD).rect(16, 11, 3, 1, P.coalL);
    else s.rect(12, 6, 8, 3, P.coalD).rect(17, 7, 2, 1, pose === 'rich' ? P.green : P.creamL).rect(12, 5, 1, 1, P.coalD);
    // Ala
    const wing = s.mask();
    if (up || pose === 'caught') wing.poly([[6, 14], [2, 6 + f], [5, 5 + f], [12, 13]]); else wing.ellipse(9, 15, 4, 2.8);
    s.part(wing, white, { light: [1, -1], base: 1, cast: 1 });
    // El maletín (o las esposas)
    if (pose === 'caught') s.rect(15, 17, 3, 3, P.creamDD).rect(16, 18, 1, 1, P.coalD).rect(18, 18, 2, 1, P.creamDD).rect(20, 17, 3, 3, P.creamDD).rect(21, 18, 1, 1, P.coalD);
    else {
      s.part(s.mask().rect(15, 16 - (up ? 2 : 0), 9, 6), [P.woodDD, P.woodD, P.woodM, P.wood], { light: [1, -1] });
      s.rect(18, 14 - (up ? 2 : 0), 3, 1, P.coalL).rect(17, 18 - (up ? 2 : 0), 1, 1, P.yellow).rect(21, 18 - (up ? 2 : 0), 1, 1, P.yellow).rect(22, 21 - (up ? 2 : 0), 2, 2, P.green);
    }
    return s.c;
  });

  // Coches vistos desde arriba (22x36), bajando. kind: poli | taxi | furgon | moto
  A.coche = (kind) => once('coche:' + kind, () => {
    const s = new K.Sprite(26, 40);
    const ramps = {
      poli: [P.navyL, P.creamD, P.creamL, P.white], taxi: [P.yellowDD, P.yellowD, P.yellow, P.yellowL],
      furgon: [P.greenDD, P.greenD, P.leaf, P.green], coupe: [P.coralDD, P.coralD, P.coral, P.coralL],
    };
    const wide = kind === 'furgon' ? 10.5 : 9;
    s.rect(2, 8, 3, 6, P.coalDD).rect(21, 8, 3, 6, P.coalDD).rect(2, 26, 3, 6, P.coalDD).rect(21, 26, 3, 6, P.coalDD);
    s.part(s.mask().poly([[13 - wide + 2, 1], [13 + wide - 2, 1], [13 + wide, 5], [13 + wide, 35], [13 + wide - 2, 38], [13 - wide + 2, 38], [13 - wide, 35], [13 - wide, 5]]), ramps[kind], { light: [-1, -1], lit: 2, sh: 2 });
    const glass = [P.navyDD, P.navyD, P.navyL, P.cyanD];
    if (kind === 'furgon') {
      s.part(s.mask().rect(5, 28, 16, 5), glass, { light: [-1, -1], outline: false });
      s.rect(5, 4, 16, 21, P.greenD).rect(6, 5, 14, 1, P.greenL);
      Px.text(s.g, '$', 10, 18, P.yellow, { outline: P.greenDD });
    } else {
      s.part(s.mask().poly([[6, 24], [20, 24], [19, 31], [7, 31]]), glass, { light: [-1, -1], outline: false });
      s.part(s.mask().poly([[7, 7], [19, 7], [20, 11], [6, 11]]), glass, { light: [-1, -1], outline: false });
      if (kind === 'poli') { s.rect(4, 13, 18, 9, P.navy).rect(4, 13, 18, 1, P.navyLL); s.rect(7, 16, 5, 3, P.coral).rect(14, 16, 5, 3, P.cyan).rect(7, 16, 5, 1, P.coralL).rect(14, 16, 5, 1, P.cyanL); }
      if (kind === 'taxi') { s.rect(9, 15, 8, 4, P.coal).rect(10, 16, 1, 1, P.yellow).rect(12, 16, 1, 1, P.yellow).rect(14, 16, 1, 1, P.yellow); }
    }
    s.rect(6, 37, 4, 1, P.yellowL).rect(16, 37, 4, 1, P.yellowL).rect(6, 1, 3, 1, P.coral).rect(17, 1, 3, 1, P.coral);
    return s.c;
  });

  // Alcantarilla con el multiplicador de su carril
  A.tapa = (state) => once('tapa:' + state, () => {
    const s = new K.Sprite(30, 18);
    const ramp = state === 'next' ? [P.yellowDD, P.yellowD, P.yellow, P.yellowL] : state === 'done' ? [P.greenDD, P.greenD, P.green, P.greenL] : [P.coalDD, P.coal, P.coalL, P.creamDD];
    s.part(s.mask().ellipse(15, 9, 14, 8), ramp, { light: [-1, -1], hi: 1, lit: 1, sh: 1 });
    s.part(s.mask().ellipse(15, 9, 12, 6.2), state === 'far' ? [P.coalDD, P.coalD, P.coal, P.coalL] : [P.navyDD, P.navyD, P.navy, P.navyL], { light: [1, 1], outline: false, lit: 1, sh: 1 });
    return s.c;
  });
  A.valla = () => once('valla', () => {
    const s = new K.Sprite(30, 14);
    s.rect(3, 8, 2, 6, P.coalL).rect(25, 8, 2, 6, P.coalL);
    s.part(s.mask().rect(1, 1, 28, 7), [P.creamDD, P.creamM, P.creamL, P.white], { light: [-1, -1], lit: 1, sh: 1 });
    for (let i = 0; i < 4; i++) for (let y = 0; y < 6; y++) R(s.g, 3 + i * 7 + (5 - y) / 2, 2 + y - (y > 5 ? 1 : 0), 4, 1, P.coral);
    return s.c;
  });
  A.palmera = () => once('palmera', () => {
    const s = new K.Sprite(44, 58);
    for (let i = 0; i < 34; i++) { const x = 20 + Math.round(Math.sin(i / 14) * 5); R(s.g, x, 56 - i, 5, 1, i % 4 === 0 ? P.woodDD : i % 4 === 1 ? P.woodL || P.wood : P.woodM); }
    const leaf = [P.leafDD, P.leafD, P.leaf, P.leafL];
    for (const [x, y, x2, y2] of [[24, 21, 4, 24], [24, 20, 8, 9], [25, 19, 30, 4], [26, 20, 42, 12], [26, 22, 42, 27]]) {
      s.part(s.mask().taper(x, y, 3.2, (x + x2) / 2, Math.min(y, y2) - 1, 3.4).taper((x + x2) / 2, Math.min(y, y2) - 1, 3.4, x2, y2, 0.8), leaf, { light: [1, -1], cast: 1 });
    }
    s.rect(22, 23, 3, 3, P.woodDD).rect(26, 24, 3, 3, P.woodDD).rect(22, 23, 1, 1, P.wood).rect(26, 24, 1, 1, P.wood);
    return s.c;
  });

  // ---------- El Jet de Bravo (62x26) ----------
  A.jet = () => once('jet', () => {
    const s = new K.Sprite(64, 30);
    const white = [P.creamDD, P.creamD, P.cream, P.creamL], vio = [P.violetDD, P.violetD, P.violet, P.violetL];
    s.part(s.mask().poly([[3, 1], [10, 1], [18, 12], [6, 13]]), vio, { light: [1, -1] });                       // cola
    s.part(s.mask().poly([[26, 15], [36, 15], [22, 1], [18, 2]]), white, { light: [1, -1], base: 1 });          // ala de detrás
    s.part(s.mask().poly([[3, 11], [40, 8], [54, 10], [62, 16], [54, 20], [14, 21], [5, 16]]), white, { light: [1, -1], lit: 2 });
    s.rect(6, 16, 50, 2, P.violet).rect(6, 18, 44, 1, P.yellow);
    s.part(s.mask().poly([[46, 9], [54, 10], [58, 13], [47, 13]]), [P.navyDD, P.navyD, P.cyanD, P.cyan], { light: [1, -1], outline: false }); // cabina
    s.rect(50, 10, 3, 2, P.skin).rect(50, 9, 3, 1, P.hair).rect(51, 11, 2, 1, P.coalD);                          // Bravo, con gafas de sol
    for (let i = 0; i < 6; i++) s.rect(18 + i * 4, 12, 2, 2, P.navyL);
    s.part(s.mask().poly([[22, 19], [38, 18], [22, 29], [15, 29]]), white, { light: [1, -1], base: 1, cast: 1 }); // ala de delante
    s.part(s.mask().ellipse(11, 12, 6, 2.8), [P.coalDD, P.coal, P.creamDD, P.creamD], { light: [1, -1], cast: 1 }); // motor
    return s.c;
  });
  // Bravo en paracaídas, cuando se acaba el alquiler (22x30)
  A.paracaidas = () => once('paracaidas', () => {
    const s = new K.Sprite(26, 34);
    s.part(s.mask().ellipse(13, 9, 12, 8).clear(s.mask().rect(0, 10, 26, 8)), [P.magentaDD, P.magentaD, P.magenta, P.magentaL], { light: [1, -1] });
    s.rect(9, 2, 1, 8, P.yellow).rect(16, 2, 1, 8, P.yellow);
    s.line(2, 10, 11, 22, P.creamD).line(23, 10, 14, 22, P.creamD);
    s.rect(11, 20, 4, 4, P.skin).rect(10, 18, 6, 2, P.hairM).rect(11, 21, 4, 1, P.coalD);
    s.rect(10, 24, 6, 6, P.violet).rect(11, 30, 1, 3, P.coal).rect(14, 30, 1, 3, P.coal).rect(8, 22, 2, 3, P.skin).rect(16, 22, 2, 3, P.skin);
    return s.c;
  });
  A.nube = (i) => once('nube' + i, () => {
    const s = new K.Sprite(54, 20);
    const m = s.mask();
    [[12, 13, 10, 5], [24, 9, 11, 7], [37, 12, 12, 6]].forEach(([x, y, rx, ry], k) => m.ellipse(x + (i === 1 ? k * 2 : 0), y, rx - (i === 2 ? 2 : 0), ry));
    m.clear(s.mask().rect(0, 16, 54, 4));
    s.part(m, i === 2 ? [P.violetD, '#54308F', P.violet, P.violetL] : [P.violet, '#8A5FE0', P.violetL, P.creamM], { light: [1, -1], outline: false });
    return s.c;
  });

  // ---------- Billetes de lotería ----------
  // El cartel del Flaco: un señor larguísimo con sombrero (28x60)
  A.flaco = () => once('flaco', () => {
    const s = new K.Sprite(30, 62);
    const suit = [P.cyanDD, P.cyanD, P.cyan, P.cyanL];
    s.rect(11, 44, 3, 15, P.coal).rect(16, 44, 3, 15, P.coal).rect(9, 58, 5, 3, P.coalDD).rect(16, 58, 6, 3, P.coalDD);
    s.part(s.mask().poly([[10, 22], [20, 22], [21, 46], [9, 46]]), suit, { light: [-1, -1], base: 1 });
    s.rect(14, 23, 2, 14, P.creamL).rect(14, 25, 2, 9, P.coral);
    s.part(s.mask().capsule(10, 25, 4, 36, 1.7).capsule(20, 25, 26, 17, 1.7), suit, { light: [-1, -1], base: 1 });
    s.part(s.mask().ellipse(15, 14, 4, 7), [P.skinDD, P.skinD, P.skinM, P.skin], { light: [-1, -1] });
    s.part(s.mask().rect(7, 7, 16, 2).rect(10, 1, 10, 6), suit, { light: [-1, -1] }).rect(10, 6, 10, 1, P.yellow);
    s.rect(12, 12, 2, 1, P.coalD).rect(16, 12, 2, 1, P.coalD).rect(12, 17, 6, 1, P.coalD).rect(12, 16, 1, 1, P.coalD).rect(17, 16, 1, 1, P.coalD).rect(14, 13, 2, 3, P.skinL);
    // El billete que te enseña
    s.rect(22, 9, 8, 8, P.yellow).rect(23, 10, 6, 1, P.yellowDD).rect(23, 12, 6, 3, P.yellowDD).rect(24, 13, 4, 1, P.yellowL);
    return s.c;
  });
  // Capa de rascar: plata con un dibujo de billetes
  A.plata = (w, h) => {
    const c = Px.canvas(w, h), g = Px.ctx(c);
    R(g, 0, 0, w, h, P.creamD);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (x + y) % 9;
      if (k < 2) R(g, x, y, 1, 1, P.creamM); else if (k === 5 && (x * 7 + y * 3) % 5 === 0) R(g, x, y, 1, 1, P.creamDD);
    }
    for (let y = 9; y < h; y += 16) for (let x = 6 + (y % 32 ? 10 : 0); x < w - 4; x += 24) Px.text(g, '$', x, y, P.creamDD);
    return c;
  };

  // ---------- Ficha de casino (para la mesa y los botones) ----------
  const CHIP = [[P.cyanDD, P.cyanD, P.cyan], [P.greenDD, P.greenD, P.green], [P.coralDD, P.coralD, P.coral], [P.yellowDD, P.yellowD, P.yellow]];
  A.ficha = (i, r = 6) => once(`ficha:${i}:${r}`, () => {
    const d = r * 2 + 1, c = Px.canvas(d, d), g = Px.ctx(c), [a, b, m] = CHIP[i % 4];
    Px.ellipse(g, r, r, r, r, a);
    Px.ellipse(g, r, r, r - 1, r - 1, m);
    for (let k = 0; k < 6; k++) { const an = k * TAU / 6; R(g, Math.round(r + Math.cos(an) * (r - 1)), Math.round(r + Math.sin(an) * (r - 1)), r > 4 ? 2 : 1, r > 4 ? 2 : 1, P.creamL); }
    Px.ellipse(g, r, r, Math.max(1, r - 3), Math.max(1, r - 3), b);
    return c;
  });

  // ---------- Iconos (los pide SN.Sprites como los demás) ----------
  const icon = (w, h, fn) => () => { const c = Px.canvas(w, h); fn(Px.ctx(c), c); return c; };
  const I = SN.Sprites.DEFS;
  // BETPLEY: una ficha con su B
  I.icoCasino = icon(16, 16, (g) => {
    g.drawImage(A.ficha(2, 7), 0, 0);
    Px.ellipse(g, 7, 7, 5, 5, P.navyDD);
    Px.ellipse(g, 7, 7, 4, 4, P.greenDD);
    Px.text(g, 'B', 5, 11, P.greenL);
  });
  // La Lavandería: una lavadora con un billete dando vueltas
  I.icoLaundry = icon(16, 16, (g) => {
    Px.box(g, 1, 0, 14, 16, P.creamM, P.coalD);
    R(g, 2, 1, 12, 1, P.white); R(g, 2, 14, 12, 1, P.creamD); R(g, 2, 4, 12, 1, P.creamD);
    R(g, 3, 2, 3, 1, P.cyanD); R(g, 10, 2, 1, 1, P.coral); R(g, 12, 2, 1, 1, P.green);
    Px.ellipse(g, 8, 9, 4, 4, P.coalL); Px.ellipse(g, 8, 9, 3, 3, P.cyanD);
    R(g, 6, 9, 4, 2, P.green); R(g, 7, 10, 2, 1, P.greenL); R(g, 6, 7, 2, 1, P.cyanL); R(g, 10, 12, 1, 1, P.cyanL);
  });
  I.czRuleta = icon(16, 16, (g) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5, r = Math.hypot(dx, dy), k = Math.floor(mod(Math.atan2(dy, dx), TAU) / (TAU / 10));
      if (r > 8) continue;
      R(g, x, y, 1, 1, r > 7 ? P.yellowD : r > 3.6 ? (k === 7 ? P.green : k % 2 ? P.coral : P.coalD) : r > 2.6 ? P.yellow : P.woodM);
    }
    R(g, 10, 2, 2, 2, P.white);
  });
  I.czSlot = icon(16, 16, (g) => {
    Px.box(g, 0, 1, 13, 14, P.coral, P.coalD); R(g, 1, 2, 11, 1, P.coralL); R(g, 1, 13, 11, 1, P.coralD);
    R(g, 1, 4, 11, 7, P.coalD); for (let i = 0; i < 3; i++) R(g, 2 + i * 3 + (i ? i - 0 : 0), 5, 3, 5, P.creamL);
    for (let i = 0; i < 3; i++) { const x = 2 + i * 4; R(g, x, 6, 3, 1, P.coralD); R(g, x + 1, 7, 1, 2, P.coralD); }
    R(g, 13, 6, 2, 1, P.creamD); R(g, 14, 2, 1, 5, P.creamD); R(g, 13, 0, 3, 3, P.yellow);
  });
  I.czLoto = icon(16, 16, (g) => {
    Px.box(g, 0, 3, 16, 10, P.yellow, P.yellowDD); R(g, 1, 4, 14, 1, P.yellowL);
    for (let y = 4; y < 12; y += 2) R(g, 4, y, 1, 1, P.yellowDD);
    for (let i = 0; i < 3; i++) { R(g, 6 + i * 3, 6, 2, 4, P.creamL); R(g, 6 + i * 3 + (i % 2), 7, 1, 2, P.coralD); }
    g.clearRect(0, 7, 1, 2); g.clearRect(15, 7, 1, 2);
  });
  I.czPollo = icon(16, 16, (g) => g.drawImage(A.pollo('idle'), 10, 0, 16, 15, 0, 1, 16, 15));
  I.czJet = icon(16, 16, (g) => {
    const s = new K.Sprite(16, 16), w = [P.creamDD, P.creamD, P.cream, P.creamL], v = [P.violetDD, P.violetD, P.violet, P.violetL];
    s.part(s.mask().poly([[1, 3], [4, 3], [7, 9], [2, 9]]), v, { light: [1, -1] });
    s.part(s.mask().poly([[1, 8], [11, 6], [15, 9], [12, 11], [3, 11]]), w, { light: [1, -1] });
    s.part(s.mask().poly([[6, 10], [10, 10], [5, 15], [3, 15]]), w, { light: [1, -1], base: 1 });
    s.rect(11, 7, 2, 1, P.cyanD); s.rect(3, 10, 9, 1, P.violet);
    g.drawImage(s.c, 0, 0);
  });
})(window.SN);
