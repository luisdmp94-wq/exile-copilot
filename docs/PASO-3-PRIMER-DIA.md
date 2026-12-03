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

**Desde el 1-12** (ver «Las cuatro que quedaban», al final): las dos «aún no
lo sé» (4 y 30) y las «a medias» (17 y 18) pasan a «bien». Quedan 30 de 30
como visitante y 30 de 30 con el ejemplo, con el mismo aviso de arriba: las
notas son mías y las reglas se escribieron mirando estas preguntas.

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

Las filas 4, 17, 18 y 30 son del 1-12; el resto, del 30-11.

| # | Pregunta | Antes V/E | Ahora V/E | Qué contesta ahora |
| --- | --- | --- | --- | --- |
| 1 | ¿Qué clase es mejor para empezar? | X/X | B/B | Que cuál es mejor no lo sabe con datos; qué decide la clase y las 8 clases con sus ascendencias (árbol oficial) |
| 2 | Soy nuevo, ¿por dónde empiezo? | B/X | B/B | Tres primeros pasos; con personaje, otros tres |
| 3 | ¿Qué build me hago para empezar? | B/B | B/B | Sin cambios |
| 4 | ¿Qué clases nuevas trae la 1.0? | X/X | B/B | «Anunciado, aún no jugable»: Sombra y Duelista, con la frase de GGG, y lo demás del anuncio (actos 5 y 6, liga, gratis). Las ascendencias: «aún no lo sé» |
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
| 17 | ¿Dónde pongo los puntos de pasiva? | M/M | B/B | Sin personaje pide las dos cosas que hacen falta (clase y habilidad) y, si se las dices en el chat, da los primeros notables desde la salida de esa clase. Con el ejemplo, tres notables desde su árbol |
| 18 | Me he equivocado con las pasivas, ¿puedo cambiarlas? | X/X | B/B | Con quién (el Encapuchado), desde cuándo (acto 1, su misión) y cuánto (tabla de poe2db por nivel; con personaje, la cifra de su nivel). Dice que «por cada punto» es su lectura de la tabla |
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
| 30 | ¿Cómo comercio con otros jugadores? | X/X | B/B | Comprar, vender (pestaña de mercader y Ange) y monedas, según el foro oficial. Lo que no sabe lo dice: desde dónde se abre el mercado en el juego, y precios |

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
  comercia entre jugadores. Desde el 1-12 también su tabla «Gold Respec»
  (cuánto oro cuesta devolver una pasiva a cada nivel), que trae
  `npm run data:texts`.
- **Foro oficial de Grinding Gear Games** (pathofexile.com/forum, desde el
  1-12): el anuncio de la 1.0, las preguntas frecuentes del comercio y cuatro
  notas de parche. Cada hilo, con su fecha y su frase en inglés, está en
  `server/mentor/officialSources.ts`.

## Lo que el Mentor sigue sin saber (y lo dice)

- Qué clase, qué arma o qué ascendencia es **mejor**. No hay datos para
  compararlas. Dice qué decide cada cosa y qué hay.
- ~~Cómo se comercia entre jugadores.~~ Contestado el 1-12 con el foro
  oficial. Sigue sin saber desde dónde se abre el mercado dentro del juego,
  cuánto oro cuesta cada compra y cuánto vale una pieza.
- ~~Con qué personaje del pueblo se devuelven las pasivas, desde cuándo y
  cuánto cuesta cada punto.~~ Contestado el 1-12. Lo único sin comprobar: que
  el precio de la tabla sea por cada punto (la respuesta lo dice).
- Cómo se juegan los interludios y los mapas.
- Los rituales, las brechas, el delirio, las expediciones y los abismos.
  Desde el 1-12, si la pregunta nombra uno, lo dice en la primera frase y
  después da el consejo de siempre (ver el diario de
  [PLAN-LANZAMIENTO.md](PLAN-LANZAMIENTO.md)).
