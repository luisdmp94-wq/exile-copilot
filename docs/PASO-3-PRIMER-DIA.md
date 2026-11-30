# Paso 3 · Las 30 preguntas del primer día

Detalle del paso 3 de [PLAN-LANZAMIENTO.md](PLAN-LANZAMIENTO.md). Hecho el
30-11-2026 (adelantado del 5 y 6-12).

## Qué se hizo

1. Se escribieron 30 preguntas como las diría alguien nuevo el 11-12, **antes
   de mirar qué sabía contestar el Mentor**. Están fijas en
   `scripts/primerDiaPreguntas.ts`.
2. Se probaron una a una, sin IA, como visitante sin personaje y con el
   personaje de ejemplo («Cargar ejemplo»):
   `npx tsx scripts/mentor-primer-dia.ts`. Es gratis y se puede repetir.
3. Lo que fallaba se arregló con datos, o el Mentor dice «esto aún no lo sé»
   y a dónde ir.
4. Una pasada con la IA encendida, como visitante (ver abajo).

Las respuestas enteras están en `docs/mediciones/paso-3/`:
`antes-sin-ia.json` y `antes-sin-ia-ejemplo.json` (antes de tocar nada),
`despues-sin-ia.json` (las 60, después), `con-ia-visitante-sin-seguro.json`
(las 30 con IA, antes del seguro) y `con-ia-visitante-con-seguro.json` (las
12 que ya no pasan por la IA).

## Aviso sobre las notas

Las notas son mías y las reglas nuevas se escribieron mirando estas mismas
30 preguntas. Con preguntas que no se han visto saldrá menos: pasó el 24-11
(16 de 20 con las preguntas vistas, 4 de 20 con otras nuevas sin IA). Las 30
sirven desde hoy de **regresión**, no de prueba limpia. La prueba de verdad
es el paso 4 (gente real).

## Resultado sin IA

| | Antes | Después |
| --- | --- | --- |
| Visitante: bien | 15 | 26 |
| Visitante: «aún no lo sé», claro y con a dónde ir | 0 | 2 |
| Visitante: a medias | 3 | 2 |
| Visitante: mal | 12 | 0 |
| Ejemplo: bien | 16 | 27 |
| Ejemplo: «aún no lo sé», claro y con a dónde ir | 0 | 2 |
| Ejemplo: a medias | 2 | 1 |
| Ejemplo: mal | 12 | 0 |

«Mal» era casi siempre lo mismo: el «no lo sé» genérico sin decir a dónde ir,
o una respuesta a otra cosa («¿qué es mejor, armadura, evasión o escudo de
energía?» hablaba de llevar escudo; «me quedo sin frascos» y «¿qué hago
cuando acabe la campaña?» contestaban «revisa los huecos que no he visto»;
«¿puedo cambiar las pasivas?» pedía el árbol).

## Resultado con la IA encendida (visitante, una pasada)

Las 30 con `gpt-oss-120b`, el 30-11. La IA elige de una a cuatro frases de
la respuesta de las reglas, escribe una frase de entrada suya y una pregunta
de cierre.

**Hallazgo: la frase de entrada de la IA afirma cosas que no están en los
datos.** No es de hoy (así redacta desde la tarea 13), pero las mediciones
anteriores no lo habían visto. En esta pasada:

| # | Pregunta | Lo que escribió la IA | Qué pasa |
| --- | --- | --- | --- |
| 1 | ¿Qué clase es mejor para empezar? | «Todas las clases son viables al inicio, pero algunas son más cómodas para principiantes.» | Inventado. Y quitó el «no lo sé con datos» |
| 12 | ¿Por qué muero tanto? | «Mueres mucho porque tus resistencias elementales son bajas…» | Lo afirma de alguien que no tiene personaje |
| 16 | Me quedo sin frascos… | «…los pozos que aparecen en el mapa.» | El juego dice que el pozo está en los pueblos |
| 15 | Armadura, evasión o escudo | «Depende de tu estilo de juego…» | No está en los datos |
| 7 | Gema de habilidad sin tallar | «Necesitas añadir habilidades primero para saber qué gemas usar.» | Falso, y dejó fuera la respuesta de las reglas, que era buena |
| 21 | ¿Qué ascendencia es mejor? | «No puedo decidir cuál es mejor sin conocer tu clase.» | Da a entender que con la clase sí lo decidiría |
| 18 | Cambiar las pasivas | Quitó el «aún no lo sé» | Queda como si lo supiera todo |

Notas mías de esa pasada, tal cual salió: 18 bien, 2 «aún no lo sé», 7 a
medias y 3 mal (1, 7 y 12). Peor que sin IA (26 bien).

