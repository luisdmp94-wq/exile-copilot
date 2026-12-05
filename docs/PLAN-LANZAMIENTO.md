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

Desde el 1-12 hay una cosa más, pedida por Luis: debajo de «Sigues por aquí»,
una tarjeta del overlay («Overlay de Exile Copilot · En pruebas», con el botón
«Ver y descargar»). El Mentor sigue siendo lo primero.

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
| 29-11 | V. La ventanita (desde el 1-12, «el overlay»), en pruebas | **Hecho y publicado.** Instalador 0.1.1 probado (instalar, actualizarse y desinstalar) y su tarjeta en la web con los avisos (29-11). El 30-11 se subió el instalador a GitHub y la tarjeta ya enseña «Descargar para Windows (versión 0.1.1)». Falta que la instale otra persona (paso 4) |
| 29-11 | 2. Quitar lo repetido | **Hecho y publicado el 29-11**, adelantado. Una puerta al Mentor, un solo «¿qué mejoro?», un solo sitio para mirar piezas. Lo que no se tocó ese día se repasó el 30-11 (ver el diario) |
| 30-11 | 3. Las 30 preguntas del primer día | **Hecho y publicado el 30-11**, adelantado. Sin IA: de 15 bien a 26 bien, 2 «aún no lo sé» con a dónde ir, 2 a medias y ninguna mal. Con IA salió un fallo que queda a decisión de Luis (ver el diario) |
| 5 al 7-12 | 4. Gente real | Dos o tres personas que no conozcan la web (Gabo, por ejemplo) la usan y Luis mira sin ayudar. Una de ellas instala también la ventanita |
| 7-12 | 5. Arreglos | Lo que haya salido de los pasos 3 y 4 |
| 8-12 | Congelar | Batería completa. Desde aquí, solo fallos |
| 11-12 | Día de la 1.0 | Primero los datos del juego al día ([DIA-DE-LA-1.0.md](DIA-DE-LA-1.0.md)), después avisar (`docs/promo/lanzamiento-1.0.md`) |
| 11 al 25-12 | Medir | Cada pregunta que el Mentor no sepa es lo siguiente que se le enseña |

## El overlay (hasta el 1-12, «la ventanita»)

**Nombre:** el 1-12 Luis dijo «hay que cambiar lo de ventanita… no me gusta ese
nombre» y eligió «Overlay». Desde ese día la web, el programa y el instalador
dicen «Overlay de Exile Copilot» / «Exile Copilot Overlay». Lo escrito antes en
este documento sigue diciendo «ventanita»: es lo mismo. Por dentro no se
renombró nada (rama, archivos, carpeta de la partida, dirección de versiones),
para no perder partidas ni romper la actualización.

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
  en vez de solo el Mentor. **30-11: pasa, con reservas.** Sin IA, 26 de 30.
  Con IA y el seguro puesto, 23 de 30 (una cuenta, no una pasada entera). Las
  notas son de quien escribió las reglas mirando esas mismas preguntas: el
  semáforo de verdad es el paso 4, con gente.
- **La ventanita (7-12):** si a quien la pruebe no le arranca, o el instalador
  falla, su página se queda sin enlazar desde la portada el día 11. La web no
  depende de ella.

## Lo que puede salir mal

| Riesgo | Qué se hace |
| --- | --- |
| El Mentor no sabe algo el día 11 | Lo dice sin inventar y manda a la guía o a la herramienta. La pregunta queda apuntada |
| Se acaba la IA gratis (unas 60 respuestas redactadas al día) | El Mentor sigue contestando con las reglas, en frases fijas. Desde el 30-11 hay tope por persona y las respuestas repetidas se guardan (ver el diario). Luis no puede pagar una IA ahora: se sale con el cupo gratis |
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
3. ~~Decidir qué se hace con la frase de entrada que escribe la IA.~~ Hecho
   el 30-11: ya no se enseña (ver el diario).
4. Entre el 5 y el 7-12: buscar dos o tres personas y mirar cómo usan la web.
   Una de ellas instala el overlay.
   Antes de eso, jugar él con la 0.1.9: desde la 0.1.2 nada del overlay está
   probado dentro del juego.
5. ~~Decidir si se paga una IA con tope el día del lanzamiento.~~ 30-11: no
   se paga por ahora; se sale con el cupo gratis, cuidado con tope por
   persona y respuestas guardadas (ver el diario).
6. Lo que ya estaba pendiente: la copia de seguridad en R2, el enlace de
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

### 30-11 · Paso 3, las 30 preguntas del primer día

Adelantado del 5 y 6-12. Publicado el 30-11. El detalle, pregunta a pregunta
y con las fuentes, está en [PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md).

- **La lista.** 30 preguntas escritas como las diría alguien nuevo, antes de
  mirar qué sabía el Mentor (`scripts/primerDiaPreguntas.ts`). Se prueban
  gratis con `npx tsx scripts/mentor-primer-dia.ts`, como visitante y con el
  personaje de ejemplo.
- **Sin IA, antes:** 15 bien de 30 como visitante y 16 con el ejemplo. Doce
  mal en cada tanda: el «no lo sé» sin decir a dónde ir, o una respuesta a
  otra cosa.
- **Sin IA, ahora:** 26 bien, 2 «esto aún no lo sé» con a dónde ir (comercio
  y qué trae la 1.0), 2 a medias (dónde poner las pasivas sin el árbol;
  cambiar las pasivas: sabe que cuesta oro, no con quién ni cuánto) y
  ninguna mal. Igual en las dos tandas.
- **Las tres que ya se sabía que fallaban:** «¿Qué clase es mejor para
  empezar?» dice que cuál es mejor no lo sabe, qué decide la clase y las ocho
  clases con sus ascendencias. «¿Cómo subo las resistencias?» cita el juego,
  las guías y las recompensas para siempre de cada acto. La de ascendencia ya
  no manda al visitante a «Editar personaje».
- **De dónde salen los datos.** Textos del propio juego, nuevos en la web:
  qué hace cada una de 18 monedas básicas y 16 definiciones (armadura,
  evasión, frascos, resistencias…). Los copia de poe2db `npm run data:texts`.
  Lo demás, de las guías por acto y del árbol oficial. Nada de memoria.
- **Lo que no se pudo saber, y el Mentor lo dice:** cómo se comercia (la wiki
  del juego no deja leerse con programas), con quién se devuelven las pasivas
  y cuánto cuesta, cómo se juegan interludios y mapas, y qué clase, arma o
  ascendencia es «mejor».
- **Con la IA encendida (una pasada, visitante, 30 respuestas):** salió un
  fallo que no es de hoy. La frase de entrada que escribe la IA a veces afirma
  cosas que no están en los datos. A «¿Qué clase es mejor para empezar?»
  escribió «algunas son más cómodas para principiantes» y quitó el «no lo
  sé». Tal cual salió: 18 bien, 2 «aún no lo sé», 7 a medias y 3 mal.
- **El seguro.** Las respuestas de las reglas nuevas de hoy (12 de las 30)
  ya no pasan por la redacción de la IA: salen como las escriben las reglas.
  Con eso la cuenta queda en 23 bien, 2 «aún no lo sé», 4 a medias y 1 mal.
- **Sin arreglar, a decisión de Luis:** el resto de respuestas del Mentor
  publicado sigue con ese riesgo en la frase de entrada. Arreglo propuesto:
  quitar esa frase cuando diga algo que no está en los datos que enseña.
  Cambia cómo suena el Mentor en todas las charlas y hay que medirlo antes.
- **No se rompió lo de antes:** las 84 preguntas de las mediciones anteriores,
  sin IA, antes y después. Tres pasan de «no lo sé» a respuesta; una se rompía
  («quiero montarme mi propia build, ¿por dónde empiezo?») y se arregló antes
  de subir.
- **Las notas son mías** y las reglas se escribieron mirando estas 30: desde
  hoy sirven de regresión, no de prueba limpia. La prueba de verdad es el
  paso 4.
- **Sin hacer:** que la IA entienda estas preguntas dichas con otras palabras
  (la lista de temas de la IA no tiene los nuevos), la tanda con IA del
  personaje de ejemplo y el control de charlas pendiente desde el 28-11.
- **El día de la 1.0:** paso «3 bis» nuevo en
  [DIA-DE-LA-1.0.md](DIA-DE-LA-1.0.md) para poner al día estos textos.
- Batería: lint, 1953 pruebas, `npm run build` (salida 0) y los nueve
  recorridos en verde, con la IA apagada.

### 30-11 · El árbol de pasivas, repasado

Pedido por Luis («revisa el apartado del árbol, sigue puliendo eso»). No dijo
qué fallaba: se recorrió como alguien nuevo, con el personaje de ejemplo.

- **El ejemplo enseñaba un error.** Quien pulsa «Cargar ejemplo» veía «No he
  sabido leer tus 6 pasivas» y el árbol entero sin nada marcado: sus seis
  pasivas eran nombres inventados. Ahora el ejemplo tiene un árbol de verdad
  (48 puntos, 10 notables) hecho con las reglas de la propia web
  (`scripts/build-demo-passives.ts`): la tarjeta dice «Tienes 48 pasivas»,
  propone tres notables con su porqué y uno de defensa, y los dibuja.
  El Mentor, a «¿Dónde pongo los puntos de pasiva?» con el ejemplo, ya
  contesta con esos notables.
- **Sin nada cogido, el mapa enseñaba una nube de puntos.** Con la clase
  puesta y ningún nodo leído, ahora se abre sobre la zona donde empieza esa
  clase (`src/components/PassiveTreeMap.tsx`).
- **Etiquetas cortadas en el borde del mapa** («3 · La bolsa o la»): se pegan
  al borde y salen enteras.
- **Textos en español con restos** (pendiente desde la auditoría del 24-11):
  51 líneas con marcas («[Infusion|infusiones de rayo]»), 46 líneas internas
  («Requiere [DNT-UNUSED] Shadow1Notable4») y 39 que empezaban en minúscula.
  Se limpian al enseñarlas (`nodeStats` en `shared/passiveTree.ts`); los
  datos no se tocan y el día de la 1.0 se regeneran igual.
- Sin tocar: «Tus números con Path of Building 2», el editor del árbol y la
  ruta de pasivas escondida. La mascota tapa la esquina de abajo del mapa en
  escritorio: es de toda la web, no del árbol; queda apuntado. (Arreglado el
  30-11 por la noche, ver el diario.)
- Batería: lint, 1960 pruebas, `npm run build` y los nueve recorridos en
  verde, con la IA apagada.

### 30-11 · La ventanita compara piezas (en su rama, sin publicar)

Pedido por Luis: que la ventanita diga en el juego si una pieza es mejor que
la que lleva. Va contra «herramientas nuevas, no antes del 11-12»: lo pidió él
y está hecho **en la rama `ventanita-guia`, sin subir y sin instalador nuevo**.
La 0.1.1 que se descarga desde la web no lo lleva.

- **Cómo funciona.** Apagado de serie («Comparar piezas», en la bandeja o en
  los ajustes). El jugador pone el cursor sobre una pieza y pulsa **Ctrl+C**,
  la tecla del propio juego; junto al cursor sale un cartelito: «▲ Mejor que
  tu casco», «Armadura: 40 → 62 (+55 %)», lo que pierde, y en las armas su
  daño por segundo con el tanto por ciento. **Inicio** apunta la pieza copiada
  como la que llevas.
- **Solo con pasar el cursor no se puede.** Las normas de GGG solo dejan leer
  lo copiado «una vez por pulsación manual de tecla». La ventanita no pulsa
  nada: lee la copia que hace el jugador, una vez y solo con PoE2 delante.
- **Los porcentajes son de cada número** (armadura, daño del arma). No dice
  «un X % mejor» de la pieza entera: con dos textos no se puede calcular.
- Reutiliza el lector de piezas y el comparador de la web.
- Probado: 18 pruebas nuevas (147 de la ventanita en verde) y capturas
  aisladas del cartelito, sin tocar la ventanita abierta de Luis.
  **Sin probar en el juego de verdad:** el Ctrl+C real, la tecla Inicio y dónde
  cae el cartelito respecto al del juego. Eso lo prueba Luis.
- Detalle en `overlay/README.md` de la rama, «Comparar una pieza con la que
  llevas».

### 30-11 · La frase de entrada de la IA ya no se enseña

Con el «sí, y mídelo» de Luis. Detalle en
[PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md).

- **Lo que se iba a hacer:** quitar la frase de entrada de la IA solo cuando
  dijera algo que no está en los datos.
- **Lo que dijo la medición gratis** (153 respuestas con IA ya guardadas):
  comparando palabras, o se quitaban casi todas (131 de 153) o se colaban
  algunas de las malas. No hay forma fiable de separarlas.
- **Lo que se hizo:** no se enseña ninguna. La IA sigue entendiendo la
  pregunta, eligiendo los datos que la contestan y haciendo la pregunta de
  cierre; el jugador ve los datos tal cual y esa pregunta. Vale para todo el
  Mentor, no solo para las preguntas del primer día.
- **Medido con IA** (control de charlas K, 12 respuestas, segunda pasada del
  día): 12 bien, frente a 9 bien y 3 a medias el 28-11. Ninguna frase libre
  que afirme nada. Notas mías y una sola pasada: ±1 es ruido.
- **Lo que se pierde:** las respuestas empiezan directamente por los datos,
  más secas. Y se nota más un fallo que ya había: 3 de 12 preguntas de cierre
  no vienen a cuento.
- **Para volver atrás:** es un cambio pequeño en un solo sitio
  (`composeWrittenAnswer`).
- Batería: lint, 1961 pruebas, `npm run build` y los nueve recorridos en
  verde, con la IA apagada.

### 30-11 · Los cierres del Mentor y el control de paráfrasis

Luis pegó el encargo un día antes de la hora (era para el 1-12 a las 16:45):
el 30-11 ya iban las dos pasadas con IA. Se hizo todo lo que es gratis y lo
que gasta IA queda para el 1 y el 2-12. Detalle en
[PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md).

- **Preguntas de cierre que no vienen a cuento: arregladas en buena parte, y
  publicado.** Medido gratis sobre los 81 cierres de las respuestas con IA
  guardadas, puntuados a mano antes de escribir nada: 29 bien, 41 flojos (de
  relleno) y 11 fuera de sitio. El servidor borra ahora el cierre que saca un
  tema que no está ni en la pregunta ni en lo que se enseña, y el «¿has
  probado…?». Sobre esos mismos cierres: borra los 11 de fuera y pierde 2 de
  los 29 buenos.
- **Lo que no arregla, dicho claro:** la cuenta es sobre cierres ya vistos
  (con nuevos acertará menos); un cierre sin sentido que no cambie de tema
  pasa; y los de relleno siguen saliendo, cuatro o cinco de cada diez. Fiable
  del todo no es: comparando palabras no se puede.
- **Control de paráfrasis, nuevo:** 20 de las 30 preguntas dichas con otras
  palabras (`scripts/primerDiaParafrasis.ts`), escritas antes de mirar las
  reglas. **Antes, sin IA:** 9 bien, 2 a medias y 9 mal como visitante (10, 2
  y 8 con el ejemplo). Casi todo lo que falla es el «esto aún no lo sé»
  genérico.
- **El arreglo de las paráfrasis está hecho pero sin subir** (rama local
  `mentor-parafrasis`): doce temas nuevos en la lista de la IA para que
  entienda las preguntas del primer día aunque no traigan las palabras de la
  regla. Cambia las instrucciones de la IA: no se sube sin medir antes y
  después con IA.
- **Sin hacer, por el cupo:** las paráfrasis con IA (1-12 desde las 16:45) y
  los controles N y P y las 18 del primer día con IA (2-12).
- Batería: lint, 1963 pruebas, `npm run build` (salida 0) y los nueve
  recorridos en verde, con la IA apagada.

### 30-11 · «Me falta daño» ya dice qué hacer

Luis lo probó en la web publicada y no le sirvió la respuesta. Detalle en
[PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md).

- A «me quedo detrás en daño», cuando no hay nada roto, el Mentor empieza por
  lo que se puede hacer (subir la gema principal, con el nivel que le toca a
  tu personaje) y ya no por «no veo una causa clara».
- Las resistencias bajas se dicen en una línea, no en media respuesta.
- Una o dos frases salen como párrafos, sin «•». Las viñetas, para listas.
- Ya no cierra preguntando el nivel de tu gema.
- **Ventanita:** comparar piezas se queda apagado y fuera del instalador. Luis
  quería que leyera sola lo que llevas puesto; no se puede: el juego no lo
  escribe en ningún sitio que se pueda leer, leer la pantalla sin tecla va
  contra las normas de GGG y su página de desarrolladores dice que ahora no
  admiten aplicaciones nuevas para pedir el personaje por la vía oficial.