- De la 1.0, todo lo que no está en el anuncio de GGG: las ascendencias y
  las habilidades de las dos clases nuevas, qué cambia en el balance. El día
  11 los datos se ponen al día ([DIA-DE-LA-1.0.md](DIA-DE-LA-1.0.md), pasos
  «3 bis» y «3 ter»).
- Dónde poner las pasivas si no se dice ni la clase ni la habilidad.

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

## Las preguntas de cierre que no vienen a cuento (30-11, tarde)

**Medido gratis, sobre las respuestas con IA ya guardadas** en
`docs/mediciones/` (`npx tsx scripts/mentor-cierres.ts`). De ahí salen 81
preguntas de cierre que pasaban los filtros que ya había. Las puntué a mano,
una a una, **antes** de escribir el filtro nuevo
(`docs/mediciones/paso-3/cierres-notas.json`):

| | Todas (81) | Pasadas del 28 y 30-11 (53) |
| --- | --- | --- |
| Bien: sigue con lo que se acaba de contestar | 29 | 24 |
| Flojo: vale para cualquier respuesta («¿qué otra cosa te gustaría mejorar?») | 41 | 22 |
| Fuera: no viene a cuento | 11 | 7 |

Los 11 de fuera son de dos clases:

- **Se van a otro tema** (7): «¿qué asistencia quisieras añadir?» tras
  explicar una pelea; «¿tienes suficiente oro para cambiar el arco?» tras
  decir qué gema va primero; «¿qué tipo de arma planeas usar con Bola de
  fuego?»; «¿Qué huecos de equipamiento tienes libres?» en mitad de un jefe.
- **Preguntan si ya ha hecho lo que se le acaba de decir** (4): «¿has probado
  a esquivar el gancho y moverte sin parar?».

**El arreglo** (`server/mentor/mentorWriter.ts`), dos filtros en el servidor;
no se tocan las instrucciones de la IA:

- `strayClosing`: mira de qué habla el cierre (pelea, gemas, arma, equipo,
  dinero, clase, pasivas, defensa, zonas, nivel, atributos) y de qué hablan la
  pregunta del jugador y las frases que se le enseñan. Si el cierre saca un
  tema que no está ahí, se borra.
- `asksIfAlreadyDone`: «¿has probado…?», «¿ya completaste…?» se borran.

Un cierre borrado no cambia nada más: la respuesta sale igual, sin pregunta
al final.

**Resultado sobre esos mismos cierres:**

| | Pasadas del 28 y 30-11 (53) | Más viejas (28) |
| --- | --- | --- |
| Fuera, y se borra | 7 de 7 | 4 de 4 |
| Bien, y se pierde | 2 de 24 | 0 de 5 |
| Flojo, y se borra | 3 de 22 | 13 de 19 |

Los dos buenos que se pierden: «¿Con qué tipo de arma te gustaría jugar?»
tras la lista de clases y «¿Qué clase te gustaría probar?» tras «soy nuevo».
Esas dos respuestas ya no pasan por la IA, así que hoy no se pierde nada.

**Lo que hay que saber de esta cuenta:**

- El filtro se escribió después de leer estos 81 cierres, y las notas son
  mías. Con cierres que no se han visto borrará menos de 11 de 11. La prueba
  de verdad es la próxima pasada con IA.
- **No ve un cierre sin sentido que se queda en el tema.** «¿Qué nivel de
  caída buscas para esas gemas?» se borra hoy de rebote (la respuesta no
  hablaba de niveles); si hablara, pasaría. Eso no se arregla comparando
  palabras.
- **Los flojos siguen saliendo**: de cada diez cierres que salen, cuatro o
  cinco son de relleno. No molestan, pero tampoco ayudan. Quitarlos sería
  quitar el cierre casi siempre: decisión de Luis.
- Se probó dar también por bueno el tema del turno anterior del Mentor:
  dejaba pasar dos de los de fuera. Descartado.

