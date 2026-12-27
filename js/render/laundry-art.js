// El arte de La Lavandería (js/ui/laundry.js), dibujado por código: la lavadora con los billetes dando vueltas, las
// empresas (un edificio por sector y nivel), los cuadros de la subasta y las caras de los apaños.
(function (SN) {
  'use strict';
  const P = SN.PAL, Px = SN.Px, K = SN.PK, U = SN.Util;
  const R = Px.rect;
  const TAU = Math.PI * 2;
  const A = SN.LaundryArt = {};
  const memo = {};
  const once = (k, fn) => memo[k] || (memo[k] = fn());

  // Un billete de 9x5 (sucio: verde apagado con manchas; limpio: verde vivo)
  const bill = (dirty) => once('bill' + dirty, () => {
    const c = Px.canvas(10, 6), g = Px.ctx(c);
    Px.box(g, 0, 0, 10, 6, dirty ? P.greenDD : P.green, dirty ? '#0B3A2E' : P.greenDD);
    R(g, 4, 1, 2, 4, dirty ? P.greenD : P.greenL); R(g, 1, 1, 1, 1, dirty ? P.greenD : P.greenL); R(g, 8, 4, 1, 1, dirty ? P.greenD : P.greenL);
    if (dirty) { R(g, 2, 3, 2, 1, P.yellowDD); R(g, 7, 1, 1, 2, P.yellowDD); }
    return c;
  });

  // ---------- La lavadora ----------
  const WW = 104, WH = 100;
  const body = () => once('washer', () => {
    const s = new K.Sprite(WW, WH), g = s.g;
    // Pared de azulejos y suelo
    R(g, 0, 0, WW, WH, '#1B3A5C');
    for (let y = 0; y < 78; y += 10) for (let x = -5; x < WW; x += 14) { const o = (y / 10) % 2 ? 7 : 0; R(g, x + o, y, 13, 9, '#234A70'); R(g, x + o, y, 13, 1, '#2F5D86'); }
    R(g, 0, 78, WW, 22, '#3A2A57'); for (let x = 0; x < WW; x += 13) R(g, x, 78, 6, 22, '#443266'); R(g, 0, 78, WW, 1, '#5B4585');
    // El mueble
    s.part(s.mask().rect(14, 6, 62, 82), [P.creamDD, P.creamD, P.cream, P.creamL], { light: [-1, -1], lit: 2, sh: 3, cast: 2 });
    s.rect(17, 88, 7, 3, P.coal).rect(66, 88, 7, 3, P.coal);
    s.rect(15, 20, 60, 1, P.creamD).rect(15, 21, 60, 1, P.creamL);
    s.part(s.mask().rect(18, 9, 21, 8), [P.creamDD, P.creamM, P.creamL, P.white], { light: [-1, -1], lit: 1, sh: 1 });
    s.rect(26, 15, 6, 1, P.creamDD);
    s.part(s.mask().ellipse(68, 13, 4, 4), [P.coalL, P.creamDD, P.creamM, P.creamL], { light: [-1, -1], lit: 1, sh: 1 }).rect(67, 10, 2, 3, P.coral);
    s.part(s.mask().ellipse(45, 53, 27, 27), [P.creamDD, P.creamD, P.creamM, P.creamL], { light: [-1, -1], lit: 2, sh: 2 });
    s.part(s.mask().ellipse(45, 53, 22, 22), [P.navyDD, P.coalL, P.coalL, P.creamDD], { light: [1, 1], lit: 1, sh: 1, outline: false });
    return s.c;
  });
  // o: { n billetes, spin (0-1), power, sealed, slow, level texto }
  A.washer = function (g, t, o) {
    const shake = o.spin > 0.5 ? Math.round(Math.sin(t * 38)) : 0;
    g.drawImage(body(), 0, 0);
    if (shake) g.drawImage(body(), 12, 4, 66, 88, 12 + shake, 4, 66, 88);
    const cx = 45 + shake, cy = 53;
    // El tambor, con agujeros que giran
    Px.ellipse(g, cx, cy, 20, 20, P.navyD);
    const rot = o.rot;
    for (let k = 0; k < 12; k++) for (const r of [8, 14, 18]) { const a = rot + k * TAU / 12 + r; R(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1, 1, P.navyLL); }
    // Agua con espuma y los billetes, que caen y vuelven a subir
    const inside = (x, y) => Math.hypot(x - cx, y - cy) < 20;
    const level = o.n ? cy + 4 : cy + 13;
    for (let y = level; y <= cy + 20; y++) for (let x = cx - 20; x <= cx + 20; x++) {
      if (!inside(x, y)) continue;
      const w = Math.sin(x / 4 + t * 5) * (o.spin ? 2 : 0.7);
      if (y < level + 2 + w) continue;
      R(g, x, y, 1, 1, y < level + 4 + w ? P.cyan : (x + y) % 2 ? P.cyanD : P.cyanDD);
    }
    g.save(); g.beginPath(); g.arc(cx, cy, 19.5, 0, TAU); g.clip();
    for (let i = 0; i < Math.min(9, o.n); i++) {
      const a = rot * (o.spin ? 1 : 0.25) + i * 2.4, r = 6 + (i * 5) % 10;
      const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + 3 + Math.sin(a) * r * 0.9);
      g.drawImage(bill(o.spin ? i % 2 === 0 : true), x - 5, y - 3);
    }
    for (let i = 0; i < 9; i++) { const x = cx - 15 + (i * 11) % 31, y = level - 1 + Math.round(Math.sin(t * 2 + i) * 1.5); if (o.n) Px.ellipse(g, x, y, 1 + (i % 2), 1 + (i % 2), i % 3 ? P.creamL : P.cyanL); }
    g.restore();
    // Brillo del cristal
    for (let i = 0; i < 9; i++) { R(g, cx - 15 + i, cy - 8 - i, 2, 1, 'rgba(255,255,255,.55)'); if (i < 5) R(g, cx - 14 + i, cy - 3 - i, 1, 1, 'rgba(255,255,255,.4)'); }
    // Pantallita: encendida, a media máquina o precintada
    const on = o.n && !o.sealed;
    R(g, 42 + shake, 10, 19, 6, P.navyDD);
    for (let i = 0; i < 5; i++) R(g, 44 + i * 3 + shake, 12, 2, 2, o.sealed ? P.coralD : on ? (Math.floor(t * 6) % 5 >= i ? (o.slow ? P.orange : P.green) : P.greenDD) : P.coalL);
    // Pompas que suben
    if (o.n) for (let i = 0; i < 6; i++) { const k = (t * (0.25 + i * 0.03) + i * 0.37) % 1, x = 24 + (i * 23) % 60 + Math.sin(t * 2 + i) * 3, y = 40 - k * 46; if (y > -4) { Px.circleOutline(g, Math.round(x), Math.round(y), 2 + (i % 2), P.cyanL); R(g, Math.round(x) - 1, Math.round(y) - 1, 1, 1, P.white); } }
    // El cesto: a la derecha, con lo que espera su turno
    const bx = 79, by = 66;
    const heap = Math.min(7, Math.ceil(o.heap * 7));
    for (let i = 0; i < heap; i++) g.drawImage(bill(true), bx + 1 + (i * 5) % 11, by - 1 - Math.floor(i / 2) * 3 + (i % 2));
    g.drawImage(basket(), bx - 2, by);
    if (o.sealed) {
      for (const [x0, y0, x1, y1] of [[6, 30, 84, 78], [6, 74, 84, 34]]) for (let i = 0; i <= 78; i++) { const x = x0 + i, y = Math.round(U.lerp(y0, y1, i / 78)); R(g, x, y, 1, 7, Math.floor((x + y) / 5) % 2 ? P.yellow : P.coalD); }
    }
  };
  A.WASHER = { w: WW, h: WH };
  const basket = () => once('basket', () => {
    const s = new K.Sprite(26, 24);
    s.part(s.mask().poly([[1, 3], [25, 3], [22, 23], [4, 23]]), [P.woodDD, P.woodM, P.wood, P.orangeL], { light: [-1, -1], lit: 2, sh: 2 });
    for (let y = 7; y < 22; y += 4) for (let x = 4 + (y % 8 ? 0 : 3); x < 22; x += 6) R(s.g, x, y, 3, 2, P.woodDD);
    s.part(s.mask().rect(0, 1, 26, 4), [P.woodD, P.wood, P.orangeL, P.yellowL], { light: [-1, -1], lit: 1, sh: 1 });
    return s.c;
  });

  // ---------- Las empresas (48x46): crecen de local de barrio a rascacielos ----------
  const SECT = {
    salud: { r: [P.coralDD, P.coralD, P.coral, P.coralL], glow: P.coralL, icon: 'salud' },
    tecno: { r: [P.cyanDD, P.cyanD, P.cyan, P.cyanL], glow: P.cyanL, icon: 'tecno' },
    negocios: { r: [P.yellowDD, P.yellowD, P.yellow, P.yellowL], glow: P.yellowL, icon: 'negocios' },
    mineria: { r: [P.orangeDD, P.orangeD, P.orange, P.orangeL], glow: P.orangeL, icon: 'mineria' },
  };
  const BW = 48, BH = 46;
  A.building = (id, lv) => once(`b:${id}:${lv}`, () => {
    const s = new K.Sprite(BW, BH), g = s.g, q = SECT[id];
    const wall = [P.creamDD, '#9A8FC0', P.creamD, P.creamM], dark = [P.navyDD, P.navyM, P.navyL, P.navyLL];
    // Cielo de noche y acera
    for (let y = 0; y < BH; y++) R(g, 0, y, BW, 1, y < 14 ? '#150D2E' : y < 28 ? '#24144A' : '#3A1E6A');
    for (let i = 0; i < 9; i++) R(g, (i * 17 + lv * 5) % BW, (i * 7) % 20, 1, 1, i % 3 ? P.creamDD : P.creamL);
    R(g, 0, 41, BW, 5, P.coalL); R(g, 0, 41, BW, 1, P.creamDD);
    const icon = SN.Sprites.get(SN.Data.marketById(q.icon).icon);
    const win = (x, y, w, h, on) => { R(g, x, y, w, h, on ? P.yellow : P.navyD); if (on) R(g, x, y, w, 1, P.yellowL); };
    if (lv === 1) {
      // Local de barrio: toldo a rayas y un cartel
      s.part(s.mask().rect(8, 16, 32, 25), wall, { light: [-1, -1], lit: 2, sh: 2 });
      R(g, 11, 28, 14, 10, P.navyD); R(g, 12, 29, 12, 8, P.cyanD); R(g, 12, 29, 12, 2, P.cyan);
      R(g, 28, 27, 9, 14, P.woodD); R(g, 29, 28, 7, 7, P.cyanD); R(g, 35, 35, 1, 2, P.yellow);
      for (let i = 0; i < 9; i++) { const c = i % 2 ? P.creamL : q.r[2]; R(g, 6 + i * 4, 21, 4, 4, c); R(g, 6 + i * 4 + 1, 25, 2, 1, c); }
      R(g, 6, 20, 36, 1, q.r[1]);
      Px.box(g, 16, 4, 16, 15, P.navyDD, q.r[2]); g.drawImage(icon, 18, 5);
    } else if (lv === 2) {
      // Dos plantas con rótulo luminoso
      s.part(s.mask().rect(6, 9, 36, 32), [P.violetDD, P.violetD, '#54308F', P.violet], { light: [-1, -1], lit: 2, sh: 2 });
      for (let i = 0; i < 4; i++) win(9 + i * 8, 13, 5, 6, i !== 2);
      R(g, 8, 23, 32, 3, q.r[1]); R(g, 8, 23, 32, 1, q.r[3]);
      R(g, 9, 28, 12, 13, P.navyD); R(g, 10, 29, 10, 9, P.cyanD); R(g, 10, 29, 10, 2, P.cyanL);
      R(g, 27, 28, 12, 13, P.navyD); R(g, 28, 29, 5, 12, P.yellowD); R(g, 34, 29, 4, 12, P.yellow);
      Px.box(g, 31, 1, 16, 15, P.navyDD, q.r[2]); g.drawImage(icon, 33, 2);
    } else if (lv === 3) {
      // Grande: cada sector, lo suyo (hospital, fábrica, centro comercial, refinería)
      if (id === 'mineria' || id === 'tecno') {
        for (const [x, h] of [[7, 22], [15, 27]]) { s.part(s.mask().rect(x, 41 - h - 8, 6, h), q.r, { light: [-1, -1], lit: 1, sh: 1 }); R(g, x, 41 - h - 5, 6, 2, P.creamL); }
        for (const [x, y, r] of [[11, 3, 3], [16, 1, 3], [20, 4, 2]]) Px.ellipse(g, x, y, r, r - 1, P.creamDD);
        s.part(s.mask().poly([[2, 26], [12, 19], [12, 26], [22, 19], [22, 26], [32, 19], [32, 26], [46, 26], [46, 41], [2, 41]]), wall, { light: [-1, -1], lit: 2, sh: 2 });
        for (let i = 0; i < 5; i++) win(5 + i * 8, 30, 5, 4, i !== 3);
        Px.box(g, 32, 9, 16, 15, P.navyDD, q.r[2]); g.drawImage(icon, 34, 10);
      } else {
        s.part(s.mask().rect(2, 17, 44, 24), wall, { light: [-1, -1], lit: 2, sh: 2 });
        s.part(s.mask().rect(14, 8, 20, 33), id === 'salud' ? [P.creamDD, P.creamD, P.creamL, P.white] : dark, { light: [-1, -1], lit: 2, sh: 2 });
        for (let y = 21; y < 34; y += 6) for (const x of [4, 9, 36, 41]) win(x, y, 3, 4, (x + y) % 5 !== 0);
        Px.box(g, 16, 9, 16, 15, P.navyDD, q.r[2]); g.drawImage(icon, 18, 10);
        R(g, 18, 30, 12, 11, P.navyD); R(g, 19, 31, 5, 10, P.cyanD); R(g, 25, 31, 4, 10, P.cyan); R(g, 16, 27, 16, 2, q.r[2]);
      }
    } else {
      // Corporación: un rascacielos que se sale del cuadro
      s.part(s.mask().rect(3, 24, 13, 17).rect(33, 20, 12, 21), dark, { light: [-1, -1], lit: 1, sh: 1 });
      for (let y = 27; y < 40; y += 4) for (const x of [5, 9, 13, 35, 39, 42]) win(x, y, 2, 2, (x * y) % 3 !== 0);
      s.part(s.mask().poly([[14, 4], [31, 0], [34, 4], [34, 41], [14, 41]]), q.r, { light: [-1, -1], base: 1, lit: 2, sh: 3 });
      for (let y = 19; y < 38; y += 4) for (let x = 17; x < 32; x += 4) win(x, y, 3, 2, (x * 3 + y) % 7 !== 0);
      Px.box(g, 16, 2, 16, 15, P.navyDD, q.r[3]); g.drawImage(icon, 18, 3);
      R(g, 20, 37, 8, 4, P.yellowL); R(g, 24, 37, 1, 4, q.r[0]);
    }
    return s.c;
  });
  // La parcela vacía, con su cartel de SE VENDE
  A.lot = () => once('lot', () => {
    const s = new K.Sprite(BW, BH), g = s.g;
    for (let y = 0; y < BH; y++) R(g, 0, y, BW, 1, y < 14 ? '#150D2E' : y < 28 ? '#24144A' : '#3A1E6A');
    R(g, 0, 36, BW, 10, '#4A3A2E'); for (let i = 0; i < 30; i++) R(g, (i * 13) % BW, 37 + (i * 5) % 8, 2, 1, i % 2 ? '#5E4A38' : '#3A2C22');
    for (let i = 0; i < 6; i++) { R(g, 3 + i * 8, 28, 2, 10, P.woodD); } R(g, 1, 30, 46, 2, P.wood); R(g, 1, 34, 46, 2, P.woodM);
    R(g, 23, 12, 2, 24, P.woodD);
    Px.box(g, 12, 7, 24, 14, P.creamL, P.coral); Px.text(g, '$', 21, 18, P.coralD);
    return s.c;
  });

  // ---------- Los cuadros (40x30): los nombres están en D.laundry.arte.names, en el mismo orden ----------
  const ART = [
    // Plátano con cinta
    (g) => { R(g, 0, 0, 40, 30, P.creamL); for (let i = 0; i < 16; i++) { const y = 20 - Math.round(Math.sin(i / 15 * 2.6) * 9); R(g, 11 + i, y, 3, 4, P.yellow); R(g, 11 + i, y + 3, 3, 1, P.yellowD); } R(g, 10, 19, 2, 3, P.woodDD); for (let i = 0; i < 9; i++) R(g, 14 + i, 9 + i, 6, 2, P.creamD); },
    // Mono aburrido
    (g) => { R(g, 0, 0, 40, 30, P.cyanD); Px.ellipse(g, 20, 20, 13, 13, P.woodD); Px.ellipse(g, 20, 13, 9, 9, P.wood); Px.ellipse(g, 20, 17, 7, 5, P.skin); Px.ellipse(g, 10, 13, 2, 3, P.skin); Px.ellipse(g, 30, 13, 2, 3, P.skin); R(g, 15, 10, 4, 3, P.creamL); R(g, 22, 10, 4, 3, P.creamL); R(g, 15, 10, 4, 1, P.woodD); R(g, 22, 10, 4, 1, P.woodD); R(g, 17, 11, 2, 2, P.coalD); R(g, 24, 11, 2, 2, P.coalD); R(g, 16, 19, 8, 1, P.coalD); R(g, 13, 2, 14, 3, P.coral); },
    // Mancha nº 7
    (g) => { R(g, 0, 0, 40, 30, P.creamM); Px.ellipse(g, 18, 14, 9, 7, P.coalD); Px.ellipse(g, 26, 18, 5, 4, P.coalD); for (let i = 0; i < 9; i++) R(g, (i * 13 + 5) % 38, (i * 7 + 3) % 28, 1 + (i % 2), 1 + (i % 2), P.coalD); R(g, 17, 20, 1, 8, P.coalD); R(g, 24, 21, 1, 5, P.coalD); },
    // Deuda sobre lienzo
    (g) => { R(g, 0, 0, 40, 30, P.coralDD); for (let i = 0; i < 6; i++) R(g, 3 + i * 6, 4, 4, 22, i % 2 ? P.coralD : P.coral); for (let i = 0; i < 30; i++) R(g, 5 + i, 6 + Math.round(i * 0.55) + (i % 5 > 2 ? 2 : 0), 2, 2, P.creamL); },
    // Autorretrato de nadie
    (g) => { R(g, 0, 0, 40, 30, P.violetD); R(g, 0, 20, 40, 10, P.violetDD); Px.ellipse(g, 20, 27, 13, 7, P.coal); Px.ellipse(g, 20, 13, 8, 9, P.coalD); Px.ellipse(g, 20, 14, 5, 6, P.coalDD); Px.circleOutline(g, 20, 13, 9, P.violetL); },
    // Velas rojas, noche
    (g) => { R(g, 0, 0, 40, 30, P.navyD); [[4, 6, 7], [10, 9, 6], [16, 8, 9], [22, 14, 7], [28, 16, 8], [34, 20, 6]].forEach(([x, y, h]) => { R(g, x + 1, y - 3, 1, h + 6, P.coralD); R(g, x, y, 4, h, P.coral); R(g, x, y, 1, h, P.coralL); }); Px.ellipse(g, 33, 6, 3, 3, P.yellowL); },
    // Perro con fuego
    (g) => { R(g, 0, 0, 40, 30, P.orangeD); for (let i = 0; i < 10; i++) { const h = 9 + (i * 5) % 9; R(g, i * 4, 30 - h, 4, h, P.orange); R(g, i * 4 + 1, 30 - h + 4, 2, h - 4, P.yellow); } Px.ellipse(g, 20, 19, 6, 6, P.wood); Px.ellipse(g, 20, 11, 5, 5, P.wood); R(g, 14, 8, 3, 7, P.woodD); R(g, 24, 8, 3, 7, P.woodD); R(g, 18, 10, 1, 2, P.coalD); R(g, 22, 10, 1, 2, P.coalD); R(g, 19, 13, 3, 2, P.coalD); R(g, 16, 5, 8, 2, P.coal); },
    // Cuadrado caro
    (g) => { R(g, 0, 0, 40, 30, P.creamL); R(g, 12, 7, 16, 16, P.cyanD); R(g, 12, 7, 16, 1, P.cyan); },
  ];
  A.cuadro = (k) => once('art' + k, () => {
    const c = Px.canvas(46, 36), g = Px.ctx(c), q = Px.canvas(40, 30);
    R(g, 0, 0, 46, 36, P.yellowDD); R(g, 0, 0, 46, 1, P.yellowL); R(g, 0, 0, 1, 36, P.yellowL); R(g, 1, 1, 44, 34, P.yellowD); R(g, 2, 2, 42, 32, P.woodDD);
    ART[((k % ART.length) + ART.length) % ART.length](Px.ctx(q));
    g.drawImage(q, 3, 3);
    return c;
  });

  // Una copia para meterla en la página (la original se queda en la memoria)
  A.node = (k) => { const s = A.cuadro(k), c = Px.canvas(s.width, s.height); Px.ctx(c).drawImage(s, 0, 0); return c; };

  // ---------- Las caras de los apaños (36x36) ----------
  const face = (key, bg, fn) => once(key, () => { const s = new K.Sprite(36, 36); R(s.g, 0, 0, 36, 36, bg); fn(s, s.g); return s.c; });
  const SKIN = [P.skinDD, P.skinD, P.skinM, P.skin];
  // El contable creativo: visera verde, gafas gordas y sudor
  A.contable = () => face('contable', P.greenDD, (s) => {
    s.part(s.mask().poly([[4, 36], [8, 27], [28, 27], [32, 36]]), [P.coalDD, P.coal, P.coalL, P.creamDD], { light: [-1, -1] }).rect(16, 28, 4, 8, P.creamL).rect(17, 29, 2, 7, P.coral);
    s.part(s.mask().ellipse(18, 18, 9, 11), SKIN, { light: [-1, -1], lit: 3 });
    s.part(s.mask().rect(7, 10, 22, 4).ellipse(18, 9, 9, 3), [P.greenDD, P.greenD, P.green, P.greenL], { light: [-1, -1], lit: 1 });
    s.rect(9, 5, 4, 4, P.hairM).rect(23, 5, 4, 4, P.hairM);
    s.rect(10, 16, 7, 6, P.coalD).rect(19, 16, 7, 6, P.coalD).rect(17, 18, 2, 1, P.coalD).rect(11, 17, 5, 4, P.creamL).rect(20, 17, 5, 4, P.creamL).rect(14, 18, 2, 2, P.coalD).rect(20, 18, 2, 2, P.coalD);
    s.rect(17, 21, 2, 3, P.skinD).rect(14, 26, 8, 1, P.skinDD).rect(20, 25, 2, 1, P.skinDD).rect(27, 14, 1, 3, P.cyanL).rect(9, 24, 1, 2, P.cyanL);
  });
  // La campaña de Trompa (el de las noticias): tupé, moreno de bote y corbata larguísima
  A.trompa = () => face('trompa', P.navyL, (s) => {
    for (let i = 0; i < 6; i++) s.rect(i * 7, 0, 3, 36, P.coralD);
    s.part(s.mask().poly([[2, 36], [7, 27], [29, 27], [34, 36]]), [P.navyDD, P.navyD, P.navy, P.navyL], { light: [-1, -1] }).rect(15, 28, 6, 8, P.creamL).rect(17, 28, 3, 8, P.coral);
    s.part(s.mask().ellipse(18, 19, 9, 10), [P.orangeDD, P.orangeD, P.orange, P.orangeL], { light: [-1, -1], lit: 3 });
    s.part(s.mask().poly([[6, 14], [7, 6], [18, 3], [31, 6], [32, 12], [26, 10], [12, 11]]), [P.yellowDD, P.yellowD, P.yellow, P.yellowL], { light: [-1, -1], lit: 2 });
    s.rect(11, 16, 5, 3, P.creamL).rect(20, 16, 5, 3, P.creamL).rect(13, 17, 2, 1, P.coalD).rect(22, 17, 2, 1, P.coalD).rect(11, 14, 5, 1, P.yellowDD).rect(20, 14, 5, 1, P.yellowDD);
    s.rect(17, 19, 2, 3, P.orangeD).rect(15, 24, 6, 3, P.coralDD).rect(16, 25, 4, 1, P.coalD);
  });
  // El cerdito de Timmy: cada vez más lleno (k: 0-1)
  A.cerdito = (k = 0) => {
    const lv = Math.round(U.clamp(k, 0, 1) * 5);
    return once('cerdito' + lv, () => {
      const s = new K.Sprite(36, 36), pink = [P.magentaDD || P.coralDD, P.magentaD, P.magentaL, '#FFC4E6'];
      R(s.g, 0, 0, 36, 36, P.navyM); R(s.g, 0, 30, 36, 6, P.woodD); R(s.g, 0, 30, 36, 1, P.wood);
      for (let i = 0; i < lv; i++) for (const x of [2, 30]) { R(s.g, x, 28 - i * 2, 4, 2, P.yellowD); R(s.g, x, 28 - i * 2, 4, 1, P.yellowL); }
      s.rect(11, 27, 4, 5, P.magentaD).rect(22, 27, 4, 5, P.magentaD);
      s.part(s.mask().ellipse(18, 20, 12, 9.5), pink, { light: [-1, -1], lit: 4 });
      s.part(s.mask().poly([[23, 13], [26, 7], [29, 14]]), pink, { light: [-1, -1] });
      s.part(s.mask().ellipse(29, 21, 3.4, 4), pink, { light: [-1, -1], cast: 1 });
      s.rect(28, 20, 1, 2, P.magentaD).rect(31, 20, 1, 2, P.magentaD).rect(24, 17, 2, 2, P.coalD).rect(24, 17, 1, 1, P.white);
      s.rect(14, 11, 7, 1, P.coalD).rect(5, 16, 2, 1, P.magentaD).rect(4, 17, 1, 2, P.magentaD).rect(5, 19, 2, 1, P.magentaD);
      return s.c;
    });
  };
  // La bici: cuando el cerdito está lleno (36x36)
  A.bici = () => face('bici', P.cyanDD, (s, g) => {
    R(g, 0, 28, 36, 8, P.greenD); R(g, 0, 28, 36, 1, P.green); Px.ellipse(g, 29, 7, 4, 4, P.yellow);
    for (const x of [10, 26]) { Px.circleOutline(g, x, 24, 6, P.coalDD); Px.circleOutline(g, x, 24, 5, P.creamD); R(g, x, 24, 1, 1, P.creamL); }
    Px.line(g, 10, 24, 15, 15, P.coral, 2); Px.line(g, 15, 15, 24, 15, P.coral, 2); Px.line(g, 10, 24, 18, 24, P.coral, 2); Px.line(g, 18, 24, 24, 15, P.coral, 2); Px.line(g, 26, 24, 23, 11, P.creamL, 1);
    R(g, 20, 10, 6, 2, P.coalD); R(g, 12, 13, 6, 2, P.coalD); R(g, 26, 10, 1, 4, P.magentaL); R(g, 27, 13, 2, 1, P.yellow);
  });
})(window.SN);
