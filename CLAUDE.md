# SALDO NEGRO

Roguelite de trading en pixel art: HTML, CSS y JS puros, sin dependencias ni compilación. Se abre con doble clic en
`index.html` (`file://`) y tiene que seguir funcionando así. Reglas del juego, estructura y pruebas: `README.md`.

Responde en español. Los textos del juego se escriben primero en español.

## Ramas
- `Web-2.0` es la rama de trabajo: los pull requests van hacia ella.
- `Web-MVP` es el respaldo estable: no se toca. `Unity-Port` es inestable: no se usa ni se mezcla.

## Commits
- Solo a nombre del autor del repo: sin `Co-Authored-By`, sin "Generated with" ni menciones a un asistente,
  tampoco en los pull requests.
- Título en español, informal, de 70 caracteres como máximo, sin punto final. Debajo, de 2 a 8 líneas que empiezan
  por `+ `, una por cambio conseguido (no por archivo). Si se arregló algo, decir qué fallaba.

## Diseño
- Primera persona siempre: el monitor en el centro y del protagonista solo se ven las manos. Las imágenes de
  referencia indican estilo, no composición. Antes de cambiar cámara o composición, preguntar.
- Los personajes que entran en la habitación van por detrás del monitor y de la mesa, con los brazos rectos.
- Todo se puede hacer solo con el ratón; las teclas son atajos y cada botón muestra la suya.
- Poco texto en pantalla: iconos, colores y palabras cortas. Se enseña haciendo.
- La PISTA de la gráfica tiene que ser legible y honesta.
- Los momentos grandes llevan cámara lenta, zoom e impacto.
- No poner un botón nuevo donde se acaba de pulsar otro (un doble clic lo activaría).
- El arte se dibuja por código, sin imágenes externas. El dinero va siempre en dólares enteros.

## Textos e idiomas
Hay 14 idiomas en `js/i18n/`. Al añadir o cambiar un texto, actualizar todos y pasar `node tools/i18n.js`, que avisa
de huecos, variables y letras sin dibujo.

## Pruebas
- Cambios pequeños: `node --check` del archivo y una comprobación puntual. Las pruebas `e2e` son lentas: solo tras
  cambios grandes, diciendo cuáles se pasaron.
- Cambios de reglas o equilibrio: `node tools/test/logic.test.js`.
- Las `e2e` buscan Chrome o Edge en rutas de Windows (`tools/test/cdp.js`): en Linux o en la nube no arrancan tal
  cual. Si no se pudieron pasar, decirlo.
- `e2e-music` y `e2e-desktop` pueden fallar si se lanzan todas a la vez: repetirlas aparte antes de buscar un error.
- Los clics se prueban con clics reales (`b.click`), no con `el.click()`.