## Dichas con otras palabras: el control de paráfrasis (30-11, tarde)

**El control.** 20 de las 30 preguntas, dichas como las escribiría alguien
nuevo en un chat («boss», «skill», «resis», «pociones», sin el nombre de la
cosa). Están en `scripts/primerDiaParafrasis.ts` y se escribieron **antes** de
leer las reglas y de tocar la lista de temas de la IA. Se miden con
`npx tsx scripts/mentor-primer-dia.ts --parafrasis`.

| # | De la | Pregunta |
| --- | --- | --- |
| P1 | 1 | ¿qué personaje me pillo? |
| P2 | 2 | acabo de instalar el juego y no sé ni qué hacer |
| P3 | 4 | ¿hay personajes nuevos con la actualización? |
| P4 | 5 | no sé si ir con arco o con ballesta |
| P5 | 9 | ¿cómo le meto más soportes a una skill? |
| P6 | 10 | me dice que no tengo espíritu suficiente, ¿eso qué es? |
| P7 | 12 | me matan todo el rato, ¿qué hago mal? |
| P8 | 13 | tengo las resis fatal, ¿cómo las arreglo? |
| P9 | 14 | ¿a cuánto tengo que llevar el fuego, el frío y el rayo? |
| P10 | 15 | ¿qué defensa me pongo, la de aguantar golpes o la de esquivar? |
| P11 | 16 | se me acaban las pociones en mitad del boss |
| P12 | 17 | ¿en qué gasto los puntos del árbol? |
| P13 | 18 | ¿cómo reseteo los talentos? |
| P14 | 20 | ¿a qué nivel me dan la subclase? |
| P15 | 22 | el boss del primer acto me revienta |
| P16 | 25 | ya me he pasado la historia, ¿y ahora qué? |
| P17 | 27 | me ha salido un orbe de transmutación, ¿qué hago con él? |
| P18 | 28 | me ha salido un casco amarillo, ¿me lo pongo o no? |
| P19 | 29 | tengo un montón de oro y no sé qué comprar |
| P20 | 30 | quiero comprarle un arma a otro jugador, ¿cómo va? |

**Antes, sin IA** (solo reglas; respuestas en
`docs/mediciones/paso-3/parafrasis-antes-sin-ia.json`; notas mías):

| | Visitante | Con el ejemplo |
| --- | --- | --- |
| Bien | 9 | 10 |
| A medias | 2 (P12, P13) | 2 (P2, P13) |
| Mal | 9 | 8 |

Las nueve que fallan como visitante: P3, P4, P5, P9, P14, P16, P18 y P20 se
quedan en el «esto aún no lo sé» genérico (ninguna regla reconoce las
palabras), y P2 recibe una respuesta a otra cosa («Para elegir una mejora a
fondo necesito tu equipo»). Las mismas 20 preguntas, con las palabras de la
lista original, daban 18 bien o «no lo sé con a dónde ir».

**Con IA** se midió el 2-12, antes y después: ver «Las paráfrasis, medidas
con IA» al final.

**El arreglo, hecho y SIN publicar** (rama local `mentor-parafrasis`): doce
temas nuevos en la lista cerrada de la IA (`questionRouter.ts`): elegir
clase, acabo de empezar, novedades de un parche, qué arma, subir
resistencias, las tres defensas, frascos, cambiar las pasivas, tras la
campaña, monedas, oro y comercio. La IA solo dice el tema; contesta la regla
de ese tema, y las respuestas del primer día salen letra a letra también por
este camino (con el «Entiendo que preguntas…» delante). Los temas se
describieron en general, sin copiar las palabras del control. Tiene pruebas
con una IA de mentira; **cambia las instrucciones de la IA, así que no se
sube hasta medir antes y después con IA**.

Lo que ese arreglo no puede tocar: a la IA solo se le pregunta cuando ninguna
regla reconoce la frase. P2 la reconoce una regla equivocada, así que seguirá
mal hasta que se arregle esa regla.