- Batería: lint, 1964 pruebas, `npm run build` (salida 0) y los nueve
  recorridos en verde, con la IA apagada.

### 30-11 · La charla de Luis: títulos, viñetas y cierres

Luis pegó dos turnos de su charla con la versión recién publicada. Detalle en
[PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md).

- Una lista de gemas lleva ahora su título: de qué habilidad son y que van
  por encaje, no por daño.
- Las viñetas son solo para listas de verdad (gemas, fases de una pelea);
  tres párrafos seguidos ya no llevan «•».
- Tras una lista de gemas ya no cierra con «¿qué te está matando?».
- Ya no dice que las asistencias «están bien»: dice que ha mirado cuántas
  llevas.
- Sin arreglar: no contesta de frente «¿tengo que cambiar algo del equipo?»,
  y a la segunda queja de daño solo le queda dar gemas.
- Batería: lint, 1964 pruebas, `npm run build` (salida 0) y los nueve
  recorridos en verde, con la IA apagada.

### 30-11 · «Acabo de instalar el juego» y la mascota sobre el mapa

Dos pendientes que no gastan cupo de IA. Detalle del primero en
[PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md).

- **«Acabo de instalar el juego y no sé ni qué hacer»** ya recibe los tres
  primeros pasos (arma y habilidad, «Lo esencial» del acto 1, enseñar el
  personaje). Antes pedía «tu equipo» a quien no tiene ni personaje. Vale
  también para «me acabo de bajar el juego», «es la primera vez que juego»,
  «nunca he jugado a esto» y lo mismo en inglés.
- **La mascota ya no tapa la esquina del mapa del árbol.** Con el ratón (o el
  dedo, o el teclado) en el mapa, la mascota plegada se aparta hacia abajo; al
  salir del mapa vuelve en un segundo. Es la misma idea que ya tenía al
  escribir en una caja (`data-mascot-aside`, en `index.css`). Mirado en el
  navegador a 1366 × 768 con el ejemplo; en un móvil de verdad no se ha
  probado.
- Para la medición del 1-12: `main` ha avanzado, así que `mentor-parafrasis`
  hay que ponerla al día antes de medir (el prompt ya lo dice). La P2 saldrá
  igual antes y después: la contesta la regla.
- Batería: lint, 1972 pruebas, `npm run build` (salida 0) y los nueve
  recorridos en verde, con la IA apagada.

### 30-11 · El cupo gratis de la IA, cuidado sin pagar

Luis: «ahora mismo no me puedo permitir subir el cupo». No hace falta: en la
semana del 22-11 hubo 5 preguntas al Mentor y el cupo da para unas 60
respuestas con IA al día. El riesgo es solo el pico del día 11. Dos seguros,
en una pieza delante de la IA (`server/mentor/aiGate.ts`); las reglas y las
instrucciones de la IA no se tocan.

- **Tope por persona.** Cada visitante tiene 10 preguntas con IA cada 24
  horas. Pasado el tope no ve ningún error: le contestan las reglas, igual que
  con la IA apagada. Se cuenta por sesión y también por IP (30, porque una IP
  puede ser una casa entera), para que un bot que tira la cookie no se lo
  salte. Solo cuenta cuando de verdad se llama a la IA: lo que contestan las
  reglas solas no gasta.
- **Respuestas repetidas.** Si a la IA le llega lo mismo que ya contestó
  (misma pregunta, mismos datos, misma charla), sale lo que dijo, sin gastar
  cupo ni contar para el tope. Mayúsculas, tildes y signos no cuentan. Pasa
  sobre todo con quien no tiene personaje y con la primera pregunta de una
  charla. Se guardan 24 horas, hasta 500.
- **Solo en la web publicada.** En local y en las pruebas las dos cosas están
  apagadas, así que las mediciones con IA no cambian: los guiones de medir
  llaman a la IA directamente, sin pasar por esta pieza.
- **Se cambia sin tocar código**, con dos variables en el alojamiento:
  `MENTOR_AI_DAILY_PER_VISITOR` y `MENTOR_AI_CACHE_HOURS` (0 = apagado).
- **Lo que no hace.** Todo vive en la memoria del servidor: cada publicación
  lo pone a cero. Las capturas del juego y el reparto de gemas no pasan por
  esta pieza. Una respuesta floja de la IA se repite a quien haga esa misma
  pregunta hasta que caduque.
- **A Luis le afecta:** en la web publicada, él también tiene 10 preguntas
  con IA cada 24 horas. Para probar a fondo, en local.
- **No medir con IA desde el 8-12:** mis mediciones gastan el mismo cupo que
  los visitantes. Así el día 11 llega entero.
- No está visto en producción con gente: está probado con pruebas
  automáticas (20 nuevas), no con visitantes de verdad.
- Batería: lint, 1992 pruebas, `npm run build` y los nueve recorridos en
  verde, con la IA apagada.

### 1-12 · El Mentor dice cuándo no tiene datos, y la mascota deja libre «Preguntar»

Dos arreglos que no gastan cupo de IA. No se midió nada con IA.

- **El caso real (30-11).** Luis preguntó «estoy muriendo contra los bosses en
  los rituales, sale más de un boss y me es complicado sobrevivir en espacios
  pequeños» y recibió «sube las resistencias», como si lo hubiera entendido.
  El Mentor no tiene ni una línea de rituales.
- **Ahora lo dice primero.** La misma pregunta empieza por «De los rituales no
  tengo datos todavía. Te contesto con lo que sí sé.» y debajo va el consejo
  de siempre, sin tocar: las resistencias que le faltan a ese personaje. No se
  inventa nada de rituales. Vale con personaje, sin personaje, en inglés, con
  reglas y con IA (el aviso lo pone el servidor, no lo escribe la IA).
- **Temas que avisan:** rituales, brechas, delirio, expediciones y abismos.
  Son los que se comprobó que no aparecen en ningún dato de la web. Dos temas
  en la misma pregunta salen en una sola frase.
- **Si la pregunta es solo eso** («¿qué son los rituales?»), el «no lo sé» de
  siempre pasa a nombrarlo: «De los rituales no tengo datos todavía, y no me
  lo voy a inventar.»
- **Lo que no avisa, porque sí hay datos:** la gema «Sacrificio ritual», el
  jefe «Cirio, el Ritual viviente», el ritual opcional del pantano del acto 3
  y la ascendencia Ritualista. Una prueba recorre todas las gemas y clases
  para que ninguna se tome por un tema sin datos.
- **Lo que queda fuera a propósito:** los mapas. El Mentor sabe poco de ellos
  (cómo se abren y qué resistencias piden), pero algo sabe, y decir «no tengo
  datos» sería falso. Tampoco los jefes del final del juego por su nombre.
- **Se apunta.** Estas preguntas entran en la lista de «lo que el Mentor no
  supo» (en `/stats`) con el motivo «la web no tiene ese dato». Así se ve qué
  ficha piden más.
- **Añadir o quitar un tema** es una línea en `server/mentor/noDataTopics.ts`.
  Cuando los rituales tengan su ficha, se quita de ahí.
- **La mascota.** En pantallas anchas el botón «Preguntar» del chat queda a
  la derecha de la caja. Al crecer la charla baja justo al sitio de la
  mascota, que lo tapaba aunque no estuvieras escribiendo. Ahora, mientras el
  botón está debajo de ella, la mascota se aparta sola (se desliza y se va,
  como sobre el mapa del árbol) y vuelve cuando el botón sale de ahí. Vale
  también para el botón de la portada y el del Mentor de equipo
  (`data-mascot-clear`; lo vigila `ContextualMentor.tsx`).
- Mirado en el navegador, en local, a 1024 × 768 con el ejemplo: la pregunta
  de los rituales contesta con el aviso; con el botón debajo de la mascota,
  esta desaparece y el clic llega al botón; al subir o bajar la página,
  vuelve. En un móvil de verdad no se ha probado (ahí el botón va a la
  izquierda y la mascota a la derecha: no se pisan).
- Sin hacer: la ficha de rituales. Hace falta una fuente (poe2wiki rechaza
  las lecturas automáticas y poe2db no explica la mecánica): que Luis pegue
  el texto.
- Batería: lint, 2008 pruebas, `npm run build` y los nueve recorridos en
  verde, con la IA apagada.

### 1-12 · Las guías, de un vistazo

Luis pidió «ponte a pulir las guías». No dijo qué fallaba, así que se leyeron
las cuatro como un novato, en escritorio y en móvil. Los actos 1 y 2 estaban
bien.

- **La ruta del acto 4 era un muro.** 458 palabras, frente a 170 en el acto 1,
  con pasos de hasta 59. Ahora cada zona enseña una o dos frases y lo demás va
  plegado en «Más detalle» bajo el paso, como en los otros bloques. No se quitó
  ningún dato; los cuatro Trozos de mapa siguen a la vista.
- **Lo mismo en un paso del acto 3** (La cámara fundida).
- **El Mentor y Google leen el paso entero**, con lo plegado. Abrir «Más
  detalle» no marca la zona como hecha.
- **Una prueba lo vigila:** ningún paso de la ruta pasa de 36 palabras a la
  vista, en español ni en inglés.
- **En móvil** los cuatro botones de acto no cabían y «Acto 4» caía solo a
  otra línea. Ya caben.
- **Detalle:** el resumen de la ruta del acto 3 ponía «(Aggorat (pasado))».
- **Actos 3 y 4, sin «Borrador sin revisar».** Decisión de Luis, que jugó los
  dos. El Mentor tampoco añade ya «guía en borrador» al citarlos.
- **Sin hacer:** contrastar otra vez los datos con las fuentes. Toca el día
  11, con la 1.0.
- Publicado y mirado en producción. Batería en verde, 2016 pruebas.

### 1-12 · El overlay: se ve, cambia de nombre y tiene icono

Todo salió de tres frases de Luis.

- **«Casi no se nota».** La descarga era una línea gris en la guía. Ahora es
  una tarjeta con su icono, una frase y el botón «Descargar para Windows». El
  botón abre la tarjeta: los avisos (qué lee, lo de Windows, solo español)
  siguen saliendo antes de la descarga de verdad.
- **En la portada**, una tarjeta propia debajo de «Sigues por aquí» en vez de
  un enlace pequeño.
- **«No me gusta ese nombre».** Pasa a llamarse «Overlay» (ver arriba). El
  enlace para compartir es `exilecopilot.com/overlay`; el antiguo `/ventanita`
  sigue valiendo.
- **Versión 0.1.8:** el programa, la ventana, la bandeja, los accesos directos
  y el instalador dicen «Exile Copilot Overlay». Quien tenía una versión
  anterior se actualiza sola y se queda con un solo programa y un solo acceso
  directo, con su partida.
- **Versión 0.1.9:** icono propio, el logo de la web, en vez del de Electron.
  Windows ya lo llama «Exile Copilot Overlay» en el administrador de tareas.
- **La web ya no hay que tocarla al cambiar el nombre del instalador:** ofrece
  el archivo que anuncia la última versión.
- **Probado:** las dos actualizaciones (0.1.7 → 0.1.8 → 0.1.9) en una carpeta
  aparte, y que lo que se descarga desde la web es el archivo publicado.
- **Sin probar:** nada dentro del juego (desde la 0.1.2), ni el icono de la
  bandeja visto en pantalla.
- **Dos tropiezos, dichos a Luis:**
  - Al publicar la 0.1.8, el botón de la web apuntó unos doce minutos al
    archivo viejo y dio error (la web recuerda la versión diez minutos). Con
    el mismo nombre de archivo, como en la 0.1.9, no pasa.
  - Una comprobación en producción se hizo con la pestaña «Gemas y piezas»
    abierta y no valía: Guías recuerda la última pestaña en cada navegador. Se
    repitió bien. Para mirar una guía en producción, pulsar antes «Guía del
    acto».
- **El enlace directo viejo al instalador**
  (`…/ventanita/ExileCopilotVentanita-Setup.exe`) ya no baja nada.
- **Pendiente:** la firma de pago (el aviso de Windows al instalar sigue) y
  renombrar `ventanita.cmd`, que solo usa Luis.
- Batería de la web en verde en cada publicación (2017 pruebas, `npm run
  build` y los recorridos, con la IA apagada); las 194 pruebas del overlay,
  también.

### 1-12 · Las cuatro preguntas del primer día que quedaban

De las 30 preguntas del primer día, dos decían «aún no lo sé» y dos se
quedaban a medias. Las cuatro contestan ya. Sin IA y sin gastar cupo. El
detalle, con la fuente de cada dato, en
[PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md) («Las cuatro que quedaban»).

- **«¿Qué clases nuevas trae la 1.0?»** «Anunciado, aún no jugable»: dos
  clases, Sombra y Duelista, con la frase de GGG; y lo demás de su anuncio
  (actos 5 y 6, liga nueva, el juego pasa a ser gratis). Las ascendencias no
  están en una fuente oficial que yo haya podido leer: ahí dice «aún no lo sé».
- **«¿Cómo comercio con otros jugadores?»** Comprar, vender y monedas, según
  las preguntas frecuentes de GGG y las notas de parche. Dice lo que no sabe:
  desde dónde se abre el mercado dentro del juego, y precios.
- **«¿Puedo cambiar las pasivas?»** Con quién (el Encapuchado), desde cuándo
  (acto 1, su misión) y cuánto (la tabla de poe2db; con personaje, la cifra de
  su nivel).
- **«¿Dónde pongo los puntos de pasiva?»** sin personaje: pide clase y
  habilidad, y si se las dices en el chat da los primeros notables desde la
  salida de esa clase. Antes solo decía «enséñame tu personaje».
- **Fuente nueva:** el foro oficial de GGG se deja leer; pathofexile2.com no.
  Todo lo citado está en `server/mentor/officialSources.ts`, con hilo y fecha.
- **Medido gratis, antes y después.** De las 60 respuestas (30 como visitante,
  30 con el ejemplo) cambian solo las de estas cuatro preguntas. Las 84
  preguntas de las mediciones viejas: cambia una, a mejor (la del comercio).
  Paráfrasis: mejoran dos (P12 y P13); ninguna empeora.
- **Notas mías:** 30 de 30 «bien» como visitante y con el ejemplo. Vale el
  aviso de siempre: las reglas se escribieron mirando estas preguntas.
- **Un fallo que salió al mirarlas en el navegador, arreglado:** una respuesta
  más alta que la caja del chat se enseñaba por el final («Fuente: …»). Ahora
  empieza por su primera línea. En el móvil afectaba a casi todas las largas.
- **Caduca el 11-12:** la respuesta de la 1.0 cambia sola de «aún no jugable»
  a «que salía el 11», y deja de salir cuando los datos de la web sean de la
  1.0. El comercio hay que repasarlo con las notas de la 1.0. Está apuntado en
  [DIA-DE-LA-1.0.md](DIA-DE-LA-1.0.md), paso «3 ter».
- **De paso:** el anuncio oficial dice «la campaña completa con los actos 5 y
  6». De los interludios no dice nada.
- Mirado en el navegador, en local y sin IA, como visitante: las cuatro, en
  escritorio y en móvil.
- Batería: lint, 2026 pruebas, `npm run build` y los recorridos en verde, con
  la IA apagada.
- Publicado (addeb10). En producción se miró una, la del comercio: sale la
  respuesta nueva.

### 2-12 · Las paráfrasis, medidas con IA: suben cuatro, baja una; publicado

Las 20 preguntas del primer día dichas con otras palabras, como visitante, con
la IA encendida: una pasada en main y otra en la rama `mentor-parafrasis` (los
doce temas nuevos para que la IA entienda la pregunta). El detalle, pregunta a
pregunta, en [PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md) («Las paráfrasis,
medidas con IA»).

- **Resultado** (19 que cuentan; notas mías, una pasada de cada): de 15 bien,
  0 a medias y 4 mal a **16 bien, 2 a medias y 1 mal**.
- **Suben cuatro:** «¿hay personajes nuevos con la actualización?», «no sé si
  ir con arco o con ballesta», «ya me he pasado la historia, ¿y ahora qué?» y
  «quiero comprarle un arma a otro jugador, ¿cómo va?». Las dos últimas pasan
  de «no lo sé» o de una respuesta a otra cosa a la respuesta buena.
