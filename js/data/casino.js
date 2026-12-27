// BETPLEY, el casino (equivalente a los ScriptableObjects de cada juego): fichas, premios y probabilidades.
// Se apuesta con dinero SUCIO y se cobra en LIMPIO. No gasta turnos: lo que gasta es dinero... y sube la SOSPECHA.
// rtp = lo que devuelve de media cada juego. Siempre menos de 1: la casa gana, y la app lo dice en la letra
// pequeña (SN.Casino.edge). Son parodias: la ruleta con tres ceros, la tragaperras, la lotería, el pollo que
// cruza la carretera y el avión que se estrella.
(function (SN) {
  'use strict';
  const D = SN.Data;

  D.casino = {
    app: 'BETPLEY',
    slogan: 'Juega hoy. Piensa mañana.',
    // Fichas según lo que está en juego (SN.Economy.ref). La cuarta es la GRANDE: con 51 de sospecha, te la quitan
    chips: [
      { upTo: 20000, v: [100, 250, 500, 1000] },
      { upTo: 50000, v: [500, 1000, 2500, 5000] },
      { upTo: 150000, v: [1000, 2500, 5000, 10000] },
      { upTo: Infinity, v: [5000, 10000, 25000, 50000] },
    ],
    roundMax: 3, // lo máximo que se puede poner en la mesa de la ruleta: tres fichas grandes

    games: [
      { id: 'ruleta', name: 'Ruleta del Infortunio', short: 'Ruleta', icon: 'czRuleta', color: 'coral' },
      { id: 'slot', name: 'TRAGATODO 777', short: '777', icon: 'czSlot', color: 'yellow' },
      { id: 'loto', name: 'Lotería El Flaco', short: 'Lotería', icon: 'czLoto', color: 'cyan' },
      { id: 'pollo', name: 'El Pollo Evasor', short: 'Pollo', icon: 'czPollo', color: 'orange' },
      { id: 'jet', name: 'El Jet de Bravo', short: 'Jet', icon: 'czJet', color: 'violet' },
    ],

    // Tres ceros (la de verdad tiene uno, o dos): 39 casillas y se paga como si hubiera 36
    ruleta: {
      zeros: ['0', '00', '000'],
      red: [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36],
      wheel: ['0', 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, '00', 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, '000', 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26],
      pays: { n: 36, d: 3, half: 2 }, // número · docena · rojo, negro, par, impar
    },

    // p = probabilidad, k = lo que paga (× la ficha). Los días de la suerte el 777 sale el doble.
    slot: {
      symbols: ['cereza', 'limon', 'campana', 'billete', 'calavera', 'bravo', 'siete'],
      prizes: [
        { id: 'par', sym: 'cereza', n: 2, p: 0.17, k: 1 },
        { id: 'cereza', sym: 'cereza', n: 3, p: 0.06, k: 3 },
        { id: 'limon', sym: 'limon', n: 3, p: 0.03, k: 5 },
        { id: 'campana', sym: 'campana', n: 3, p: 0.014, k: 8 },
        { id: 'billete', sym: 'billete', n: 3, p: 0.006, k: 15 },
        { id: 'bravo', sym: 'bravo', n: 3, p: 0.003, k: 25 },
        { id: 'siete', sym: 'siete', n: 3, p: 0.0014, k: 77 },
      ],
      near: 0.3, // de las que no pagan, cuántas se quedan "a una" (dos iguales y la tercera, casi)
    },

    // Rasca y Pierde: tres cifras iguales. El Flaco: cuantas más cifras aciertes por el final, más paga.
    rasca: { prizes: [{ p: 0.2, k: 1 }, { p: 0.1, k: 2 }, { p: 0.04, k: 5 }, { p: 0.01, k: 10 }, { p: 0.0015, k: 50 }] },
    flaco: { digits: 4, pays: [0, 2, 15, 150, 2500], max: 3 }, // pays[n] = n cifras acertadas; max = billetes por sorteo

    // El pollo cruza carril a carril. p = probabilidad de llegar vivo a cada carril; paga rtp / Πp.
    pollo: {
      rtp: 0.9,
      levels: [
        { id: 'facil', name: 'Gallina', lanes: 10, p: 0.87 },
        { id: 'medio', name: 'Pollo', lanes: 8, p: 0.76 },
        { id: 'loco', name: 'Kamikaze', lanes: 7, p: 0.6 },
      ],
    },

    // El jet: el multiplicador sube hasta que se acaba el alquiler. P(llegar a ×m) = rtp / m.
    jet: { rtp: 0.92, speed: 0.15, max: 100, autos: [0, 1.5, 2, 5], hist: 8 },

    // Lo que devuelve cada juego (para la letra pequeña y las pruebas; la tragaperras se calcula con su tabla)
    rtp: { ruleta: 36 / 39, pollo: 0.9, jet: 0.92 },
  };
  const sum = (list) => list.reduce((s, x) => s + x.p * x.k, 0);
  D.casino.rtp.slot = sum(D.casino.slot.prizes);
  D.casino.rtp.rasca = sum(D.casino.rasca.prizes);
  D.casino.rtp.flaco = D.casino.flaco.pays.reduce((s, k, n) => s + k * Math.pow(0.1, n) * (n === 4 ? 1 : 0.9), 0);
  D.casino.gameById = (id) => D.casino.games.find((g) => g.id === id);
})(window.SN);