## Sin hacer

- ~~**Medir con IA las paráfrasis, antes y después** de los temas nuevos.~~
  Medido el 2-12 (ver al final): suben cuatro y baja una, que no baja por el
  cambio. Publicado ese día con el sí de Luis.
- **Medir con IA, ya sin la frase de entrada y con el filtro de cierres:** los
  controles N y P y las 18 preguntas del primer día que siguen pasando por la
  IA. Son otras dos pasadas: desde el 3-12 a las 03:00. Ahí se ve de verdad
  cuántos cierres salen fuera de tema. Ojo: desde el 2-12 por la mañana la
  bienvenida y la ascendencia (visitante) salen tal cual, así que ya no pasan
  por la IA.
- La tanda con IA del personaje de ejemplo.
- ~~P2 («acabo de instalar el juego y no sé ni qué hacer») la contesta una
  regla que no es.~~ Arreglado el 30-11 por la noche (ver abajo).

## «Me quedo detrás en daño»: la respuesta que no ayudaba (30-11, noche)

Luis preguntó en la web publicada «siento que me estoy quedando detras en
daño» y mandó la captura con un «wtf». Cuatro cosas flojas, las cuatro
arregladas con reglas (no se tocan las instrucciones de la IA):

- **Lo primero que leía era «no veo una causa clara».** Ahora empieza por lo
  que puede hacer: «Lo que más daño da mientras subes es el nivel de tu gema
  principal. A tu nivel (44) puedes tener Descarga de caos a nivel 11…», con
  el número que le toca a su nivel. Si la web ya sabe el nivel de la gema y
  no va atrasada, lo dice y da por dónde seguir (árbol de pasivas y «Compara
  una pieza»). `damageNothingFoundAnswer`, en `mentorService.ts`.
- **Media respuesta hablaba de resistencias.** Queda en una línea: «Aparte
  del daño, veo algo que te mata antes: «Cubrir resistencias elementales».
  Pregúntame «¿Por qué muero tanto?» y lo vemos.»
- **Dos párrafos largos con «•» delante.** Una o dos frases salen como
  párrafos; las viñetas quedan para listas de tres o más (`BULLETS_FROM`, en
  `mentorWriter.ts`). Vale para todas las respuestas que monta la IA.
- **Cerraba con «¿qué nivel tiene tu gema principal ahora?».** Un cierre que
  pregunta el nivel de una gema, de una habilidad o del personaje se borra
  (`asksWhatIsKnown`): o está en la hoja, o la respuesta ya dice «no sé a qué
  nivel la llevas» y qué hacer.

Con esto, `mentor-cierres.ts` cuenta 80 cierres y no 81: «¿Qué nivel de caída
buscas para esas gemas?» ya lo borra el filtro de «lo que el Mentor ya sabe».

Comprobado con pruebas sobre el personaje del caso real (la bruja de caos con
hielo −42 %). **Sin medir con IA**: lo que cambia es el texto de las reglas y
el formato; la IA sigue eligiendo qué frases enseñar.

### La charla de Luis con la versión publicada (30-11, noche)

Con lo anterior ya publicado, Luis pegó dos turnos seguidos de su charla:
«¿por qué me quedo atrás en daño?» y «siento que ya no le pego lo mismo a los
bichos». Cuatro cosas más, arregladas con reglas:

- **La lista de gemas salía sin decir de qué habilidad era.** Al quitar la
  frase de entrada de la IA, tres asistencias seguidas no decían para qué
  eran ni que el orden es por encaje. Ahora llevan el título que escribe el
  servidor: «Asistencias que le van a Descarga de caos, de más a menos
  encaje:» (`listHeading`, en `mentorWriter.ts`).
- **Tres párrafos largos seguían saliendo con «•».** Las viñetas ya no van
  por cuántas frases son, sino por qué son: asistencias de una habilidad,
  fases de una pelea, o líneas que las reglas ya escribían con «•»
  (`isList`). Lo demás, párrafos.
