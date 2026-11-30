# Plan de lanzamiento · del 29-11 al 11-12-2026

**Estado:** propuesto el 29-11-2026. El 29-11 Luis vio la portada nueva
funcionando en su ordenador y dijo «me gusta, sigue»: en marcha. El avance de
cada paso está al final, en «Diario».
El detalle técnico de cada tarea sigue en [PLAN-1.0.md](PLAN-1.0.md); esto es
el mapa corto.

## La idea, en una frase

El 11 de diciembre, quien abra Exile Copilot ve **una sola cosa: un Mentor de
PoE2 al que preguntarle**. Todo lo demás sigue existiendo, pero detrás.

No es una idea nueva: es la primera línea del plan del 24-11 («el producto es
el mentor; la web es su memoria»). Lo que cambia es que la puerta de entrada se
adelanta de enero a antes del lanzamiento.

## Por qué

- Luis, el 29-11: «tiene demasiadas cosas… hay cosas repetidas… no sabría
  navegar bien por la página». Y lo que quiere: «una IA que supiese más que
  cualquiera de PoE2 y que supiese contestarte a cualquier cosa que necesites
  para hacer tu build».
- Contado el 29-11 con el personaje de ejemplo: la portada tiene 16 sitios
  donde pulsar; Personaje, 45; Plan, 35; Crafting, 28; Guías, 76.
- Última semana medida (hasta el 22-11): 204 visitantes, vuelven 13, y el
  Mentor recibió 5 preguntas.

## Qué verá quien entre

1. Una caja: «Pregúntale al Mentor». Se escribe una duda o se pega una pieza.
2. Tres ejemplos para pulsar.
3. Dos enlaces pequeños: «Guía de tu acto» y «Más herramientas».

Nada más en la primera pantalla.

## Qué pasa con lo que ya hay

Nada se borra. Cambia dónde está.

| Lo que hay | Dónde queda |
| --- | --- |
| Mentor | La puerta. Una sola (hoy tiene tres: caja, botón de arriba y mascota) |
| Guías por acto | A un enlace de la portada. Es lo que más usa hoy la gente |
| Elegir habilidad y «Monta tu build», gema de asistencia, «¿Me sirve esta pieza?», comparar dos piezas, «¿qué mejoro?», árbol de pasivas | Lo contesta el Mentor, o te lleva él. También en «Más herramientas», con un solo nombre cada una |
| Personaje (equipo, PoB2), Plan y mercado, Crafting básico | En «Más herramientas» |
| Planificadores de crafteo, Essences y Alloys, diario, historial y decisiones | Guardado. No se enseña hasta después del lanzamiento |

## Los pasos

Cada paso se hace en el ordenador de Luis, él lo prueba y solo entonces se
publica. Si uno no convence, no se publica y la web sigue como está.

| Cuándo | Paso | Qué queda hecho |
| --- | --- | --- |
| 29-11 | 0. Punto de vuelta | La web de hoy marcada para poder volver en cinco minutos. Y la prueba con IA que estaba pendiente |
| 29-11 | 1. Una sola puerta | **Hecho y publicado el 29-11.** Portada nueva. El Mentor contesta aunque no tengas personaje. Pegar una pieza en la caja funciona |
| 29-11 | V. La ventanita, en pruebas | **Hecho y publicado.** Instalador 0.1.1 probado (instalar, actualizarse y desinstalar) y su tarjeta en la web con los avisos (29-11). El 30-11 se subió el instalador a GitHub y la tarjeta ya enseña «Descargar para Windows (versión 0.1.1)». Falta que la instale otra persona (paso 4) |
| 29-11 | 2. Quitar lo repetido | **Hecho y publicado el 29-11**, adelantado. Una puerta al Mentor, un solo «¿qué mejoro?», un solo sitio para mirar piezas. Lo que no se tocó ese día se repasó el 30-11 (ver el diario) |
| 5 y 6-12 | 3. Las 30 preguntas del primer día | Lista de lo que preguntará alguien el día 11. Se prueban una a una. Lo que falle se arregla, o el Mentor dice claro «esto aún no lo sé» y a dónde ir |
| 5 al 7-12 | 4. Gente real | Dos o tres personas que no conozcan la web (Gabo, por ejemplo) la usan y Luis mira sin ayudar. Una de ellas instala también la ventanita |
| 7-12 | 5. Arreglos | Lo que haya salido de los pasos 3 y 4 |
| 8-12 | Congelar | Batería completa. Desde aquí, solo fallos |
| 11-12 | Día de la 1.0 | Primero los datos del juego al día ([DIA-DE-LA-1.0.md](DIA-DE-LA-1.0.md)), después avisar (`docs/promo/lanzamiento-1.0.md`) |
| 11 al 25-12 | Medir | Cada pregunta que el Mentor no sepa es lo siguiente que se le enseña |