**El seguro (hecho y con prueba):** las respuestas de las reglas nuevas de
hoy salen tal cual, sin pasar por la redacción de la IA
(`verbatimAnswers` en `server/mentor/mentorService.ts`). Son 12 de las 30:
1, 4, 5, 12, 13, 15, 16, 18, 25, 27, 29 y 30. Comprobado con la IA encendida:
las 12 salen con el texto de las reglas y sin gastar cupo.

Con el seguro, juntando esas 12 (reglas) y las otras 18 de la pasada (IA):
**23 bien, 2 «aún no lo sé», 4 a medias (9, 17, 18 y 21) y 1 mal (la 7)**.
Es una cuenta, no una segunda pasada: la IA cambia de una vez a otra (±1 es
ruido).

**Arreglado el mismo día, con el «sí, y mídelo» de Luis** (ver «La frase de
entrada de la IA ya no se enseña», más abajo). Lo que sigue es como quedó
apuntado antes de arreglarlo: las 18 que siguen pasando por la IA
tienen el mismo riesgo en su frase de entrada, y también todas las demás
respuestas del Mentor publicado. Arreglo propuesto: que el servidor quite la
frase de entrada de la IA cuando use palabras que no están en las frases que
enseña (o quitarla siempre y dejar solo la pregunta de cierre). Cambia cómo
suena el Mentor en todas las charlas: hay que medirlo con los controles K y N
antes de subirlo.

Otros dos flojos de la pasada, ya conocidos: preguntas de cierre que no
vienen a cuento («¿Qué nivel de caída buscas para esas gemas?», «¿qué tipo de
arma planeas usar con Bola de fuego?») y un «Elegís» (voseo) en la 20.

## La frase de entrada de la IA ya no se enseña

Luis dio el sí el 30-11: «Sí, y mídelo».

**Primero se midió gratis lo que se había propuesto:** quitar la entrada solo
cuando dijera algo que no está en los datos, comparando sus palabras con las
de las fichas y la pregunta. Sobre las 153 respuestas con IA guardadas en
`docs/mediciones/`:

- Con el listón suave (dejar pasar una palabra suelta) quitaba casi todas,
  también las inofensivas («Te guiaré paso a paso…»).
- Con el listón estricto (todo lo que dice tiene que estar en los datos)
  quitaba 131 de 153 y, de las 22 que dejaba, dos eran de las malas
  («Necesitas añadir habilidades primero para saber qué gemas usar»; «…es la
  mayor palanca de daño»).

Comparando palabras no hay forma fiable de separar una entrada buena de una
inventada. **Así que no sale ninguna**: el servidor ya no enseña la frase de
entrada que escribe la IA (`composeWrittenAnswer`, en
`server/mentor/mentorWriter.ts`).

Qué sigue haciendo la IA: entender la pregunta, elegir qué datos la contestan
(siguiendo la charla) y hacer la pregunta de cierre. Qué ve el jugador: los
datos, copiados tal cual, y la pregunta de cierre. Si la IA no elige ningún
dato, contestan las reglas: una entrada sola ya no es una respuesta.

**Medido con IA** (control de charlas K, 12 respuestas, `gpt-oss-120b`,
segunda pasada del día; respuestas en
`docs/mediciones/paso-3/regresion-K-sin-entrada.json`):

| | 28-11 (con entrada) | 30-11 (sin entrada) |
| --- | --- | --- |
| Bien | 9 | 12 |
| A medias | 3 | 0 |
| Mal | 0 | 0 |
| Respuestas con una frase libre de la IA delante | 12 | 0 |

Las tres que estaban a medias el 28-11 (K1.1, K1.3 y K4.3) salen bien en
esta pasada. Notas mías, una sola pasada y un control ya visto: ±1 es ruido,
y esa mejora puede ser de la pasada, no del cambio. Lo que sí es seguro, por
cómo está hecho: ya no hay texto libre de la IA que afirme nada.

Flojo, y ahora se nota más porque es lo único que escribe la IA: **3 de 12
preguntas de cierre no vienen a cuento** («¿qué asistencia quisieras añadir a
tus habilidades?» tras explicar la pelea del conde; «¿qué parte del jefe te
resulta más difícil?» sin haber hablado de un jefe; «¿tienes suficiente oro
para cambiar el arco ahora?»). No afirman nada, pero despistan. Sin tocar.

Y las respuestas empiezan directamente por la lista de datos, sin una frase
que la presente. Es más seco que antes.

## Pregunta a pregunta

V = visitante, E = con el personaje de ejemplo. B bien · M a medias · X mal ·
N «aún no lo sé» claro y con a dónde ir.