- **«¿Qué enemigos te están matando?» tras una lista de gemas.** «Matar» y
  «morir» cuentan como tema de pelea para el filtro de cierres: si ni la
  pregunta ni lo enseñado hablan de eso, el cierre se borra.
- **Decía que las asistencias estaban bien y al turno siguiente proponía
  otras.** De las asistencias solo se mira cuántas lleva: ahora dice eso
  («cuántas asistencias lleva Descarga de caos»), no que sean las mejores.

Sin arreglar: preguntó también «¿necesito cambiar algo del equipo?» y la
respuesta no lo dice de frente (lo que hay que cambiar son las piezas con
resistencias, y eso va en la última línea). Y a la segunda queja de daño el
Mentor ya no tiene más que decir que una lista de gemas.

## «Acabo de instalar el juego»: la regla que no era (30-11, noche)

Era la P2 del control de paráfrasis. La frase lleva «qué hacer», y eso la
mandaba a «¿qué mejoro ahora?»: al visitante le salía «Para elegir una mejora
a fondo necesito tu equipo», cuando aún no tiene ni personaje.

- La regla del «soy nuevo» (`SAYS_NEW_PATTERNS`, en `mentorService.ts`)
  reconoce ahora también «acabo de instalar / bajar / comprar el juego», «es
  la primera vez que juego», «nunca he jugado a esto», «recién instalado» y
  lo mismo en inglés. Contesta los tres primeros pasos de siempre (arma y
  habilidad, «Lo esencial» del acto 1, enseñar el personaje). Con personaje,
  la bienvenida con «¿Qué mejoro ahora?».
- Comprar o no haber jugado **con una cosa** no cuenta: «acabo de comprar un
  arco» y «nunca he jugado con ballesta» siguen yendo a su regla.
- Sin IA, las paráfrasis como visitante pasan de 9 bien a 10 bien (2 a
  medias, 8 mal). Con el ejemplo, de 10 a 11.
- **P2 deja de ser pregunta de control**: se arregló mirándola. El control
  limpio son las otras 19. En la medición con IA del 1-12 sale igual antes y
  después, porque la contesta la regla y no llega a la IA.

## Las cuatro que quedaban (1-12)

Las dos «aún no lo sé» (4 y 30) y las dos «a medias» (17 y 18). Sin IA y sin
gastar cupo. Medido antes y después con `npx tsx scripts/mentor-primer-dia.ts`
(respuestas en `docs/mediciones/paso-3/cuatro-antes-sin-ia.json` y
`cuatro-despues-sin-ia.json`).

**De dónde sale cada dato.** Solo de dos sitios: el foro oficial de GGG, que
se deja leer (pathofexile2.com no: pide JavaScript), y poe2db.

| Pregunta | Dato | Fuente |
| --- | --- | --- |
| 4 | Dos clases nuevas, Shadow y Duelist; actos 5 y 6; liga «Conquerors of Wraeclast»; gratis el 11-12 | Anuncio de la ExileCon, GGG, 6-11-2026 (hilo 4012710) |
| 4 | El Duelista: cuerpo a cuerpo, de espada, con escudo | Nota de prensa de GGG, 25-8-2026 (hilo 3999509) |
| 4 | Que en español son «Sombra» y «Duelista» | Sus fichas en poe2db en español |
| 18 | Lo hace el Encapuchado («Refund Passive») y está en los pueblos | Notas del parche 0.3.0, GGG, 21-8-2025 (hilo 3826682) |
| 18 | Se le revive en el acto 1, misión «La sombra misteriosa» | Ficha de la misión en poe2db (textos del juego) |
| 18 | El precio sube con el nivel del personaje | Notas del parche 0.1.0e, GGG, 18-12-2024 (hilo 3645467) |
| 18 | Cuánto a cada nivel, y la ascendencia 5 veces más | Tabla «Gold Respec» de la ficha del oro en poe2db |
| 30 | Pestaña de mercader, 40 puntos, ninguna gratis, Ange, quién paga el oro, monedas por el «Currency Exchange» | Preguntas frecuentes del comercio, GGG, 25-8-2025 (hilo 3828185) |
| 30 | Mercado dentro del juego, web de comercio, Mayús + Alt + clic | Notas de los parches 0.5.0 (22-5-2026) y 0.5.5 (3-9-2026), GGG |

