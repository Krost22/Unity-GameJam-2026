// Sprites pixel art pequeños (iconos, monedas, cursor). Cada uno es un dibujo en texto:
// una letra = un color de la paleta (ver SN.Px.KEY), '.' = transparente.
// Para reemplazarlos por arte final basta con cambiar estas filas o cargar una imagen con el mismo nombre.
(function (SN) {
  'use strict';
  const Px = SN.Px;

  const DEFS = {
    // Minimizar ventana (7x7): un marco con la ventana encogida abajo
    icoMin: ['wwwwwww', 'w.....w', 'w.....w', 'w.....w', 'w.www.w', 'w.www.w', 'wwwwwww'],
    // --- Escritorio del PC (16x16) y avatares del chat (12x12) ---
    icoChat: ['................', '................', '..kkkkkkkkkkkk..', '.khhhhhhhhhhhhk.', 'khhggggggggggggk', 'khgggggggggggGGk',
      'kgggwwggwwggwwGk', 'kgggwwggwwggwwGk', 'kggggggggggggGGk', '.kgggggggggGGGk.', '..kkkkkGGGkkkk..', '......kGGk......',
      '.....kGk........', '.....kk.........', '................', '................'],
    icoNotes: ['................', '..kkkkkkkkkkkk..', '..kkwkwkwkwkwk..', '..kuuuuuuuuuuk..', '..kuDDDDDDDDuk..', '..kuuuuuuuuuuk..',
      '..kuDDDDDDuuuk..', '..kuuuuuuuuuuk..', '..kuDDDDDDDDuk..', '..kuuuuuuuuuuk..', '..kuDDDDuuuuuk..', '..kuuuuuuuuuuk..',
      '..kuuuuuuuuuuk..', '..kkkkkkkkkkkk..', '................', '................'],
    icoTrash: ['................', '.....kkkkkk.....', '..kkkkkkkkkkkk..', '..kddddddddddk..', '..kkkkkkkkkkkk..', '...kdnndnndnk...',
      '...kdnndnndnk...', '...kdnndnndnk...', '...kdnndnndnk...', '...kdnndnndnk...', '...kdnndnndnk...', '...kdnndnndnk...',
      '....kkkkkkkk....', '................', '................', '................'],
    // Símbolos.txt: una hoja con un garabato que no es de este alfabeto
    icoSymbols: ['................', '..kkkkkkkkkkk...', '..kwwwwwwwwwkk..', '..kwwwwwwwwwkwk.', '..kwrwrwrwwwkkkk', '..kwrwrwrwwwwwk.', '..kwwrrrwwwwwwk.',
      '..kwwwrwwwwwwwk.', '..kwwrrrwwwwwwk.', '..kwrwrwrwwwwwk.', '..kwrwrwrwwwwwk.', '..kwwwwwwwwDDwk.', '..kwwwwwwwwwwwk.',
      '..kkkkkkkkkkkkk.', '................', '................'],
    // NULL.EXE (lo dan LOS DESFASADOS por partes): una consola negra con un cero tachado
    icoNull: ['................', '.kkkkkkkkkkkkkk.', '.kKKKKKKKKKKKKk.', '.kkkkkkkkkkkkkk.', '.kKKKKKKKKKKKKk.', '.kKKKKggggKKKKk.',
      '.kKKKgKKKggKKKk.', '.kKKKgKKgKgKKKk.', '.kKKKgKgKKgKKKk.', '.kKKKggKKKgKKKk.', '.kKKKKggggKKKKk.', '.kKKKKKKKKKKKKk.',
      '.kKgKKKKKKKKKKk.', '.kKKKKKKKKKKKKk.', '.kkkkkkkkkkkkkk.', '................'],
    // TÚ: el mercado del final, con la cara del protagonista (pelo oscuro y sudadera)
    avaTu: ['...KKKKKK...', '..KKKKKKKK..', '..KKKKKKKKK.', '..Kssssssk..', '..sskssksS..', '..sssssssS..', '..sssrrssS..',
      '...ssssSS...', '....SSSS....', '..cccccccc..', '.cccccccccc.', '.cccccccccc.'],
    // La pala (el regalo de compensación... y lo único que no se embarga)
    pala: ['...kkkkkk...', '...kOooOk...', '...kkookk...', '.....kok....', '.....kok....', '.....kok....', '.....kok....',
      '.....kok....', '.....kok....', '...kkkkkkk..', '..klllllllk.', '..klwlllllk.', '..kllllllk..', '...klllllk..', '....klllk...', '.....kkk....'],
    // LOS DESFASADOS: una capucha vacía (no se le ve la cara)
    avaSer: ['....kkkk....', '...kllllk...', '..kllllllk..', '..klKKKKlk..', '..lKKKKKKl..', '..lKKyyKKl..', '..lKKKKKKl..',
      '..llKKKKll..', '.kllllllllk.', '.kllllllllk.', 'kllllllllllk', 'kllllllllllk'],
    // --- Los dos dineros y los medidores (8x8 y 10x8) ---
    drop: ['...bb...', '...bc...', '..bccc..', '..bccc..', '.bccccC.', '.bbcccC.', '.ccccCC.', '..CCCC..'],
    eye: ['..kkkkkk..', '.kwwwwwwk.', 'kwwwrrwwwk', 'kwwrKKrwwk', 'kwwrKKrwwk', 'kwwwrrwwwk', '.kwwwwwwk.', '..kkkkkk..'],
    head: ['..ZZZZZZ..', '.ZZZZZZZZ.', '.ZssssssZ.', '.sKKssKKS.', '.ssssssSS.', '.sKwKwKwS.', '..sKKKKS..', '...SSSS...'],
    // --- Academia de Bravo Fines (12x12) ---
    calculadora: ['..kkkkkkkk..', '..kllllllk..', '..klhhhhlk..', '..klhhhhlk..', '..kllllllk..', '..klwlwlrk..', '..kllllllk..',
      '..klwlwlrk..', '..kllllllk..', '..klwlwlgk..', '..kllllllk..', '..kkkkkkkk..'],
    maletin: ['............', '....kkkk....', '....k..k....', '.kkkkkkkkkk.', '.kooooooook.', '.koOOOOOOok.', '.koOyOOyOok.',
      '.kkkkkkkkkk.', '.koOOOOOOok.', '.kOOOOOOOOk.', '.kkkkkkkkkk.', '............'],
    corona: ['............', 'k....kk....k', 'yk..kyyk..ky', 'yyk.kyyk.kyy', 'yyykyyyykyyy', 'yuyyyuuyyyuy', 'yyyyyyyyyyyy',
      'yrryybbyyrry', 'yyyyyyyyyyyy', 'YYYYYYYYYYYY', 'kkkkkkkkkkkk', '............'],
    gafas: ['............', '............', '............', 'kkkkkkkkkkkk', 'kcCKKkkcCKKk', 'kCKKKkkCKKKk', 'kKKKKk.kKKKk',
      '.kKKk...kKk.', '..kk.....k..', '............', '............', '............'],
    pata: ['....yy......', '...y..y.....', '....yy......', '....kk......', '...kwwk.....', '...kwwk.....', '...kwwwk....',
      '...kwwwwk...', '...kwwwwwk..', '...kwpwpwk..', '....kwwwk...', '.....kkk....'],
    lavadora: ['.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwrwgwwwwk.', '.kkkkkkkkkk.', '.kwwkkkkwwk.', '.kwkccbckwk.', '.kwkcccckwk.',
      '.kwkcbcckwk.', '.kwwkkkkwwk.', '.kwwwwwwwwk.', '.kkkkkkkkkk.', '............'],
    tiburon: ['............', '.....k......', '....kck.....', '...kccck....', '..kccccck..k', '.kccccccckck', 'kcwcccccccck',
      'kccccccccck.', '.kbbbbbbbck.', '..kkkkkkkk..', '............', '............'],
    robot: ['.....kk.....', '.....cc.....', '..kkkkkkkk..', '..kwwwwwwk..', '..kwckkcwk..', '..kwwwwwwk..', '..kwkkkkwk..',
      '..kkkkkkkk..', '.kkcccccckk.', '.k.cccccc.k.', '...kk..kk...', '............'],
    tienda: ['............', '.rwrwrwrwrw.', '.rwrwrwrwrw.', '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwkkwwkkwk.', '.kwkbwwkbwk.',
      '.kwkkwwkkwk.', '.kwwwkkwwwk.', '.kwwwkkwwwk.', '.kkkkkkkkkk.', '............'],
    documento: ['..kkkkkkk...', '..kwwwwwkk..', '..kwDDDwwk..', '..kwwwwwwk..', '..kwDDDDwk..', '..kwwwwwwk..', '..kwDDDDwk..',
      '..kwwwwwwk..', '..kwDDwrrk..', '..kwwwwrrk..', '..kkkkkkkk..', '............'],
    camion: ['............', '............', 'kkkkkkkk....', 'kwwwwwwkkkk.', 'kwrwrwwkcck.', 'kwwwwwwkcckk', 'kwwwwwwkkkkk',
      'kkkkkkkkkkkk', '.kkk...kkk..', '.kDk...kDk..', '............', '............'],
    avaKevo: ['...rrrrrr...', '..rrrrrrrr..', '..RRRRRRRRRR', '..kssssssk..', '..sskssksS..', '..sssssssS..', '..ssszzssS..',
      '...ssssSS...', '....SSSS....', '..oooooooo..', '.oooooooooo.', '.oooooooooo.'],
    // --- 1.6.1: iconos de la Tienda y la Academia (12x12, se ven al doble) ---
    taza: ['............', '..kkkkkkk...', '..kwwwwwk...', '..kwrwwwkkk.', '..kwwwwwk.k.', '..kwwrwwk.k.', '..kwwwwwkkk.', '..kwwwwwk...', '..kdddddk...', '...kkkkk....', '............', '............'],
    planta: ['.....gg.....', '...g.gG.g...', '..gG.gG.Gg..', '...gGgGgG...', '....gGgG....', '.....GG.....', '...kkkkkk...', '...kooook...', '...kOooOk...', '....kOOk....', '....kkkk....', '............'],
    lampara: ['.....kk.....', '....kkkk....', '...kyyyyk...', '..kyuuuyyk..', '..kyuuuyyk..', '..kYyyyyYk..', '..kyuuuyyk..', '..kYyyyyYk..', '...kyyyyk...', '....kkkk....', '.....kk.....', '............'],
    poster: ['.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwRRRRRRwk.', '.kwwwwwwwwk.', '.kwyyyyyywk.', '.kwyYYYYywk.', '.kwyyyyyywk.', '.kwwwwwwwwk.', '.kwDDDDDDwk.', '.kwwwwwwwwk.', '.kkkkkkkkkk.', '............'],
    alfombra: ['............', '............', '............', 'kkkkkkkkkkkk', 'kcccccccccck', 'kccccccbbcck', 'kcccccbkkbck', 'kccccccbbcck', 'kcccccccccck', 'kkkkkkkkkkkk', '............', '............'],
    teclado: ['............', '............', '............', 'kkkkkkkkkkkk', 'krwgwcwywpwk', 'kwwwwwwwwwwk', 'kwgwrwywcwwk', 'kwwwwwwwwwwk', 'kwwkkkkkkwwk', 'kkkkkkkkkkkk', '............', '............'],
    cascos: ['...kkkkkk...', '..kllllllk..', '.kl......lk.', '.kl......lk.', 'kl........lk', 'kl........lk', 'kkk......kkk', 'krrk....krrk', 'krrk....krrk', 'krrk....krrk', '.kk......kk.', '............'],
    toro: ['k..........k', 'Yk........kY', '.Yk......kY.', '..yyyyyyyy..', '.yyuyyyyuyy.', '.yykyyyykyy.', '.yyyyyyyyyy.', '..yyyrryyy..', '...yyyyyy...', '..kYYYYYYk..', '..kkkkkkkk..', '............'],
    tele: ['............', 'kkkkkkkkkkkk', 'kCCCCCCCCCCk', 'kCbbCCCCCCCk', 'kCbCCCCCCCCk', 'kCCCCCCCCCCk', 'kCCCCCCCCCCk', 'kCCCCCCCCCCk', 'kkkkkkkkkkkk', '.....kk.....', '...kkkkkk...', '............'],
    movil: ['...kkkkkk...', '...kbbbbk...', '...kbcbbk...', '...kbbbbk...', '...kbbcbk...', '...kbbbbk...', '...kbbbbk...', '...kbcbbk...', '...kbbbbk...', '...kkkkkk...', '...kkwwkk...', '....kkkk....'],
    moto: ['............', '......kkk...', '.....krrrk..', '..kkkrrrrkk.', '.krrrrrrrrk.', 'kkkkkkkkkkkk', '.kk.....kk..', 'kllk...kllk.', 'klwlk.klwlk.', 'kllk...kllk.', '.kk.....kk..', '............'],
    reloj: ['....kkkk....', '....kYYk....', '...kkkkkk...', '..kyyyyyyk..', '.kywwwwwwyk.', '.kywwkwwwyk.', '.kywwkkkwyk.', '.kywwwwwwyk.', '..kyyyyyyk..', '...kkkkkk...', '....kYYk....', '....kkkk....'],
    maneki: ['.k.......k..', '.kk.....kk..', '.kwkkkkkwk..', '.kwwwwwwwk..', '.kwkwwwkwk..', '.kwwwrwwwk..', '.kwwwwwwwk.k', '..kwwwwwk.kw', '.kwwyywwwkwk', '.kwwwwwwwkk.', '.kwwwwwwwk..', '..kkkkkkk...'],
    herradura: ['..kkk..kkk..', '.kyyk..kyyk.', '.kyuk..kuyk.', 'kyyk....kyyk', 'kyuk....kuyk', 'kyyk....kyyk', 'kyyk....kyyk', 'kyyyk..kyyyk', '.kyyykkkyyk.', '..kyyyyyyk..', '...kkkkkk...', '............'],
    billete: ['............', '............', 'kkkkkkkkkkkk', 'kgggggggggGk', 'kgGgggkkkgGk', 'kgggggggkgGk', 'kggggggkggGk', 'kgGggggkggGk', 'kggggggkggGk', 'kkkkkkkkkkkk', '............', '............'],
    ficha: ['....kkkk....', '..kkwrrwkk..', '.kwrrrrrrwk.', '.krrwwwwrrk.', 'kwrwrrrrwrwk', 'krrwrwwrwrrk', 'krrwrwwrwrrk', 'kwrwrrrrwrwk', '.krrwwwwrrk.', '.kwrrrrrrwk.', '..kkwrrwkk..', '....kkkk....'],
    casa: ['.....kk.....', '....koOk....', '...koooOk...', '..koooooOk..', '.koooooooOk.', 'kkkkkkkkkkkk', '.kwwwwwwwwk.', '.kwccwwbbwk.', '.kwccwwbbwk.', '.kwwwwwbbwk.', '.kwwwwwbbwk.', '.kkkkkkkkkk.'],
    estrella: ['.....yy.....', '.....yy.....', '....yuuy....', 'yyyyyuuyyyyy', '.yuuuuuuuuy.', '..yuuuuuuy..', '...yuuuuy...', '...yuyyuy...', '..yuy..yuy..', '..yy....yy..', '.y........y.', '............'],
    flecha: ['.....kk.....', '....kggk....', '...kgggGk...', '..kggggGGk..', '.kkkgggGkkk.', '...kgggGk...', '...kgggGk...', '...kgggGk...', '...kgggGk...', '...kkkkkk...', '............', '............'],
    llave: ['............', '.kkkk.......', 'kyyyyk......', 'kyk.yk......', 'kyyyykkkkkkk', '.kkkkyyyyyyk', '.....kkykyk.', '.......k.k..', '............', '............', '............', '............'],
    gema: ['............', '...kkkkkk...', '..kbbcbbck..', '.kbbcbbcbck.', 'kkkkkkkkkkkk', '.kcbbcbbcCk.', '..kcbcbbCk..', '...kcbbCk...', '....kcCk....', '.....kk.....', '............', '............'],
    grafica: ['............', '............', '.........kk.', '........kgk.', '.....kk.kgk.', '.....kgkkgk.', '..kk.kgkkgk.', '..kgkkgkkgk.', 'kkkgkkgkkgkk', 'kkkkkkkkkkkk', '............', '............'],
    cofre: ['............', '............', '..kkkkkkkk..', '.kOooooooOk.', 'kOooooooooOk', 'kkkkkyykkkkk', 'kOooykkyooOk', 'kOoooyyoooOk', 'kOooooooooOk', 'kkkkkkkkkkkk', '............', '............'],
    contacto: ['............', '..kkk...kkk.', '.ksssk.ksssk', '.ksksk.ksksk', '.ksssk.ksssk', '..kkk...kkk.', '.kccck.krrrk', '.kccck.krrrk', '.kccck.krrrk', '.kkkkk.kkkkk', '............', '............'],
    // --- Mercados (12x12) ---
    salud: [
      '...kkkkkk...',
      '...khhhgk...',
      '...khgggk...',
      'kkkkhgggkkkk',
      'khhhhggggggk',
      'khgggggggggk',
      'khgggggggGGk',
      'kGGGgggGGGGk',
      'kkkkgggGkkkk',
      '...kgggGk...',
      '...kGGGGk...',
      '...kkkkkk...',
    ],
    tecno: [
      '..y.y..y.y..',
      '.kkkkkkkkkk.',
      'ykcccccccCky',
      '.kcbbbbbbCk.',
      'ykcbkkkkbCky',
      '.kcbkyykbCk.',
      'ykcbkyykbCky',
      '.kcbkkkkbCk.',
      'ykcbbbbbbCky',
      '.kCCCCCCCCk.',
      '.kkkkkkkkkk.',
      '..y.y..y.y..',
    ],
    negocios: [
      '.kkkkkkkkkk.',
      'kowowowowowk',
      'kowowowowowk',
      'kkkkkkkkkkkk',
      '.kwwwwwwwwk.',
      '.kwkkkwkkkk.',
      '.kwkbkwkggk.',
      '.kwkkkwkggk.',
      '.kwwwwwkgyk.',
      '.kwwwwwkggk.',
      '.kdddddkggk.',
      'kkkkkkkkkkkk',
    ],
    mineria: [
      '......w.....',
      '.....www....',
      '..kkkkwkk...',
      '.kuuuuuuuk..',
      'kyyyyyyyyYk.',
      'kYYYYYYYYYk.',
      'kkkkkkkkkkkk',
      'kuuuuukuuuuk',
      'kyyyyYkyyyyk',
      'kyyyyYkyyyYk',
      'kYYYYYkYYYYk',
      'kkkkkkkkkkkk',
    ],
    // --- Mercados negros (12x12): el mismo sector, con calavera ---
    saludNegro: [
      '...kkkkkk...',
      '...kRRRRk...',
      '...kkkkkk...',
      '..kllllllk..',
      '..kwwwwwwk..',
      '..kwkwwkwk..',
      '..kwkwwkwk..',
      '..kwwwwwwk..',
      '..klwkkwlk..',
      '..kllllllk..',
      '..kllllllk..',
      '...kkkkkk...',
    ],
    tecnoNegro: [
      '..r.r..r.r..',
      '.kkkkkkkkkk.',
      'rklllllllKkr',
      '.klwwwwwwKk.',
      'rklwkwwkwKkr',
      '.klwkwwkwKk.',
      'rklwwwwwwKkr',
      '.kllwkkwlKk.',
      'rklllllllKkr',
      '.kKKKKKKKKk.',
      '.kkkkkkkkkk.',
      '..r.r..r.r..',
    ],
    negociosNegro: [
      '.kkkkkkkkkk.',
      'kRkRkRkRkRkk',
      'kRkRkRkRkRkk',
      'kkkkkkkkkkkk',
      '.kllllllllk.',
      '.kDDDDDDDDk.',
      '.kllllllllk.',
      '.kDDDDDDDDk.',
      '.kllllllllk.',
      '.kDDDrrDDDk.',
      '.kllllllllk.',
      'kkkkkkkkkkkk',
    ],
    mineriaNegro: [
      '...kkkkkk...',
      '..kwwwwwwk..',
      '.kwwwwwwwwk.',
      '.kwkkwwkkwk.',
      '.kwkkwwkkwk.',
      '.kwwwwwwwwk.',
      '..kwwkkwwk..',
      '...kwkwkk...',
      '..kkkkkkkk..',
      '.kuyyykuyyk.',
      'kyyyYkyyyYk.',
      'kkkkkkkkkkk.',
    ],
    lock: [
      '..kkkk..',
      '.kk..kk.',
      '.k....k.',
      '.k....k.',
      'kkkkkkkk',
      'kyyyyyyk',
      'kyyykyyk',
      'kyyykyyk',
      'kYYYYYYk',
      'kkkkkkkk',
    ],
    // --- Mejoras (12x12) ---
    multi: [
      '............',
      '.kkk....kkk.',
      '.krrk..krrk.',
      '.kRrrkkrrRk.',
      '..kRrrrrRk..',
      '...kRrrRk...',
      '...krrrrk...',
      '..krrRRrrk..',
      '.krrRkkRrrk.',
      '.krRk..kRrk.',
      '.kkk....kkk.',
      '............',
    ],
    trebol: [
      '..kk..kk....',
      '.khgkkhgk...',
      '.kgggggGk...',
      'kkgggggGkk..',
      'khgggggggGk.',
      'kgGGgggGGGk.',
      '.kkkgggkkk..',
      '...kGGGk....',
      '....kGk.....',
      '.....kGk....',
      '......kGk...',
      '.......k....',
    ],
    caja: [
      '............',
      '..kkkkkkkk..',
      '.kuuuuuuuuk.',
      '.kyyyyyyyYk.',
      '.kkkkkkkkkk.',
      '.kuuuuuuuuk.',
      '.kyyyyyyyYk.',
      '.kkkkkkkkkk.',
      '.kuuuuuuuuk.',
      '.kyyyyyyyYk.',
      '.kYYYYYYYYk.',
      '..kkkkkkkk..',
    ],
    lupa: [
      '..kkkk......',
      '.kbbwbk.....',
      'kbbwbbbk....',
      'kbwbbbbk....',
      'kbbbbbCk....',
      'kbbbbCCk....',
      '.kCCCCk.....',
      '..kkkkok....',
      '......kok...',
      '.......kok..',
      '........kok.',
      '.........kk.',
    ],
    escudo: [
      '.kkkkkkkkkk.',
      '.kqqqqqqqok.',
      '.kqoooooOok.',
      '.kqoooooOok.',
      '.kqoooooOok.',
      '.kqoooooOok.',
      '..kqooooOk..',
      '..kqoooOOk..',
      '...kqoOOk...',
      '....kOOk....',
      '.....kk.....',
      '............',
    ],
    // --- Iconos de navegación (10x10): mejoras, noticias, tienda ---
    wrench: ['.......kk.', '......kwwk', '.....kwkk.', '....kwwk..', '...kwwk...', '..kwwk....', '.kwwk.....', 'kwwk......', 'kwk.......', 'kk........'],
    news: ['kkkkkkkkk.', 'kwwwwwwwkk', 'kwcccwwwkk', 'kwcccwwwkk', 'kwwwwwwwkk', 'kwdddddwkk', 'kwwwwwwwkk', 'kwdddddwkk', 'kwwwwwwwk.', '.kkkkkkkk.'],
    cart: ['kk........', '.k........', '.kkkkkkkkk', '.kyyyyyyk.', '..kyyyyyk.', '..kyyyyk..', '..kkkkkk..', '...k...k..', '..kkk.kkk.', '...k...k..'],
    // --- Calavera de la liquidación (7x6) y llama de la racha (7x8) ---
    skull: ['.kkkkk.', 'kwwwwwk', 'kwkwkwk', 'kwwwwwk', '.kwkwk.', '..kkk..'],
    // --- Moneda girando (8x8, 4 fotogramas) ---
    coin0: ['..kkkk..', '.kuuuyk.', 'kuyyyyYk', 'kuyYyyYk', 'kuyYyyYk', 'kuyyyyYk', '.kyYYYk.', '..kkkk..'],
    coin1: ['...kkk..', '..kuyYk.', '.kuyyYk.', '.kuyYYk.', '.kuyYYk.', '.kuyyYk.', '..kYYk..', '...kkk..'],
    coin2: ['...kk...', '...kYk..', '...kYk..', '...kYk..', '...kYk..', '...kYk..', '...kYk..', '...kk...'],
    coin3: ['..kkk...', '.kuyYk..', '.kuyyYk.', '.kuYyYk.', '.kuYyYk.', '.kuyyYk.', '..kYYk..', '..kkk...'],
    // --- FUTURO.exe ---
    app: ['..kkkk..', '.kyggyk.', 'kyggggyk', 'kyyggyyk', 'kyyggyyk', 'kyyggyyk', '.kyyyyk.', '..kkkk..'],
    appBig: [
      '....kkkkkkkk....',
      '..kkyyyyyyyykk..',
      '.kyyuuuuyyyyyyk.',
      '.kyuyyyhgyyyyYk.',
      'kyuyyyhgggyyyyYk',
      'kyuyyhgggggyyyYk',
      'kyyyyyyggyyyyyYk',
      'kyyyyyyggyyyyyYk',
      'kyyyyyyggyyyyyYk',
      'kyyyykyggykyyyYk',
      'kyyyyykggkyyyyYk',
      '.kyyyyykkyyyyYk.',
      '.kYyyyyyyyyyYYk.',
      '..kkYYYYYYYYkk..',
      '....kkkkkkkk....',
      '................',
    ],
    // --- Cursor del ratón (9x13) ---
    cursor: [
      'k........',
      'kk.......',
      'kwk......',
      'kwwk.....',
      'kwwwk....',
      'kwwwwk...',
      'kwwwwwk..',
      'kwwwwwwk.',
      'kwwwwkkkk',
      'kwkwwk...',
      'kk.kwwk..',
      'k...kwk..',
      '.....k...',
    ],
    pointer: [
      '...kk....',
      '..kwwk...',
      '..kwwk...',
      '..kwwkkk.',
      '..kwwkwwk',
      'kkkwwwwwk',
      'kwkwwwwwk',
      'kwwwwwwwk',
      '.kwwwwwwk',
      '..kwwwwk.',
      '...kwwwk.',
      '...kkkkk.',
      '.........',
    ],
  };

  // Banderas de los idiomas (Ajustes, js/core/i18n.js): 17x11, borde con las esquinas recortadas y 15x9 por dentro.
  // Llevan su propia paleta (rojo, azul y negro de bandera), un poco más viva que la del juego para que se reconozcan.
  const FLAG_PAL = { k: '#0E0A1C', K: '#2F2249', r: '#E8384F', R: '#A8213F', w: '#F8F4FF', b: '#2F4FC2', B: '#2A7DD1',
    y: '#FFD34E', Y: '#E39A2D', g: '#1E9A5C' };
  const FLAG_INNER = {
    es: ['rrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrr', 'yyyyyyyyyyyyyyy', 'yyyRYRyyyyyyyyy', 'yyyRYRyyyyyyyyy', 'yyyyRyyyyyyyyyy', 'yyyyyyyyyyyyyyy', 'rrrrrrrrrrrrrrr', 'rrrrrrrrrrrrrrr'],
    us: ['bwbwbwbrrrrrrrr', 'bbwbwbbwwwwwwww', 'bwbwbwbrrrrrrrr', 'bbwbwbbwwwwwwww', 'bwbwbwbrrrrrrrr', 'wwwwwwwwwwwwwww', 'rrrrrrrrrrrrrrr', 'wwwwwwwwwwwwwww', 'rrrrrrrrrrrrrrr'],
    br: ['gggggggyggggggg', 'gggggyyyyyggggg', 'gggyyybbbyyyggg', 'gyyyybbbwwyyyyg', 'yyyyywwwbbyyyyy', 'gyyyybbbbbyyyyg', 'gggyyybbbyyyggg', 'gggggyyyyyggggg', 'gggggggyggggggg'],
    fr: Array(9).fill('bbbbbwwwwwrrrrr'),
    de: [...Array(3).fill('KKKKKKKKKKKKKKK'), ...Array(3).fill('rrrrrrrrrrrrrrr'), ...Array(3).fill('yyyyyyyyyyyyyyy')],
    it: Array(9).fill('gggggwwwwwrrrrr'),
    ro: Array(9).fill('bbbbbyyyyyrrrrr'),
    pl: [...Array(4).fill('wwwwwwwwwwwwwww'), ...Array(5).fill('rrrrrrrrrrrrrrr')],
    tr: ['rrrrrrrrrrrrrrr', 'rrrrwwwrrrrrrrr', 'rrrwwrrrrrrrrrr', 'rrwwrrrrrwrrrrr', 'rrwwrrrrwwwrrrr', 'rrwwrrrrrwrrrrr', 'rrrwwrrrrrrrrrr', 'rrrrwwwrrrrrrrr', 'rrrrrrrrrrrrrrr'],
    nl: [...Array(3).fill('rrrrrrrrrrrrrrr'), ...Array(3).fill('wwwwwwwwwwwwwww'), ...Array(3).fill('bbbbbbbbbbbbbbb')],
    se: ['BBBBByBBBBBBBBB', 'BBBBByBBBBBBBBB', 'BBBBByBBBBBBBBB', 'BBBBByBBBBBBBBB', 'yyyyyyyyyyyyyyy', 'BBBBByBBBBBBBBB', 'BBBBByBBBBBBBBB', 'BBBBByBBBBBBBBB', 'BBBBByBBBBBBBBB'],
    cz: ['bwwwwwwwwwwwwww', 'bbbwwwwwwwwwwww', 'bbbbwwwwwwwwwww', 'bbbbbbwwwwwwwww', 'bbbbbbbwwwwwwww', 'bbbbbbrrrrrrrrr', 'bbbbrrrrrrrrrrr', 'bbbrrrrrrrrrrrr', 'brrrrrrrrrrrrrr'],
    id: [...Array(4).fill('rrrrrrrrrrrrrrr'), ...Array(5).fill('wwwwwwwwwwwwwww')],
    // la senyera: cuatro barras rojas sobre amarillo
    ca: Array.from({ length: 9 }, (_, i) => (i % 2 ? 'rrrrrrrrrrrrrrr' : 'yyyyyyyyyyyyyyy')),
  };
  const FLAGS = {};
  for (const [id, rows] of Object.entries(FLAG_INNER)) FLAGS[id] = ['.' + 'k'.repeat(15) + '.', ...rows.map((r) => 'k' + r + 'k'), '.' + 'k'.repeat(15) + '.'];

  const cache = {};
  const urls = {};
  SN.Sprites = {
    DEFS,
    FLAGS,
    // La bandera de un idioma (su campo flag), lista para el DOM
    flag(id, scale = 1) {
      const k = 'flag:' + id;
      if (!cache[k]) cache[k] = Px.fromRows(FLAGS[id] || FLAGS.es, FLAG_PAL);
      const c = Px.scaled(cache[k], scale);
      c.className = 'flag';
      c.style.width = c.width + 'px';
      c.style.height = c.height + 'px';
      return c;
    },
    get(name) {
      // (los iconos que se dibujan por código se apuntan como función: js/render/casino-art.js)
      if (!cache[name]) cache[name] = typeof DEFS[name] === 'function' ? DEFS[name]() : Px.fromRows(DEFS[name]);
      return cache[name];
    },
    // Data URL escalada (fondos CSS, cursores)
    url(name, scale = 1) {
      const k = name + '@' + scale;
      if (!urls[k]) urls[k] = Px.scaled(this.get(name), scale).toDataURL();
      return urls[k];
    },
    // Canvas pequeño listo para insertar en el DOM
    node(name, scale = 1) {
      const src = this.get(name);
      const c = Px.scaled(src, scale);
      c.style.width = c.width + 'px';
      c.style.height = c.height + 'px';
      return c;
    },
    coinFrame(t) { return this.get('coin' + (Math.floor(t) % 4)); },
  };
})(window.SN);