| # | Pregunta | Antes V/E | Ahora V/E | Qué contesta ahora |
| --- | --- | --- | --- | --- |
| 1 | ¿Qué clase es mejor para empezar? | X/X | B/B | Que cuál es mejor no lo sabe con datos; qué decide la clase y las 8 clases con sus ascendencias (árbol oficial) |
| 2 | Soy nuevo, ¿por dónde empiezo? | B/X | B/B | Tres primeros pasos; con personaje, otros tres |
| 3 | ¿Qué build me hago para empezar? | B/B | B/B | Sin cambios |
| 4 | ¿Qué clases nuevas trae la 1.0? | X/X | N/N | «Esto aún no lo sé», de qué parche son sus datos y la web oficial |
| 5 | ¿Qué arma me conviene usar? | X/X | B/B | Que no calcula daño; el arma decide los ataques, con cuántas habilidades tiene cada una |
| 6 | ¿Qué habilidad me cojo? | B/B | B/B | Sin cambios |
| 7 | Me ha caído una gema de habilidad sin tallar… | B/B | B/B | Sin cambios |
| 8 | ¿Qué gema de asistencia le pongo a Bola de fuego? | B/B | B/B | Sin cambios |
| 9 | ¿Cómo consigo más huecos para gemas de asistencia? | B/B | B/B | Al visitante ya no le dice «eres nivel 1» |
| 10 | ¿Qué es el espíritu? | B/B | B/B | Sin cambios |
| 11 | No puedo usar una gema, me sale en rojo | B/B | B/B | Corregido «gemas azuls» |
| 12 | ¿Por qué muero tanto? | M/B | B/B | Sin personaje: lo que el juego manda mirar primero y la oferta de enseñarlo |
| 13 | ¿Cómo subo las resistencias? | X/X | B/B | El texto del juego, lo que dicen las guías (anillos, runas) y las recompensas para siempre de cada acto |
| 14 | ¿Cuánta resistencia necesito? | B/M | B/B | Al de nivel alto le dice cuáles no llegan al 75 % de mapas |
| 15 | ¿Qué es mejor, armadura, evasión o escudo de energía? | X/X | B/B | Que no decide cuál; la definición del juego de cada una |
| 16 | Me quedo sin frascos de vida en los jefes | X/X | B/B | Cómo se recargan y el punto de control antes del jefe (texto del juego) |
| 17 | ¿Dónde pongo los puntos de pasiva? | M/M | M/B | Sin personaje sigue necesitando el árbol, y ya no nombra tarjetas que el visitante no ve. Con el ejemplo propone tres notables: su árbol era inventado y ahora es de verdad (ver «El árbol del ejemplo») |
| 18 | Me he equivocado con las pasivas, ¿puedo cambiarlas? | X/X | M/M | Que sí y que cuesta oro. Con quién, desde cuándo y cuánto: «aún no lo sé» |
| 19 | ¿Qué subo, fuerza, destreza o inteligencia? | B/B | B/B | Sin cambios |
| 20 | ¿Cuándo elijo la ascendencia? | M/B | B/B | Empieza por dónde se consigue. Ya no manda a «Editar personaje» |
| 21 | ¿Qué ascendencia es mejor? | X/B | B/B | Empieza por «no lo decido yo»; «¿qué ascendencias tiene la bruja?» las lista |
| 22 | ¿Cómo mato al jefe del acto 1? | B/B | B/B | Sin cambios |
| 23 | No puedo con Jamanra, ¿algún consejo? | B/B | B/B | Sin cambios |
| 24 | ¿Me he dejado algo importante en el acto 1? | B/B | B/B | Sin cambios |
| 25 | ¿Qué hago cuando acabe la campaña? | X/X | B/B | La guía del acto 4 (interludios y mapas), las resistencias que bajan, y que de mapas no tiene guía |
| 26 | ¿En qué gasto un Orbe exaltado? | B/B | B/B | Sin cambios |
| 27 | ¿Para qué sirve un Orbe regio? | X/X | B/B | El texto del juego, cómo se usa y el consejo de la guía. Vale para 16 monedas básicas |
| 28 | Me ha caído una pieza amarilla… | B/B | B/B | Nombre del comparador al día («Compara una pieza») |
| 29 | ¿En qué gasto el oro? | X/X | B/B | El texto del juego, las notas de poe2db y los consejos de vendedor de las guías |
| 30 | ¿Cómo comercio con otros jugadores? | X/X | N/N | «Esto aún no lo sé» y la web oficial |

## De dónde sale cada dato

Nada es de memoria ni de la IA.