## La ventanita

Añadida al plan el 29-11 con el «sí, métela» de Luis. Jugando los interludios
dijo: «lo que más me gusta y estoy usando más es el overlay… porque el mentor
está a años luz de estar terminado». Es la pieza que él mismo usa mientras
juega, y hoy nadie más puede tenerla.

- **Qué es:** una ventana pequeña encima del juego que sigue la zona donde
  estás y te dice el paso de la guía (actos 1 a 4 y los tres interludios).
  Solo lee el registro del juego (`Client.txt`); no toca el juego ni manda
  nada.
- **Qué significa «en pruebas»:** se ofrece como descarga aparte, con sus
  avisos a la vista, y no es la puerta de la web. Solo está en español.
- **Lo que hay que hacer:**
  1. Instalador nuevo con los arreglos de estos días. Probar lo que nunca se
     probó: instalarla, que se actualice sola y desinstalarla.
  2. Alojarlo. Son unos 120 MB: no cabe en el repositorio de la web. Lo más
     simple es una «release» de GitHub; la ventanita instalada miraría ahí las
     versiones nuevas.
  3. Una página en la web: qué hace, el botón de descarga, el aviso de Windows
     y qué lee.
  4. Que la instale otra persona antes del día 11.
- **Sigue sin hacerse antes del lanzamiento:** el Mentor dentro de la
  ventanita.

## Los semáforos

- **Tras el paso 1:** Luis miró la portada nueva el 29-11 y dijo «me gusta,
  sigue». Pasado.
- **Tras el paso 3 (6-12):** si el Mentor contesta bien menos de 20 de las 30
  preguntas, la portada sale con dos puertas del mismo tamaño (Mentor y guías)
  en vez de solo el Mentor.
- **La ventanita (7-12):** si a quien la pruebe no le arranca, o el instalador
  falla, su página se queda sin enlazar desde la portada el día 11. La web no
  depende de ella.

## Lo que puede salir mal

| Riesgo | Qué se hace |
| --- | --- |
| El Mentor no sabe algo el día 11 | Lo dice sin inventar y manda a la guía o a la herramienta. La pregunta queda apuntada |
| Se acaba la IA gratis (unas 60 respuestas redactadas al día) | El Mentor sigue contestando con las reglas, en frases fijas. Decide Luis si paga una IA con tope de gasto |
| La 1.0 cambia gemas, árbol o actos | Ensayado el 25-11: los datos se ponen al día en unos minutos; las guías se repasan a mano |
| El cambio rompe algo | Vuelta al punto marcado el 29-11 |
| Windows avisa al instalar la ventanita («Windows protegió su PC») | No está firmada: quitar el aviso cuesta un certificado de pago. La página lo dice antes de descargar y explica cómo seguir. Decide Luis si algún día se paga |
| La ventanita falla en otro ordenador | Solo la ha usado Luis. Por eso la prueba otra persona antes del día 11 y va marcada «en pruebas» |

## Lo que no se hace antes del 11-12

- Encender los planificadores de crafteo ni Essences y Alloys.
- Herramientas nuevas.
- El Mentor dentro de la ventanita.
- Convertir cada herramienta en una conversación completa. Eso es de enero:
  antes del lanzamiento el Mentor contesta lo que ya sabe y te lleva a la
  herramienta.

## Lo que le toca a Luis

1. ~~Decir sí o no a este plan y probar la portada nueva.~~ Hecho el 29-11.
2. ~~Para la ventanita: crear en GitHub la «release» con los tres archivos.~~
   Hecho el 30-11 (la subió Claude con la herramienta `gh`, con la sesión
   que abrió Luis).
3. Entre el 5 y el 7-12: buscar dos o tres personas y mirar cómo usan la web.
   Una de ellas instala la ventanita.
4. Decidir si se paga una IA con tope el día del lanzamiento.
5. Lo que ya estaba pendiente: la copia de seguridad en R2, el enlace de
   Ko-fi y el repositorio privado para la versión de septiembre.

## Cómo sabremos si ha funcionado

El 25-12 se miran tres números y se comparan con los del 22-11:

| | 22-11 | 25-12 |
| --- | --- | --- |
| Visitantes en una semana | 204 | |
| Cuántos vuelven | 13 | |
| Preguntas al Mentor en una semana | 5 | |

Y uno nuevo: de cada diez preguntas, a cuántas contestó «no lo sé».

## Diario

### 29-11 · Paso 1, una sola puerta

- La portada sin personaje es la tarjeta del Mentor: título, caja, tres
  preguntas de ejemplo y dos enlaces («Enseñarle mi personaje» y «Guía de tu
  acto»). La bienvenida de siempre queda plegada en «Más herramientas», que
  recuerda si se dejó abierta.
- El Mentor contesta a quien no tiene personaje. La pregunta viaja con un
  «visitante» que no afirma nada (`shared/visitorProfile.ts`) y solo se
  contestan dudas del juego. Si la pregunta pide un personaje («¿qué mejoro
  ahora?»), ofrece crearlo.
- Pegar una pieza del juego en la caja la analiza y abre su lectura, igual que
  «Analizar un objeto».
- El saludo y el «no lo sé» están escritos para quien no tiene personaje.
- Para ver gratis qué contesta a un visitante:
  `npx tsx scripts/mentor-visitante.ts`.
- Los recorridos automáticos trabajan con «Más herramientas» abierto
  (`scripts/browserLaunch.mjs`); el del Mentor comprueba además la portada tal
  como la ve alguien nuevo.
- Probado con la IA encendida, en local, como visitante (ocho respuestas
  redactadas en dos tandas): las preguntas de ejemplo salen bien y sigue la
  conversación («¿Qué arma te gustaría usar?»). Salieron cuatro cosas flojas
  y se arreglaron ese día:
  - «Un arco», la respuesta a esa pregunta, no listaba nada. Ahora lista las
    habilidades de arco (también «con ballesta», «hechizos»…).
  - Esa lista empezaba por las de nivel de gema más alto. Para quien aún no
    tiene ninguna habilidad empieza por las que antes se pueden tallar.
  - «Soy nuevo, ¿por dónde empiezo?» no tenía respuesta. Ahora da tres
    primeros pasos, sin decir qué clase es mejor.
  - Cuando no sabe algo, sugería «¿Qué mejoro ahora?», que un visitante no
    puede usar. Ahora sugiere las tres preguntas de la portada.
  - Y el primero de los tres arreglos propuestos el 28-11: si las reglas
    tenían respuesta y la IA no enseña ningún dato, sale la de las reglas.
  **Sin medir con el control de siempre** (las charlas con personaje): queda
  para la sesión de medición, junto con los otros dos arreglos del 28-11.
- Preguntas que hoy contesta «no lo sé» y hay que mirar en el paso 3: «¿Qué
  clase es mejor para empezar?» y «¿Cómo subo las resistencias?». La respuesta
  de ascendencia aún manda a «Editar personaje».
- Tras pegar una pieza se aterriza en Crafting, que sigue cargado de cosas:
  es del paso 2.
- **Publicado el 29-11** con el «me gusta, sigue» de Luis. Antes: lint, 1917
  pruebas, `npm run build` (salida 0) y los ocho recorridos automáticos
  (navegador en producción y en desarrollo, Mentor, equipo, coach, diario,
  sesión, memoria y academia), con la IA apagada. El de desarrollo, como
  siempre, falla «PoB2 corre en el navegador» la primera vez tras compilar y
  pasa entero al repetirlo.

### 29-11 · Paso 2, quitar lo repetido

Adelantado al 29-11 a petición de Luis («haz esto ahora»). Publicado ese día.

- **Una sola puerta al Mentor.** La cabecera ya no lleva «Abrir Mentor»: la
  puerta es la tarjeta, lo primero de la página. Queda la mascota, plegada,
  que acompaña en las demás áreas y escribe en la misma conversación.
- **Un solo «¿qué mejoro?».** Los tres ejemplos de la tarjeta del Mentor eran
  «¿Por qué muero tanto?», «¿Qué mejoro ahora?» y «¿Cuál es mi principal
  problema?»: dos decían lo mismo y repetían la tarjeta de debajo. Ahora son
  tres preguntas distintas («¿Por qué muero tanto?», «¿Qué gema de asistencia
  pongo?», «¿Qué habilidad me cojo?»), probadas con el personaje de ejemplo.
  Y «Lo que te frena» no se enseña mientras no tenga nada que decir y la web
  ya pueda analizar el personaje; sigue ahí y se abre si la mascota o el
  Mentor mandan a rellenarla.