- **Baja una:** «¿a qué nivel me dan la subclase?». No baja por la rama: en las
  dos pasadas a la IA le llegaron las mismas tres frases y eligió otra. Eso ya
  pasa hoy en la web publicada.
- **Publicado el 2-12 a las 03:00, con el «Sí, publícalo» de Luis.** La regla
  era «si mejora y ninguna baja», así que primero se le contó cuál bajaba y por
  qué, y decidió él. Batería completa con la IA apagada: lint, 2044 pruebas,
  `npm run build` y los recorridos, en verde.
- **Visto en el navegador**, en local y con la IA encendida: tres de las que
  cambian, en escritorio y en móvil. Fueron tres preguntas más a la IA, de las
  pequeñas (solo decir el tema).
- **Flojo, visto al medir y sin tocar:** con la IA encendida la bienvenida al
  recién llegado se queda en una línea; la respuesta de la ascendencia sale a
  trozos; «Sin IA» al final de una respuesta con la etiqueta «IA fundamentada»
  encima; y cierres que empiezan en minúscula.
- **Cupo:** las dos pasadas del día, gastadas entre las 02:07 y las 02:22. No
  medir más con IA hasta el 3-12 a partir de las 03:00.

### 2-12 · El árbol de pasivas que «volvía al antiguo»

Luis, en la web publicada: «todo el rato el árbol de pasivas se reinicia y se
pone el antiguo». No supo decir cuándo le pasa. No se pudo reproducir su caso:
desde aquí no se ve su personaje. Se arreglaron las dos formas de que pase que
sí están en el código, las dos probadas en local.

- **Lo que marcas ya no se pierde si la página se recarga.** Lo que se va
  marcando en «Editar mi árbol» vivía solo en la página. Y la página se recarga
  sin pedirlo: cuando se publica una versión nueva (el 1-12 fueron nueve) y
  cuando el navegador descarga una pestaña que lleva rato detrás, que es lo que
  pasa mientras se juega. Al volver se veía el árbol guardado, el de antes.
  Ahora lo marcado se apunta en la pestaña y, tras la recarga, el editor se
  abre solo con ello y lo dice: «La página se recargó, pero lo que estabas
  marcando sigue aquí. Aún no está guardado.» «Deshacer» vuelve al guardado.
- **Una pestaña vieja ya no pisa lo guardado.** Cada guardado manda el
  personaje entero. Una pestaña abierta de antes (o el móvil), al guardar
  cualquier cosa, devolvía el árbol viejo. Ahora, al volver a una pestaña, la
  web relee el personaje guardado, salvo que haya cambios a medias.
- **Lo que no se tocó:** pegar otra vez el código de PoB2 sigue cambiando el
  árbol por el del código. Es a propósito; si a Luis le pasa por ahí, lo
  siguiente es preguntar antes de cambiarlo.
- **Probado en local**, con base de pruebas y sin IA: quitar un nodo, recargar
  sin guardar y ver el editor con el nodo quitado y el aviso (escritorio y
  móvil); guardar desde «otra pestaña» y ver que la primera, al volver, enseña
  el árbol nuevo (de 47 puntos a 44).
- **Sin probar:** el navegador de Luis (Opera) descargando la pestaña de
  verdad, y su personaje.

### 2-12 · Lo flojo de la medición, arreglado sin IA

Luis pegó a las 04:30 la tarea del 3-12 (medir con IA los controles N y P y
las 18 del primer día). El cupo de IA del 2-12 ya estaba gastado, así que
**las dos pasadas con IA no se hicieron**: quedan para el 3-12 desde las
03:00. Sí se hizo la parte gratis: los cuatro fallos flojos que salieron al
medir. Detalle en [PASO-3-PRIMER-DIA.md](PASO-3-PRIMER-DIA.md) («Lo flojo del
2-12, arreglado»).

- **«Acabo de instalar el juego»**, con la IA encendida, ya no se queda en una
  línea: sale la bienvenida entera, como sin IA.
- **«¿Cuándo me dan la ascendencia?»** sin personaje sale entera (tres frases)
  y no a trozos.
- **El pie «Sin IA.»** ya no sale debajo de la etiqueta «IA fundamentada»:
  cuando la IA solo entendió la pregunta, dice eso.
- **Los cierres empiezan en mayúscula.**
- Sin IA no cambia nada: las 60 respuestas del primer día salen igual que el
  1-12. Con la IA, probado con una IA de mentira; **sin medir con la de
  verdad** y sin mirar en el navegador (no había cupo).
- Batería con la IA apagada: lint, 2046 pruebas, `npm run build` y los ocho
  recorridos, en verde. Una prueba vieja usaba «soy nuevo» para probar otra
  cosa de la IA; ahora usa «¿qué es el espíritu?», que sí pasa por ella.

### 2-12 · El árbol y las joyas, con la Liche de Luis

Luis, con su personaje (Bruja Liche 65, caos: Descarga de caos, Drenar
esencia, Contagio; los espectros, apagados en el juego), preguntó «¿por qué
me recomienda esto?» al ver la tarjeta del árbol, y luego preguntó al Mentor
por un hueco de joya. Arreglado con reglas; no toca la IA.

- **La tarjeta del árbol ya no pone primero nodos de esbirros** cuando tu
  habilidad principal es un hechizo o un ataque y los esbirros son de otra
  gema (Exhumar, espectros). Antes encabezaba «Enjambre mortal».
- **La defensa mira cuánto da cada línea.** «+50 % de escudo» vale más que
  «+25 %», y «+70 % al escudo del casco» es una pieza, no todo. Las pegas
  restan («la recarga empieza un 20 % más tarde», «el 5 % del daño atraviesa
  el escudo»): antes sumaban como si dieran escudo.
- **80 de armadura junto a 1.100 de escudo ya no es «usas armadura».** Una
  defensa que no llega al 30 % de la mayor de las otras no cuenta. Una línea
  de «armadura y evasión» cuenta por la que uses.
- **A Luis:** de «Espiral de depresión» (5 puntos, +25 % de escudo y
  armadura) pasa a «Escudo amortiguador» (3 puntos, +28 % de escudo y umbral
  de aturdimiento). Sigue proponiendo «Tiros de honda»: Drenar esencia y
  Descarga de caos son proyectiles, así que no se tocó (es probable que sí
  sume; no está comprobado).
- **Lo que no se arregla:** la web no sabe qué tienes apagado en el juego (el
  código de PoB marca los espectros como activos). Con la habilidad principal
  sigue mandando el orden del código; en la tarjeta se puede elegir otra.
- **Comparado antes y después** con 9 personajes (el ejemplo, el código real
  de pruebas, el de Luis y los de la base local): cambian 3, los tres en la
  defensa y hacia la defensa que usa cada uno. El ejemplo sale igual.
- **Joyas.** «Tengo un hueco de joya para mi liche, ¿qué busco en ella?», con
  la IA encendida, acababa en gemas de asistencia: la IA la tomó por una gema.
  Las joyas entran en los temas sin datos (como los rituales) y, de esos
  temas, la IA ya no busca otra regla: sale «De las joyas no tengo datos
  todavía, y no me lo voy a inventar». «Orbe de joyero» no cuenta como joya.
- **«¿No debería actualizarse solo?»** Haría falta el permiso oficial de GGG
  para leer la cuenta (OAuth), y GGG no acepta aplicaciones nuevas (ROADMAP,
  sección 4). Sigue siendo pegar el código de PoB2.
- **Captura que no reconoce:** con la IA caída sale otro aviso («No he podido
  leer la captura»); a Luis le salió «No reconozco esa pantalla», así que la
  IA la leyó y no vio ni la hoja ni las habilidades. Falta saber qué imagen era.
- **«Se pierden los datos cuando doy a F5».** Al pegar el código de PoB2 en
  «Editar personaje», los datos se rellenaban pero no se guardaban hasta
  pulsar «Guardar correcciones». Luis no lo pulsó, recargó y volvió el
  personaje viejo. Pidió que se guarde solo («ya veo a más de uno
  olvidándose»):
  - **«Editar personaje» se guarda solo**, un segundo y medio después del
    último cambio, si el personaje ya estaba guardado. Mientras, la insignia
    dice «Guardando…»; el botón sigue ahí por si falla. Los avisos dicen «Se
    guarda solo; revísalo».
  - **El ejemplo y el alta de un personaje nuevo siguen con su botón:**
    guardarlos crea un personaje.
  - **Un código de PoB2 de otra clase** (el de una guía, por ejemplo) ya no
    cambia nada hasta pulsar «Es mi personaje: cámbialo». Antes el aviso era
    «si no es tu personaje, cierra sin guardar», que con guardado automático
    ya no vale.
  - Con cambios sin guardar, el navegador pregunta antes de recargar o cerrar.
  - Batería con la IA apagada: lint, 2051 pruebas, `npm run build` y los
    ocho recorridos, en verde.
  - **Mirado en local** con un personaje guardado de prueba: código de otra
    clase → aviso sin cambiar nada → «Es mi personaje» → «Guardando…» → se
    quita solo → recargar → el personaje sigue cambiado.
- **La captura que no reconocía era del árbol de pasivas.** La lectura de
  capturas solo lee la hoja del personaje (tecla C) y la ventana de
  habilidades, así que «No reconozco esa pantalla» era cierto pero no decía
  qué hacer. Ahora dice qué pantallas lee y que el árbol y el equipo entran
  con el código de PoB2. Solo cambia el texto; la IA no se toca.
- **Objetos de misión del interludio 2.** Luis tenía en el inventario la
  Barya de Rangeen y un Vial de Agua sagrada, el juego no le dejaba
  destruirlos y creyó que la misión era obligatoria. No lo es: son premios
  opcionales (poe2db, «Interlude: The Stolen Barya»). El Mentor ahora
  contesta «¿para qué sirve la Barya de Rangeen?» (o la de Yoon, o el vial):
  dónde se usan y qué dan. Sale tal cual, sin IA, y deja de contestar cuando
  la web pase a datos de la 1.0 (apuntado en DIA-DE-LA-1.0.md, paso «3 ter»).
  El overlay ya lo decía, como opcional, en «Santuario de Sel Khari» y
  «Reservorio de Qimah».

### 2-12 · Resistencias, equipo y daño, con los números del personaje

Luis, con su Liche de nivel 65 ya en mapas, hizo tres preguntas y las tres
salieron mal: «¿Qué anillos busco?» → «Esto aún no lo sé»; «Me faltan
resistencias» → los consejos de los actos («anillo de zafiro hacia el nivel
15»); «Me falta daño en los mapas» → «tu gema principal está a nivel 13»,
sin nombrarla y mirando solo la primera habilidad del código. Arreglado con
reglas, sin IA y sin tocar el enrutador de la IA.

- **«Me faltan resistencias», ya en mapas** (por nivel, 65 o más, o porque la
  pregunta dice «mapas»): cuánto tiene de fuego, hielo y rayo, cuánto le
  falta a cada una para el 75 % y el total. Dice de dónde salen los números:
  el código de PoB2 ya descuenta el −60 % de mapas (si el código lleva otra
  penalización, se hace la cuenta). Luego, por dónde empezar: un hueco de
  runa vacío, las tres piezas que menos dan y lo que dan sus anillos. Antes
  de mapas, o sin números, contestan las reglas de siempre. La penalización
  sale de la misma tarjeta «Resistencias» de las guías que usa el overlay.
- **«¿Qué anillos busco?»** (y casco, botas, guantes, cinturón, amuleto,
  armadura, foco, varita, bastón, cetro): lo que lleva en ese hueco y lo que
  da, qué pedir (resistencia según lo que le falta, y las líneas que le
  sirven a su forma de pegar), qué no pedir (a quien lanza hechizos: daño a
  los ataques, precisión y rareza) y los pasos en el buscador oficial con los
  filtros por su nombre en inglés. Nunca pide menos resistencia de la que ya
  da la pieza que lleva. No sabe precios y lo dice.
- **«¿Qué cambio de mi equipo?»**: las tres piezas que menos resistencia y
  vida dan, por orden, con qué pedir en cada una y las líneas que no le
  sirven.
- **«Me falta daño»**: nombra las habilidades que hacen el daño (las que
  llevan asistencias), dice cuáles van atrasadas de nivel y a cuánto pueden
  subir, cuenta las líneas de daño del equipo que no le llegan y avisa de la
  habilidad que da una pieza (su nivel no se sube con gemas sin tallar).
- **Las runas de una pieza importada de PoB2 ya cuentan** al sumar
  resistencias (antes se saltaban por la marca `{enchant}{rune}`).
- **De dónde salen los datos** (leídos el 2-12-2026): las líneas que puede
  traer cada tipo de pieza, de poe2db; los nombres de los filtros, del
  buscador oficial (pathofexile.com, «Trade»). Lo que no está comprobado
  (armas de ataque, escudos y carcajs) se contesta «aún no tengo la lista, y
  no me la voy a inventar».
- **Sin personaje**: la regla general de ese hueco y «enséñame tu personaje
  con tu código de PoB2». Con el ejemplo (ataques, nivel 70) pide lo suyo:
  daño añadido a los ataques y precisión.
- Código: `server/mentor/gearAdvice.ts` y `server/mentor/damageSkills.ts`
  (nuevos), `answerDamageQuestion` en `gameQuestions.ts`, dos enganches en
  `mentorService.ts`. Pruebas: `tests/unit/gearAdvice.test.ts` (19).
- Batería con la IA apagada: lint, 2076 pruebas, `npm run build` y los
  recorridos del navegador y del Mentor, en verde.
- **Sigue igual, a propósito:** «¿Qué gemas de asistencia pongo?» sin decir
  habilidad todavía contesta para la primera del código (Descarga de caos, la
  de la varita). Y con el ejemplo, «me falta daño» sigue con el motor de
  siempre («Mejorar el arma»), porque ahí el motor sí ve algo de daño.
- **Sin publicar, de otra tarea:** la pantalla «árbol» en la lectura de
  capturas (cinco archivos). Espera tres capturas de Luis.

### 2-12 · «Tu principal» es la que hace el daño

Luis preguntó «¿Qué gemas de asistencia pongo?» sin decir habilidad y el
Mentor contestó «para tu principal, Descarga de caos»: la primera del código
de PoB2, que es la que le da la varita. Su daño lo hacen Drenar esencia y
Contagio. Arreglado con reglas, sin IA.

- **Quién es la principal** lo decide `damageSkillsOf` (la misma función de
  «me falta daño»): las habilidades de daño que llevan asistencias, de más a
  menos. Se ha afinado una cosa: un heraldo o una barrera (etiqueta
  «Persistente») ya no cuentan como habilidad de daño. Con el personaje de
  ejemplo salía «Heraldo de trueno» por delante de Esquirlas galvánicas.
- **«¿Qué gemas de asistencia pongo?»** sin decir habilidad: contesta para la
  primera de daño y lo dice («te contesto para Drenar esencia, una de las que
  hacen tu daño»). Debajo, en una línea, las otras y la pregunta ya escrita:
  «También haces daño con Contagio y Descarga de caos (te la da tu pieza
  «Grim Cry», no es una gema tuya). Pregúntame por una: …». Con una sola de
  daño: «la que hace tu daño, X». Si no reconoce ninguna de daño (solo
  esbirros): «la primera que llevas, X», sin llamarla principal.
- **Si la habilidad la da una pieza, lo dice.** Preguntando por ella:
  «Ojo: Descarga de caos no es una gema tuya, te la da tu pieza «Grim Cry».
  Si cambias esa pieza, la pierdes». Y «¿Cómo mejoro Descarga de caos?» ya no
  manda subirla con una gema sin tallar: dice que su nivel no se sube así.
- **Otros sitios del Mentor que cogían la primera**, arreglados con la misma
  función: «me falta daño» cuando no ve nada que arreglar (nombraba la
  primera y miraba el nivel de esa gema), «¿me sirve esta pieza?» (miraba las
  líneas que le llegan a la primera) y las fichas que recibe la IA para
  redactar (hablaban de la primera). Esto último se ha comprobado leyendo las
  fichas, no midiendo con la IA.
- **Dejados, y por qué:**
  - La regla del motor «Ponle apoyos a tu habilidad principal» (la revisión de
    la web, `server/engine/rules.ts`): cuenta las asistencias de la primera.
    El motor no tiene los datos de gemas y tocarlo cambia sus huellas.
  - «¿Por dónde sigo en el árbol?» y la tarjeta «Tu árbol de pasivas»: las dos
    piden lo mismo al mismo sitio y dan por principal la primera. Cambiar solo
    el Mentor haría que dijera unos notables y la tarjeta dibujara otros.
  - La revisión rápida y «Comprobar mi build» (navegador): ahí la primera es la
    que escribe el jugador a mano, y está bien.
  - El arreglo de fondo para los tres primeros es uno solo: al importar el
    código de PoB2, poner delante la habilidad que hace el daño. Es la
    siguiente tarea propuesta.