**Lo que no se pudo comprobar y no entra:**

- Las ascendencias de las dos clases nuevas. La prensa las nombra; en el foro
  oficial no las encontré. La respuesta dice «aún no lo sé».
- Que el precio de la tabla sea por cada punto. La respuesta dice que es su
  lectura.
- Desde dónde se abre el mercado dentro del juego, y cómo se llaman en el
  juego en español la pestaña de mercader y sus menús. Van en inglés, como los
  escribe GGG, y la respuesta lo dice.
- Las preguntas frecuentes del comercio son de agosto de 2025. Las notas del
  0.5.0 y del 0.5.5 siguen hablando de lo mismo, pero el precio de la pestaña
  o lo de «ninguna gratis» pueden cambiar con la 1.0. La respuesta lleva la
  fecha.

**La 17, sin personaje.** Antes: «necesito tu personaje y su árbol». Ahora
pide las dos cosas que hacen falta, clase y habilidad, y pone un ejemplo de
frase. Con esa frase («Soy bruja y uso Bola de fuego, ¿dónde pongo los puntos
de pasiva?») contesta tres notables desde la salida de la Bruja y uno de
defensa, con sus puntos, con las mismas reglas que la tarjeta del árbol. Si
solo dice la clase o solo la habilidad, le pide la otra. Los puntos se cuentan
desde cero y la respuesta lo dice. Con la IA encendida sale tal cual, como las
demás del primer día.

**La 4 tiene fecha de caducidad, y la lleva puesta.** «Aún no jugable» solo
sale hasta el 10-12; desde el 11 dice «que salía el 11 de diciembre» y que sus
datos aún son del parche viejo. Cuando los datos de la web pasen a la 1.0, el
anuncio deja de salir solo y vuelve el «esto aún no lo sé» hasta que se
escriba la respuesta con datos de verdad (paso «3 ter» del día de la 1.0).
«¿Qué cambió en el último parche?» no es la 1.0: sigue en «aún no lo sé», con
un «lo próximo sí está anunciado».

**Las otras 26 no cambian.** De las 60 respuestas (30 como visitante y 30 con
el ejemplo) cambian 7: las de estas cuatro preguntas (la 17 con el ejemplo ya
estaba bien y sale igual). Las otras 53 salen letra por letra, salvo la fecha
de lectura de poe2db, que pasa del 30-11 al 1-12.

**Lo de antes tampoco.** Las 84 preguntas de las mediciones viejas, sin IA,
antes y después: cambia una, «¿cómo vendo cosas a otros jugadores?», que pasa
del «aún no lo sé» a la respuesta del comercio. En el control de paráfrasis
mejoran dos, las que estaban a medias: P12 («¿en qué gasto los puntos del
árbol?») y P13 («¿cómo reseteo los talentos?»). P3 y P20 siguen en el «no lo
sé» genérico: son de control y no se tocaron mirándolas.

**Visto en el navegador** (local, sin IA, como visitante): las cuatro, en
escritorio (1280 × 900) y en móvil (375 × 812).

**Un fallo que salió al mirarlas, arreglado:** cuando una respuesta era más
alta que la caja del chat, el chat bajaba hasta el final y lo primero que se
leía era la última línea («Fuente: …»). En el móvil pasaba con casi todas las
respuestas largas. Ahora una respuesta más alta que la caja se enseña desde su
primera línea; las que caben, como siempre. La respuesta del comercio se
acortó además de 1.360 a 940 letras.

