// Eventos de mercado. Cada evento altera el precio de forma cuantificable:
//  shock  -> salto de precio en las próximas velas (rango estimado: min..max)
//  trend  -> empuja la tendencia durante N velas
//  vol    -> multiplica la volatilidad durante N velas (evento neutral)
//  rumor  -> se resuelve en 1-3 velas: con probabilidad `prob` ocurre `yes`, si no ocurre `no`
// tone: pos | neg | neu (color e icono en la interfaz)
// art: nombre de la foto de periódico (js/render/news-art.js). Cada noticia tiene la suya: la foto cuenta el chiste.
// more: lo que se lee en PRIMERA PLANA al hacer clic en la noticia (palabras sencillas, sin tecnicismos)
// window: lo que se ve por la ventana de la habitación cuando sale la noticia (SN.Desk.windowEvent)
// (1.6: textos más sencillos, para todo tipo de jugadores; y las noticias de los presidentes de parodia,
// Donald Trompa y Vladímir Patín)
(function (SN) {
  'use strict';

  // EFECTO DOMINÓ (js/systems/world.js): estas noticias traen otra, más floja, en el mercado que depende de ellas.
  // Sin metal no hay móviles; sin luz no hay tiendas; si los hospitales se llenan, nadie sale de compras...
  SN.Data.domino = { trend: 0.6, candles: 10 };
  SN.Data.links = {
    escasez: { to: 'tecno', dir: -1 },        // se acaba el metal -> los móviles
    huelga: { to: 'tecno', dir: -1 },
    mina: { to: 'negocios', dir: 1 },         // oro bajo la ciudad -> las tiendas
    chips: { to: 'salud', dir: -1 },          // sin chips -> los aparatos de los hospitales
    lanzamiento: { to: 'mineria', dir: 1 },   // un móvil nuevo -> más metal
    apagonev: { to: 'negocios', dir: -1 },
    drones: { to: 'negocios', dir: 1 },
    brote: { to: 'negocios', dir: -1 },       // un virus -> nadie sale de compras
    ambulancias: { to: 'negocios', dir: -1 },
    ambiental: { to: 'salud', dir: 1 },       // el río de colores -> las farmacias
    suministro: { to: 'tecno', dir: -1 },     // los camiones no llegan
    consumidores: { to: 'tecno', dir: 1 },
    aranceles: { to: 'mineria', dir: -1 },
  };

  SN.Data.marketEvents = {
    salud: [
      { id: 'vacuna', kind: 'rumor', tone: 'pos', art: 'vacuna', title: 'La vacuna nueva, a punto de salir', text: 'Hoy se decide si se puede vender.', more: 'Si la aprueban, las farmacéuticas ganarán mucho dinero. Si no, a la basura.', prob: 0.65, yes: 0.11, no: -0.07, yesText: 'Aprueban la vacuna', noText: 'Rechazan la vacuna' },
      { id: 'medicamento', kind: 'shock', tone: 'pos', art: 'pastillas', title: 'Inventan una pastilla nueva', text: 'Un laboratorio del barrio dice que cura casi todo.', more: 'Todavía no se sabe si funciona. Pero ya hay cola en las farmacias.', min: 0.04, max: 0.1 },
      { id: 'demanda', kind: 'trend', tone: 'pos', art: 'hospital', title: 'Los hospitales, llenos', text: 'Mucha gente enferma. Y los hospitales ganan más.', more: 'Las camas están todas ocupadas. Las acciones de la salud, todas subiendo.', trend: 0.75, candles: 16 },
      { id: 'investigacion', kind: 'trend', tone: 'neg', art: 'microscopio', title: 'Las pruebas de la medicina salen mal', text: 'Los científicos no entienden los resultados.', more: 'Las pruebas tenían que salir bien y no salen. Toca empezar de cero.', trend: -0.75, candles: 14 },
      { id: 'demandacol', kind: 'shock', tone: 'neg', art: 'juzgado', title: 'Miles de pacientes denuncian a una farmacéutica', text: 'Dicen que la pastilla les dejó la lengua azul.', more: 'La farmacéutica dice que el azul está de moda. El juez no se ríe.', min: -0.1, max: -0.04 },
      { id: 'auditoria', kind: 'vol', tone: 'neu', art: 'lupa', title: 'Revisan las cuentas de los hospitales', text: 'Unos señores con lupa lo miran todo. Nadie sabe qué encontrarán.', more: 'Mientras tanto, nadie se fía: el precio sube y baja sin parar.', vol: 1.9, candles: 12 },
      { id: 'patente', kind: 'rumor', tone: 'neg', art: 'patente', title: 'Pelea en el juzgado: ¿de quién es la pastilla?', text: 'Dos laboratorios dicen que la inventaron ellos.', more: 'Si el juez le quita la pastilla al más grande, Salud bajará.', prob: 0.55, yes: -0.1, no: 0.05, yesText: 'Le quitan la pastilla', noText: 'Se queda la pastilla' },
      { id: 'ambulancias', kind: 'trend', tone: 'pos', art: 'ambulancia', title: 'Noche de ambulancias', text: 'Las sirenas no paran. Una pasa ahora mismo bajo tu ventana.', more: 'Más pacientes, más dinero para los hospitales. Así de triste.', trend: 0.7, candles: 12, window: 'ambulancia' },
      { id: 'brote', kind: 'rumor', tone: 'pos', art: 'virus', title: '¿Un virus nuevo en la ciudad?', text: 'Dicen que hay uno. Nadie lo ha visto.', more: 'Si es verdad, se venderán muchas medicinas. Si es mentira, era un resfriado.', prob: 0.5, yes: 0.1, no: -0.06, yesText: 'Hay virus', noText: 'Era un resfriado', window: 'ambulancia' },
      { id: 'cesped', kind: 'trend', tone: 'pos', art: 'cesped', title: 'Los médicos recetan "tocar césped"', text: 'Funciona. Las farmacias ya venden césped en sobres.', more: 'Una caja de césped cuesta como una pizza. Y se agota.', trend: 0.7, candles: 14 },
      { id: 'sopa', kind: 'shock', tone: 'pos', art: 'sopa', title: 'La sopa de pollo, medicina del año', text: 'Las abuelas ya lo sabían. Ahora la venden en la farmacia.', more: 'Un plato de sopa, con receta, cuesta 30 dólares. Las abuelas piden su parte.', min: 0.03, max: 0.08 },
      { id: 'todobien', kind: 'shock', tone: 'neg', art: 'perrollamas', title: '"Todo está bien", dice el director del hospital', text: 'Lo dice tomándose un café. Detrás de él, todo arde.', more: 'Los bomberos no están de acuerdo. Los que tienen acciones, tampoco.', min: -0.11, max: -0.05 },
      { id: 'aguafuturo', kind: 'rumor', tone: 'neg', art: 'influencer', title: 'Un influencer vende "agua del futuro"', text: 'Es agua del grifo en una botella brillante.', more: 'Si le ponen una multa, Salud baja. Si no, todo el mundo venderá agua.', prob: 0.5, yes: -0.08, no: 0.06, yesText: 'Multa al influencer', noText: 'Todos venden agua' },
      { id: 'chequeo', kind: 'rumor', tone: 'pos', art: 'chequeo', title: 'Vladímir Patín va al médico', text: 'Llega en patines. El médico, más nervioso que él.', more: 'Si está sano, los mercados respiran. Si no, el médico pide vacaciones.', prob: 0.55, yes: 0.1, no: -0.07, yesText: 'Patín, sano como un roble', noText: 'El médico pide vacaciones' },
    ],
    tecno: [
      { id: 'lanzamiento', kind: 'shock', tone: 'pos', art: 'movil', title: 'Sale un móvil que se carga soplando', text: 'Le soplas y tiene batería para todo el día.', more: 'Ya hay gente que se ha mareado de tanto soplar. Se vende igual.', min: 0.05, max: 0.13 },
      { id: 'ia', kind: 'trend', tone: 'pos', art: 'robot', title: 'Una inteligencia artificial aprueba el carné de conducir', text: 'Sin coche y sin manos. Pero aprueba.', more: 'Las empresas de robots están felices. Los profesores de autoescuela, no tanto.', trend: 0.8, candles: 18 },
      { id: 'filtracion', kind: 'rumor', tone: 'neg', art: 'candado', title: '¿Han robado las contraseñas de todos?', text: 'Dicen que alguien tiene las claves de millones de personas.', more: 'Si es verdad, Tecnología se hunde. Si no, era un susto.', prob: 0.6, yes: -0.12, no: 0.04, yesText: 'Sí, las han robado', noText: 'Era un susto' },
      { id: 'seguridad', kind: 'shock', tone: 'neg', art: 'alerta', title: 'Una actualización rompe medio país', text: 'Millones de personas se quedan sin poder entrar en el móvil.', more: 'La empresa pide perdón. Las acciones piden auxilio.', min: -0.13, max: -0.05 },
      { id: 'hype', kind: 'vol', tone: 'neu', art: 'redes', title: 'Todo el mundo opina en redes', text: 'Todo el mundo opina. Nadie sabe nada.', more: 'Con tanto ruido el precio se vuelve loco: sube, baja, sube...', vol: 2.2, candles: 10 },
      { id: 'chips', kind: 'trend', tone: 'neg', art: 'chip', title: 'Se acaban los chips', text: 'No quedan ni para las tostadoras.', more: 'Sin chips no se pueden fabricar móviles ni ordenadores. Tecnología, para abajo.', trend: -0.75, candles: 15 },
      { id: 'apagonev', kind: 'shock', tone: 'neg', art: 'apagon', title: 'Se va la luz en media ciudad', text: 'Mira por la ventana: no queda una luz encendida.', more: 'Sin luz no funciona nada. Ni los ordenadores, ni las empresas que los venden.', min: -0.12, max: -0.05, window: 'apagon' },
      { id: 'drones', kind: 'trend', tone: 'pos', art: 'dron', title: 'Los paquetes ya llegan volando', text: 'Drones de reparto. Uno pasa ahora por delante de tu ventana.', more: 'Las empresas de drones no dan abasto. Los carteros miran al cielo, preocupados.', trend: 0.75, candles: 14, window: 'dron' },
      { id: 'stonks', kind: 'vol', tone: 'neu', art: 'stonks', title: 'STONKS', text: 'Un señor trajeado explica la economía con una flecha que sube.', more: 'No sabe nada. Pero lo dice muy seguro. Y mucha gente le hace caso.', vol: 2.1, candles: 12 },
      { id: 'luna', kind: 'rumor', tone: 'pos', art: 'luna', title: '¡A la luna!', text: 'Una moneda con cara de perro sube un 7.000%. ¿Seguirá subiendo?', more: 'Si sigue, todos ricos. Si no, se estrella. Con el perro dentro.', prob: 0.55, yes: 0.13, no: -0.1, yesText: 'Llega a la luna', noText: 'Se estrella' },
      { id: 'pulsaf', kind: 'shock', tone: 'neg', art: 'teclaf', title: 'Pulsa F para presentar tus respetos', text: 'Se cae la red social más usada. Millones de personas pulsan F.', more: 'Nadie puede subir fotos de su desayuno. El país entero, de luto.', min: -0.12, max: -0.05 },
      { id: 'seviene', kind: 'trend', tone: 'pos', art: 'seviene', title: '"Se viene": un robot anuncia algo', text: 'Nadie sabe qué. Todos compran por si acaso.', more: 'El robot no ha dicho nada más. Las acciones ya han subido un montón.', trend: 0.7, candles: 14 },
      { id: 'comprentrompa', kind: 'vol', tone: 'neu', art: 'trompa', title: 'Donald Trompa escribe "COMPREN" en mayúsculas', text: 'No dice qué hay que comprar. Todo el mundo compra algo.', more: 'Diez minutos después escribe "VENDAN". El mercado no sabe dónde meterse.', vol: 2.3, candles: 10 },
    ],
    negocios: [
      { id: 'consumidores', kind: 'trend', tone: 'pos', art: 'compras', title: 'El barrio sale de compras', text: 'Todo el mundo compra como si no hubiera mañana.', more: 'Las tiendas venden todo lo que tienen. Bueno para Negocios.', trend: 0.7, candles: 20 },
      { id: 'temporada', kind: 'rumor', tone: 'pos', art: 'rebajas', title: 'Llegan las rebajas', text: 'Se esperan muchas ventas este fin de semana.', more: 'Si la gente compra, las tiendas suben. Si se queda en casa, bajan.', prob: 0.7, yes: 0.09, no: -0.05, yesText: 'Ventas de récord', noText: 'Nadie compra' },
      { id: 'suministro', kind: 'trend', tone: 'neg', art: 'estanteria', title: 'Las tiendas, sin nada que vender', text: 'Los camiones no llegan. Las estanterías, vacías.', more: 'Sin cosas que vender, las tiendas no ganan dinero. Negocios, a la baja.', trend: -0.8, candles: 16 },
      { id: 'embargos', kind: 'trend', tone: 'neg', art: 'camion', title: 'Los cobradores recorren el barrio', text: 'Se llevan los muebles de quien no paga. Uno pasa por tu calle.', more: 'Si las tiendas pierden a sus clientes, pierden dinero. Y los cobradores, ni caso.', trend: -0.75, candles: 14, window: 'camion' },
      { id: 'quiebra', kind: 'shock', tone: 'neg', art: 'persiana', title: 'Cierra una tienda de toda la vida', text: 'Abrió hace 40 años. Hoy baja la persiana para siempre.', more: 'El dueño dice que la culpa es de internet. Internet no contesta.', min: -0.1, max: -0.04 },
      { id: 'impuestos', kind: 'vol', tone: 'neu', art: 'impuestos', title: 'Cambian los impuestos', text: 'Hay reglas nuevas. Nadie se las ha leído.', more: 'Como nadie entiende nada, el precio de las tiendas sube y baja sin parar.', vol: 1.8, candles: 14 },
      { id: 'feria', kind: 'shock', tone: 'pos', art: 'feria', title: 'Fiesta en el barrio', text: 'Churros, música, fuegos artificiales y cajas registradoras felices.', more: 'Todo el mundo gasta en la fiesta. Las tiendas del barrio, encantadas.', min: 0.03, max: 0.08, window: 'fuegos' },
      { id: 'simios', kind: 'trend', tone: 'pos', art: 'simios', title: 'Simios juntos, fuertes', text: 'Unos vecinos compran entre todos una tienda de videojuegos en ruina.', more: 'Lo hacen por diversión. La tienda sube y sube. Nadie entiende por qué.', trend: 0.8, candles: 16 },
      { id: 'hamburguesa', kind: 'vol', tone: 'neu', art: 'hamburguesa', title: '"Señor, esto es una hamburguesería"', text: 'Un cliente pide consejos para invertir con el menú infantil.', more: 'El cajero le recomienda patatas. El cliente compra acciones de patatas.', vol: 1.8, candles: 12 },
      { id: 'distraido', kind: 'shock', tone: 'neg', art: 'distraido', title: 'Los clientes se van a la tienda de enfrente', text: 'Como el novio distraído del meme. La tienda de siempre, ofendida.', more: 'La tienda nueva regala globos. La de siempre, no. Así de fácil.', min: -0.09, max: -0.04 },
      { id: 'aranceles', kind: 'trend', tone: 'neg', art: 'aranceles', title: 'Trompa pone un impuesto a las tostadoras', text: 'Dice que las tostadoras de fuera queman el pan a propósito.', more: 'Ahora una tostadora cuesta como una moto. Las tiendas no venden ni una.', trend: -0.8, candles: 14 },
      { id: 'memes3am', kind: 'vol', tone: 'neu', art: 'memes', title: 'Trompa y Patín se mandan memes a las 3 de la mañana', text: 'El mercado no duerme. Ellos tampoco.', more: 'Cada meme mueve el precio. Nadie sabe si son amigos o enemigos.', vol: 2.2, candles: 12 },
    ],
    mineria: [
      { id: 'mina', kind: 'shock', tone: 'pos', art: 'mina', title: 'Encuentran oro bajo la ciudad', text: 'Mucho oro. Justo debajo de tus pies.', more: 'Las empresas mineras ya están cavando. Tu suelo hace ruidos raros.', min: 0.06, max: 0.16 },
      { id: 'demanda', kind: 'trend', tone: 'pos', art: 'fabrica', title: 'Las fábricas piden más metal', text: 'Piden más. Siempre más.', more: 'Si las fábricas compran mucho metal, las minas ganan mucho dinero.', trend: 0.8, candles: 16 },
      { id: 'ambiental', kind: 'trend', tone: 'neg', art: 'rio', title: 'El río cambia de color', text: 'El río de al lado ya no es de ningún color conocido.', more: 'Dicen que es por las minas. Las minas dicen que es arte. Nadie se lo cree.', trend: -0.9, candles: 14 },
      { id: 'escasez', kind: 'rumor', tone: 'pos', art: 'vagoneta', title: '¿Se acaba el metal?', text: 'Dicen que en las minas ya no queda casi nada.', more: 'Si es verdad, lo poco que queda valdrá muchísimo. Si no, falsa alarma.', prob: 0.6, yes: 0.13, no: -0.08, yesText: 'Se acaba el metal', noText: 'Hay de sobra' },
      { id: 'derrumbe', kind: 'vol', tone: 'neu', art: 'tunel', title: 'Ruidos en los túneles', text: 'Algo cruje ahí abajo. Nadie quiere bajar a mirar.', more: 'Mientras nadie baja, nadie sabe nada. Y el precio, loco.', vol: 2.4, candles: 10 },
      { id: 'huelga', kind: 'shock', tone: 'neg', art: 'huelga', title: 'Los mineros no quieren bajar', text: 'Se niegan a trabajar. Dicen que algo les mira.', more: 'Sin mineros no sale nada de la mina. Minería, para abajo.', min: -0.14, max: -0.05 },
      { id: 'temblor', kind: 'vol', tone: 'neu', art: 'grietas', title: 'Tiembla la ciudad', text: 'Tiembla el suelo. Tu taza también.', more: 'Nadie sabe si es la mina o algo peor. El precio tiembla igual que el suelo.', vol: 2.3, candles: 10, window: 'temblor' },
      { id: 'lluviaacida', kind: 'trend', tone: 'neg', art: 'lluviamonedas', title: 'Una lluvia que huele a monedas', text: 'Llueve sobre la ciudad. Nadie sabe de dónde sale.', more: 'Los paraguas se ponen verdes. Las minas tienen que parar. Malas noticias.', trend: -0.8, candles: 14, window: 'lluvia' },
      { id: 'diamante', kind: 'trend', tone: 'pos', art: 'diamante', title: 'Mineros con manos de diamante', text: 'No sueltan el pico. Ni las acciones.', more: 'Pase lo que pase, no venden. Y como nadie vende, el precio sube.', trend: 0.75, candles: 14 },
      { id: 'perrominero', kind: 'shock', tone: 'pos', art: 'perromoneda', title: 'Encuentran una moneda con cara de perro', text: 'Dentro de la mina. Los expertos: "mucho valor, muy guau".', more: 'Todo el mundo quiere una. La mina ya vende entradas para verla.', min: 0.06, max: 0.14 },
      { id: 'seacabo', kind: 'vol', tone: 'neu', art: 'montana', title: '"Se acabó." "Hemos vuelto."', text: 'El mercado cambia de opinión cuatro veces antes del desayuno.', more: 'Hoy la Minería es una montaña rusa. Abróchate el cinturón.', vol: 2.2, candles: 10 },
      { id: 'patinmina', kind: 'shock', tone: 'pos', art: 'patin', title: 'Vladímir Patín abre una mina... patinando', text: 'Entra con patines de hielo. Nadie se atreve a decirle nada.', more: 'Dice que va a sacar más oro que nadie. Y que lo hará sin quitarse los patines.', min: 0.06, max: 0.14 },
    ],

    // ---------- Mercados negros: lo mismo, sin preguntas ----------
    salud_negro: [
      { id: 'sinetiqueta', kind: 'shock', tone: 'pos', art: 'frasco', title: 'Pastillas sin etiqueta', text: 'Nadie sabe qué llevan. Todo el mundo las quiere.', more: 'Se venden en un portal, de noche. Dicen que curan. Dicen.', min: 0.06, max: 0.14 },
      { id: 'garaje', kind: 'trend', tone: 'pos', art: 'garaje', title: 'Abre una clínica en un garaje', text: 'La cola llega hasta la esquina.', more: 'El "médico" lleva bata de cocina. Pero es barato y no pide papeles.', trend: 0.85, candles: 14 },
      { id: 'redada', kind: 'shock', tone: 'neg', art: 'redada', title: 'La policía entra en una farmacia secreta', text: 'Una farmacia que oficialmente no existía.', more: 'Se llevan cajas y cajas. El negocio de la salud negra pierde mucho.', min: -0.14, max: -0.06 },
      { id: 'recetas', kind: 'rumor', tone: 'pos', art: 'documento', title: 'Recetas de un médico que no existe', text: 'Las firma el doctor "Nadie". ¿Colarán?', more: 'Si cuelan en las farmacias, se venderán muchas pastillas. Si no, problemas.', prob: 0.6, yes: 0.13, no: -0.09, yesText: 'Colaron', noText: 'No colaron' },
      { id: 'segunda', kind: 'vol', tone: 'neu', art: 'cajausado', title: 'Vacunas de segunda mano', text: 'Usadas, pero como nuevas. Eso dice la etiqueta escrita a mano.', more: 'Nadie sabe si sirven. Unos compran, otros huyen. El precio, loco.', vol: 2.2, candles: 12 },
      { id: 'donantes', kind: 'trend', tone: 'neg', art: 'corazon', title: 'Nadie quiere donar nada', text: 'Dicen que se lo quitan igual.', more: 'Sin donantes no hay negocio. Y sin negocio, el precio baja.', trend: -0.85, candles: 12 },
    ],
    tecno_negro: [
      { id: 'datosvecino', kind: 'trend', tone: 'pos', art: 'datos', title: 'Los datos de tu vecino, en oferta', text: 'Contraseñas, fotos y el PIN del portal. Dos por uno.', more: 'Se venden como churros. No preguntes quién los compra.', trend: 0.9, candles: 14 },
      { id: 'camionchips', kind: 'shock', tone: 'pos', art: 'camionchips', title: 'Chips caídos del camión', text: 'Se ha caído un camión entero. Qué mala suerte. Para el camión.', more: 'Los chips aparecen a mitad de precio en un callejón. Venta rápida.', min: 0.07, max: 0.15 },
      { id: 'virus', kind: 'shock', tone: 'neg', art: 'virusordenador', title: 'Un virus se come los ordenadores', text: 'Borra todo y deja una nota: "gracias".', more: 'Los vendedores de datos se quedan sin nada que vender. Malas noticias.', min: -0.15, max: -0.07 },
      { id: 'iasin', kind: 'rumor', tone: 'pos', art: 'bolacristal', title: 'Un robot pirata que adivina el futuro', text: 'Dice tu cumpleaños, tu sueldo y tu próxima deuda.', more: 'Si acierta, todos querrán uno. Si falla, a la chatarra.', prob: 0.55, yes: 0.14, no: -0.1, yesText: 'El robot acierta', noText: 'El robot falla' },
      { id: 'cortealmacen', kind: 'vol', tone: 'neu', art: 'almacen', title: 'Se va la luz en un almacén secreto', text: 'Algo se ha quemado. Nadie llama a los bomberos.', more: 'Nadie sabe qué había dentro. Ni cuánto se ha perdido. El precio, nervioso.', vol: 2.4, candles: 10, window: 'apagon' },
    ],
    negocios_negro: [
      { id: 'prestamos', kind: 'trend', tone: 'pos', art: 'dinero', title: 'Préstamos en el barrio', text: 'Sin papeles, sin bancos, sin preguntas. Con intereses.', more: 'Todo el mundo pide dinero. Devolverlo ya es otra historia.', trend: 0.8, candles: 18 },
      { id: 'nocturna', kind: 'shock', tone: 'pos', art: 'tiendanoche', title: 'Una tienda que solo abre de noche', text: 'Vende de todo. Nadie recuerda haberle vendido nada.', more: 'Hace más caja que todas las tiendas de día juntas.', min: 0.05, max: 0.12 },
      { id: 'inspeccion', kind: 'rumor', tone: 'neg', art: 'inspector', title: '¿Viene un inspector?', text: 'Dicen que viene uno. Las persianas bajan solas.', more: 'Si viene, los negocios negros pierden. Si no, todo sigue igual.', prob: 0.5, yes: -0.12, no: 0.07, yesText: 'Llega el inspector', noText: 'Falsa alarma' },
      { id: 'cobrador', kind: 'trend', tone: 'neg', art: 'cobrador', title: 'Vuelve el cobrador', text: 'Recorre las tiendas. Se lleva lo que le debes... y lo otro.', more: 'Nadie sabe qué es "lo otro". Pero nadie quiere dárselo.', trend: -0.85, candles: 14, window: 'camion' },
      { id: 'denadie', kind: 'vol', tone: 'neu', art: 'mercadillo', title: 'Rebajas de cosas que no son de nadie', text: 'Precios increíbles. Nadie pregunta de quién eran.', more: 'Un sofá, una bici, un perro de porcelana. Todo a 5 dólares.', vol: 2, candles: 12 },
      { id: 'selfie', kind: 'shock', tone: 'pos', art: 'cumbre', title: 'Subastan un selfie de Trompa y Patín juntos', text: 'Nadie sabe si es de verdad. Se vende por una fortuna.', more: 'El comprador dice que lo va a colgar en el baño. Para que le dé suerte.', min: 0.05, max: 0.12 },
    ],
    mineria_negro: [
      { id: 'orosin', kind: 'shock', tone: 'pos', art: 'lingote', title: 'Oro sin papeles', text: 'Brilla igual. Pesa igual. No existe en ningún papel.', more: 'Nadie sabe de dónde sale. Todos lo quieren igual.', min: 0.08, max: 0.18 },
      { id: 'sinmapa', kind: 'trend', tone: 'pos', art: 'alcantarilla', title: 'Una mina que no sale en los mapas', text: 'Se baja por una alcantarilla. Se sube con los bolsillos llenos.', more: 'Cada día baja más gente. Cada día sube un poco menos.', trend: 0.9, candles: 14 },
      { id: 'sinrecuerdos', kind: 'trend', tone: 'neg', art: 'minerogris', title: 'Mineros que no se acuerdan de nada', text: 'Vuelven del turno sin saber cómo se llaman. Pero vuelven ricos.', more: 'Cada vez menos gente quiere bajar. Y sin mineros, la mina para.', trend: -0.9, candles: 12 },
      { id: 'tunel7', kind: 'rumor', tone: 'neg', art: 'tunel7', title: '¿Se ha hundido el túnel 7?', text: 'Nadie lo confirma. Nadie baja a mirar.', more: 'Si se ha hundido, adiós al oro de ese túnel. Si no, era solo un ruido.', prob: 0.55, yes: -0.15, no: 0.08, yesText: 'Se hundió', noText: 'Solo era un ruido' },
      { id: 'respira', kind: 'vol', tone: 'neu', art: 'suelorespira', title: 'Algo respira bajo la ciudad', text: 'El suelo sube y baja. Como si respirara.', more: 'Los mineros no quieren hablar de ello. El precio sube y baja con el suelo.', vol: 2.6, candles: 10, window: 'temblor' },
    ],
  };
})(window.SN);