- **Visto de paso, sin tocar:** a nivel 65 el Mentor sigue diciendo «solo te
  enseño hasta grado II» (`assumedMaxGrade` no pasa de II).
- Código: `server/mentor/damageSkills.ts`, `gemQuestion.ts`, `gearQuestion.ts`,
  `mentorWriter.ts` y `mentorService.ts`. Pruebas: ocho nuevas en
  `tests/unit/gearAdvice.test.ts` y `tests/unit/gameQuestions.test.ts`.
- Batería con la IA apagada: lint, 2084 pruebas, `npm run build` (salida 0) y
  los nueve recorridos, en verde. Se pasó con los cinco archivos sin publicar
  de la lectura de capturas en el árbol de trabajo; no van en este cambio.
- **Sin publicar, de otra tarea:** sigue igual la pantalla «árbol» en la
  lectura de capturas (cinco archivos). Espera tres capturas de Luis.

### 2-12 · La habilidad que hace el daño, la primera en toda la web

Quedaban tres sitios que cogían la primera habilidad del personaje: la regla
del motor «Ponle apoyos a tu habilidad principal», «¿Por dónde sigo en el
árbol?» y la tarjeta «Tu árbol de pasivas». Con la Liche de Luis, la primera
del código de PoB2 es Descarga de caos, la que le da la varita. Arreglado con
un solo cambio de fondo, con reglas y sin IA.

- **El arreglo:** al importar un código de PoB2 (`POST /import/build`), las
  habilidades se ordenan: delante las que hacen el daño, en el orden de
  `damageSkillsOf`; el resto, como venía. No cambia nada más: mismas gemas,
  mismas asistencias, mismos ids. Con el código de Luis queda Drenar esencia,
  Contagio, Descarga de caos y luego las demás. Código nuevo:
  `server/importers/mainSkillOrder.ts`.
- **¿Rompe algo? Mirado antes de tocar, y no:**
  - La huella del personaje que usan el motor, el diario y las sesiones
    (`characterSessionFingerprint`) ordena las habilidades antes de calcularse:
    reordenar no la cambia. Nada guardado se invalida.
  - Las huellas del código de PoB2 (`pobContentDigests`) tampoco miran el
    orden: «Tus números» sigue calculando con el XML importado, sin
    reescribirlo.
  - La revisión rápida ya trataba la primera como la principal y ya
    reordenaba cuando el jugador escribe otra. Sigue mandando lo que él
    escriba.
  - Comprobado con el código de Luis: las tres huellas salen iguales antes y
    después.
- **Los personajes ya guardados** (el de Luis) se ordenan solos una vez, al
  abrirlos (`repairStoredSkillOrder`, en `GET /character/:id` y en el que
  recupera el último personaje). Queda apuntado en el personaje
  (`pobImport.damageSkillsFirst`) para no repetirlo. Si el jugador ya había
  puesto otra habilidad la primera a mano (su primera no es la primera del
  código que pegó), se respeta su orden.
- **Qué cambia con la Liche de Luis:**
  - Mentor, «¿Por dónde sigo en el árbol?»: antes «para Descarga de caos,
    Festín de carne, Ritual profano»; ahora «para Drenar esencia y Contagio».
  - Tarjeta «Tu árbol de pasivas»: «Lo que más ayuda a Drenar esencia y
    Contagio». Los mismos tres notables que el Mentor, con los mismos puntos y
    motivos (Tiros de honda, Marchitamiento, Soñador distante), visto en local
    con su código.
  - Los notables son los mismos de antes: Descarga de caos, Drenar esencia y
    Contagio comparten casi todas las etiquetas (caos, hechizo). Lo que cambia
    es para quién se dicen y que ya no dependen de la habilidad de la varita.
  - Regla del motor: cuenta las asistencias de Drenar esencia. A Luis no le
    salía ni le sale (las dos llevan tres), pero ya mira la que toca.
- **Dos retoques pequeños que salieron al mirarlo:**
  - El motivo de un notable de «daño de proyectiles» nombraba a todas las
    habilidades («Más daño para Drenar esencia y Contagio», y Contagio no
    dispara nada). Ahora solo nombra las que disparan proyectiles.
  - El Mentor encabezaba con tres habilidades y la tarjeta con dos. Ahora los
    dos con dos.
- **El grado de las asistencias.** A nivel 65 el Mentor decía «solo te enseño
  hasta grado II». Dato del juego, de poe2db: la «Gema de asistencia sin
  tallar (nivel N)» cae desde nivel de zona 1, 16, 33, 45 y 55 (campo
  `DropLevel` de cada ficha, p. ej.
  `poe2db.tw/sp/Uncut_Support_Gem_(Level_3)`). `assumedMaxGrade` usa ahora esos
  cinco niveles. El aviso dice «Te enseño hasta grado V: a nivel 65 es el más
  alto que cae. Si tu gema sin tallar es de un grado más bajo, dímelo en la
  pregunta («de grado IV»)». Es «ya puede caerte», no «ya la tienes». Vale
  también para «Gemas de asistencia para tu habilidad» y «Monta tu build».
  Antes el grado II empezaba en nivel 15; el dato dice 16.
- **De paso:** de «Enloquecer» (grado IV) el Mentor enseñaba solo lo que
  cobra («ganan un costo de escudo de energía»). Ahora enseña lo que da (8 %
  más de daño degenerativo por cada 100 de inteligencia) y lo que cobra va en
  «A cambio».
- **Sin tocar, y por qué:** «Comprobar mi build» lee el código en el navegador,
  sin los datos de gemas, y solo dice «la primera habilidad»: no la llama
  principal. La primera asistencia que sale para Drenar esencia a grado V es
  «Congelamiento caótico»: encaja por etiquetas, pero no se mide si de verdad
  es la mejor; el Mentor ya avisa de que no es una medida de daño.
- Pruebas nuevas: `tests/unit/mainSkillOrder.test.ts` (12) y
  `tests/integration/mainSkillOrder.test.ts` (2); ajustadas las del grado en
  `gemQuestion.test.ts` y `supportGemPreview.test.ts`.
- Batería con la IA apagada: lint, 2099 pruebas, `npm run build` (salida 0) y
  los nueve recorridos, en verde. Se pasó con los cinco archivos sin publicar
  de la lectura de capturas en el árbol de trabajo; no van en este cambio.
- **Sin publicar, de otra tarea:** sigue igual la pantalla «árbol» en la
  lectura de capturas (cinco archivos). Espera tres capturas de Luis.

### 2-12 · Las asistencias: primero las que suben el daño

Desde que el Mentor enseña asistencias hasta grado V, la primera que salía
para Drenar esencia y Contagio era «Congelamiento caótico», por delante de
«Aflicción veloz II», «Enloquecer» y «Maestría de caos». Arreglado con reglas,
sin IA. Todo en `shared/supportGemAdvice.ts` (`supportDamageGain` y
`scoreSupport`).

- **Lo que estaba flojo, mirado antes de tocar** (Drenar esencia, Contagio,
  el personaje de ejemplo, Embate rodante, Bola de fuego y los esqueletos):
  - Las etiquetas pesaban más que el daño. «Congelamiento caótico» comparte
    «Hechizo» y «Caos» y nombra el daño degenerativo: 7 puntos sin subir el
    daño. Solo hace que el caos ayude a congelar.
  - «Con condición» contaba igual que «siempre». «Drenaje de estados
    alterados» (35 % más solo si el enemigo tenía un estado alterado que
    consumir; un Liche de caos no pone ninguno) iba por delante de «Aflicción
    veloz II» (30 % más, siempre).
  - «+1 al nivel de la habilidad» no contaba como daño: «Maestría de caos»
    salía sexta, y «Maestría de esbirros» detrás de «Último aliento».
  - Lo que solo mejora el golpe o el crítico se colaba arriba en habilidades
    que viven del daño por segundo.
  - Lo mismo en otras: Bola de fuego → «Destello de maná»; Embate rodante →
    «Suelo irregular II» (mejora unas réplicas que el embate no hace solo);
    ejemplo → «Emoción asesina II» (solo tras matar); esqueletos → «Esbirros
    descomunales» antes que «Frenesí voraz II» (30 % más, siempre).
- **La regla nueva, en una frase:** primero la asistencia que sube siempre el
  daño que hace la habilidad; después la que lo sube a veces o solo en parte;
  al final la que da otra cosa. Se lee del texto de la gema, frase a frase:
  - **Siempre:** «un 30 % más de daño» del tipo que hace la habilidad, «+1 al
    nivel», «ganan el 25 % del daño como daño extra», «los impactos ignoran la
    resistencia». Sin condición en esa frase.
  - **A veces o en parte:** la frase trae condición (si, mientras, cuando,
    contra, por cada, hasta, al matar…); o es de crítico, de la magnitud de un
    estado alterado o de una réplica; o solo mejora el golpe de una habilidad
    cuya ficha da más daño por segundo que en el golpe; o nombra un solo tipo
    de daño y la habilidad hace varios; o la asistencia cobra algo gordo
    (menos daño, la mitad del área, un enfriamiento largo, pedir combo).
  - **Nada:** no habla de daño, o la mejora no puede llegar (gasta combo o
    furia que nadie genera, consume estados alterados que nadie pone, daño
    «de impactos» para algo que no golpea, daño elemental para una de caos).
  - «Por cada 100 de inteligencia» cuenta como fijo en una gema de
    inteligencia. «Un 50 % menos de daño que no sea de caos» no es una pega
    para un hechizo que solo hace caos (sí para un ataque, que pega con el
    arma).
- **Puntos:** «siempre» suma 5 (4 si solo sube el nivel: la gema no dice
  cuánto daño es), «a veces» 2. Ser del mismo tipo de daño (caos, fuego, «por
  segundo») solo empuja a la que da daño. El resto de pegas ya existentes
  siguen igual. A igualdad de puntos va antes la que sube el daño siempre; el
  grado solo desempata después. No se calcula ninguna cifra de daño.
- **Con la Liche de Luis (nivel 65):**
  - Con el personaje sin asistencias puestas, Drenar esencia y Contagio:
    «Aflicción veloz II», «Enloquecer», «Maestría de caos». Antes:
    «Congelamiento caótico», «Drenaje de estados alterados», «Enloquecer».
  - Con su código real ya lleva «Aflicción veloz II», «Lanzamiento calculado»,
    «Agonía intensa» y «Obscenidad I», así que le salen «Enloquecer» y
    «Maestría de caos»; la tercera es «Adaptación al caos» en Drenar esencia y
    «Congelamiento caótico» en Contagio, esta con el aviso nuevo.
- **Aviso nuevo en el Mentor:** si entre las tres hay alguna que sube el daño
  y otra que no, la que no lo sube lo dice: «Esta no sube el daño
  directamente: añade otro efecto». No dice que ninguna sea «la mejor».
- **En la tarjeta «Gemas de asistencia para tu habilidad»:** cuando la primera
  sube el daño siempre, el motivo ya no dice «es la que más encaja por lo que
  comparten» sino «Va primero porque hace más fuerte a X siempre, no solo a
  veces».
- **En otras habilidades (grado V):** Bola de fuego → «Adaptación al fuego»,
  «Penetración de fuego II», «Maestría de fuego»; esqueletos → «Frenesí voraz
  II», «Maestría de esbirros», «Esbirros descomunales»; Embate rodante →
  «Réplica II», «Combate cercano II», «Estoicismo II»; ejemplo (Esquirlas
  galvánicas) → «Adaptación al rayo», «Maestría de rayo», «Emoción asesina
  II».
- **Cuatro retoques que salieron al comparar las 399 habilidades:**
  - Entre «Maestrías» toca la del tipo que la habilidad nombra antes: a
    Chispa (rayo, hielo) le salía la de hielo; ahora, la de rayo.
  - «Suelo irregular» baja si la habilidad no hace réplicas y no lleva
    «Réplica» puesta.
  - Lo que premia pegar a más de 7 metros baja en un golpe cuerpo a cuerpo.
  - Vaciar el frasco de maná en cada uso («Ambrosia») no va arriba.
- **Sin cambios a propósito:** el grado por nivel y el orden de las
  habilidades al importar. En lo que no hace daño (auras, maldiciones,
  señales) el orden queda como estaba: las señales siguen recibiendo primero
  lo de señales, y un aura su «Maestría».
- **Flojo, sin tocar:** en golpes cuerpo a cuerpo sin tipo de daño propio
  (Embate rodante) casi nada sube el daño «siempre», porque las asistencias de
  daño físico piden la etiqueta «Físico» y esas habilidades no la llevan en
  los datos. Y «Rebote III» sale con grado I y un texto que no parece el suyo:
  la causa está sin mirar (puede ser el dato de origen o la lectura).
- Pruebas nuevas: 9 en `tests/unit/supportGemAdvice.test.ts` y 1 en
  `tests/unit/gemQuestion.test.ts`; ajustada una de `gemLocale.test.ts` (para
  Drenar esencia a grado II con «Aflicción veloz I» puesta ahora sale
  «Lanzamiento calculado», 35 % más siempre, en vez de «Agonía intensa», solo
  contra enemigos con la vida llena).
- Batería completa con la IA apagada: lint, 2109 pruebas, `npm run build` con
  salida 0 y los nueve recorridos, todo en verde. Pasó con los cinco archivos
  de la lectura de capturas en el árbol de trabajo (sin publicar).
- **Sin publicar, de otra tarea:** sigue igual la pantalla «árbol» en la
  lectura de capturas (cinco archivos). Espera tres capturas de Luis.

### 2-12 · Dos juegos de armas, como en el juego (aviso de un jugador)

Aviso del 29-11 (inglés, expediente, Chrome): pegó dos armas, la web le dijo
que la segunda no se usaría y, quitara lo que quitara, se lo seguía diciendo.
Pedía además dos juegos de armas, como en el juego.

- **Reproducido antes de tocar** (en inglés, dos armas a dos manos): no hay
  ningún texto «se ignora». Lo que salía era el diálogo «That slot is already
  taken · X won't be added and won't replace anything until you choose what to
  do». Suena a «tu arma se ignora».
- **La causa real:** solo había un hueco de arma. «Keep both · save as extra»
  guardaba la segunda como otra arma PUESTA en el mismo hueco: no se veía en el
  muñeco y, al quitar la visible, saltaba sola a su sitio. Pegar la misma arma
  otra vez dejaba copias haciendo cola. Por eso «en todos los casos» el hueco
  seguía ocupado y el diálogo volvía. (No sé seguro qué pasos dio el jugador:
  con copias escondidas se reproduce tal cual lo cuenta.)
- **Ahora hay juego de armas 2.** Dos huecos nuevos en el muñeco, «Arma II» y
  «Mano secundaria II» (`weapon2` y `offhand2` en `shared/domain.ts`). Se ven
  en cuanto hay un arma en el juego 1 o algo en el 2, con la frase «Se guarda
  como en el juego. Los consejos miran el juego 1».
- **El diálogo, con textos nuevos:** «Ese hueco ya está ocupado · ¿Qué hago
  con X?» y tres botones: «Sustituir Y», «Guardarla en el juego de armas 2»
  (solo para piezas de las manos y si cabe) y «Guardarla sin ponérmela». Esta
  última sustituye a «Conservar ambos · guardar como extra»: la pieza queda en
  «Piezas que solo estás mirando», no cuenta para los consejos y ya no puede
  saltar a ningún hueco. Con el juego 2 lleno, también deja sustituir lo que
  hay en él.
- **Pegar directo al juego 2:** pulsando un hueco vacío del juego 2 (o «Cambiar
  por otra» en una pieza suya), lo que pegues va ahí sin preguntar.
- **Ficha de una pieza del juego 2:** dice «Está en tu juego de armas 2. Los
  consejos miran el juego 1» y trae el botón «Pasar este juego al 1», que
  intercambia los dos juegos.
- **Personajes ya guardados:** al abrirlos se ordenan solos (`tidyWeaponSets`):
  la copia repetida se borra, la segunda arma distinta pasa al juego 2 y, si no
  cabe, queda guardada sin poner. Comprobado con un personaje viejo de la base
  de prueba (maza + dos copias del mismo bastón → maza y bastón en el juego 2).