- **Un solo sitio para mirar una pieza.** «¿Me sirve lo que he encontrado?» y
  «¿Cuál de estas dos es mejor?» eran dos tarjetas con dos nombres. Ahora es
  una, «Compara una pieza» (`src/components/PieceCompareTool.tsx`), con una
  sola pregunta: con la que llevo puesta o con otra pieza. Desde Personaje hay
  un solo botón, y en Guías el índice tiene tres entradas en vez de cuatro.
- Batería: lint, 1917 pruebas, `npm run build` y los ocho recorridos, en
  verde a la primera, con la IA apagada.
- **Sin tocar, a propósito:** la tarjeta «¿Qué mejoro ahora?» (es donde se
  enseña la recomendación), la mascota con su «Ver mi siguiente paso», los
  tres modos de Crafting, «Herramientas avanzadas» (diario, historial y
  decisiones) y «Analizar un objeto» de la portada, que lleva a Crafting.

### 29-11 · La ventanita entra en el plan

- Luis, jugando los interludios, vio que al llegar a El bazar de Khari la
  ventanita seguía en «Interludio 1 · paso 6 de 6». Causa: los pueblos de los
  interludios no movían la guía. Arreglado en la rama `ventanita-guia`
  (0047dc9): al llegar al pueblo del interludio siguiente con el anterior en
  su último paso, pasa al primero del nuevo. 129 pruebas de la ventanita en
  verde. No visto en su partida.
- Con su «sí, métela», la ventanita pasa a ser el paso V (1 y 2-12). Hoy no
  hay nada alojado: `https://exilecopilot.com/ventanita/latest.yml` da 404, así
  que la instalada no encuentra versiones nuevas. Luis la arranca desde el
  código con su acceso directo; volver a abrirla la reinicia con lo último.

### 29-11 · Paso V, la ventanita en pruebas

Adelantado al 29-11 a petición de Luis («y después la ventanita»). Hecho todo
lo que no depende de su cuenta de GitHub.

- **Instalador 0.1.1**, con los arreglos de estos días (rama
  `ventanita-guia`, 8a72cdc, subida). Sus tres archivos se llaman ahora
  siempre igual: `ExileCopilotVentanita-Setup.exe` (unos 120 MB), su
  `.blockmap` y `latest.yml`. Están en
  `exile-copilot-ventanita/overlay/release/`, fuera de git.
- **Probado lo que nunca se había probado**, en una carpeta aparte y sin
  tocar la ventanita de Luis: el instalador de la 0.1.0 instala; abierta,
  baja la 0.1.1; al cerrarla se instala sola y al abrirla otra vez ya es la
  0.1.1 y dice «al día»; el desinstalador quita el programa y el acceso
  directo y deja la partida. **Sin probar:** instalarla con doble clic en
  otro equipo (el aviso de Windows). Eso lo prueba una persona (paso 4).
- **En la web:** la tarjeta «Ventanita para jugar · En pruebas» vive en la
  guía de cada acto, porque es esa guía encima del juego. Cerrada es una
  línea. Se llega también desde la portada («Ventanita para jugar»), con
  `exilecopilot.com/ventanita` y con `?open=ventanita`. Antes del botón van
  los avisos: qué lee (`Client.txt` y qué ventana está delante), que no
  manda nada, que es solo para Windows y solo en español, y que Windows
  avisará al instalarla porque no está firmada.
- **El botón solo sale si hay una versión publicada.** La web se lo pregunta
  a su servidor (`/api/ventanita`), que mira el `latest.yml` de la última
  release y lo recuerda diez minutos. Hoy no hay release: la tarjeta dice
  «Todavía no está publicada. Vuelve en unos días».
- **Dónde se aloja:** en una «release» de GitHub del mismo repositorio. La
  web no sirve los 120 MB: `exilecopilot.com/ventanita/<archivo>` redirige a
  la última release, solo para esos tres archivos (`shared/ventanita.ts`,
  `server/ventanita.ts`). Así la dirección que lleva dentro cada ventanita
  instalada no cambia aunque un día se aloje en otro sitio.