**Sin medir con IA.** Las cuatro salen tal cual con la IA encendida (hay
prueba), así que no pasan por ella.

## Las paráfrasis, medidas con IA (2-12)

Las dos pasadas del día, como visitante, con `--parafrasis --con-ia
--visitante`: una en main (antes) y otra en `mentor-parafrasis` puesta al día
con main (después). Respuestas en
`docs/mediciones/paso-3/parafrasis-antes-con-ia.json` y
`parafrasis-despues-con-ia.json`. Todas las que pasan por la IA, con el modelo
principal. Notas mías, una pasada de cada. P2 no cuenta: ya no es de control.

| | Antes (main) | Después (la rama) |
| --- | --- | --- |
| Bien | 15 | 16 |
| A medias | 0 | 2 |
| Mal | 4 | 1 |

**Suben cuatro:**

| # | Pregunta | Antes | Después |
| --- | --- | --- | --- |
| P3 | ¿hay personajes nuevos con la actualización? | Mal: «aún no lo sé» genérico | A medias: no sabe qué trae un parche, pero avisa de que la 1.0 está anunciada y qué preguntar |
| P4 | no sé si ir con arco o con ballesta | Mal: «no sé si alguna habilidad pide escudo» | A medias: no compara las dos, pero dice qué decide el arma y ofrece enseñar las habilidades de cada una |
| P16 | ya me he pasado la historia, ¿y ahora qué? | Mal: «necesito tu equipo» | Bien: interludios, mapas y resistencias |
| P20 | quiero comprarle un arma a otro jugador, ¿cómo va? | Mal: «aún no lo sé» genérico | Bien: la respuesta del comercio |

**Baja una, y no por el cambio:** P14, «¿a qué nivel me dan la subclase?».
Antes: «Se consigue en la Prueba de las sekhemas (acto 2)…». Después: «Qué
ascendencias tienes depende de tu clase… ¿Qué clase juegas?», que no contesta.
Comprobado gratis, con una IA de mentira: en las dos pasadas el tema es el
mismo (la ascendencia, que la rama no toca) y a la IA le llegan las mismas tres
frases. En una pasada eligió la que contesta y en la otra, otra. La rama no
cambia ni esas frases ni las instrucciones con las que la IA elige. Es decir:
esto ya pasa hoy en la web publicada, a veces sí y a veces no.

**Las otras 14 no cambian de nota.** Diez salen letra por letra (las contestan
las reglas, sin IA). En P5, P6, P9, P15 y P18 cambia la pregunta de cierre o
cuántas frases enseña la IA, no el contenido.

**Decisión:** la regla era «si mejora y ninguna baja, se publica». Bajó una,
así que no se publicó sin preguntar. Se le contó a Luis cuál y por qué, con la
recomendación de publicar porque la baja no viene de la rama, y dijo «Sí,
publícalo». **Publicado el 2-12 a las 03:00.**

**Visto en el navegador** (local, con la IA encendida, como visitante; tres
preguntas, una vez cada una): P20, P16 y P4, en escritorio (1280 × 900) y en
móvil (375 × 812). Sale «Entiendo que preguntas…» y debajo la respuesta de las
reglas, desde su primera línea, sin desbordar.

**Flojo, visto al medir. No se ha tocado nada:**

- **La bienvenida se queda en una línea con la IA encendida** (P2, en las dos
  pasadas). Sin IA salen los cinco pasos. Pasa hoy en la web publicada. La
  regla de «acabo de empezar» no está entre las que salen letra por letra.
- **La respuesta de la ascendencia sale a trozos** (P14): de tres frases, la IA
  enseña una, y no siempre la que toca.
- **«Sin IA» al final y «IA fundamentada» arriba.** Las respuestas del primer
  día acaban en «Sin IA»; cuando la IA ha entendido la pregunta, la etiqueta
  del chat dice «IA fundamentada». Las dos cosas son ciertas, pero juntas
  chocan.