- **PoB2:** las armas «Weapon 1 Swap» y «Weapon 2 Swap» ya no se tiran: van al
  juego 2. Si la build tiene marcado «usar el segundo juego», ese pasa a ser el
  1, que es con el que PoB2 hace sus números.
- **Qué ignora el juego 2** (`countsForAdvice`): la revisión rápida y las
  recomendaciones, el Mentor, las resistencias y los requisitos, «¿Me sirve?»,
  comparar piezas, el árbol y el PoB que se exporta. El overlay no se ha
  tocado.
- **Avisos de importación en el idioma de la web.** Los importadores los siguen
  escribiendo en español (varias pantallas los reconocen por cómo empiezan) y
  se traducen al enseñarlos: `shared/importWarningText.ts`. Y al quitar una
  pieza se borran los avisos de la importación anterior.
- **Textos del lector de piezas, más claros:** «No reconozco la rareza «X»»,
  «Falta la primera línea, «Clase de objeto». Copia la pieza entera con
  Ctrl+Alt+C», «No sé en qué hueco va esta pieza. La guardo en «Otros»».
- **Flojo, sin tocar:**
  - El aviso de versión que sale al leer una captura sigue en español con la
    web en inglés: vive en `ProfileQuickRead.tsx`, uno de los cinco archivos
    sin publicar.
  - Los consejos no miran el juego 2 nunca. Quien juega de verdad con el 2
    tiene que pulsar «Pasar este juego al 1».
  - Los puntos de pasivas por juego de armas no existen en la web.
  - Un foco o escudo se puede guardar junto a un arma a dos manos (ya pasaba
    en el juego 1): la web no lo impide.
- Pruebas nuevas: `tests/unit/weaponSets.test.ts` (12),
  `tests/unit/importWarningText.test.ts` (6, con avisos de verdad de los tres
  importadores), 6 en `importedItemPlacement.test.ts` y 2 en `pob.test.ts`;
  ajustadas las del diálogo, la del lector de piezas y el recorrido de
  `scripts/browser-smoke.mjs`.
- Comprobado en el navegador, en inglés, con el servidor de prueba aislado:
  el recorrido del jugador (quitar las dos armas y pegar una no saca nada),
  la segunda arma al juego 2, una tercera guardada sin poner (no salta al
  hueco al quitar la principal), el intercambio de juegos y el aviso de «dos
  piezas juntas» en inglés.
- Batería completa con la IA apagada: lint, 2135 pruebas, `npm run build` con
  salida 0 y los recorridos, todo en verde. Pasó con los cinco archivos de la
  lectura de capturas en el árbol de trabajo (sin publicar).
- **Sin publicar, de otra tarea:** sigue igual la pantalla «árbol» en la
  lectura de capturas (cinco archivos). Espera tres capturas de Luis.

### 2-12 · La tarjeta del overlay, también en la página del personaje

Luis: «ahora mismo no hay forma de volver a la portada una vez metes el
personaje». Cierto: con personaje guardado, el botón de inicio lleva al
expediente. De la portada, lo único que no estaba en el expediente era la
tarjeta del overlay.

- La misma tarjeta («Overlay de Exile Copilot · En pruebas · Ver y descargar»)
  sale ahora en la página del personaje, en la columna derecha, debajo del
  árbol de pasivas. El botón lleva a su tarjeta en Guías, igual que desde la
  portada.
- No se ha tocado el botón de inicio: con personaje, el inicio sigue siendo el
  expediente.
- Comprobado en el navegador (escritorio y móvil) y con una comprobación nueva
  en `scripts/browser-smoke.mjs`.
- Batería completa con la IA apagada: lint, 2135 pruebas, build y recorridos,
  todo en verde.

### 2-12 · El overlay, fijo en la barra de arriba

Luis, al ver la tarjeta debajo del árbol: «¿no es mejor ponerlo en la barra de
arriba, fijo?». Sí: ahí se ve en todas las pestañas.

- **Ordenador (640 px o más):** botón «Overlay» en la barra, junto a «Música».
  Lleva a su tarjeta en Guías, con la descarga. Entre 640 y 768 px se queda en
  el icono.
- **Móvil:** el botón no sale (la barra ya va justa y el overlay es solo para
  Windows). Ahí sigue la tarjeta en la página del personaje.
- En ordenador la tarjeta de la página del personaje ya no sale, para no
  repetir. La de la portada (sin personaje) se queda: explica qué es.
- Comprobado en el navegador a 1280, 768, 640 y 375 px, sin desbordes, y
  pulsando el botón desde Crafting.
- Batería completa con la IA apagada: lint, 2135 pruebas, build y recorridos,
  todo en verde.

### 3-12 · El jefe del acto: primero cómo prepararte (aviso de una jugadora)

Primera opinión de una desconocida, en el Discord de Path of Exile
(`#tooldev-general`). Preguntó «How do I beat the act 1 boss?» y dijo: cuenta
lo que hace el jefe, no cómo ganarle. Esperaba «sube el hielo».

Tenía razón, y el dato ya estaba en la guía (Beira, anillo de zafiro), en otro
bloque. Con la IA encendida salían cuatro frases como mucho: las tres fases y
poco más.

- **Qué sale ahora:** quién es y con qué pega; «Antes de entrar» (cuánta
  resistencia y de dónde sale); «La pelea», fase a fase.
- **Sale entera y fija, sin pasar por la IA.** Igual que las respuestas del
  primer día. La etiqueta ya no dice «IA» en esta respuesta.
- **Vale para los cuatro actos** y también si se pregunta por el nombre
  («¿cómo mato a Geonor?»). Otro jefe (Rudja) sigue como antes.
- **De dónde sale la preparación:** en las guías, un consejo se marca con
  `bossPrep` y el Mentor lo junta. Acto 1: 30–40 % de hielo, Beira y anillo de
  zafiro. Acto 2: Hermanas de Garukhan (+10 % de rayo). Acto 3: anillos
  prismáticos. Acto 4: los tres tatuajes.
- Las repreguntas («¿y qué hago en la pelea?») siguen con la IA, como antes.
- Después pidió más detalle de zonas (cofres con gemas). Luis: no, la guía es
  corta a propósito. Comprobado en Maxroll: el alijo de Sierraclara da una gema
  de **habilidad**, como dice la guía; ella decía de asistencia.
- Comprobado en el navegador como visitante nuevo, en inglés.
- Batería completa con la IA apagada: lint, 2140 pruebas, build y recorridos,
  todo en verde.

### 3-12 · Repaso de los demás jefes: el Mentor los reconoce por su nombre

Luis: «¿ahora tendremos que arreglar todos los jefes?». Repaso hecho con una
prueba: 47 jefes de las cuatro guías, tres formas de preguntar («¿cómo mato a
X?», «X me mata», «no puedo con X»), en español y en inglés. 141 preguntas.
Contestaban mal 55.

- **Nombres que no se reconocían:** el verdugo, el rey de las nieblas, el rey
  del óxido, el devorador, Tor Gul, Puñoplateado, el prisionero, Yama, Torvian
  y el gran blanco. La guía los escribe en minúscula, al principio de una frase
  o son cortos. Ahora cada guía lista sus jefes (`bossNames`).
- **«X me mata» sin personaje** daba «sin ver tu personaje no sé por qué
  mueres», aunque nombrara a un jefe. Ahora contesta la guía de ese jefe. Con
  personaje sigue la revisión de su personaje, como antes.
- **Primero la pelea:** si pregunta cómo matarlo, lo que la guía dice de la
  pelea va delante de dónde está o qué da.
- **Si la guía no dice nada de esa pelea** (Beira, el devorador, Tor Gul…), se
  avisa: «La guía no trae consejos para esa pelea. Lo que sí dice:».
- Ahora contestan bien las 141. No se ha escrito ningún consejo nuevo: todo
  sale de lo que ya decían las guías.
- Batería completa con la IA apagada: lint, 2143 pruebas, build y recorridos,
  todo en verde.

### 3-12 · Dos respuestas nuevas del Mentor y el vial de zafiro del acto 1

Salen de dos sitios: las preguntas sin respuesta de `/estadisticas` (2-12) y la
tercera vuelta de la jugadora de Discord.

- **«¿Qué diferencia hay entre more e increased?»** ya contesta: «increased»
  suma, «more» multiplica. Lleva la frase de GGG (notas del parche 0.3.0, foro
  oficial, hilo 3826682), cómo lo escribe el juego en español («aumentado» y
  «más», de la definición de «calidad» en poe2db) y una cuenta de ejemplo que
  el Mentor dice que es suya. Sale tal cual, sin IA.
- **«¿Ese mensaje es automático?» y «¿quién ha diseñado esta página?»** ya
  contestan: es un programa, de dónde saca los datos, qué hace la IA (elige
  frases, no añade datos) y que la web la ha hecho un jugador, no GGG. Fija y
  sin IA. «¿Quién eres?» sigue con su presentación de siempre.
- **Jefe del acto 1, «Antes de entrar»:** la jugadora avisó de que «Maxroll
  aconseja tener un anillo de zafiro» hace creer al novato que le hace falta.
  Tenía razón: Maxroll lo dice con condición y la habíamos quitado. Ahora dice
  «Si tu hielo se queda en el 10 % de Beira…». Y se añade lo que Maxroll
  recomienda antes, gratis: el vial de zafiro que da a elegir Finn tras
  Villafrey.
- Probado con 33 frases, sin personaje y con él: las nuevas contestan y las
  parecidas («¿qué es increased item rarity?», «¿quién hizo el juego?»,
  «is there a bot for trading?») siguen como estaban.
- Batería completa con la IA apagada: lint, 2151 pruebas, build y recorridos,
  todo en verde.
- Apuntado para después de la 1.0, sin decidir: otro desarrollador del mismo
  canal aconseja sacar los datos de RePoE (datos del juego ya ordenados, PoE2
  al día) en vez de poe2db. Visto el 3-12: no le he encontrado textos en
  español, que es lo que hoy sale de poe2db.

### 3-12 · Los datos salen del propio juego, no de poe2db (pieza 1 de 5)

Decisión de Luis tras la charla de Discord: dejar de leer poe2db. El autor dijo
que le parece bien cómo lo usamos, pero Luis no quiere depender de la web de
nadie. Otro desarrollador aconsejó RePoE o los archivos del juego.

- **Cómo:** los archivos del juego llevan dentro todos los textos en todos los
  idiomas. Se leen de los servidores de actualización de GGG con
  `pathofexile-dat` (herramienta abierta de la comunidad, licencia MIT). Queda
  en `scripts/lib/gameFiles.ts`. RePoE hace lo mismo, pero solo publica PoE2
  en inglés; de RePoE se toma el número de versión.
- **Pieza 1, hecha:** monedas, palabras clave y tabla del oro
  (`npm run data:texts`). Comparado con lo que había: 18 monedas y 16 palabras
  clave en dos idiomas, todo igual salvo 7 retoques de redacción (el juego
  dice «Evasión» con tilde; poe2db, sin ella). El multiplicador de la
  ascendencia (×5) sale de una constante del juego.
- **Lo que dice el Mentor:** donde ponía «tal como lo publica poe2db (leído el
  1-12)», ahora «archivos del juego, versión 0.5.5.10».
- **Red de seguridad para el día 11:** el script antiguo sigue ahí
  (`npm run data:texts:poe2db`). Un parche grande cambia las tablas del juego
  y la herramienta puede tardar horas en ponerse al día. Apuntado en
  `docs/DIA-DE-LA-1.0.md`.
- **Ventaja para el día 11:** ya no hay que esperar a que poe2db tenga el
  parche, ni a que su español alcance a su inglés.
- **Piezas que faltan, por orden:** gemas (`data:gems`; nombres, etiquetas,
  arma y descripción salen directos; los efectos piden un traductor de
  estadísticas, que es el trabajo gordo), traducción de objetos
  (`data:items-en`), árbol de pasivas (`data:tree`) y emociones líquidas.
- **Lo que seguirá citando poe2db:** unas pocas fichas leídas a mano (misión
  del encapuchado, objetos de misión de los interludios, notas del oro) y los
  enlaces de las guías por acto y de los planificadores. Eso es citar una
  página, como se cita Maxroll; no es leerla con un programa.

### 3-12 · Las gemas salen del propio juego, no de poe2db (pieza 2 de 5)

- **Qué:** `npm run data:gems` ya no visita poe2db. Lee las tablas del juego
  (`SkillGems`, `GemEffects`, `GemTags`, `SupportGems`, `GrantedEffects`,
  `GrantedEffectStatSets`, `ActiveSkills`…) y escribe los dos idiomas a la vez
  en unos 40 segundos. Antes eran 930 fichas por idioma y casi 4 minutos.
- **El traductor de efectos** (`scripts/lib/statDescriptions.ts`): las líneas
  «El radio de la onda expansiva es de 2 metros» no están en las tablas; se
  escriben con las frases de `data/statdescriptions/*.csd`. Lee `include`,
  `no_description`, `description`, las variantes por valor (singular y plural,
  «más» y «menos») y los conversores (`negate`, `milliseconds_to_seconds`,
  `divide_by_ten_1dp_if_required`…). Vale la primera variante que encaja, como
  en el juego; las de la tabla de detalles (`table_only`) y la de calidad no
  se usan. Los números entre paréntesis van del nivel 1 al 20 de la gema.
- **Qué gemas entran:** el juego guarda gemas a medio hacer junto a las de
  verdad y no las distingue. Entran solas las que se tallan, las de linaje y
  las de ascendencia; las demás que la web ya ofrecía (ataques básicos,
  habilidades de arma y de únicos) van apuntadas en `scripts/lib/gemRoster.ts`.
  El script dice cuáles se quedan fuera.
- **Esbirros:** la flecha de gas del tirador esqueleto o la orden de
  un djinn no cuelgan de la gema sino de la criatura. Se enlazan por el nombre
  (la criatura invocada se llama como la gema).
- **Comparado gema a gema con lo que había:** en español, 789 de 927 salen
  idénticas (312 de 399 habilidades y 477 de 528 asistencias). De las 138 que
  cambian, casi todas mejoran: plurales («resuenan 1 vez», antes «1 veces»;
  «una incisión», antes «1 incisiones»), frases rotas de poe2db que
  desaparecen («Dispara +1 proyectiles» en 13 gemas, «% más de daño si se hace
  añicos», «Regeneración de vida otorgada@12.93»), líneas repetidas que salen
  una vez, nombres con tilde (Corrosión, Ambrosía, Cráter, Réquiem, Repulsión,
  Incisión) y datos que estaban mal: Chispa llevaba las etiquetas «Hielo» y
  «Activación» de la versión de un objeto único; Heraldo de hielo y Festín
  sombrío no decían que reservan 30 de espíritu; dos gemas de linaje no
  estaban marcadas. Dos asistencias sin terminar en el juego salen de la lista
  (Proclama del Soñador, Llamada de Atziri; su texto empieza por «[DNT-UNUSED]»).
- **El inglés:** 491 idénticas. Las demás cambian sobre todo porque poe2db en
  inglés traía 983 líneas de código interno («can perform skill while moving
  [1]») que ya no salen.
- **Qué cambia en lo que recomienda la web:** comparada la lista de
  asistencias de cada habilidad antes y después, 317 de 399 quedan idénticas.
  Lo que cambia: Chispa ya no recibe asistencias de hielo; «Rebelión de Zarokh»
  (de linaje) deja de ofrecerse y en su lugar sale «Descarga»; «Metralla de
  hueso» se ofrece a 40 habilidades físicas porque ahora dice a qué asiste;
  Despedazar recibe las dos de mecha.
- **Una regla tocada:** la de sangrado buscaba «aplican 1 incisiones»; el
  juego dice «aplican una incisión». Sin el retoque, «Incisión» dejaba de
  ofrecerse a 27 habilidades y ninguna prueba fallaba. Lección: además de las
  pruebas, comparar la salida de las reglas antes y después.
- **Nombres:** el juego llama «Retención II» y «III» a lo que poe2db llamaba
  «Retener II» y «III». Los dos nombres viejos se siguen reconociendo
  (`FORMER_GEM_NAMES`), también al pasar el personaje a PoB2.
- **Web y Mentor:** el pie del consejero de gemas dice «Datos de los archivos
  del juego, versión 0.5.5.10» donde decía «Datos de poe2db.tw». El Mentor, al
  explicar cómo contesta, nombra los archivos del juego antes que poe2db.
