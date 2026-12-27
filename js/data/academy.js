// La Academia de BRAVO FINES (equivalente a un ScriptableObject de árbol de habilidades): un gurú del trading
// que aparece después de pagar la Pleyzeta y vende "conocimiento". Cada rama es una fila de nodos en orden:
// para comprar uno hay que tener el anterior de su rama. Bravo no pregunta de dónde sale el dinero: se pagan
// con el sucio. Todos los trucos van por porcentaje: sirven igual con $500 que con $300,000.
// Efectos (js/systems/academy.js):
//   bonus   -> se suma a cada operación ganadora (0.05 = +5%)
//   halve   -> la primera pérdida de cada día, a la mitad
//   insider -> cada mañana, un mercado con la PISTA exacta
//   offer   -> multiplica la deuda de las ofertas de FUTURO.exe (0.9 = un 10% menos)
//   cashback, quiet, amulet -> tratos con el casino: parte de lo perdido, menos sospecha, una ficha al día
// dirty: true -> no se vende hasta que hay dos dineros (tercer regalo).
(function (SN) {
  'use strict';

  SN.Data.academy = {
    guru: { id: 'bravo', name: 'Bravo Fines', nick: 'BRAVO FINES ~ 3 Lambos ~' },
    branches: [
      {
        id: 'trading', name: 'Trading', color: 'cyan',
        nodes: [
          { id: 'tiburon', short: 'Tiburón', name: 'Mentalidad de tiburón', cost: 500, bonus: 0.05, icon: 'tiburon', desc: '+5% en cada operación ganadora. "Los tiburones no duermen." Bravo tampoco.' },
          { id: 'planb', short: 'Plan B', name: 'Plan B', cost: 3000, halve: true, icon: 'escudo', desc: 'La primera pérdida de cada día, a la mitad. "Si no hay plan A, hay plan B."' },
          { id: 'insider', short: 'Chivato', name: 'Información privilegiada', cost: 12000, insider: true, icon: 'lupa', desc: 'Cada mañana, un mercado con la PISTA exacta. "Un primo mío trabaja allí. En todos."' },
        ],
      },
      {
        id: 'contactos', name: 'Contactos', color: 'violet',
        nodes: [
          { id: 'letrapeq', short: 'Contrato', name: 'Leer la letra pequeña', cost: 2000, offer: 0.9, icon: 'documento', desc: 'Las ofertas de FUTURO.exe traen un 10% menos de deuda. "Nadie la lee. Por eso funciona."' },
          { id: 'contable', short: 'Contable', name: 'Contable creativo', cost: 9000, dirty: true, icon: 'calculadora', desc: 'El contable de La Lavandería se queda menos. "Los números dicen lo que tú quieras."' },
          { id: 'abogado', short: 'Abogado', name: 'Abogado de guardia', cost: 30000, dirty: true, icon: 'maletin', desc: 'En una redada se llevan la mitad. "Mi cliente no sabe leer ni escribir. Ni contar."' },
        ],
      },
      {
        id: 'casino', name: 'Casino', color: 'coral',
        nodes: [
          { id: 'vip', short: 'VIP', name: 'Cliente VIP', cost: 6000, dirty: true, cashback: 0.1, icon: 'corona', desc: 'BETPLEY te devuelve el 10% de lo que pierdes. "Pierdes, pero con clase."' },
          { id: 'gafas', short: 'Gafas', name: 'Gafas de sol', cost: 18000, dirty: true, quiet: 0.65, icon: 'gafas', desc: 'Tus premios levantan menos sospechas. "Con gafas no eres tú. Es ciencia."' },
          { id: 'amuleto', short: 'Amuleto', name: 'Pata de conejo', cost: 45000, dirty: true, amulet: true, icon: 'pata', desc: 'Cada día, BETPLEY te devuelve la primera ficha que pierdes. "Al conejo no le dio suerte."' },
        ],
      },
    ],
    // Los negocios de antes (limonada, chicles, lavandería): ya no se venden y Bravo devuelve lo que costaron.
    // Las empresas de verdad viven ahora en La Lavandería (js/data/laundry.js).
    retired: { limonada: 200, chicles: 1200, lavanderia: 8000 },

    // Se presenta (con su retrato) la mañana siguiente a pagar la Pleyzeta
    intro: [
      '¡HOLA, FUTURO MILLONARIO! Soy BRAVO FINES.',
      'Gurú del trading, coach de vida y dueño de tres Lambos. Alquilados, pero tres.',
      'He visto cómo operas. Fatal. Pero tienes HAMBRE. Me gusta.',
      'Te abro mi ACADEMIA: trucos de trading y contactos que no salen en ninguna agenda.',
      'La tienes en la TIENDA (tecla T), categoría Academia. Recuerda: el dinero no se gana. Se MANIFIESTA.',
    ],

    // Lo que escribe por Mensajín (no se le puede contestar: no lee los mensajes, solo los manda)
    // when/delay: como js/data/chat.js ('bravo' = el día que se presenta)
    messages: [
      { id: 'b1', when: 'bravo', delay: 0, lines: ['¿CANSADO DE PERDER?', 'Soy BRAVO FINES. Mentor, emprendedor y padre de tres Lambos.', 'Mi ACADEMIA ya está en tu FUTURO.exe. TIENDA → ACADEMIA.', 'Empieza por la MENTALIDAD DE TIBURÓN. Todos los imperios empiezan por un tiburón.'] },
      { id: 'b2', when: 'bravo', delay: 4, lines: ['CONSEJO DEL DÍA: compra barato y vende caro.', 'De nada.'] },
      { id: 'b3', when: 'tele', delay: 3, lines: ['Los pobres ahorran.', 'Los ricos tienen un Lambo alquilado.', '¿Ya tienes el tuyo?'] },
      { id: 'b4', when: 'regalo2', delay: 3, lines: ['Hoy me he levantado a las 4:00.', 'He meditado, he corrido 10 km y he perdido $8,000.', 'Pero con MENTALIDAD.'] },
      { id: 'b5', when: 'movil', delay: 2, lines: ['¿Sabes leer la letra pequeña?', 'Yo tampoco. Por eso la enseño.', 'Nodo LEER LA LETRA PEQUEÑA. Solo en mi Academia.'] },
      { id: 'b9', when: 'regalo3', delay: 1, lines: ['¡NOTICIÓN! Soy EMBAJADOR de un casino: BETPLEY.', 'No sé si es legal. Pero salgo en el cartel.', 'Juega con mi jet. Está alquilado, así que date prisa.'] },
      { id: 'b6', when: 'regalo3', delay: 5, lines: ['¿El tipo de la capucha?', 'Sí. Le conozco.', 'Todos los gurús le debemos algo. No se lo digas.'] },
      { id: 'b7', when: 'regalo4', delay: 2, lines: ['Te voy a contar un secreto.', 'Mi Lambo es alquilado. Mi casa es alquilada.', 'Mi sonrisa... también.'] },
      { id: 'b8', when: 'g100000', delay: 1, lines: ['Trescientos mil. Ya eres casi como yo.', 'Eso no es un cumplido.'] },
    ],
  };
})(window.SN);