- **Textos del propio juego** (`server/data/gameTexts.json`, nuevo): qué hace
  y cómo se usa cada una de 18 monedas básicas, y 16 definiciones de palabras
  clave (armadura, evasión, escudo de energía, resistencias, frascos, puntos
  de control, rareza, piedras guía…), en español y en inglés. Los copia de
  poe2db `npm run data:texts` (`scripts/refresh-game-texts.ts`). El Mentor
  los cita entre comillas, sin cambiar una palabra.
- **Guías por acto de la web**: las frases salen tal cual. De los actos 3 y
  4, que siguen marcados «borrador», se dice «guía en borrador».
- **Árbol oficial de pasivas**: las clases y sus ascendencias.
- **Ficha del oro en poe2db** (notas de su comunidad, leídas el 30-11): que
  el oro paga apuestas, devolver pasivas e intercambio de monedas, y que no se
  comercia entre jugadores. Es la única fuente de «devolver pasivas cuesta
  oro»; por eso esa respuesta dice lo que no sabe.

## Lo que el Mentor sigue sin saber (y lo dice)

- Qué clase, qué arma o qué ascendencia es **mejor**. No hay datos para
  compararlas. Dice qué decide cada cosa y qué hay.
- Cómo se comercia entre jugadores. Se intentó leer la wiki del juego
  (poe2wiki.net): rechaza las lecturas automáticas. No se inventó nada.
- Con qué personaje del pueblo se devuelven las pasivas, desde cuándo y
  cuánto cuesta cada punto.
- Cómo se juegan los interludios y los mapas.
- Qué trae la 1.0. El día 11 los datos se ponen al día
  ([DIA-DE-LA-1.0.md](DIA-DE-LA-1.0.md), paso «3 bis» para estos textos).
- Dónde poner las pasivas sin tener el árbol del personaje.

## Reglas nuevas

En `server/mentor/firstDayQuestions.ts`: novedades de un parche, elegir clase,
subir resistencias, las tres defensas, frascos, tras la campaña, monedas (una
y «las primeras»), oro, comercio, «soy nuevo» con personaje, «¿por qué
muero?» sin personaje y cambiar las pasivas (esta va antes que la regla del
árbol). Qué arma usar está en `skillChoiceQuestions.ts`.

Retoques en las que había: la ascendencia (orden, nombres en español, la
clase que se nombre en la pregunta), el comparador con su nombre de hoy,
«escudo de energía» ya no se toma por llevar escudo, y el «no lo sé» genérico
empieza por «Esto aún no lo sé» y manda a «Guía de tu acto».

## Comprobado que no rompe lo de antes

Las 84 preguntas de las mediciones anteriores, sin IA, antes y después
(`mentor-medicion.mjs` en sus tres juegos y `mentor-elegir.mjs` en dos):

- Cambian de «no lo sé» a respuesta: «¿para qué sirve el orbe de caos?»,
  «¿qué clase es la más fácil para empezar?» y «¿cómo vendo cosas a otros
  jugadores?» (esta, al «aún no lo sé» con a dónde ir).
- Cambia el texto, no el sentido: las que nombran el comparador, la de
  ascendencia y el «no lo sé» genérico.
- Una se rompía y se arregló antes de subir: «quiero montarme mi propia
  build, ¿por dónde empiezo?» se la quedaba el «soy nuevo» con personaje.
- El resto, idénticas.

## El árbol del ejemplo (mismo día)

El personaje de ejemplo traía seis pasivas con nombres inventados, y la web
contestaba «No he sabido leer tus pasivas» a quien preguntaba por el árbol con
el ejemplo cargado. Ahora tiene 48 pasivas de verdad, elegidas con las reglas
de la propia web (`npx tsx scripts/build-demo-passives.ts`). Con eso la
pregunta 17 pasa de «a medias» a «bien» con el ejemplo.

## Sin hacer

- **Que la IA entienda estas preguntas dichas de otra forma.** La lista de
  temas de la IA (`questionRouter.ts`) no tiene los temas nuevos: «¿cómo
  reseteo los talentos?» solo se contesta si las reglas reconocen las
  palabras. Añadirlos cambia las instrucciones de la IA y hay que medirlo con
  un control nuevo: no se ha tocado.
- La tanda con IA del personaje de ejemplo.
- Las preguntas de cierre que no vienen a cuento (3 de 12 en el control K).
- Medir con IA sin la frase de entrada los controles N y P y las 18 preguntas
  del primer día que siguen pasando por la IA (hoy ya van las dos pasadas).
- El control de charlas (K, N) con IA sigue pendiente desde el 28-11.