- **Red de seguridad para el día 11:** el script antiguo sigue como
  `npm run data:gems:poe2db`. `docs/DIA-DE-LA-1.0.md` tiene el paso 3 nuevo.
- **Flecos conocidos, sin arreglar:** las tres «Retirada» traen una línea en
  inglés porque el juego aún no la ha traducido (poe2db guardaba una
  traducción vieja); el juego escribe «un radio de 3.2 metro» en dos gemas;
  «Carga con escudo» dice «hasta un +100% adicional de más de daño», que es la
  variante que marca el juego y suena raro; dos gemas pierden una línea que el
  juego solo enseña en su tabla de detalles (la pérdida de vida del
  desgarrador esqueleto, «activa Inscripción ardiente al expirar»).
- **Comprobado:** lint, 2160 pruebas, `npm run build` y los ocho recorridos del
  navegador en verde, con la IA apagada. El pie nuevo se ve en la web local.
- **Lo que falta:** objetos (`data:items-en`), árbol de pasivas (`data:tree`)
  y emociones líquidas.

### 3-12 · El consejero del árbol ya no cuenta el daño «por combo»

- **De dónde sale:** Luis pasó su arquera de veneno (Pathfinder, nivel 75) y
  la web le proponía «Chacra de impacto»: daño por cada combo gastado. Ella
  no acumula combo.
- **Qué:** las líneas de combo se suman a lo que el consejero no sabe valorar
  (`NEVER` en `shared/passiveTreeAdvice.ts`). El notable sigue pudiendo salir
  por su otra línea (20 % de daño de ataques), pero ya no entre los tres
  primeros de la arquera: entra «Ataques decuplicados».
- **Sin hacer (cambio más grande):** el consejero no la trata como build de
  veneno. No reconoce condiciones que ella cumple: «enemigos señalados»
  (lleva Señal del tirador), «ralentizados» (Flecha de enredaderas) y
  «mientras estás afectado por Heraldo de plaga» (la palabra «herald» está
  entre lo que no valora). Por eso no le propone El lobo noble, Lodo tóxico
  ni Calamidad agonizante.
- **Comprobado:** lint, 2161 pruebas, `npm run build` y los ocho recorridos
  del navegador en verde, con la IA apagada.

### 3-12 · El consejero del árbol entiende el veneno, las señales y los heraldos

- **De dónde sale:** la arquera de veneno de Luis. Medido antes de tocar: a
  una exploradora de veneno recién empezada no se le proponía ni un nodo de
  veneno en doce pasos. «Magnitud del veneno» no contaba nada.
- **Veneno y sangrado:** la magnitud, la duración, «hace daño más rápido» y
  «un veneno más a la vez» ya son daño para quien usa ese estado
  (`ailmentValue` en `shared/passiveTreeAdvice.ts`). Valen menos si solo
  cuentan para el primer veneno o con críticos. El porqué dice «Tu veneno
  hace más daño».
- **Condiciones que el personaje cumple:**
  - «contra enemigos señalados» cuenta si lleva una señal. Sin señal, no
    cuenta (antes contaba para cualquiera);
  - «contra enemigos ralentizados» cuenta si alguna habilidad suya ralentiza,
    entumece, lisia o enfría;
  - «mientras estás afectado por Heraldo de plaga» vale entero si lleva ESE
    heraldo, y nada con otro. Para saberlo, la gema viaja con su nombre
    interno (`slug`).
  El porqué lo explica: «Cuenta contra enemigos señalados, y tú llevas Señal
  del tirador».
- **Un fallo de paso:** «duración del veneno reducida sobre ti» se leía como
  daño para una build de veneno. Ahora es un poco de defensa.
- **Medido antes y después con trece personajes** (`.tmp/luis/arbol-medir.mts`,
  cuatro tandas de tres notables): nueve reciben exactamente lo mismo (Liche,
  brujas, hechiceras, guerrero, mercenario, monje, exploradora de rayo). Cambian
  las dos exploradoras de veneno y la cazadora de sangrado, y solo de la
  segunda tanda en adelante: entran Toxinas duraderas, Toxinas incapacitantes
  y Deterioro.
- **Lo que NO cambia, y es correcto:** a la arquera de Luis (nivel 75, con
  casi todo el veneno cogido) le siguen saliendo primero Disparo limpio,
  Cometa en el cielo y Ataques decuplicados. Están a 2-4 puntos; El lobo
  noble está a 6. Punto por punto ganan los baratos.
- **Sin hacer:** la quemadura. Las gemas en español dicen «quemadura» y el
  consejero busca «ignición», así que nunca ve una build de quemadura. El
  daño no cuenta cuánto da cada línea (15 % vale como 40 %); la defensa sí.
- **Comprobado:** lint, 2168 pruebas, `npm run build` y los ocho recorridos
  del navegador en verde, con la IA apagada.

### 3-12 · «PoB2 no entiende 81 líneas de tu equipo»: 76 no eran líneas

- **De dónde sale:** la arquera de Luis. La web le avisaba de 81 líneas de su
  equipo que PoB2 no entendía.
- **La causa:** las versiones nuevas de PoB2 guardan dentro de cada objeto un
  `<ModRange id="1" range="0.5"/>` por modificador. La web leía esas
  etiquetas como si fueran líneas del objeto: 83 de sus 193 «modificadores»
  eran eso, y 76 de las 81 líneas del aviso. Las pruebas no lo veían porque
  los códigos de ejemplo son de un PoB2 más viejo, sin esas etiquetas.
- **Tres arreglos:**
  - al leer el código, el texto del objeto va sin sus elementos hijos
    (`itemTextOnly` en `server/adapters/pobXml.ts`; vale también para el
    lector del navegador, que usa el mismo);
  - los personajes ya guardados se limpian solos al leerlos (`ItemSchema`
    quita esos «modificadores») y, al pasarlos a PoB2, el texto del objeto va
    sin las etiquetas (`pobItemText`). No hace falta reimportar;
  - la huella del equipo se rehace después de traducirlo al español. Antes,
    todo personaje importado en español parecía «cambiado en la web» y PoB2
    recibía sus objetos rehechos en vez de los del código.
- **Medido con su código en una copia local aislada:** de 81 a 5, recién
  importado y también simulando el personaje guardado de antes. Las 5 que
  quedan son de verdad cosas que PoB2 0.23.1 no modela (el alcance reducido y
  el fuego espectral de La maldición de Fairgraves, y tres amuletos y viales
  únicos). La vida que calcula PoB2 es la misma que antes: 1689.
- **Comprobado:** lint, 2172 pruebas, `npm run build` y los ocho recorridos
  del navegador en verde, con la IA apagada.

### 3-12 · El overlay en mapas: ficha del jefe, pendientes del Mentor, nivel y atlas (0.1.11)

Tres encargos de Luis el mismo día, hechos juntos porque comparten piezas.

- **Lo que se comprobó antes de programar:**
  - El registro del juego **sí** dice el mapa al entrar (`Generating level 76
    area "MapCreek"`). El overlay ya lo leía.
  - Los archivos del juego **sí** dicen el jefe de cada mapa (121 mapas con
    jefe en el 0.5.5.10; guaridas, torres y sitios especiales, no). El tipo
    de daño no viene escrito: se deduce de las habilidades del jefe.
  - El overlay **no recibía** el personaje de la web de ninguna forma. Se ha
    hecho un puente sin red: la web da un código corto y el jugador lo pega.
  - El registro **sí** avisa de la subida de nivel («es ahora nivel 77»).
  - De las misiones del atlas salen nombre, orden, sitio y pelea final. **No
    sale** la recompensa de «Legado de los precursores» ni de «Caza de Hilda».
  - El registro **no** dice cuándo se completa una misión: se marcan a mano.
- **Ficha del jefe.** Al entrar a un mapa: nombre, con qué pega (de su color)
  y, con el personaje pegado, cómo va contra eso. Tres líneas. Se despliega
  sola 20 segundos al entrar y vuelve a su línea («Tierney: físico ⚠»). Sin
  jefe conocido, nada. Con la arquera de Luis (nivel 76, 75/75/75, caos 25,
  vida 1872) en Arroyo: «Tierney, el Odioso · Pega con físico · ⚠ Vida 1872
  de 2280.»; en Cordillera azmeriana: «⚠ Caos 25 %: te entra el triple · vida
  1872 de 2280.»
- **La regla del daño** (`overlay/scripts/lib/bossDamage.ts`): un ataque es
  físico salvo lo que convierta; un hechizo, lo que diga su daño base. Un
  tipo se nombra si lo llevan al menos el 15 % de las habilidades que pegan.
  No dice cuánto pega. En tres jefes de los interludios difiere de la ficha
  antigua de poe2db (Elzarah y Wulfric salen solo físico; Zolin, físico,
  fuego y rayo): manda lo que dicen los archivos.
- **Personaje de la web → overlay.** Botón «Copiar … para el overlay» en la
  tarjeta del overlay de la web (solo el dueño del personaje). El código
  (`EC1.…`, `shared/overlayLink.ts`) lleva resistencias en mapas, vida, hasta
  8 consejos y 6 pasivas. En el overlay: ⚙ → «Pegar mi personaje». El
  portapapeles solo se lee al pulsar ese botón.
- **Pendientes.** Hasta 3 consejos del Mentor mientras juegas mapas, con ✓ y
  «no avisar más». Solo reglas (`gearShortList` y el consejero del árbol): sin
  IA. Sin personaje pegado, nada.
- **Nivel.** «Nivel 77: un punto. Siguiente: X (a 3 puntos).», 20 segundos.
- **Atlas.** En la guarida, con la campaña acabada o tras pisar un mapa: «Tu
  siguiente paso» y las 7 misiones del principio con una frase. Lo escrito a
  mano está solo en `overlay/src/atlasTexts.ts`.
- **Regenerar:** `npm run datos` desde `overlay/` (apuntado en
  `DIA-DE-LA-1.0.md`, paso 5).
- **Cada cosa se apaga por separado** (⚙ fila «Mapas», o la bandeja).
- **Flojo / pendiente:**
  - Luis tiene que pegar desde el juego qué dan «Legado de los precursores» y
    «Caza de Hilda»; hoy enseñan «Final: Derrota a…».
  - «Legado de los maji» sale en «Caer Tarth» (primer sitio de la misión); el
    juego enseña el del paso en curso.
  - La ficha no sabe el nivel ni los modificadores del mapa.
  - Sin probar en el juego: todo se ha probado aislado y fuera de pantalla,
    con registros de prueba y con el programa empaquetado.
- **Comprobado:** batería completa de la web con la IA apagada (lint,
  2182 pruebas, `npm run build` y los ocho recorridos del navegador: 1171
  comprobaciones, 0 fallos); 245 pruebas del overlay; capturas aisladas del
  programa empaquetado. La batería se paró la primera vez en el lint: un
  carácter de control en `shared/overlayLink.ts` (corregido) y un guion
  suelto en `.tmp/` (esa carpeta ya no pasa por el lint).
- **Publicado:** overlay 0.1.11 (release `overlay-0.1.11`, rama
  `ventanita-guia` en 05f2508; `/api/ventanita` dice 0.1.11 y la descarga
  da la huella de `latest.yml`) y la web (main 7dc2641).

### 3-12 · «IA» o «reglas» ya no va de rótulo en cada respuesta

- **Qué:** decisión de Luis tras la noche de Discord («100% written by AI»).
  El rótulo «IA fundamentada» encima de cada respuesta del Mentor se quita de
  la vista. Cómo se hizo la respuesta sigue dicho, plegado: en el chat, dentro
  de «Ver evidencia y limitaciones»; en la mascota, en «Cómo se hizo esta
  respuesta». No se esconde nada: se deja de poner delante.
- **Publicado:** main 123650a.

### 3-12 · Los objetos salen del propio juego, no de poe2db (pieza 3 de 5)

- **Qué:** `npm run data:items-en` (la tabla español → inglés con la que la
  web entiende un objeto pegado y lo pasa a PoB2) ya no visita poe2db. Lee
  `Mods`, `Stats`, `BaseItemTypes`, `Words`, `UniqueStashLayout`,
  `SoulCoreStats` y `ClientStrings`, y escribe las frases con
  `stat_descriptions.csd`. Segundos en vez de 63 páginas.
- **Cuánto trae:** 4756 plantillas de modificador (antes 1760), 2065 bases
  (antes 1665) y 1781 únicos (antes 434). El archivo pasa de 312 a 758 KB.
- **Comparado con lo que había:** bases, 1665 de 1665 iguales. Únicos, 432
  iguales y 2 nombres que el juego cambió y se conservan («Puñotrueno»).
  Modificadores: 1611 de 1760 se conservan; 4 se corrigen («Sujeción de
  hierro» y «Voluntad de hierro» estaban cruzadas); 145 desaparecen (53
  identificadores internos, 70 «Otorga la habilidad», que ahora traduce el
  código, y 22 de reliquias y tablillas que PoB2 no usa).
- **Con 178 objetos de verdad** (los guardados en local, el PoB de Luis y el
  ejemplo): 172 salen idénticos, 6 mejoran y ninguno empeora.
- **Un fallo de verdad, arreglado:** «Otorga la habilidad: Descarga de caos
  de nivel 11», que es como lo copia el juego, no se traducía al exportar a
  PoB2. Ahora sí (`parseGrantedSkill`, con el diccionario de gemas).
- **Joyas de radio:** sus 164 líneas no están en las frases; se componen con
  el marco del juego («Las habilidades pasivas notables dentro del radio
  también otorgan…»).
- **Red de seguridad para el día 11:** `npm run data:items-en:poe2db`.

### 3-12 · El árbol de pasivas, en español del propio juego (pieza 4 de 5)

- **Qué:** `npm run data:tree` sigue dibujando con el export oficial de GGG,
  pero el español ya no sale de tres páginas de poe2db: el nombre es el de la
  tabla `PassiveSkills` (cada nodo del export lleva el mismo `id`) y los
  efectos se escriben con `passive_skill_stat_descriptions.csd`.
- **Lo que gana el jugador:** los 2781 nodos pequeños tienen nombre en
  español (antes ninguno: «Accuracy» → «Precisión») y 422 que estaban en
  inglés ya tienen su texto. Los 4092 nodos con efectos casan con el juego:
  ninguno se queda en inglés.
- **Comparado con el árbol que había:** posiciones, iconos, conexiones y todo
  el inglés, idénticos. Notables: 977 de 984 nombres iguales; 7 cambian a
  como los llama hoy el juego («Choque descomunal» → «Destrozo descomunal»,
  «Repulsion» → «Repulsión», «Notable de área de embates» → «Behemoth»).
  Líneas: 883 notables y 2303 pequeños iguales; 101 y 56 cambian, casi todo
  a mejor: desaparece «Requiere [DNT-UNUSED] Shadow1Notable4», «un objetivo
  adicional» donde decía «1 objetivos adicionales», «Recuperas el 3% de tu
  vida máxima al matar», «Precisión» sin «global», y diez frases que venían
  partidas con un « · » en medio salen seguidas.
- **Una trampa:** el juego usa el salto de renglón para separar las frases de
  una clave y también para partir una frase larga, y cada idioma parte por
  donde quiere. Diez nodos se quedaban sin casar por eso
  (`joinSpanishPieces`).
- **El consejero no cambia:** sus reglas leen el inglés. Medido con la tanda
  de personajes de siempre (la arquera y la liche de Luis y cuatro recién
  empezados): aconseja los mismos nodos en el mismo orden; solo cambia la
  redacción de 13 líneas.
- **Web:** el pie de la tarjeta dice «nombres en español del propio juego».
- **Red de seguridad para el día 11:** `npm run data:tree:poe2db`.

### 3-12 · Las emociones líquidas salen del propio juego (pieza 5 de 5)

- **Qué:** `npm run data:emotions` lee la tabla `LiquidEmotionOutcomes` (qué
  modificador pone cada emoción a cada joya, prefijo o sufijo) y escribe el
  texto con las frases del juego. Antes eran dos páginas de poe2db.
- **Comparado con lo que había:** las mismas 26 emociones y 96 modificadores,
  en el mismo orden. 118 de 122 textos idénticos; los 4 que cambian son la
  redacción actual del juego («Recuperas el (1—2)% de tu vida máxima al
  matar»).
- **Web:** la tarjeta dice «Texto leído … de los archivos del juego
  (0.5.5.10); también se ve en poe2db».
- **Red de seguridad:** `npm run data:emotions:poe2db`.
- **Con esto se acaba el cambio:** textos, gemas, objetos, árbol y emociones
  salen de los archivos del juego. De poe2db solo quedan, a mano, las guías
  por acto y las notas de los planificadores, y los cinco scripts antiguos de
  red hasta pasada la 1.0.