- **Lo que le toca a Luis** (no hay forma de hacerlo desde aquí: hace falta
  su sesión de GitHub):
  1. Abrir `https://github.com/luisdmp94-wq/exile-copilot/releases/new`.
  2. En «Choose a tag» escribir `ventanita-0.1.1` y pulsar «Create new tag».
     En «Target», elegir la rama `ventanita-guia`.
  3. Título: «Ventanita 0.1.1 (en pruebas)».
  4. Arrastrar los tres archivos de la carpeta `release` (los que no llevan
     «0.1.0» en el nombre).
  5. Dejar marcado «Set as the latest release», **sin** marcar «pre-release»,
     y pulsar «Publish release».
  En diez minutos, como mucho, la tarjeta enseña «Descargar para Windows
  (versión 0.1.1)».
- **Cada versión nueva** es repetir eso con el número siguiente. La instalada
  la baja entera (120 MB) y la instala al cerrarse.
- **Falta del paso V:** la release (Luis) y que la instale otra persona antes
  del día 11 (paso 4). El icono propio y la firma siguen pendientes.
- Batería: lint, 1929 pruebas, npm run build y los ocho recorridos en verde, con la IA apagada. Por el camino salió un fallo viejo que solo se daba en desarrollo: cada cambio de área se apuntaba dos veces en el historial y la flecha de volver pedía dos pulsaciones. Arreglado (src/App.tsx, navigateWorkspace).

### 30-11 · La ventanita ya se puede descargar

- Luis pidió que la subiera yo. Se instaló la herramienta oficial de GitHub
  (`gh`, con winget) y Luis inició sesión una vez. Desde ahora las versiones
  de la ventanita se publican desde aquí, sin pasos a mano.
- Publicada la release `ventanita-0.1.1` (rama `ventanita-guia`, marcada como
  la última, no «pre-release») con los tres archivos.
- Comprobado en producción, solo mirando: `/api/ventanita` responde
  `available: true, version 0.1.1`; la tarjeta enseña «Descargar para Windows
  (versión 0.1.1, unos 120 MB)»; lo que se descarga desde
  `exilecopilot.com/ventanita/ExileCopilotVentanita-Setup.exe` tiene la misma
  huella (sha512) que el instalador probado el 29-11.
- **Publicar una versión nueva:** subir `version` en `overlay/package.json`,
  `npm run instalador` y
  `gh release create ventanita-X.Y.Z <los tres archivos> --repo luisdmp94-wq/exile-copilot --target ventanita-guia --title "Ventanita X.Y.Z (en pruebas)" --notes-file <notas> --latest`.
- **Sigue faltando:** que la instale otra persona con doble clic (el aviso de
  Windows no se ha visto en otro ordenador), el icono propio y la firma.

### 30-11 · Paso 2, repaso de lo que quedó sin tocar

Adelantado del 3 y 4-12. Publicado el 30-11.

- **Crafting, la pieza lo primero.** Al pegar una pieza se aterrizaba en tres
  tarjetas para elegir modo («Aprender crafting», «Ayuda en vivo», «Taller
  avanzado») y la pieza quedaba debajo. Ahora, en «Ayuda en vivo» (donde se
  aterriza), lo primero es la pieza, su lectura y «¿Qué quieres conseguir con
  esta pieza?». Los tres modos y el «Banco manual» van debajo, bajo «Otras
  formas de usar Crafting». En los otros dos modos el selector sigue arriba,
  que es por donde se vuelve (`src/sections/CraftingSection.tsx`).
- **La mascota no repite «tu siguiente paso» en Personaje.** Ahí la tarjeta
  «¿Qué mejoro ahora?» ya está arriba. En las demás áreas lo sigue ofreciendo
  como camino de vuelta (`src/App.tsx`).
- **Cuatro mensajes de la mascota, en palabras normales.** Decían «caso
  abierto», «prioridad del diagnóstico» y «condición observable». Ahora: «Aquí
  están tu equipo y lo que te conviene mejorar ahora», etc.
  (`src/lib/contextualMentor.ts` y su versión en inglés).
- **Se quedan como están, a propósito:**
  - La tarjeta «¿Qué mejoro ahora?»: es el único sitio donde se enseña la
    recomendación. Su botón sigue llamándose «Generar recomendaciones»;
    cambiarle el nombre toca todos los recorridos automáticos y no compensa
    antes de congelar.
  - «Herramientas avanzadas» (comprobar una decisión, historial y otras
    posibilidades): ya es una sola línea plegada al final de Personaje.
    Esconderla del todo se llevaría «Otras posibilidades», que sí se usa tras
    generar.
  - En el bocadillo de la mascota, «Analizar este contexto»: en Crafting
    explica la pieza o el resultado que tienes delante.
- Batería: lint, 1929 pruebas, `npm run build` y los nueve recorridos en
  verde, con la IA apagada.
