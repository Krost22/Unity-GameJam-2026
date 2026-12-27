// DINERO SUCIO, LA LAVANDERÍA Y LA VIDA (equivalente a los ScriptableObjects de la segunda mitad del juego).
// Todo lo que sale de FUTURO.exe está sucio: vale para apostar, para el casino y para comprar empresas, pero
// fuera del ordenador nadie lo acepta. Las deudas, la tienda y la casa se pagan con dinero LIMPIO.
// Llega con el tercer regalo (D.dirty.step): antes solo hay un dinero y nada de esto existe.
// Es una parodia: "lavar" es aquí una lavadora con billetes dentro. No explica cómo se hace nada de verdad.
(function (SN) {
  'use strict';
  const D = SN.Data;

  D.dirty = {
    step: 'regalo3',  // el paso de la escalera que trae los dos dineros y las apps nuevas
    collector: 2,     // al vencer el plazo, el cobrador completa lo que falta con sucio... que vale la mitad
    minRef: 10000,    // la deuda más pequeña con la que se calculan fichas y precios (SN.Economy.ref)
    goalRef: 0.25,    // sin deudas a la vista (la meta final): esta parte de la meta
  };

  // ---------- LAS EMPRESAS ----------
  // Una por sector, y crecen: de pequeño negocio a corporación. Cada nivel lava más por turno, cobra menos
  // comisión y da un poder nuevo sobre los mercados de su sector (el normal y el negro):
  //   hint -> la PISTA se lee mejor · cap -> más tope por apuesta · leak -> filtrar una noticia al día
  // Su valor sigue al precio del mercado: se compran con dinero sucio y se venden cobrando limpio.
  D.companyLevels = [
    { cost: 1500, wash: 1000, fee: 0.08, step: 'regalo3' },
    { cost: 8000, wash: 3000, fee: 0.06, step: 'moto', power: 'hint' },
    { cost: 26000, wash: 8000, fee: 0.05, step: 'regalo4', power: 'cap' },
    { cost: 80000, wash: 20000, fee: 0.04, step: 'reloj', power: 'leak' },
  ];
  D.companies = [
    { id: 'salud', names: ['Herbolario', 'Gimnasio', 'Hospital privado', 'Farmacéutica'] },
    { id: 'tecno', names: ['Locutorio', 'Salón arcade', 'Fábrica de móviles', 'Gigante digital'] },
    { id: 'negocios', names: ['Lavandería', 'Restaurante', 'Centro comercial', 'Conglomerado'] },
    { id: 'mineria', names: ['Compro oro', 'Transportes', 'Refinería', 'Energética'] },
  ];
  D.companyById = (id) => D.companies.find((c) => c.id === id);

  D.laundry = {
    app: 'La Lavandería',
    sell: 0.85,        // al vender cobras (limpio) esta parte de lo que vale
    swing: [0.55, 1.7], // cuánto puede cambiar el valor de una empresa con el precio de su mercado
    hint: 0.55,        // poder "hint": el error de la PISTA se queda en esta parte
    cap: 1.5,          // poder "cap": tope por apuesta de su sector
    leak: { trend: 0.95, candles: 9 }, // poder "leak": la noticia filtrada empuja el precio hacia donde digas

    // Otros apaños. frac: parte de la deuda de ahora (SN.Economy.ref)
    contable: { fee: 0.3, better: 0.15 },    // al momento y sin sorpresas, pero carísimo (better: con la Academia)
    arte: {                                   // un cuadro al día: se subasta a la mañana siguiente
      sizes: [0.05, 0.15, 0.4],
      results: [{ w: 22, k: 0.3 }, { w: 35, k: 0.7 }, { w: 28, k: 1 }, { w: 15, k: 1.8 }],
      names: ['Plátano con cinta', 'Mono aburrido', 'Mancha nº 7', 'Deuda sobre lienzo', 'Autorretrato de nadie', 'Velas rojas, noche', 'Perro con fuego', 'Cuadrado caro'],
    },
    campana: { frac: 0.06, drop: 25 },        // donación a la campaña de Trompa: baja la sospecha
    // El cerdito de Timmy: nadie sospecha de un niño de 8 años. Poco dinero, sin comisión... y con mucha culpa.
    // give: lo que se le puede regalar cada día; goal: lo que cuesta su bici (el final cambia si la tiene)
    timmy: { frac: 0.04, stress: 22, give: 500, goal: 2500, calm: 14 },
  };

  // ---------- SOSPECHA: cuánto te mira la Policía Fiscal (0-100) ----------
  // Sube con cada dólar que sacas limpio (puntos = rate × limpio / deuda de ahora) y baja sola cada turno;
  // esperando un turno sin hacer nada, baja más.
  D.heat = {
    rate: { casino: 55, contable: 35, arte: 45, empresa: 12, venta: 20 },
    round: 15,          // lo máximo que sube de una vez
    drop: 4, rest: 10,  // lo que baja cada turno operando / esperando
    // 26: te vigilan (la patrulla pasa por tu calle). 51: el casino te retira la ficha grande.
    // 76: tus empresas lavan a media máquina. 100: redada.
    levels: [0, 26, 51, 76, 100],
    names: ['Tranquilo', 'Te vigilan', 'Te siguen', 'Van a por ti', 'Redada'],
    // Se llevan parte del sucio y precintan todo unos turnos. max: a la tercera ya no hay precinto (final del colapso)
    raid: { take: 0.4, lawyer: 0.2, sealed: 3, after: 30, max: 3 },
  };

  // ---------- ESTRÉS (0-100) ----------
  // Sube con las pérdidas, los plazos y las noches; baja esperando, pagando, con el gato, la consola y la casa.
  // En calma trae suerte; al límite, tiemblan las manos; a 100 te duermes encima del teclado y pierdes un turno.
  D.stress = {
    loss: 26, win: 4,        // pérdida: puntos según la parte de tu dinero que has perdido; ganar alivia
    night: 5, trade: 1.5,    // cada noche operando y cada operación
    lastDay: 12, lateDay: 6, // el último día del plazo y el penúltimo
    raid: 25, rest: 14, paid: 35, cat: 8, console: 12,
    item: 1,                 // cada objeto de la tienda, cada mañana
    calm: 20, high: 65, sleepTo: 45,
    names: ['En calma', 'Bien', 'Con nervios', 'Al límite'],
  };

  // ---------- LA CASA: seis etapas, con dinero limpio ----------
  // La habitación cambia (js/render/desk.js) y cada mañana te quita `calm` puntos de estrés. Cuenta como
  // patrimonio: lo que pagas por ella no lo pierdes.
  D.homes = [
    { id: 'cuarto', name: 'Cuarto con humedades', cost: 0, calm: 0, desc: 'Las humedades ya tienen nombre. La grande se llama Rita.' },
    { id: 'pintado', name: 'Cuarto pintado', cost: 2000, calm: 3, desc: 'Una mano de pintura. Rita sigue debajo.' },
    { id: 'reforma', name: 'Cuarto reformado', cost: 8000, calm: 6, desc: 'Papel nuevo, luz nueva y una ventana que cierra.' },
    { id: 'piso', name: 'Apartamento moderno', cost: 24000, calm: 10, desc: 'Paredes grises y muebles sin patas. Ya eres un adulto.' },
    { id: 'lujo', name: 'Apartamento de lujo', cost: 60000, calm: 15, desc: 'Mármol, madera cara y un vecino que saluda.' },
    { id: 'atico', name: 'Ático en las nubes', cost: 130000, calm: 22, desc: 'Desde aquí la ciudad cabe en la mano. Casi no se oyen las sirenas.' },
  ];

  // ---------- LOS CAPÍTULOS (js/systems/narrative.js) ----------
  D.chapters = [
    { step: 'pleyzeta', n: 'I', name: 'Supervivencia' },
    { step: 'regalo3', n: 'II', name: 'Dinero sucio' },
    { step: 'moto', n: 'III', name: 'Ambición' },
    { step: 'reloj', n: 'IV', name: 'Monopolio' },
    { step: 'final', n: 'V', name: 'Mercado TÚ' },
  ];

  // ---------- LOS RIVALES ----------
  // Otros inversores que se mueven por tus mercados desde el tercer regalo. Cada uno deja su noticia (con su
  // cara) y un efecto de verdad en el precio, así que la PISTA lo cuenta. {mk} = el mercado.
  //   tiburon  -> compra a lo bestia: tendencia fuerte
  //   analista -> publica su informe: dice hacia dónde irá el precio, y acierta (no mueve nada)
  //   fantasma -> un rumor suyo: casi siempre es mentira
  //   magnate  -> te hace una oferta por una de tus empresas (solo hoy)
  D.rivals = {
    rate: 0.3, // probabilidad de que cada mañana aparezca uno
    list: [
      { id: 'tiburon', name: 'El Tiburón', kind: 'trend', trend: 0.85, candles: 10, tone: 'pos', title: 'El Tiburón entra en {mk}', text: 'Compra todo lo que ve. El precio, para arriba.', more: 'Nunca saluda. Nunca pregunta el precio. Cuando sale, no queda nada.' },
      { id: 'analista', name: 'La Analista', tone: 'neu', title: 'La Analista lo tiene claro: {mk} {dir}', text: 'Se ha leído todos los informes. Todos.', more: 'No sonríe en las fotos. No le hace falta: siempre acierta.' },
      { id: 'fantasma', name: 'El Fantasma', kind: 'rumor', prob: 0.2, yes: 0.12, no: -0.05, tone: 'pos', title: 'Fuentes anónimas: {mk} se dispara', text: 'La noticia no la firma nadie. La foto está borrosa.', more: 'Nadie ha visto nunca a El Fantasma. Sus noticias casi nunca son verdad.', yesText: 'Era verdad', noText: 'Era mentira' },
      { id: 'magnate', name: 'El Magnate', bid: [1.15, 1.45], tone: 'neu', title: 'El Magnate quiere {co}', text: 'Paga ×{k} de lo que vale. Solo hoy.', more: 'Colecciona empresas como otros coleccionan sellos. Tiene la cartera abierta.' },
    ],
  };
  D.rivalById = (id) => D.rivals.list.find((r) => r.id === id);
})(window.SN);