- **Flojo / pendiente:** la frase común de las emociones («Elimina un
  modificador aleatorio y mejora una joya…») sigue copiada a mano en
  `shared/craftingEmotions.ts`. Nada de esto se ha probado contra el parche
  1.0: el día 11 puede cambiar la forma de alguna tabla.
- **Comprobado:** lint, 2184 pruebas, `npm run build` y los recorridos del navegador en verde (1173 comprobaciones, ningún fallo), con la IA apagada. El árbol se ha mirado en la web local.

### 4-12 · Las preguntas reales de Luis con su arquera: compras, guantes, arco y maná

- **De dónde sale:** el 4-12 Luis jugó con su arquera de veneno (Rastreadora,
  en mapas) y le hizo al Mentor preguntas de jugador. Falló en cinco cosas.
  Las cinco, comprobadas una a una antes de tocar nada con la copia del
  personaje (nivel 75, del 3-12) y solo con reglas.
- **1 · «¿Qué me compro?»** decía «esto aún no lo sé». Ahora es una pregunta
  de equipo («¿qué compro primero?», «what should I buy?») y contesta con la
  pieza por la que empezar y por qué: «Empieza por el amuleto. «Hypnotic
  Choker»: nada de resistencia y 27 de vida. Es de nivel de objeto 9 y tú vas
  por el 75», qué pedirle, las dos siguientes y «No cambies «Snakebite»
  (guantes): le da a tu veneno».
- **2 · Los guantes únicos.** Solo contaba vida y resistencia, y «Snakebite»
  (22 % de envenenar, +1 veneno) salía la primera de «las que menos dan».
  Ahora cada pieza cuenta también las líneas que le llegan a su daño (veneno
  si envenena; ataque, hechizo, proyectil o elemento si sus habilidades lo
  son; «habilidades de arco» si lleva arco), y una pieza única no entra en
  esa lista: lo que la hace especial no sale en una rara. Si pregunta por
  ella: «No es la pieza por la que empezar», con sus dos líneas de veneno.
- **3 · «¿Qué arco busco?»** decía «de ese tipo de arma aún no tengo la lista
  de líneas». Tabla nueva, `server/data/itemModPool.json`
  (`npm run data:item-mods`): qué líneas puede traer cada tipo de pieza al
  salir rara, de los archivos del juego (tabla `Mods`, sus pesos por etiqueta
  y las etiquetas de cada base y de su plantilla). Veinte clases: las siete
  piezas de siempre, carcaj, foco, escudos y nueve armas. Con ella contesta
  arcos, ballestas, mazas, bastones de combate, lanzas y carcajes: qué lleva
  de lo que importa, qué pedir (daño físico aumentado y agregado; en veneno,
  con la frase del juego: «El daño físico y de caos de los impactos
  contribuye a la magnitud del veneno»), lo más que da el juego de cada línea
  al lado de lo que lleva, y los filtros del buscador (comprobados el 4-12,
  con «Physical DPS»).
- **4 · «Me quedo sin maná»** acababa en el texto de frascos para novatos
  (con reglas solas, «no lo sé»). Regla nueva (`server/mentor/manaQuestion.ts`),
  delante de las del primer día:
  - la cuenta con sus números: «Usada sin parar, «Crecimiento tóxico» gasta
    164 de maná por segundo y tú regeneras 31: tus 628 de maná duran unos 5
    segundos». Los números vienen en el código de PoB2 y ahora se guardan en
    el personaje (`profile.mana`);
  - su frasco: «Espíritus de Lavianga» no se pulsa y recupera un 77 % menos:
    que ponga un frasco de maná normal;
  - los notables de maná que tiene cerca en el árbol, con sus puntos:
    «Fortaleza mental» (a 2) y «Drenaje» (a 3);
  - regeneración de maná en un anillo o el amuleto (hasta 60—69 %, de la
    tabla), con su filtro.
  Sale lo mismo que Luis le aconsejó a mano. Sin personaje, los tres sitios
  donde se arregla.
- **5 · La cita «(poe2db)»** de las respuestas de equipo ya no sale: dicen
  «las líneas que el propio juego da a cada tipo de pieza (sus archivos,
  versión 0.5.5.10)». Una prueba comprueba que todo lo que el Mentor pide a
  un hueco existe en esa tabla.
- **En corto:** estas respuestas llevan lo esencial en cuatro líneas como
  mucho y el resto plegado en «Más detalle» (cómo buscarlo en el mercado, lo
  más que da el juego, de dónde sale). La respuesta sigue siendo un texto: el
  detalle va detrás de una línea «— Más detalle —» y la web lo pliega
  (`shared/mentorAnswerText.ts`, `MentorAnswerText.tsx`).
- **Antes y después, sin IA** (300 respuestas: 75 preguntas a la arquera, la
  Liche de Luis, el personaje de ejemplo y un visitante): cambian 126. 36
  pasan de «no lo sé» a contestar y ninguna hace el camino contrario. Las 30
  preguntas del primer día, iguales salvo dos de resistencias que nombran
  otras piezas. Lo que cambia en los otros personajes: a la Liche le manda
  empezar por el cinturón (nivel de objeto 35, 8 % de resistencia) en vez de
  por el casco, que da +2 a sus esbirros; con dos anillos y uno de 101 % ya
  no pide «110 % en cada uno»: deja ese y pide 50 % en el otro.
- **Lo que NO hace (dicho en la respuesta):** no sabe cuánto sube el coste de
  maná de una gema por nivel (dice que sube y que lo mire en la gema); la
  cuenta de maná no cuenta el frasco ni lo que se gana al matar; no calcula
  el daño por segundo de un arma ni sabe precios.
- **Flojo / pendiente:**
  - Un personaje guardado antes de hoy no trae su maná: la respuesta le pide
    volver a pegar su código de PoB2 para hacerle la cuenta.
  - Solo reconoce el veneno; sangrado y quemadura no (sus líneas se callan).
  - La revisión rápida le sigue diciendo «sube tu gema a nivel 17» a quien se
    queda sin maná. No se ha tocado: es otra pieza.
  - «¿Qué arco busco?» a quien lleva varita le contesta de su varita.
  - Espíritu, orbes de joyero, oro e interludio siguen citando poe2db porque
    su texto se leyó allí.
- **Comprobado:** lint, 2211 pruebas (27 nuevas en
  `tests/unit/mentorArquera.test.ts`), `npm run build` y los recorridos del
  navegador en verde (1173 comprobaciones, ningún fallo), con la IA apagada.
  En la web local, con la arquera importada como visitante aparte: las
  cuatro preguntas contestan con sus números, con las piezas ya en español
  («Espíritus de Lavianga», «Mordedura de víbora») y el detalle plegado.
- **Publicado:** main 7b2dd26 (4-12). En producción, preguntando con la
  arquera sin guardar nada (`.tmp/luis/prod-arquera.mts`): las cuatro
  preguntas contestan con sus números y con reglas, también con la IA de la
  web encendida.

### 4-12 · Traer el personaje al overlay: dos pasos a la vista (overlay 0.1.13)

- **Qué pasó:** Luis pulsó «Pegar mi personaje» en el overlay sin haber
  copiado antes el código en la web, y salió «No veo un personaje en lo que
  tienes copiado». Su frase: «entonces no está bien explicado o no se
  entiende». Tenía razón: la ficha del jefe decía «⚙ → Pegar mi personaje» a
  secas, y en la web el botón de copiar queda al fondo de la tarjeta.
- **Qué puede hacer ahora el jugador:**
  - En los ajustes del overlay, fila «Tu pj»: dos pasos numerados, cada uno
    con su botón. 1, «Abrir la web»; 2, «Pegar mi personaje».
  - «Abrir la web» abre `exilecopilot.com/?open=personaje-overlay`, que baja
    hasta el botón «Copiar … para el overlay».
  - Si pega sin haber copiado, el aviso dice qué falta (nada copiado, un
    código de Path of Building, otra cosa) y trae el botón «Abrir la web». Ya
    no sale en verde de «hecho».
  - Lo mismo en el icono de la bandeja.
- **Lo que no hace:** el overlay sigue sin leer el portapapeles por su
  cuenta (solo al pulsar) y sin hablar con la web.
- **Comprobado:** pruebas del overlay y de las rutas (279), `npm run build`
  de la web. Overlay aislado y fuera de pantalla, también el empaquetado
  0.1.13: pegar sin nada copiado, con un código de PoB2, y el camino entero
  (abrir la web, pegar el código de la arquera). En producción el enlace baja
  hasta el botón.
- **Sin probar:** que «Abrir la web» abra de verdad el navegador (en las
  pruebas no se abre, para no saltarle una ventana a Luis), y la instalación
  al pulsar «Instalar ahora».
- **Publicado:** web en main c84f995; overlay en `ventanita-guia` 782e391,
  release `overlay-0.1.13`. La descarga desde la web da la huella de
  `latest.yml`.

### 4-12 · Overlay 0.1.14: nada escondido abajo y el personaje al día con el código de PoB2

- **Qué pasó:** Luis pegó su personaje y jugó. Dos quejas: «como no está
  actualizado en la página no está actualizado en el overlay y no se
  actualiza» y «no puedo bajar hacia abajo y ver qué hay debajo». Y una
  pregunta justa: «¿por qué haces todo a medias?». El corte era un fallo: la
  ventana tenía un tope de 600 píxeles y nunca se probó la guarida con el
  personaje pegado y los ajustes abiertos a la vez.
- **Qué puede hacer ahora el jugador:**
  - Ver siempre el final: la ventana crece hasta el alto de la pantalla; con
    los ajustes o las recompensas abiertas, las listas largas se apartan; si
    aun así no cabe, se baja con la rueda.
  - Poner su personaje al día en dos pasos: copiar el código en Path of
    Building 2 y pulsar «Pegar mi personaje» en el overlay. No hace falta
    importarlo antes en la web.
  - Saber cuándo va atrasado: «El Mentor te aconsejaba (a nivel 75…)» y, en
    los ajustes, «Ya eres nivel 78 y este es de cuando eras 75».
- **Lo que no hace, y por qué:** no se pone al día solo. El juego no escribe
  el equipo en su registro y solo se lo da a programas registrados (Path of
  Building lo está; el registro de programas nuevos está cerrado).
- **Cambia una promesa:** el overlay ya manda algo fuera, una sola cosa y
  solo al pulsar: el código de PoB2, a `POST /api/overlay/from-pob`. La web
  lo lee con las mismas reglas (sin IA) y no lo guarda. La tarjeta de la web
  y el README lo dicen.
- **Comprobado:** pruebas del overlay y de la ruta nueva; `npm run build`.
  Aislado, con el caso de Luis (guarida, personaje pegado, ajustes
  abiertos, pantalla de 937 de alto): se ve entero. Pantalla de 380: sale la
  barra para bajar. Código de PoB2 de la arquera pegado: personaje traído.
- **Sin probar:** la rueda del ratón de verdad (las pruebas no mueven la
  rueda) y todo ello dentro del juego.
- **Apartado, sin publicar:** el aspecto nuevo tipo guía de Polestar, en la
  rama `overlay-aspecto-guia`, hasta que Luis diga si le vale.

### 4-12 · Overlay 0.1.15: aspecto de ventana de guía

- **Qué pasó:** Luis comparó el overlay con la ventana de guía de Polestar
  (un addon de WoW): «no es igual». Se rehízo el aspecto con esa estructura y,
  a su «sí, publícalo», salió como versión nueva.
- **Qué ve ahora el jugador:**
  - Flechas ‹ › en la cabecera para ir al paso anterior o al siguiente con el
    ratón (Re Pág y Av Pág siguen igual).
  - Cada cosa del paso en su fila (jefe, recompensa, opcional), con icono y
    la casilla a la derecha; la que toca lleva una raya dorada.
  - Barra de avance con el tanto por ciento del acto y, debajo, la zona que
    viene después.
  - Colores nuevos (azul noche, oro, verde, azul claro).
- **Lo que no se copió, porque el juego no da el dato:** la flecha con la
  distancia, los contadores y los objetivos que se marcan solos al matar.
- **Comprobado:** pruebas del overlay. Aislado y con el fondo «Claro» sobre
  nieve y sobre arena: campaña, mapa, guarida con el personaje pegado, ajustes
  abiertos (pantalla de 937 de alto), ayuda al morir, tamaños Pequeña y
  Grande, minimizado y compacto. Sobre nieve las casillas rellenas parecían
  marcadas: ahora van huecas con borde claro. Las flechas, con clics de
  prueba: dos adelante y uno atrás dejan el paso donde toca.
- **Sin probar:** dentro del juego.
- **Publicado:** overlay en `ventanita-guia` e6de4dc, release
  `overlay-0.1.15`. La web ya anuncia la 0.1.15 y la descarga da la huella de
  `latest.yml`.

### 4-12 · Mentor: «¿cuál es la mejor build?» ya contesta

- **Qué pasó:** en la lista de preguntas sin respuesta apareció «what is best
  co-op build» (4-12, en inglés). El Mentor contestaba «¿qué build me
  recomiendas?», pero no «¿cuál es la mejor build?», ni sola ni en grupo.
- **Qué puede hacer ahora el jugador:** preguntar por «la mejor build» (en
  español o inglés, con «co-op», «dúo», «con un amigo», «para empezar»). El
  Mentor dice claro que no compara builds ni calcula su daño, que de jugar en
  grupo no tiene datos, y da los pasos para montar la suya. Sin IA.
- **Además:** con la IA puesta, la respuesta acababa en «¿Qué estilo de juego
  prefieres en co-op?». El Mentor no podría hacer nada con lo que le
  contestaran: los cierres que preguntan por jugar en grupo ya se borran.
- **Comprobado:** pruebas (2214) y `npm run build`; en producción, la
  pregunta original contesta con los pasos.
- **Visto en producción y arreglado después (misma tarde):** con la IA
  puesta, esta respuesta enseñaba los pasos 1 a 3 y se dejaba el 4 y el aviso
  de «Monta tu build»; en otra pasada dejó solo la primera línea y cerró con
  «¿Qué rol te gustaría desempeñar en el grupo?». Ya pasaba con «¿qué build
  me recomiendas?». Ahora los pasos de «monta tu build» salen tal cual, sin
  pasar por la IA (como la bienvenida desde el 2-12), y el filtro de cierres
  caza también «en el grupo».

### 4-12 · Mentor: «¿qué es…?» con las palabras del juego

- **Qué pasó:** Luis se fue a trabajar y dejó encargado seguir con la página.
  Pasé 80 preguntas típicas de novato (40 en inglés, 40 en español) por el
  Mentor sin IA: 31 se quedaban en «esto aún no lo sé». De varias, la
  definición del juego ya estaba en casa (`gameTexts.json`) y solo se usaba
  dentro de otras respuestas.
- **Qué puede hacer ahora el jugador:** preguntar «¿qué son las
  resistencias?», «¿cómo funcionan los viales?», «¿qué es una piedra guía?»,
  «¿qué es un objeto único?», «¿cómo funciona el bloqueo?», «¿para qué sirve
  la calidad de una gema?», «¿qué es el veneno?», «¿qué son los puntos de
  control?» o «¿qué es maná bajo?», en español o inglés. Sale la definición
  del propio juego, entre comillas, en tres o cuatro líneas, sin IA. Las
  resistencias añaden el tope del 75 % y que bajan al avanzar.
- **También:** «can I respec?» a secas ya contesta (antes pedía la palabra
  «pasivas»), y «una buena build de arco» da los pasos de «monta tu build».
- **Lo que sigue sin respuesta, porque no hay dato en casa:** cómo subir de
  nivel rápido, cómo se craftea, nivel máximo, jugar solo o con amigos, cómo
  conseguir mejor equipo, cómo se desbloquea el atlas, «¿está bien mi
  build?». No se inventa.
- **Visto y sin tocar:** «how do I respec my ascendancy» contesta cómo se
  consigue la ascendencia, no cómo se cambia. «¿Cuántos actos hay?» contesta
  con los interludios, que la 1.0 quita.
- **Comprobado:** pruebas (2220) y `npm run build`. Comparado antes y después
  con 29 preguntas vecinas: ninguna que ya contestaba cambia de respuesta.

### 5-12 · Mentor: lo que faltaba de la batería de novato, con el foro oficial