- **Cierres que empiezan en minúscula** («¿qué gema de habilidad quieres
  reforzar?»): P5 y P15.
- **P3** podría contestar de frente (la respuesta de las clases nuevas existe).
  El tema «qué trae un parche» lleva a la regla del último parche, no a la de
  la 1.0. No se tocó por ser pregunta de control.

**Arreglado el mismo 2-12 por la mañana, con reglas y sin gastar IA** (ver
«Lo flojo del 2-12, arreglado» más abajo): los cuatro primeros. P3 sigue igual.

**Qué se tocó en la rama al ponerla al día:** nada del código. Tres pruebas
esperaban las respuestas viejas del comercio y de las pasivas. Lint, 2039
pruebas y `npm run build` en verde. Al publicar, ya con el arreglo del árbol
de pasivas en main: batería completa con la IA apagada, 2044 pruebas y los
recorridos, en verde.

## Lo flojo del 2-12, arreglado (2-12, madrugada)

Los cuatro fallos que salieron al medir las paráfrasis con IA. Con reglas, sin
tocar las instrucciones de la IA y sin gastar cupo (el del día ya estaba
gastado). Las dos pasadas con IA que tocaban (controles N y P y las 18 del
primer día) quedan para el 3-12 desde las 03:00.

- **La bienvenida al recién llegado sale entera.** «Acabo de instalar el juego
  y no sé ni qué hacer» con la IA encendida se quedaba en una línea («Elige
  arma y habilidad principal…») y una pregunta de la IA. Ahora sale tal cual,
  como las demás del primer día: los tres pasos y lo de la clase. Vale también
  con personaje (la bienvenida con «¿Qué mejoro ahora?»). En
  `mentorService.ts`, la regla del «soy nuevo» pasa a `verbatimAnswer`.
- **La ascendencia, al visitante, sale entera.** De tres frases la IA enseñaba
  una, y en P14 («¿a qué nivel me dan la subclase?») a veces no la que
  contesta. Ahora, sin personaje, salen las tres: que cuál es mejor no lo
  decide, que depende de la clase y dónde se consigue (Prueba de las sekhemas,
  acto 2; puntos 3 y 4 en el acto 3). Con personaje sigue pasando por la IA,
  como las otras respuestas de lo básico. P14 lleva la de «dónde se consigue»
  en tercer lugar: no se reordenó por ser pregunta de control.
- **«Sin IA» ya no choca con «IA fundamentada».** Cuando la IA solo ha dicho
  de qué tema es la pregunta, el pie «Sin IA.» pasa a «La IA solo ha entendido
  la pregunta: esta respuesta no la ha escrito ella.» (en inglés, lo mismo).
  Afecta a las tres respuestas que acaban en «Sin IA.»: comercio, cambiar
  pasivas y oro. Sin IA siguen diciendo «Sin IA.».
- **Los cierres empiezan en mayúscula.** «¿qué gema de habilidad quieres
  reforzar?» sale «¿Qué gema…?» (`capitalizeClosing`, en `mentorWriter.ts`).
  Solo cambia la primera letra.

**Comprobado gratis:** sin IA, las 60 respuestas del primer día (30 como
visitante y 30 con el ejemplo) salen letra por letra igual que el 1-12. Con
una IA de mentira (pruebas): la bienvenida, «Soy nuevo, ¿por dónde empiezo?»,
«¿Cuándo consigo la ascendencia?» y «¿Qué ascendencia me cojo?» salen igual
que sin IA y la IA no redacta; P14 dicha con otras palabras sale con
«Entiendo que…» y la respuesta entera; el pie nuevo, en español y en inglés.

**Sin medir con IA y sin mirar en el navegador:** el cupo del día estaba
gastado. Lo que cambia es qué respuestas salen tal cual y dos retoques de
texto; la IA no elige nada nuevo.