- **Qué pasó:** Luis dijo «sí, búscalos»: buscar en el foro oficial los datos
  de las preguntas de novato que seguían en «esto aún no lo sé».
- **Qué puede hacer ahora el jugador:**
  - «¿Cómo juego con amigos?», «¿se puede jugar en la misma pantalla?»,
    «¿hay juego cruzado?»: contesta con frases de Grinding Gear Games entre
    comillas (misma pantalla con una sola cuenta, juego y progreso cruzado,
    lista de grupos públicos, mirar al compañero si mueres, revivir tras el
    jefe).
  - «¿Puedo jugar solo?»: sí; las guías de la web no piden grupo en ningún
    paso, y existe la variante «Solo Self-Found».
  - «¿Cuál es el nivel máximo?»: dice que no tiene frase oficial, y que la
    tabla de precios del juego llega al nivel 100.
  - «¿Cómo se craftea?»: qué hace cada orbe básico, con las palabras del
    juego, y manda a la pestaña «Crafting».
  - «¿Cómo desbloqueo el atlas?» / «¿cómo llego a los mapas?»: la respuesta
    de «después de la campaña» que ya existía.
  - «¿Cómo consigo mejor equipo?»: qué pedir en cada pieza (la respuesta de
    «¿qué me compro?»).
  - «¿Está bien mi build?» / «¿qué tal voy?»: la revisión del personaje.
  - «¿Cómo cambio de ascendencia?»: ya contesta cómo se cambia, no cómo se
    consigue. «Morimos mucho» cuenta como «me matan».
- **Fuentes:** hilos del foro oficial 3587981 (preguntas frecuentes del
  acceso anticipado), 3526594 (consolas), 3740562 (notas 0.2.0), 3932540
  (notas 0.5.0) y 4000864 (notas 0.5.5), leídos el 5-12-2026 y guardados en
  `server/mentor/officialSources.ts`. Lo demás, textos y tablas del juego.
- **Lo que sigue sin respuesta, porque no hay frase oficial:** cómo subir de
  nivel rápido, cómo se invita a un amigo, cuántos caben en un grupo y si los
  monstruos cambian al ir en grupo. El Mentor lo dice así; no se inventa.
- **Visto y sin tocar:** «¿Cuántos actos hay?» sigue contestando con los
  interludios; se cambia el día de la 1.0 (hay nota de prensa nueva, hilo
  4013917).
- **Comprobado:** pruebas (2227) y `npm run build`. Comparado antes y después
  con 124 preguntas (44 vecinas y las 80 de novato): solo cambian las que
  antes no contestaban.
- **Tras mirar producción:** con personaje, la IA dejaba de «¿cómo cambio de
  ascendencia?» solo la cita y quitaba cuál llevas y a quién preguntar cuál
  coger. Ahora sale tal cual, sin IA, para todos (pruebas: 2228).

### 5-12 · Overlay 0.1.16: vuelven los colores de antes

- **Qué pasó:** Luis, jugando con la 0.1.15 (paleta azulada): «pon los colores
  de antes mejor, que se parecen a los del PoE».
- **Qué ve ahora el jugador:** el overlay con el fondo pardo y el borde, los
  nombres y las casillas en oro, como hasta la 0.1.14. La forma de la 0.1.15
  se queda: flechas en la cabecera, cada objetivo en su fila y la barra con el
  tanto por ciento.
- **Publicado:** rama `ventanita-guia` (19215f6), release `overlay-0.1.16`; la
  web anuncia la 0.1.16. A quien la tiene instalada le sale el aviso de
  versión nueva.
- **Comprobado:** capturas aisladas de campaña, guarida con personaje, mapa,
  ajustes, minimizado, casilla marcada y ayuda al morir; el ejecutable
  montado, también. Sin probar dentro del juego.

### 5-12 · Overlay 0.1.17: la versión nueva aparece en minutos y se ve bajar

- **Qué pasó:** Luis, con la 0.1.16 recién publicada y el overlay abierto:
  «cuando sale una versión nueva no es al momento… y como que le cuesta salir
  lo de hay una nueva versión». El overlay solo miraba al abrirse y cada seis
  horas, y callaba hasta tener bajados los 120 MB.
- **Qué ve ahora el jugador:** el overlay mira cada diez minutos. Desde que
  empieza a bajar dice «Bajando la versión X… 40 %» y, al acabar, «Versión X
  lista · Instalar ahora». En los ajustes, junto al número de versión, hay un
  botón «Buscar ahora» y la hora a la que miró por última vez.
- **Publicado:** rama `ventanita-guia` (601039d), release `overlay-0.1.17`; la
  web anuncia la 0.1.17 y la descarga da la huella de `latest.yml`.
- **Comprobado:** con el ejecutable montado y un servidor de pruebas en el
  equipo: una versión que «sale» con el overlay abierto se detecta en la
  siguiente mirada, se ve el tanto por ciento y acaba en «lista»; «Buscar
  ahora» pregunta al momento. Sin probar dentro del juego. Quien tenga la
  0.1.16 la recibe al abrir el overlay (o a las seis horas): la mejora se
  nota desde la versión siguiente.

### 5-12 · Mentor: «me matan mucho» ya en mapas, con las piezas del personaje

- **Qué pasó:** Luis, con su arquera de veneno a nivel 78: «me siguen matando,
  no aguanto nada». El Mentor contestaba una línea con jerga: «La heurística
  de 30 de vida por nivel sugiere que estás por debajo de lo sostenible para
  tu nivel». Lo que le sirvió hubo que decírselo a mano.
- **Qué ve ahora el jugador** (ya en mapas, con equipo y las resistencias al
  tope): la vida que tiene y, por orden, qué pieza admite más vida de la que
  lleva (con lo más que da el juego en ese hueco, y cuál no lleva
  resistencias, que es la fácil de cambiar), si tiene mucha evasión y ninguna
  pieza con desvío, la resistencia al caos y un frasco de vida muy por detrás
  de su nivel. Plegado: todas sus piezas una a una, los filtros del buscador
  oficial y lo que no se sabe (qué le mata, cuánto daño recibe, qué quita
  exactamente el desvío).
- **Lo que no cambia:** si le faltan resistencias, eso sigue siendo lo primero
  y lo dice el motor. Antes de mapas, igual que antes. Con una mejora a
  medias en la memoria, manda la memoria.
- **De paso:**
  - La frase de la «heurística» desaparece de toda la web: ahora dice los dos
    números y que la referencia es de la web, no del juego. Con la vida como
    primera mejora, «¿qué mejoro primero?» manda a «¿Cómo aguanto más?».
  - «Me falta daño» a quien pega con ataques ya no habla de hechizos ni del
    vendedor del pueblo: manda a «¿Qué arma busco?». Y ve los huecos de runa
    vacíos del arma (qué runa poner no se sabe, y se dice).
  - Con la vida de sobra y en mapas ya no dice «no encuentro una causa
    clara»: dice que de vida va bien y dónde aún puede ganar aguante.
- **Dónde:** `server/mentor/survivalQuestion.ts` (nuevo), `mentorService.ts`,
  `gameQuestions.ts`, `server/engine/rules.ts`. Sin IA.
- **Comprobado:** 2243 pruebas y `npm run build`; con el código real de Luis,
  en español (piezas traducidas, como en la web) y en inglés.
- **Flojo / pendiente:**
  - Con la IA encendida, «¿qué mejoro primero?» lo redacta la IA: no se ha
    medido cómo queda (gasta cupo).
  - Visto con la misma arquera: las asistencias de «Portador de plaga»,
    «Flecha de gas» y «marca del francotirador». Arreglado en la entrada
    siguiente.

### 5-12 · Mentor: asistencias de la arquera de veneno

- **Qué pasó:** Luis dijo «sí, asistencias». A «Portador de plaga» le salían
  Maestría física, Afloramiento y Claridad; a «Flecha de gas», asistencias de
  fuego; «¿qué asistencia le pongo a marca del francotirador?» contestaba
  «no dices la habilidad».
- **La causa grande:** la web quitaba de la lista toda asistencia que el
  personaje llevara en CUALQUIER habilidad («cada asistencia solo cabe una
  vez»). Esa regla la quitó el juego en la 0.3 (notas oficiales de «The
  Third Edict»: «We've removed the restriction of having one of each support
  gem per character»). Luis lleva Veneno mortífero II en tres flechas, y por
  eso nunca salía. Ahora solo se quita lo que ya lleva esa misma habilidad.
- **Qué ve ahora el jugador:**
  - Con un personaje importado, la web deduce que la build es de veneno si
    más de la mitad de sus habilidades de daño envenenan, y lo tiene en
    cuenta: Portador de plaga → Veneno mortífero II, Veneno intensificado,
    Maestría de caos. Flecha de gas ya no recibe fuego.
  - Veneno mortífero II enseña lo que da (+100 % de magnitud del veneno) y
    «a cambio» lo que quita; antes enseñaba solo lo que quita.
  - Veneno intensificado ya no dice «no sube el daño»: un veneno más a la vez
    sí lo sube si la habilidad envenena.
  - Mixtura (pide sangrado) baja mucho en builds que no hacen sangrar.
  - «Marca del francotirador» / «marca de francotirador» = «Señal del
    tirador», el nombre del juego.
  - «Área magnificada» ya vale para cualquier habilidad con área: el texto
    en español dice «asiste embates», el inglés del juego «any skill with an
    area of effect».
- **Dónde:** `shared/supportGemAdvice.ts`, `server/mentor/gemQuestion.ts`
  (`buildContextOf`, `socketedIn`), `server/mentor/mentorWriter.ts`. Sin IA.
- **Comprobado:** 2247 pruebas y `npm run build`; con el código real de Luis
  (nivel 78) en español.
- **Pendiente:** el planificador «tengo varias gemas, ¿dónde las pongo?»
  (apagado) sigue evitando repetir asistencias entre habilidades; si se
  enciende, revisarlo con la regla nueva. Solo se deduce veneno (no
  sangrado ni quemadura).

### 5-12 · Mentor: «me falta daño» y «¿qué mejoro primero?» salen tal cual

- **Qué pasó:** en la web, con la IA encendida, «me falta daño en los jefes»
  salía con el punto «2.» antes del «1.» y sin el título de la lista, y
  «¿qué mejoro primero?» perdía la frase que manda a «¿Cómo aguanto más?».
  Luis: «sí, arréglalo».
- **Qué ve ahora el jugador:** las dos salen como las escriben las reglas,
  sin pasar por la IA: la lista en orden («Lo que más te frena el daño, por
  orden: 1. …») y, si la vida es lo primero, la frase que lleva a la lista
  pieza a pieza.
- **Solo en estos casos:** «me falta daño» cuando el motor no ve nada de daño
  y contesta la revisión del personaje; «¿qué mejoro primero?» cuando la
  primera mejora es la vida, las resistencias están al tope y no hay una
  mejora a medias. Lo demás sigue igual.
- **Dónde:** `server/mentor/mentorService.ts`. Prueba con una IA de mentira
  que redacta todo: con el código de antes falla, con el nuevo pasa.
- **Comprobado:** 2248 pruebas y `npm run build`.

### 5-12 · «Lo que te frena»: el consejo del arma según con qué pegas

- **Qué pasó:** la tarjeta le decía a una arquera en mapas «mira lo que
  venden en el pueblo… si usas hechizos, que tenga + al nivel de las gemas de
  hechizo». Luis dijo «sigue tú».
- **Qué ve ahora el jugador:** la web mira su arma (arco, ballesta, maza… es
  de ataques; varita o báculo, de hechizos; cetro, no se sabe).
  - A quien ataca: «busca un arma de tu nivel; qué líneas pedirle te lo dice
    el Mentor: «¿Qué arma busco?»». Sin hechizos.
  - A quien usa hechizos: pide «+ al nivel de las gemas de hechizo», sin «si».
  - En mapas: al mercado, no al vendedor del pueblo ni a los orbes de
    transmutación.
  - Sin saber con qué pega, el texto de siempre.
- **Dónde:** `shared/quickReview.ts` (`weaponKindOf`) y
  `src/lib/quickReviewForm.ts`. La tarjeta no se ha tocado (tiene a medias lo
  de las capturas del árbol).
- **Comprobado:** 2254 pruebas, `npm run build` y en la web local con el
  código de Luis, en mapas y sin acto.
- **Visto de paso, sin mirar:** al cambiar «Dónde estás» la consola de
  desarrollo avisa «Cannot update a component while rendering a different
  component (App, QuickReviewCard)». No rompe nada a la vista.

### 5-12 · Mentor: las preguntas de Luis a mí, hechas al Mentor

- **Qué pasó:** Luis dijo «sigue». Le hice al Mentor (sin IA, con el código
  de su arquera, nivel 78) las diez preguntas que me ha hecho a mí estos días.
  Bien: «¿cómo subo el daño del veneno?», «¿qué carcaj busco?», «¿qué arco
  busco?». Mal y arreglado hoy: el caos y el notable. Sin datos para
  contestarlas (se quedan en «aún no lo sé»): cómo matar a Gressor-Kul, qué
  únicos sirven para veneno, «me aburro del personaje».
- **Qué ve ahora el jugador:**
  - «¿Cómo subo la resistencia al caos?» con las elementales al tope: cuánto
    le falta, qué piezas suyas ya la dan, que el juego la pone en cualquier
    pieza de equipo (hasta +27 % en una rara), qué dos piezas cambiar primero
    (las que no la llevan y menos le dan; nunca una única) y el filtro del
    buscador oficial. Antes: «aquí no hay nada que arreglar».
  - «¿Qué notable cojo?»: el daño «contra enemigos con aturdimiento fuerte»
    cuenta un cuarto (hay que aturdirlos antes). «Desata el fuego» ya no sale
    el primero para la arquera; salen Disparo limpio y Cometa en el cielo.
- **Dónde:** `server/mentor/survivalQuestion.ts` (`answerChaosQuestion`),
  `mentorService.ts`, `shared/passiveTreeAdvice.ts`. Sin IA.
- **Comprobado:** 2258 pruebas y `npm run build`.
- **Pendiente:** «¿vale la pena el crítico con veneno?» no se contesta. Se
  podría con la frase del juego (el veneno sale del daño del golpe, y el
  crítico sube el golpe), pero «¿compensa?» pide calcular daño, y eso no se
  hace. «¿Qué hago con los puntos de ascendencia?» a nivel 78 contesta cómo
  conseguir la ascendencia, como a un novato.

### 5-12 · Overlay 0.1.18 y 0.1.19: el atlas se reconoce, y el personaje llega solo de la web

- **Qué pidió Luis:** «no me gusta cómo está el overlay ahora mismo en
  endgame», «¿dónde está la guía del atlas? no la he visto», «he actualizado
  el personaje en la web pero no se actualiza el overlay» y «me sigue diciendo
  que suba las resis cuando ya las tengo al 75+».
- **0.1.18 (publicada):** minimizado, en la guarida, «Atlas: Legado de los
  precursores» en vez de «En tu guarida → …» (sin la palabra atlas no se
  entendía), y lo pendiente de la campaña detrás, en vez de taparlo.
- **Resistencias:** la hoja de PoB2 enseña cada resistencia ya topada (75). Si
  el código lleva una penalización más suave que la de mapas, la web restaba
  60 a ese 75 y salía 15. Ahora suma lo que sobra por encima del tope
  (`FireResistOverCap`…) antes de restar (`server/mentor/gearAdvice.ts`). Vale
  para el Mentor y para el código del overlay. Sin el código de Luis de hoy no
  está confirmado que fuera su caso.
- **Personaje al día solo:** el código que se copia en la web lleva una clave
  al azar (`sync`, tabla `overlay_sync`); con ella el overlay pide
  `GET /api/overlay/sync/<clave>` al abrirse y al entrar en la guarida (como
  mucho cada 5 minutos) y recibe el último personaje del visitante con ese
  nombre y clase (cada importación es un personaje nuevo). La clave solo deja
  leer ese resumen y se borra con «borrar mis datos». La tarjeta de la web y
  el README del overlay lo dicen.
- **Comprobado:** pruebas de la ruta (misma clave al copiar dos veces, trae la
  importación nueva y no la de otra clase, clave inventada 404, borrada tras
  «borrar mis datos») y captura del overlay contra una web de prueba: pega el
  76, entra en la guarida y dice «Personaje al día con la web: Arquera,
  nivel 79»; sin red se queda con el 76 sin avisar.
- **Le toca a Luis:** copiar otra vez su personaje en la web y pegarlo (el
  código de antes no lleva clave). Desde ahí, lo que actualice en la web llega
  solo.
