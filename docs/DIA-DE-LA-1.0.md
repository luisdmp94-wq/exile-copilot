# El día de la 1.0 (11-12-2026)

Lista corta para dejar la web al día cuando salga la 1.0. Va en orden.
El proceso formal de compatibilidad (evidencias, `DEFAULT_PATCH`) está en
[POE2-1.0-READINESS.md](POE2-1.0-READINESS.md); aquí solo se enlaza.

## Cuánto tarda (medido en el ensayo del 25-11-2026)

| Paso | Qué | Tiempo de máquina |
| --- | --- | --- |
| 1 | `data:status` | 2 s |
| 2 | Árbol + su prueba | 12 s + 4 s |
| 3 | Gemas en español y en inglés | 40 s (los dos a la vez, desde el 3-12) |
| 4 | PoB2 + traducción de objetos + sus pruebas | 1 min 30 s con la copia ya bajada (7-12) + 2 min 10 s + 10 s |
| 5 | Guías por acto | a mano: lo que se tarde en mirar cada acto |
| 6 | Parche y liga | a mano; la auditoría tarda 2 s |
| 8 | `verify:release` | unos 15 min, medido a trozos el 7-12 (no se lanza con Luis jugando) |

Los scripts son unos **6 minutos**. Lo largo es esperar a las fuentes (GGG,
poe2db, PoB2) y los pasos 5 y 6, que son a mano.

## Antes (hasta el 10-12)

1. `npm run data:status` → todo en verde para 0.5.5.
2. Textos para avisar listos: `docs/promo/lanzamiento-1.0.md` y la guía de
   Steam en `docs/promo/guia-steam-acto-1.md`.
3. Buscar a **una persona que no conozca la web** para el recorrido de
   «jugador nuevo» del día 11 o 12. Sin ella, `verify:1.0` no pasa.
4. Decidir qué hacer con Essences y Alloys (ver el ensayo, punto 6).
5. Un día que Luis no juegue: `npm run data:pob` una vez. Deja la copia de
   PoB2 descargada en `.tmp/pob2` (el repositorio pesa cientos de MB), así el
   día 11 debería bajar solo lo nuevo. Apuntar en la tabla de arriba cuánto
   tarda. No debe cambiar ningún archivo salvo la fecha de `meta.json`.

## Repaso del 7-12-2026 (tarea 11, congelar)

Estado ese día: `data:status` en verde para 0.5.5. main y `web-1.0` subidas;
`web-1.0` ya contiene main y `ventanita-1.0` va encima de la 0.1.20. La web
publicada, recorrida en móvil y en PC con el ejemplo: sin errores, nada se
sale de la pantalla.

**El orden del día 11, junto (antes estaba repartido):**

1. Paso 1: ver qué ha cambiado.
2. «4 bis»: fusionar `web-1.0` en main, **sin subir todavía**.
3. Paso 3 (gemas) **ese mismo día**. Saltará a propósito
   `tests/unit/clasesUnoCero.test.ts`: son los botones de Duelista y Sombra.
4. Pasos 2, 3 bis, 3 ter y 4, según llegue cada fuente.
5. Pasos 5 y 6 (a mano) y paso 8 (subir, con el sí de Luis).
6. El overlay 0.1.21, después de subir la web. Si aún no se sabe cómo se
   llaman las zonas del acto 5, se publica igual: acaba en el acto 4 y avisa.

**Lo que faltaba o sigue abierto:**

- **«Antes» 5, hecho el 7-12 por la noche:** `.tmp/pob2` ya está bajado
  (790 MB, 97 s de descarga). `npm run data:pob` con la copia tarda 91 s.
  **Ojo:** no cambió solo la fecha de `meta.json`. También cambió de sitio
  tres parejas de gemas con el mismo nombre en `gems.json` (Mace Strike y
  otras dos; mismo contenido, otro orden). Lo dejé como estaba. El día 11,
  tras `data:pob -- --latest`, pasar sus dos pruebas como dice el paso 4.
- **`verify:release` entero, pasado el 7-12** en main con la IA apagada
  (`MENTOR_AI_ENABLED=false`): lint, build, 2293 pruebas, los dos ensayos
  y las ocho pruebas de humo en los dos modos (1169 comprobaciones).
- **Web aligerada publicada el 7-12** (main faf5f14; punto de vuelta: la
  etiqueta `antes-de-aligerar-7-12`). `web-1.0` ya la lleva (f6e330a).
- **«Antes» 3, sin hacer:** nadie apuntado para el recorrido de «jugador
  nuevo» (el hermano de Luis o Lidia).
- **«Antes» 4, sin decidir:** Essences y Alloys. Sin eso `verify:1.0` (el
  estricto) no pasa. Se sube con `verify:release` y cobertura `limited`, como
  se hizo con la 0.5.5.
- **Copia en R2 encendida el 8-12** (`docs/DEPLOYMENT.md`): cada noche a las
  3:00 UTC, 30 días guardados. Primera copia en el bucket (249,8 kB). Falta
  solo la prueba de bajarla y abrirla (`backup -- check`, Shell de Render).
- **Render:** `DEFAULT_PATCH` y `DEFAULT_LEAGUE` solo los cambia Luis. Hasta
  entonces la web dice «PoE2 0.5.5» y las respuestas nuevas de la 1.0 que
  dependen del parche no salen.
- **Cinco archivos sin commit en main** (capturas del árbol). La fusión de
  `web-1.0` no los toca. `verify:release` los prueba tal como estén: si ese
  día falla `screenshotRead.test.ts`, es de ese trabajo, no de la 1.0.
- **Textos de aviso:** `docs/promo/lanzamiento-1.0.md` aún dice «actos 1 al
  4». Repasarlo antes del paso 9.
- **Actos 5 y 6:** el día 11 no tendrán guía. La web lo dice («sin
  confirmar») y el overlay también. Son guías nuevas, después.
- **La hora:** la 1.0 sale el 11 en hora del Pacífico. En España cae por la
  tarde o la noche: mirar la hora en el anuncio. Lo largo será la noche del
  11 y el día 12.
- `verify:release` entero (con las ocho pruebas de humo) no se pasó el 7-12:
  solo lint, `npm run build` y la batería. Se pasa en el paso 8.

## El día del parche

**La noche del 11-12, el juego está abierto.** Luis está trabajando fuera y
pidió que Path of Exile 2 se abra solo por Steam a las 20:00 (tarea programada
`abrir-poe2-cola-1-0`) para ir haciendo la cola. Mientras se hacen estos pasos
el portátil va más cargado: Steam instala la 1.0 y luego el juego se queda
abierto. No cerrar el juego ni Steam. Si una prueba de humo falla solo por
tiempo, repetirla antes de darla por rota.

**Hecho la madrugada del 12-12** (la tarea de la noche falló por la cuenta de
Claude y dejó las gemas a medias; se repasó y se terminó a mano):
- **Versión del juego: 1.0.0.2.4** (arreglo rápido). RePoE seguía en 0.5.5.10
  y GGG quita de la CDN trozos de la versión anterior: `resolvePatch`
  (`scripts/lib/gameFiles.ts`) pregunta ahora primero al servidor de parches
  del juego (`patch.pathofexile2.com:13060`), que da la versión de verdad.
- Gemas (3): regeneradas; 32 habilidades nuevas que dan únicos y ascendencias
  (Invocar magus demonio, Guillotina, Calidez…) añadidas a `gemRoster.ts`. De
  las seis «que ya no están», cinco solo cambian de nombre (Ilusión
  proyectada, Gambito de Ruzhan, Kelari's Judgement, Spiralling Conspiracy…);
  las asistencias que faltan, las notas dicen «Can no longer be obtained».
  Consejero arreglado: unas 12 asistencias nuevas sin etiqueta se ofrecían a
  todas las habilidades. Las pruebas cambiadas por el juego llevan su comentario.
- Nombres nuevos en español en `oneZeroChanges.ts`; sigilo y posturas citan la
  gema del juego en español; `gemsPreview.json` borrado.
- Árbol (2): repetido con el español del juego 1.0.0.2.4: 0 nombres sin
  español; 7 nodos con efectos en inglés porque GGG sigue con la vista previa
  (`73854d1d`). Repetir cuando suba el definitivo.
- 3 bis: `data:texts` (el veneno dura 4 s). 4: `data:items-en`,
  `data:item-mods`, `data:emotions` hechos. Únicos: `data:unicos:avance` ya
  trae los 35 de la 1.0 (sin líneas a medio escribir de poe2db).
- 6: registro de pasivas `73854d1d` (`testedAgainstPatch` «1.0»), con Duelista
  y Sombra. El juego escribe «Master at Arms» sin guiones: así queda en la web.
  Las cuatro ascendencias nuevas las sigue contestando `oneZeroPreview.ts`
  (la regla de siempre solo daba los nombres en inglés).
- Segunda vuelta (12-12, de 02:20 a 03:00):
  - 3 bis-2: `data:icons` arreglado. poe.ninja da ahora sus propias imágenes
    (`assets.poe.ninja`); el script guarda las rutas de GGG que ya tenía, saca
    el dibujo de lo nuevo de los archivos del juego (117 dibujos nuevos) y
    apunta en `exchange` la lista de precios de cada objeto, que lee Mercado.
    Hay precio de monedas, runas y esencias de la liga nueva; las listas de
    únicos de poe.ninja aún están vacías.
  - 3 bis-3: las notas de GGG cambiaron el 10 y el 11-12 (copia nueva en
    `.tmp/dia-1.0/notas-1.0-1212.txt`). Ninguna frase que cita la web
    desapareció; el daño de hechizo de báculos, varitas y focos ya tiene
    cifras fijas y el Mentor las da. Se quita «Dance with Death» (el árbol
    nuevo ya no lo tiene). Nodos nuevos de ascendencia con su nombre del juego
    en español (`.tmp/dia-1.0/nodos-ascendencia.mts`).
  - 3 bis: la respuesta del final de campaña ya valía; la ficha del oro de
    poe2db, igual. 3 ter: `questItems.ts` borrado (sin interludios); comercio
    y devolver pasivas, sin cambios en las notas.
  - 5: zonas de los actos 1-4 contrastadas con los archivos del juego
    (`.tmp/dia-1.0/zonas.mts`: todas siguen); las notas no tocan zonas, jefes
    ni premios de esos actos. Guías marcadas «1.0».
  - 6: evidencias en `docs/evidence/1.0/` y fichas `1.0` publicadas
    (`limited`; Essences y Alloys siguen detenidas). `readiness:1.0`: 9 de
    14; lo que falta es del juego (copias de objetos, observar las monedas,
    dos recorridos). Diez pruebas usaban la 1.0 como «parche sin revisar»:
    ahora usan «1.1».
- 4: PoB2 **0.25.0** (versión publicada el 11-12, commit `9a094f80`, árbol
  `1_0`, diez clases), fijado en `scripts/build-pob-engine.ts`. `data:items-en`
  dejaba fuera los escudos: la 1.0 los parte en «TowerShield», «Targe» y
  «CrestShield»; añadidas, entran 143 bases.
- 7: diez builds destacadas de la 1.0: la más jugada de cada una de las diez
  ascendencias más usadas en Conquerors of Wraeclast (poe.ninja, 12-12 a las
  02:39, 5.828 personajes), cada una con guía pública marcada 1.0 (Maxroll o
  Mobalytics). Muestra muy pequeña y del primer día: repetir en una semana.

**Orden y esperas.** Cada fuente publica a su hora. Los pasos 2, 3 y 4 se
hacen según lleguen, con una regla: **las gemas (3) van antes que PoB2 (4)**,
porque `data:pob` lee los nombres de las gemas. Las gemas ya no esperan a
poe2db: salen de los archivos del juego en cuanto el parche está en los
servidores de GGG. Mientras tanto la web sigue funcionando con
los datos de la 0.5.5 y dice «PoE2 0.5.5»: no hay que correr.

**OJO, las noticias de GGG han cambiado de sitio (visto el 8-12).** Desde el
7-12 salen en `https://pathofexile2.com/community/announcement`, no en el
foro viejo (`pathofexile.com/forum`), que por eso sigue sin hilos nuevos. Las
notas del parche saldrán ahí. Pide JavaScript: se lee con el navegador, no con
`curl`. Lo último que hay: las preguntas frecuentes del lanzamiento
(`/community/post/93`, 7-12). **Hora oficial: 11-12 a las 19:00 UTC (20:00 en
España). Los servidores cierran 12 horas antes, a las 08:00.**

**1. Ver qué ha cambiado.**

```
npm run data:status -- --online --target 1.0
```

Cada línea en ⚠ dice qué comando toca y en qué paso de esta lista está.
Se puede repetir las veces que haga falta: no cambia nada.

- «último de GGG» en ⚠ = ya hay árbol nuevo (paso 2).
- «versión publicada» de PoB2 en ⚠ = PoB2 ya ha sacado la suya (paso 4).
  «último de PoB2» cambia casi cada día y por sí solo no significa nada.
- Las gemas no esperan a nadie: el paso 3 dice de qué versión del juego ha
  leído.

**2. Árbol de pasivas** (tarjeta «Tu árbol de pasivas» y el Mentor).
Cuando GGG suba el árbol nuevo a `grindinggear/poe2-skilltree-export`:

```
npm run data:tree -- --latest
npx vitest run tests/unit/passiveTree.test.ts
```

- La línea «nodos:» del resumen dice cuántos son nuevos, cuántos ya no están
  y cuántos cambian de texto.
- Desde el 3-12 el español (nombres y efectos de TODOS los nodos, también los
  pequeños) sale de **los archivos del juego**, no de poe2db: no espera a
  nadie. El resumen dice de qué versión del juego ha leído («español del
  juego 1.0.0.x»); para forzar una, `--patch 1.0.0.2`.
- «notables y claves sin nombre en español» y «nodos con efectos y sin
  español» deben ser 0. Si no son 0, lo normal es que el export de GGG y los
  archivos del juego sean de versiones distintas (el export va por detrás o
  por delante): el resumen nombra los nodos que no casan; esos se quedan en
  inglés en la web, no se inventan. Repetir cuando GGG suba el export.
- Si los archivos del juego fallan (pathofexile-dat tarda unas horas en
  ponerse al día con un parche grande), vale mientras el script antiguo, que
  lee tres páginas de poe2db: `npm run data:tree:poe2db -- --latest`. Solo
  trae nombre español de notables y claves. Repetir con el nuevo cuando
  funcione.
- Si el mensaje del commit de GGG no dice la versión: añadir `--label 1.0`.
- Hasta que se haga, quien pegue un código de PoB2 de la 1.0 ve el aviso
  «Tu código es del árbol 1.0 y la web usa el 0.5».

**Hecho el 11-12 a las 03:30 con la vista previa de GGG** (`73854d1d`,
«1.0.0 preview»; español del juego 0.5.5.10, porque los archivos de la 1.0 no
llegan hasta las 20:00). Frente al árbol 0.5.5: **462 nodos nuevos, 96 que ya
no están**. Se quedan en inglés, sin inventar nada: **495 nombres de 4481**
(160 de los 1104 notables y claves) y los efectos de **725 nodos de 4410**.

- **Repetir este paso después de las 20:00**, con el juego ya en 1.0 (y otra
  vez si GGG sube el árbol definitivo). Las dos cuentas deben volver a 0;
  `passiveTree.test.ts` vuelve a exigirlo solo en cuanto el español sea de la
  misma versión que el árbol.
- **Ojo, ids reutilizados.** De la 0.5 a la 1.0 GGG ha dado otro nombre a 394
  ids («accuracy6» era «Accuracy» y es «Frenzy Charge Duration»). El script
  heredaba el español por `id` y les ponía el nombre del nodo viejo. Ahora
  solo vale si el juego llama igual al nodo en inglés; si no, coge el español
  de otra pasiva con el mismo nombre inglés (cuando el juego lo traduce
  siempre igual) o lo deja en inglés. El resumen lo cuenta en una línea nueva.
- **El personaje de ejemplo** se rehace con `npx tsx scripts/build-demo-passives.ts`
  cada vez que cambie el árbol (lo vigila `demoPassives.test.ts`).
- La tarjeta dice **«Árbol 1.0 · vista previa»** mientras la etiqueta del
  commit de GGG lleve «preview», y «los nodos nuevos salen en inglés» mientras
  el español sea de un juego anterior. Las dos frases se quitan solas.
- **El motor de PoB2 sigue con el árbol 0.5** hasta el paso 4: el panel «Tus
  números con PoB2» lo avisa con los números y se quita solo.
- Pegar un código de PoB2 de la 1.0 ya no da el aviso del árbol, pero «Editar
  personaje» sigue diciendo «Incompatibilidad de versión… analizando con
  0.5.5» hasta que Luis cambie `DEFAULT_PATCH` en Render.
- Un personaje importado de PoB2 que marca su árbol a mano en la web ya no se
  queda con «árbol 1.0» apuntado mientras su parche sea 0.5.5
  (`treeVersionAfterEdit`): antes la web le pedía convertir la build en PoB2.

**3. Gemas** (consejero de gemas, revisión rápida, Mentor). Desde el 3-12
salen de **los archivos del juego**, no de poe2db: se leen en cuanto el parche
esté en los servidores de GGG.

```
npm run data:gems
npx vitest run tests/unit/statDescriptions.test.ts tests/unit/supportGemAdvice.test.ts tests/unit/supportGemAdvisor.test.ts
```

Si ese día se toca el texto de una guía por acto, después: `npm run data:guides`
(el Mentor lee las guías de `server/data/guideKnowledge.json`).

- Un solo comando escribe los dos idiomas (`gems.es.json` y `gems.en.json`)
  en unos 40 segundos. La primera línea dice la versión del juego leída: si no
  es la del parche, darla a mano (`npm run data:gems -- --patch 1.0.0.X`).
- Al acabar dice qué gemas son nuevas, cuáles ya no están y cuáles cambian de
  texto. Si salen gemas «que ya no están», mirar que el juego las ha quitado
  de verdad antes de subir.
- **«fuera: N gemas que no se tallan y no están en scripts/lib/gemRoster.ts»**
  es la lista a mirar el día 11: el juego guarda en sus archivos gemas a
  medio hacer junto a las de verdad y no las distingue. Entran solas las que
  se tallan, las de linaje y las de ascendencia. Si en esa lista hay una gema
  nueva de verdad (un ataque básico de un arma nueva, la habilidad de un
  único nuevo), apuntar su identificador en `scripts/lib/gemRoster.ts` y
  repetir.
- Para ver de dónde sale cada línea de una gema, sin escribir nada:
  `npm run data:gems -- --explain Herald_of_Ash` (`--en` para el inglés).
  Para probar sin tocar los archivos de la web: `-- --out .tmp/gemas`.
- **Si falla con «el esquema aún no conoce este parche»**, o con «la columna
  sin nombre de SkillGems ya no marca las gemas de espíritu»: la herramienta
  (`pathofexile-dat`) aún no está al día con las tablas nuevas. Mientras,
  vale el script antiguo, que lee poe2db (unas 930 visitas por idioma, 4
  minutos): `npm run data:gems:poe2db` y `npm run data:gems:poe2db -- --en`.
  Repetir con el nuevo cuando funcione.
- **Botones de habilidad de Duelista y Sombra: hechos el 8-12 con el avance
  de poe2db** (ver «Repaso del 8-12 a la 01:10» en el «4 bis»). Los grupos
  «Espada», «Daga» y «Trampa» ya están en `shared/skillChoice.ts` y las dos
  clases tienen el suyo en `CLASS_STARTER_GROUP`. Al regenerar las gemas con
  la 1.0 saltarán dos pruebas a propósito:
  1. `tests/unit/gemPreview.test.ts`, «el avance sobra»: borrar
     `server/data/gemsPreview.json` (el código que lo lee puede quedarse: sin
     archivo no hace nada).
  2. `tests/unit/clasesUnoCero.test.ts`, «grupos de tallado nuevos: …», solo
     si el juego llama a esos grupos de otra forma: cambiar los tres nombres
     en `WEAPON_GROUPS`, `GROUP_LABEL`, `WEAPON_WORDS`, `CLASS_STARTER_GROUP`
     y `CLASS_SECOND_GROUP`, y en `server/mentor/gameQuestions.ts`.
  Después, recorrer el alta en móvil con las dos y mirar que las primeras
  habilidades de cada una son las del juego (el avance decía: Duelista →
  Bloodied Blade, Charged Slash, Engage, Sand Scour; Sombra → Ethereal Knives,
  Shroud, Viper Strike).
- Una línea en inglés dentro del archivo español = el juego aún no la ha
  traducido (el 3-12 pasaba con las tres «Retirada»). No es un fallo.

**3 bis. Textos del juego que cita el Mentor** (qué hace cada moneda básica y
qué son la armadura, la evasión, los frascos, las resistencias…). Desde el
3-12 salen de **los archivos del juego**, no de poe2db: se pueden leer en
cuanto el parche esté en los servidores de GGG, sin esperar a nadie.

```
npm run data:texts
npx vitest run tests/unit/firstDayQuestions.test.ts tests/unit/basicsQuestions.test.ts
```

- El script coge solo el número de versión (el que publica RePoE). Si aún no
  lo trae, darlo a mano: `npm run data:texts -- --patch 1.0.0.X`.
- **Si falla con «el esquema aún no conoce este parche»:** un parche grande
  cambia las tablas del juego y la herramienta (`pathofexile-dat`) tarda unas
  horas en ponerse al día. Mientras, vale el script antiguo, que lee poe2db:
  `npm run data:texts:poe2db`. Repetir con el nuevo cuando funcione.
- Trae también la tabla de cuánto oro cuesta devolver una pasiva a cada nivel
  (la respuesta a «¿puedo cambiar las pasivas?») y por cuánto se multiplica
  en la ascendencia. Si el juego las quita o las cambia de sitio, el script
  falla y lo dice.
- Escribe `server/data/gameTexts.json` (18 monedas y 16 palabras clave, en
  español y en inglés). Si una moneda o una palabra clave ya no existe, el
  script falla y dice cuál: quitarla de la lista de `scripts/refresh-game-texts.ts`
  y de `server/mentor/firstDayQuestions.ts`.
- Mirar el cambio con `git diff server/data/gameTexts.json`: es lo que el
  Mentor dirá entre comillas.
- A mano, en `server/mentor/firstDayQuestions.ts`: la respuesta de «¿qué hago
  cuando acabe la campaña?» (cita la guía del último acto y nombra la
  ventanita y los tres interludios) y las notas del oro de poe2db
  (`POE2DB_GOLD_NOTES`, con su fecha).
- Después, gratis: `npx tsx scripts/mentor-primer-dia.ts` y leer las 30
  respuestas.

**3 bis-2. Iconos del juego (desde el 8-12).** La web enseña el icono de cada
moneda, runa, gema o único junto a su nombre: en las respuestas del Mentor, en
la Academia de crafteo, en las listas de gemas y en cada pieza de equipo
(`ItemArtwork`: el único por su nombre, lo demás por su base; si no la conoce,
queda la silueta). No guarda imágenes; guarda
dónde está cada una (`server/data/itemIcons.json`):
- monedas, runas, esencias…: la dirección en el servidor de GGG, que da
  poe.ninja en sus listas de intercambio;
- gemas, únicos y equipo: la ruta del dibujo dentro del juego
  (`ItemVisualIdentity`), que el navegador pide a `image.ggpk.exposed`, el
  servicio de la comunidad que RePoE recomienda a quien hace herramientas.

Los únicos llevan su nombre del juego en español desde el 8-12 (columna
`Text2` de `Words`; antes se leía `Text`, que es siempre inglés). Con esa
lista Mercado traduce lo que escribe el jugador («Orbe de alquimia», «Abrazo
de avaricia») y la tabla contesta en español (`finder.names`,
`src/lib/marketNames.ts`). Las guías de los actos también llevan iconos. La
lista de poe.ninja cambia de un día a otro (lo que se comercia): es normal que
entren y salgan unas decenas.

**Precios de Mercado (8-12 tarde).** Esa misma lista dice a Mercado en qué
lista de poe.ninja buscar cada objeto: una runa en «Runes», una esencia en
«Essences» (`exchangeListOf` en `server/services/poeninja.ts`). Un objeto de
intercambio nuevo de la 1.0 no tendrá precio hasta repetir `data:icons`. Los
únicos se buscan en seis listas («UniqueWeapons», «UniqueArmours»,
«UniqueAccessories», «UniqueFlasks», «UniqueJewels», «UniqueCharms»); el 8-12
poe.ninja las tenía vacías en Standard, así que **el día 11 hay que probar un
único con la liga nueva**. Ese día se arregló también que solo tuvieran precio
el divino, el exaltado y el caos: poe.ninja pasó los nombres de `core.items` a
`items`.

Repetir `npm run data:icons` cuando el juego esté al día (después de
`data:gems` y `data:items-en`, porque solo guarda las gemas y bases que la web
ya conoce); con la liga nueva ya en poe.ninja,
`npm run data:icons -- --league "<liga>"`. Si un dibujo cambia, el icono viejo
se esconde solo. El script falla sin tocar nada si poe.ninja devuelve menos de
150 o si las tablas del juego dan menos de 300 gemas.

**3 bis-3. Notas oficiales del parche, leídas el 8-12.** GGG publicó ese día
«Content Update 1.0.0» en `pathofexile2.com/community/post/683` (categoría
«Patch Notes», no «News»). Copia en `.tmp/dia-1.0/notas-1.0.txt` (fuera de
git). Las citas que usa la web: `PATCH_NOTES_1_0` en
`server/mentor/officialOneZero.ts`. **Corregido con ellas:**
- El veneno dura 4 segundos, no 3 (la traducción de poe2db decía 3).
- Deshacer una gema: lo hace el Encapuchado, por oro, con gemas de habilidad
  y de asistencia. Ya no sale de la wiki.
- Asistencias retiradas (`shared/retiredSupports.ts`), ya con las frases
  oficiales: «Branching Fissures» (no «Forked»), «Inexorable Critical I y II»
  (no «Pitiless»), «Fire Penetration II» sin conversión, y seis familias que
  faltaban (Alignment, Barbs III, Crackling Barrier, Execrate, Reinforced
  Totems, Syzygy).
- «Molten Tenet» no es nuevo: es «Infernoclasp» rehecho. Los cinturones dan
  1-2 huecos de vial, no 1-3.
- Las notas escriben «Varric»; la web del lanzamiento, «Varek». El Mentor
  dice Varek, entiende los tres nombres y lo cuenta en el detalle.
- El banco se llama «Forgemaster's Bench» (más arriba pone «Master Smith's
  Bench», de la traducción).

**Sigue sin confirmar, porque las notas no lo nombran:** los nodos de las
cuatro ascendencias nuevas, los nombres de zonas y jefes de los actos 5 y 6,
las seis monedas nuevas (y sus niveles 64 y 65), dónde está Varek y qué da.
**Falta por datos:** las notas nombran habilidades que el avance de gemas no
trae (Duelista: Eviscerate, Gladiator's Prowess, Sandblast, Seething Metal,
Shock and Awe, Skewer; Sombra: Cobra Lash, Jagged Edge, Viper's Bite,
Weaver's Trap; además Spirits of Solerai y Soul Rend). Llegan con
`npm run data:gems`. Las notas dicen que el árbol «will be available shortly
before release».

**«¿Qué cambia en mi clase?» (8-12 tarde, `server/mentor/ascendancyOneZero.ts`):**
el Mentor cuenta el apartado «Ascendancy Changes» de las notas, nodo a nodo:
19 ascendencias con cambios y 4 que las notas no nombran. Con el personaje
cargado contesta de SU ascendencia. Las frases, tal cual, están en
`server/data/oneZeroAscendancyNotes.json` (las corta
`.tmp/dia-1.0/ascendencias-notas.mjs` de la copia de las notas). **El día 11:**
los nodos y habilidades nuevos van en inglés entre comillas («Loyal Pack»,
«Dominion of Blood», «Order of the Keepers»…): con los archivos del juego ya
en 1.0, sacar su nombre en español (tabla `PassiveSkills`; guion de ejemplo en
`.tmp/dia-1.0/nodos-ascendencia.mts`) y ponerlo en `ASCENDANCY_CHANGES_1_0`.
Si GGG edita las notas, repetir el corte.

**Filtro de botín (8-12 tarde, `server/mentor/lootFilter.ts`):** el Mentor
explica qué es y dónde se elige. **El día 11**, con el juego puesto, mirar que
la opción sigue en Opciones → Juego → «Filtro de objetos» (hoy sale del LÉEME
de NeverSink y de los textos del juego 0.5.5.10).

**Para el novato, ya contado por el Mentor (8-12, `server/mentor/oneZeroChanges.ts`):**
escudos partidos en tres clases («Tower Shields», «Crest Shields», «Targes»;
los Targes dan «Parry»), frascos (lo que sube es lo que dan el árbol y el
cinturón), casi todo el crítico fuera del árbol, sangrado 30 % y 8 s en
monstruos, quemadura 5 s, compañeros que reviven a los 15 s, «Death Recap»,
nombres de objeto en inglés como opción, macOS, y los nombres nuevos: tres
habilidades (Galvanic Shards → Shockburst Shards, Shockburst Rounds → Galvanic
Rounds, Mirage Archer → Projected Mirage) y 29 asistencias
(`RENAMED_SUPPORTS_1_0`). Cada respuesta lleva su frase de las notas; salta solo
si la pregunta habla de un cambio («¿han cambiado los frascos?», no «¿qué
frasco me pongo?»).

**El día 11, con las gemas ya regeneradas** (`npm run data:gems`): los nombres
nuevos pasan a estar en español en los datos. Repasar entonces ese archivo:
poner el nombre nuevo en español, y quitar «la ficha de esta web sigue siendo
la de antes». La prueba «cada asistencia de la lista existe hoy con ese
nombre» se salta sola cuando las gemas dejan de ser 0.x. Con el árbol nuevo,
quitar también «El árbol de esta web sigue siendo el de antes» (se quitó solo
el 11-12: desde ese día mira el árbol cargado, no el parche de la web).

**Niveles de gema de hechizo (8-12, `answerSpellGemLevels`):** el Mentor ya
cuenta el recorte con cita: báculo +4 a todas (antes +6) y +5 a una etiqueta
(antes +7); varita +3 y +4 (antes +4 y +5); foco +1 (antes hasta +2). Ojo con
el nombre: el juego en español llama «Báculo» al «Staff» de hechizos y
«Bastón» al «Quarterstaff» de golpear; el Mentor entiende «bastón» y lo aclara.
**El día 11**, con `npm run data:item-mods` regenerado, comprobar que «¿qué
báculo me compro?» ya da +4 y no +6 como tope.

**Sigue sin contar:** qué separa a «Tower Shields» de «Crest Shields»: las
notas no lo dicen.

**3 ter. Lo que el Mentor cita del foro oficial** (`server/mentor/officialSources.ts`:
el anuncio de la 1.0, el comercio y con quién se devuelven las pasivas).

- **«¿Qué clases nuevas trae la 1.0?»** contesta hoy «anunciado». Desde el
  11-12 dice sola «que salía el 11 de diciembre»; cuando el parche de la web
  pase a 1.x deja de salir el anuncio y vuelve el «esto aún no lo sé». Ese día
  hay que escribirla de nuevo con datos: las clases ya estarán en el árbol
  (paso 2). **En la rama `web-1.0` ya está escrita de nuevo (66dedf4, 7-12),
  en borrador:** «¿Qué trae la 1.0?» da un resumen de cuatro líneas con el
  detalle plegado, antes y después del 11 y con los datos ya en 1.x; ver
  el «4 bis». **Duelista y Sombra ya están** en las siete listas de clases de
  la web, en la rama `web-1.0` (las vigila `tests/unit/clasesUnoCero.test.ts`),
  y en `BASE_CLASSES` del overlay (rama `ventanita-1.0`). Ese día falta solo
  **sus ascendencias en español**, con los nombres del juego:
  `ASCENDANCY_SPANISH` (`shared/classNames.ts`) y `ASCENDANCY_FROM_SPANISH`
  (`shared/pobBuild.ts`). Las notas traducidas dicen Knight y Master-at-Arms,
  Assassin e Infiltrator (el 7-12 por la mañana decían «Weapon Master» y
  «Stalker»; poe2db los corrigió ese mismo día, e «Infiltrator» coincide con
  el anuncio de GGG). La página sigue avisando de que es traducción de las
  notas chinas: los nombres nuevos pueden cambiar.
- **El comercio** sale de unas preguntas frecuentes de agosto de 2025. Leer
  las notas de la 1.0 en pathofexile.com/forum: si cambian el precio de la
  pestaña de mercader, si dan una gratis o dónde se cobra, corregir la
  respuesta (`answerTrade`) y su fuente.
- **Devolver pasivas:** comprobar en las notas que sigue siendo el
  Encapuchado y que su misión sigue en el acto 1.
- **Las baryas de Yoon y Rangeen y el vial de agua sagrada**
  (`server/mentor/questItems.ts`, interludio 2): dejan de contestarse solas
  cuando el parche de la web pase a 1.x. Si las notas confirman que los
  interludios se van, borrar el archivo; si se quedan (o pasan al final del
  juego), repasar dónde están y volver a activarlo.
- El foro se lee sin navegador (`curl` con un `User-Agent` de navegador);
  pathofexile2.com no, pide JavaScript.

**4. Path of Building 2 en la web** («Tus números con PoB2», el editor del
árbol y «Exportar a PoB2»). Cuando PoB2 publique su versión para la 1.0
(suele ser el mismo día o al siguiente), y **después del paso 3**:

```
npm run data:pob -- --latest
npm run data:items-en
npx vitest run tests/integration/pobEngine.test.ts tests/unit/pobBuild.test.ts
```

- `data:pob` descarga PoB2, lo pasa a Lua 5.2, lo arranca en Node y calcula
  una build de prueba: si algo falla, no escribe nada. El resumen dice
  cuántas clases y gemas trae. `--latest` es la rama de desarrollo de PoB2.
- La descarga es grande: no lanzarla con Luis jugando o en directo.
- Si PoB2 aún no tiene el árbol de la 1.0, el motor sigue con el 0.5 y los
  códigos nuevos dan números raros: esperar a su versión.
- `data:items-en` rehace la traducción de objetos en español (modificadores,
  bases y únicos). Desde el 3-12 sale de **los archivos del juego**, no de
  poe2db: no espera a nadie y tarda unos segundos. La primera línea dice la
  versión leída; si no es la del parche, `npm run data:items-en -- --patch 1.0.0.X`.
- Su resumen dice qué traducciones son nuevas y cuáles «ya no están». Las que
  el juego ha cambiado de redacción se conservan solas mientras su inglés
  siga existiendo (son objetos que el jugador pegó con el texto de antes).
  Si las que «ya no están» son cientos, algo ha cambiado en las tablas del
  juego: no subir. Con `-- --informe` deja el detalle en `.tmp/datos/objetos-*.txt`.
- Avisos a mirar ese día: **«la clase X tiene N bases y no está en la lista de
  equipo»** (un tipo de objeto nuevo: añadirlo a `EQUIPMENT` en el script si
  se equipa) y **«conversor … sin conocer»** (una forma nueva de escribir un
  número: añadirla a `converter` en `scripts/lib/statDescriptions.ts`).
- **Si falla con «el esquema aún no conoce este parche»**: como en el paso 3,
  vale mientras el script antiguo (`npm run data:items-en:poe2db`, 63 páginas
  de poe2db en dos idiomas, 2 minutos).
- **Emociones líquidas** (planificador de emociones): `npm run data:emotions`.
  Desde el 3-12 sale también de los archivos del juego (tabla
  `LiquidEmotionOutcomes`) y su resumen dice qué textos cambian, cuáles son
  nuevos y cuáles ya no están. Si la tabla ha cambiado de forma, falla en vez
  de escribir a medias; de red queda `npm run data:emotions:poe2db`. Después:
  `npx vitest run tests/unit/craftingPlanners.test.ts`.

**4 bis. Fuera los interludios (ramas preparadas el 7-12).** Las notas del
parche 1.0.0 en poe2db (traducidas de las de Tencent) dicen que la 1.0 quita
los interludios y trae los actos 5 y 6. Hasta el 11 el juego sigue en 0.5:
nada de esto se sube antes.

- **Web:** rama `web-1.0` (worktree `../exile-copilot-web-10`). Quita los
  interludios de las guías del acto 1 y del 4, de la ficha del overlay y de
  las respuestas del Mentor («¿qué hago al acabar la campaña?», «¿cuánta
  resistencia necesito?»). Los actos 5 y 6 salen con su penalización de
  resistencias «sin confirmar». Fusionar en main cuando salga el parche,
  pasar `npx vitest run` y `npm run build`, y subir.
- **Overlay:** rama `ventanita-1.0` (worktree `../exile-copilot-ventanita-10`),
  sobre la 0.1.20. La guía acaba en el acto 4 («✓ Acto 4 hecho: aquí termina
  la guía. De los actos 5 y 6 aún no hay.»), en las zonas nuevas dice «Acto 5:
  aún sin guía» y al llegar al 5 avisa de lo que quedó del 4. Subir la versión
  a 0.1.21 y publicar como siempre.
- **Mirar en un registro de la 1.0** (el Client.txt de alguien que llegue al
  acto 5) cómo se llaman sus zonas. El overlay supone `G5_…` y `G6_…`, como
  los actos 1 a 4. Si no, cambiar `unguidedActOf` (`overlay/src/progress.ts`).
- **La penalización de resistencias de los actos 5 y 6:** mirarla en el juego
  (el aviso al entrar en cada acto) y poner la cifra en lugar de «sin
  confirmar»: tarjeta de `actOne.ts` y `actOneEn.ts`, `GUIDE_RESISTANCES`
  (`server/mentor/basicsQuestions.ts`) y sus pruebas. Con la cifra en la
  guía, el overlay avisa solo al entrar en el acto 5.
- La guía de Steam (`docs/promo/guia-steam-acto-1.md`) ya dice «Actos 5 y 6:
  sin confirmar»: Luis la pega en Steam.
- Si main o `ventanita-guia` reciben commits antes del 11, rebasar las dos
  ramas encima antes de fusionar.
- **Más cosas de esas notas, por confirmar con las oficiales de GGG**
  (leídas enteras el 7-12; nada de esto está hecho salvo que lo diga):
  - **Viales (charms): 6 huecos, antes 3.** La web no dice el número en
    ningún texto. **Hecho en `web-1.0` (c113a4b, 7-12), sin publicar:**
    «Charm 4» a «Charm 6» ya se leen y se escriben (`SLOT_MAP` en
    `server/adapters/pobXml.ts` y `SLOT_NAMES` en `shared/pobBuild.ts`,
    prueba en `tests/unit/pob.test.ts`). Los nombres son supuestos, por
    seguir la serie: con PoB2 al día (paso 4), comprobar que los llama así.
  - **Veneno, sangrado y rotura de armadura:** se retiran las asistencias
    Poison I-III, Bleed I-IV y Armour Break I-III; el árbol, las joyas y
    los corruptos ya no dan probabilidad de envenenar; el veneno dura 3 s
    (antes 2). Lo del árbol llega solo con los datos (pasos 2 y 3).
    **Las asistencias, hecho en `web-1.0` (67a2365, 7-12), sin publicar:**
    las notas retiran unas cuarenta («Can no longer be obtained»), no solo
    esas diez: también las tres penetraciones, Ataques rápidos III,
    Retención II y III, Mixtura… La lista, con la frase de cada una, está
    en `shared/retiredSupports.ts`. Como los archivos del juego pueden
    seguir trayéndolas, la web las quita de todo consejo
    (`supportCandidates`) y, si preguntan por una, el Mentor dice «ya no se
    consigue desde la 1.0» y qué pasa con las que ya se tengan cuando las
    notas lo dicen. Pruebas: `tests/unit/retiredSupports.test.ts`; toda la
    batería (2288) y el build pasan. A la arquera de Luis no le cambia
    nada: sus flechas ya envenenan solas y no llevaba ninguna retirada.
    **El 11:** 1) repasar la lista con las notas de GGG; 2) regenerar las
    gemas el mismo día que se fusiona la rama: hasta entonces fuego, hielo
    y rayo se quedan sin su penetración aconsejada, porque la nueva
    («Elemental Penetration») aún no está en los datos; 3) tres nombres de
    las notas no están en los datos de la 0.5.5 («Forked Fissures»,
    «Catha's Brilliance», «Pitiless Critical»): mirar si aparecen; 4) las
    unas treinta asistencias que cambian de nombre llegan con los datos;
    5) la regla de «probabilidad de envenenar» (línea 100 de
    `shared/supportGemAdvice.ts`) se queda: «Poison Spores» la sigue dando.
    Para repetir la comprobación con la arquera:
    `.tmp/luis/retiradas-web10.mts`, lanzado desde el worktree.
  - **Seis mapas se pueden fallar** (si mueres no se repiten): The Jade
    Isles, Sacred Reservoir, Derelict Mansion, Sealed Vault, The Patriarch
    Halls y The Matriarch Halls. **Hecho en `ventanita-1.0` (f35ca23,
    7-12), sin publicar:** en esos seis la ficha del jefe añade «Ojo: si
    mueres aquí, pierdes el mapa.» y la línea minimizada lleva «1 intento».
    La lista es `ONE_TRY_MAPS` de `overlay/src/endgame.ts`; los códigos se
    cruzaron con los nombres en inglés de los archivos del juego (Sacred
    Reservoir es `MapCavernCity`, «Reservorio sagrado», no `MapReservoir`).
    **Por confirmar el 11 con las notas oficiales de GGG:** que son esos
    seis y no otros, que se falla con una sola muerte, y si vale también en
    los salones de la misión (`MapMothersoul_…_Quest`, hoy avisan). Tras
    `npm run datos`, la prueba «los mapas que se pueden fallar» de
    `tests/unit/ventanitaFinal.test.ts` salta si un código o un nombre ha
    cambiado. Si la ficha del jefe está apagada en los ajustes, no avisa.
    **Repasado el 7-12 a las 11:20:** GGG aún no había publicado las notas
    de la 1.0 (lo último, 0.5.5h del 18-11). Las de poe2db, bajadas otra
    vez, dan los mismos seis y la misma frase («If you die in them, you
    will not be able to attempt them again»). Sigue sin confirmar.
  - **Los jefes de cada mecánica dan 3 puntos de atlas, antes 6**
    (Expedición no cambia). Los textos del atlas del overlay salen de los
    archivos del juego (`npm run datos` en `overlay/`).
  - **Acto 1:** «En busca de la forja» la da Renly antes, y a Una se la
    llama directa al Enredo sombrío sin volver a Sierraclara. La guía no
    dice nada que quede viejo (mirado el 7-12): comprobarlo al jugar.
  - **El banco de reforja cambia de nombre** («Master Smith's Bench») y
    cambian aleaciones, Flux y orbes de fractura: nombres en español, con
    los textos del juego.
  - **Liga «Conquerors of Wraeclast»** (Warrick, alijos de suministros en
    las zonas de la campaña, tropas, castillos). **Respuesta del Mentor
    escrita en `web-1.0` (df90c64, 7-12), en borrador:** contesta a «¿qué
    es la liga nueva?», «¿quién es Warrick?» y «¿qué hago con los
    suministros?» con cuatro líneas y el detalle plegado
    (`server/mentor/leagueOneZero.ts`, prueba
    `tests/unit/leagueOneZero.test.ts`). De GGG solo sale el nombre de la
    liga; lo demás, de las notas traducidas de poe2db, y el detalle lo
    dice. **El 11, con las notas oficiales delante:** 1) comprobar que se
    llama Warrick y que los alijos son como dice; 2) poner los nombres del
    juego en español (hoy «suministros» y «Waystones» son míos); 3) cambiar
    las citas y la fuente por el hilo del foro, con su fecha, y quitar el
    aviso de «no son las notas de GGG»; 4) rellenar lo que hoy contesta
    «aún no lo sé»: dónde está Warrick y qué da por los suministros.
  - **«¿Qué trae la 1.0?», resumen del Mentor. Escrito en `web-1.0`
    (66dedf4, 7-12), en borrador, sin publicar.** Cuatro líneas (fecha y
    gratis, actos 5 y 6 sin interludios, Sombra y Duelista, la liga) y el
    detalle plegado: zonas y jefes de los actos nuevos, las cuatro
    ascendencias en inglés, armas nuevas, 6 huecos de vial, veneno, los
    seis mapas y los personajes del acceso anticipado. Empieza por lo que
    se pregunta (clases, actos o todo). Sustituye a la respuesta de
    «anunciado». Archivo `server/mentor/oneZeroSummary.ts`, prueba
    `tests/unit/oneZeroSummary.test.ts`. Del anuncio de GGG salen la fecha,
    que pasa a ser gratis, los actos, las clases y el nombre de la liga; lo
    demás, de las notas traducidas, y el detalle lo dice. Probado con
    `pregunta-web10.mts` (es, en y web), 445 pruebas del Mentor y
    `npm run build`; **no se ha mirado en el navegador**. **El 11, con las
    notas oficiales:** 1) repasar cada cita de `ONE_ZERO_NOTES_TRANSLATED`;
    2) ascendencias en español con los nombres del juego; 3) fuente = hilo
    del foro y fuera el aviso de «no son las notas de GGG»; 4) mirarlo en
    la web antes de subir.
- **Textos escritos a mano que las notas dejan viejos (buscado el 7-12 en
  `web-1.0` y `ventanita-1.0`).** Casi nada:
  - **Guía del acto 3:** «Mesa de reforja» / «Reforging Bench»
    (`src/guides/actThree.ts` líneas 143 y 145, `actThreeEn.ts` 125 y 127).
    Cambia de nombre; el nuevo, con los textos del juego. Sin tocar.
  - **Asistencias retiradas** (Veneno, Sangrado, Rotura de armadura y
    otras): hecho en `web-1.0` (67a2365), ver arriba.
  - **Objetos de misión del interludio 2** (`server/mentor/questItems.ts`):
    sigue en la rama; se calla solo con el parche en 1.x. Borrarlo (paso
    «3 ter»).
  - **Limpio, sin nada que cambiar:** puntos de atlas por jefe (ni la web
    ni el overlay dicen la cifra), número de viales, sangre corrupta,
    marchitamiento, debilidad crítica, «corta distancia», empalar, rotura
    de armadura, runas (la guía solo cita la resistencia de la runa
    desértica en armadura, que no cambia), clases de escudo y gemas de
    espíritu. En el overlay los interludios están apagados con un
    interruptor (`INTERLUDES` en `overlay/src/progress.ts`), no borrados.
- **Repaso de todo el «4 bis», 7-12 a las 11:30** (foro y poe2db a la vez).
  El foro de GGG sigue sin notas de la 1.0: en «Patch Notes» lo último es
  0.5.5h (18-11) y en «Announcements» no hay hilo de la liga. Todo sale de
  poe2db (`/us/Version_1.0.0`, traducción de las notas chinas). No hubo que
  cambiar código en ninguna de las dos ramas.
  - **Igual que el 7-12 por la mañana, letra por letra (poe2db):** las
    nueve frases de la liga que cita el Mentor; los seis mapas y su frase;
    fuera los interludios y sus seis misiones; actos 5 y 6; 6 huecos de
    vial; veneno a 3 s y fuera Poison I-III, Bleed I-IV y Armour Break
    I-III; 3 puntos de atlas por jefe de mecánica (Expedición no cambia);
    «Master Smith's Bench»; Renly y Una en el acto 1; «Infiltrator» y
    «Master-at-Arms».
  - **Sigue sin decirlo ninguna fuente:** dónde está Warrick; qué da por
    los suministros; si los salones de la misión (`_Quest`) también se
    fallan; la penalización de resistencias de los actos 5 y 6; cómo se
    llaman sus zonas en el registro; ningún nombre en español (la página
    `/sp/Version_1.0.0` de poe2db está en inglés; `/us/Warrick` no existe).
  - Dato nuevo: la tabla de ligas de poe2db (`/us/League`) pone la liga con
    fecha 12-12-2026. El Mentor dice «11 de diciembre (hora del Pacífico)»,
    que es lo que anunció GGG: no se toca.
  - Copia de las notas de hoy, en texto, para comparar el día 11:
    `.tmp/notas-1.0/poe2db-us-2026-12-07-1129.txt` (no va a git). Para
    preguntar al Mentor de la rama: `.tmp/luis/pregunta-web10.mts`, lanzado
    desde el worktree.
- **Repaso del 7-12 a las 22:30** (pedido por Luis: «el parche está en
  poe2db»). Qué hay y qué no, para no repetirlo:
  - **Las notas de poe2db**, iguales letra por letra que la copia de las
    22:13 (`.tmp/notas-1.0/poe2db-us-2026-12-07-2213.txt`).
  - **poe2db tiene páginas de avance de la 1.0**, enlazadas en su portada:
    `/us/Conquerors_of_Wraeclast_gems` (96 gemas, con etiquetas y
    descripción, en inglés también en `/sp/`), `_uniques`, `_items`,
    `_league`, `/us/Act_5`, `/us/Act_6`, `/us/Duelist`, `/us/Shadow` y una
    ficha por habilidad nueva (`/us/Cyclone`…). Las fichas de ascendencia
    avisan «not official, could be fake».
  - **Los listados que leen nuestros scripts siguen en 0.5.5:**
    `/us/Skill_Gems` y `/us/Support_Gems` no traen ninguna gema nueva
    (ni Cyclone ni Elemental Penetration; Poison I sigue). Probado:
    `npm run data:gems:poe2db` solo añade Demon Magus y Shroud y pierde 28
    asistencias sin atributo. **No sirve; el archivo se dejó como estaba.**
    Los servidores de GGG siguen en 0.5.5.10 (`version.txt` de RePoE).
  - **Sigue sin estar en ningún sitio:** los códigos de zona de los actos 5
    y 6, su penalización de resistencias, «Master Smith's Bench», los tres
    nombres que faltaban (Forked Fissures, Catha's Brilliance, Pitiless
    Critical: 404) y el español de las gemas nuevas.
  - **Fuente oficial nueva: la web del juego.** `pathofexile2.com/fullrelease`
    y `/es/fullrelease` (piden JavaScript: con el navegador, no con `curl`).
    De ahí, **hecho en main, sin subir:** el personaje de la liga se llama
    **Varek**, no «Warrick» (eso era de la traducción; el Mentor dice Varek
    y entiende los dos), y las cuatro ascendencias en español: **Caballero,
    Maestro de armas, Asesino e Infiltrado** (`FULL_RELEASE_PAGE` en
    `server/mentor/officialSources.ts`, `ASCENDANCY_SPANISH`,
    `ASCENDANCY_FROM_SPANISH`). El resumen dice «24 zonas» (la web) y no
    «más de 24» (las notas). Los suministros y las versiones de la liga
    siguen saliendo solo de las notas traducidas, y el detalle lo dice.
  - **El 11 queda:** todo lo de datos (pasos 2, 3, 3 bis y 4), el nombre
    del juego para «suministros», dónde está Varek y qué da, y mirar que
    PoB2 escribe «Master-at-Arms» así.
- **Repaso del 7-12 a las 23:40** (Luis pegó el encargo del día 11 cuatro
  días antes). Ninguna fuente de datos ha cambiado; no se tocó código.
  - **Hora del lanzamiento** (cuentas atrás de la portada de poe2db):
    servidores cerrados el **11-12 a las 08:00** (hora de Luis, 07:00 UTC,
    «1.0 Realm down») y lanzamiento a las **20:00** (19:00 UTC). Los datos
    del juego no pueden llegar antes de esa hora: no gastar un chat antes.
  - **RePoE** 0.5.5.10 (último commit, 29-11). **GGG, árbol:** 0.5.5
    (bd87e651). **PoB2:** v0.23.1; ramas `beta` y `dev` sin nada de la 1.0.
  - **poe2db:** notas iguales letra por letra que las de las 22:13;
    `/us/Skill_Gems` sin Cyclone y `/us/Support_Gems` con Poison I.
    Enlace nuevo en la portada, `/passive-1.0/`: solo posiciones de nodos,
    sin nombres ni efectos; no sirve. `/sp/Cyclone` dice «Ciclón», pero es
    la gema a medio hacer de la 0.5.5 (su lista de asistencias aún trae
    Sangrado I-IV): no usarla. `Master_Smiths_Bench` y `Varek`, 404.
  - **Foro de GGG:** sin notas de la 1.0. Hilo nuevo de las 22:37,
    «0.5.5h Restart» (4023015): **acaban las ligas Runes of Aldur y
    Forbidden Rites** y los personajes pasan a Standard. poe.ninja sigue
    sirviendo Runes of Aldur (47 monedas a las 23:35): `DEFAULT_LEAGUE` no
    se toca hasta el 11. El foro da 403 con `-A "Mozilla/5.0"` a secas:
    hace falta un `User-Agent` de navegador entero.
  - **Web oficial** (`/es/fullrelease`): igual que a las 22:30.
- **Repaso del 8-12 a las 00:15** (Luis volvió a pegar el encargo del día
  11). Sin datos nuevos; no se tocó código. RePoE 0.5.5.10, árbol de GGG
  0.5.5, PoB2 v0.23.1, foro sin notas de la 1.0, notas de poe2db iguales
  línea por línea (960 de 960), web oficial igual. Dos cosas nuevas:
  - **poe.ninja ya solo lista Standard y Hardcore.** «Runes of Aldur» sigue
    contestando si se pide por su nombre (47 monedas), pero ya no sale en
    `/economy/leagues`. La web coge la primera liga de esa lista
    (`meta.leagues[0]`), así que **ya enseña Standard sola**, sin tocar
    Render. `DEFAULT_LEAGUE` solo es el respaldo y el valor de las
    importaciones: se cambia el 11, con la liga nueva. Ojo ese día: un
    perfil guardado con una liga que ya no está sale con el desplegable de
    liga en blanco (`CharacterSection.tsx`).
  - **poe2db, `/us/Support_Gems`:** ya mezcla unas 20 asistencias de la 1.0
    (Elemental Penetration, Conceal, Sandstorm, Find Weakness…) con las de
    la 0.5.5 (Poison I sigue). `/us/Skill_Gems` sigue sin Cyclone. Listado
    a medias y sin español: **sigue sin servir**; las gemas salen de los
    archivos del juego.
- **Repaso del 8-12 a las 00:30** (el encargo del día 11, pegado otra vez).
  Sin datos nuevos: RePoE 0.5.5.10, árbol de GGG 0.5.5, PoB2 v0.23.1, foro
  sin hilos nuevos (el último sigue siendo el 4023015), notas de poe2db
  iguales (967 de 967 líneas), `/us/Skill_Gems` sin Cyclone, web oficial
  igual, poe.ninja con Standard y Hardcore. **Hecho, en main sin subir:**
  - **La liga que ya terminó.** El desplegable no salía en blanco: enseñaba
    «Runes of Aldur» en gris, sin explicar nada, y los precios se seguían
    pidiendo a esa liga. Ahora la ficha avisa («ya terminó, elige tu liga;
    mientras tanto los precios salen de Standard»), los precios pasan a la
    primera liga en curso y, si el jugador elige liga en la ficha, los
    precios la siguen (`shared/leagueStatus.ts`; `/api/meta` dice
    `leaguesLive`, y con la lista de reserva sin red no se afirma nada).
  - **El 11, mirar:** que la liga nueva sale la primera en poe.ninja (la
    web coge `leagues[0]` para los precios de quien venga con la liga
    vieja). Si saliera Standard delante, cambiar ese orden.
- **Repaso del 8-12 a la 01:10: las gemas nuevas, del avance de poe2db.**
  Luis: «el parche está en poe2db». Las fuentes de datos seguían igual (RePoE
  0.5.5.10, árbol 0.5.5, PoB2 v0.23.1, foro sin hilos nuevos, notas iguales),
  pero la página de avance `poe2db.tw/us/Conquerors_of_Wraeclast_gems` tiene
  90 gemas nuevas con nombre, etiquetas, arma, nivel de tallado («Tier») y
  texto, y hasta ahora no se usaba. **Hecho, en main sin subir:**
  - `npm run data:gems:avance` (`scripts/refresh-gem-preview.poe2db.ts`) lee
    esa página y escribe `server/data/gemsPreview.json`: 64 habilidades y 26
    asistencias. Las etiquetas pasan a español con la tabla `GemTags` del
    juego. Se saltan las 6 fichas de la 0.5.5 que la página repite.
  - `server/advice/gemPreview.ts` las añade a las del juego al cargar
    (`loadGemData` y `loadEnglishGemLocale`), solo las que el juego no trae
    y solo mientras `gems.es.json` sea de una versión 0.x. Llevan
    `preview: true`.
  - **Duelista y Sombra ya tienen botones de habilidad** en el alta, en el
    árbol y en «Monta tu build» (grupos «Espada» 14, «Daga» 12, «Trampa» 8).
    El alta dice de la Sombra «Además tiene 8 habilidades de trampa»
    (`CLASS_SECOND_GROUP`). `CLASS_ANNOUNCED_START` queda vacía.
  - **Se dice que es un avance, sin ponerlo delante:** una línea bajo los
    botones del alta, al pie de «Monta tu build», en la tarjeta de asistencias
    y al final de las respuestas del Mentor que nombran una de esas gemas
    (`server/mentor/previewNotice.ts`).
  - **Límites, a propósito:** solo hay inglés (poe2db no las tiene en
    español; no se traduce a mano); las cifras son las del nivel de gema que
    se enseñó; las asistencias nuevas entran sin grado y las reglas no las
    aconsejan (el Mentor sí contesta «¿qué hace Elemental Penetration?»);
    26 habilidades no dicen nivel de tallado o arma y no salen en las listas
    (Intimidate, Blood Rage, los estandartes, las de ascendencia…); para una
    habilidad del avance las asistencias se eligen solo por etiquetas.
  - Probado: recorrido de una Sombra nueva en móvil (alta → Viper Strike →
    árbol → asistencias → «Monta tu build»), preguntas al Mentor en los dos
    idiomas, 2341 pruebas y `npm run build` con la IA apagada.
  - **Sigue sin estar en poe2db** (mirado otra vez): zonas de los actos 5 y 6
    (`/us/Act_5` enseña 0 zonas y misiones a medio hacer de la 0.5.5), el
    árbol con nombres (`/passive-1.0/` solo trae posiciones), y el español.
  - **El 11:** `npm run data:gems` y borrar `server/data/gemsPreview.json`
    (salta la prueba que lo pide). Ver el paso 3.
- **Repaso del 8-12 a la 02:00: lo demás que ya se puede contar de la 1.0.**
  Luis: «ponte las pilas que el parche sale el día 11». Leídas otra vez la
  página oficial del lanzamiento (abriendo sus pestañas, en español y en
  inglés), las preguntas frecuentes de GGG y las páginas de avance y de wiki
  de poe2db. **Hecho, en main sin subir:**
  - `server/mentor/officialOneZero.ts`: los textos de GGG en los dos idiomas
    (las cuatro ascendencias, sigilo, trampas, posturas, los cuatro cambios de
    clases, árbol, únicos, asistencias) y sus preguntas frecuentes (hora,
    tamaño, qué pasa con los personajes, cómo se entra en la liga).
  - `server/mentor/oneZeroPreview.ts`: el Mentor contesta ya «¿qué
    ascendencias tiene el Duelista?», «¿qué hace el Caballero?», «¿Asesino o
    Infiltrado?», «¿qué es el sigilo?», «¿cómo funcionan las trampas?», «¿qué
    son las posturas?», «¿qué cambia en el Mercenario?», «¿qué clases
    cambian?», «¿puedo deshacer una gema de asistencia?», «¿qué monedas nuevas
    hay?», «¿qué hace Scarlet Hide?», «¿qué únicos nuevos hay?», «¿qué hace
    Abyssus?», «¿a qué hora sale?», «¿se borran mis personajes?», «¿cuánto
    ocupa?», «¿qué hay en el acto 5?». En español y en inglés.
  - `npm run data:unicos:avance` (`scripts/refresh-unique-preview.poe2db.ts`)
    escribe `server/data/uniquesPreview.json`: los 17 únicos enseñados, en
    inglés.
  - Además: «¿cómo entro en la liga?» y «¿cómo funciona la liga?»; «soy
    duelista, ¿qué habilidad me cojo?» sin personaje; un Duelista o Sombra con
    personaje ya no oye «no sé tu clase» al preguntar por su ascendencia; el
    resumen «¿Qué trae la 1.0?» da la hora y ya no dice que de las clases
    nuevas no puede aconsejar; «sale/salió» cambia a las 19:00 UTC del 11, no
    a medianoche; el árbol dice «el Sombra», como GGG.
  - **De dónde sale cada cosa, y así lo dice el detalle plegado:** de GGG, lo
    de `officialOneZero.ts`. Del avance de poe2db (lo que GGG enseñó, en
    inglés): monedas y únicos. De la **wiki** de poe2db (jugadores, no GGG):
    los nodos del Caballero, lo poco de las otras tres ascendencias (dos
    llevan «not official, could be fake»), deshacer gemas («Gem Reshaping») y
    los nombres de zonas y jefes de los actos 5 y 6.
  - **El 11, con las notas oficiales:** 1) las ascendencias dejan de salir de
    aquí solas cuando el árbol las traiga (`ascendanciesOfClass`); mirar que
    la regla de siempre las enseña bien. 2) Contrastar lo de la wiki
    (`POE2DB_WIKI` en `oneZeroPreview.ts`) y borrar lo que estuviera mal. 3)
    Poner los nombres en español de las monedas, de «Gem Reshaping» y de las
    zonas. 4) Si el juego ya trae «Sigilo» y «Postura» entre sus palabras
    clave, gana su definición sola (van detrás de `answerKeywordDefinition`).
    5) `npm run data:unicos:avance` otra vez, o borrar el archivo si la web
    pasa a tener únicos de verdad.
  - Probado: 2370 pruebas y `npm run build` con la IA apagada; en la web, en
    móvil, dos preguntas (visitante y con una Sombra creada).
- **Repaso del 8-12 a las 15:00: GGG ha editado las notas.** (El encargo del
  día 11, pegado otra vez.) Las fuentes de datos, iguales: juego 0.5.5.10,
  árbol 0.5.5, PoB2 v0.23.1, poe.ninja solo con Standard y Hardcore, noticias
  sin nada nuevo. Lo que sí cambió: las notas (`/community/post/683`) llevan
  al final un desplegable, «Updates for 8th December», con esto:
  - **Únicos que cambian de nombre:** Keepers' Oblation → Benevolence, Dead
    Ringer → Graveturn Bell, Rod of Enervation → Sable Edge, Feast of Entropy
    → Vile Communion. «Aerisvane's Wings» pasa a llamarse «Pledge of
    Absolution» y «The Dancing Mirage», «Vow of Noama». Faltaba «Reworked
    Unique item: Candlemaker».
  - **Legionario gemita:** línea nueva de Arc (2 % por cadena, antes 3 %) y
    Snap pasa a «20% more Area of Effect».
  - **Acólito de Chayula:** nodo nuevo, «Herald of the Dreamer» (da «Herald of
    Chayula» y «Dreamer's Wrath»).
  - Contagion (una aclaración), desaparece la línea de Essence Drain y un
    arreglo de Supercharged Slam.
  - **Hecho:** copia nueva en `.tmp/dia-1.0/notas-1.0.txt` (la de la mañana,
    `notas-1.0-0812-manana.txt`); corte repetido
    (`server/data/oneZeroAscendancyNotes.json`: Arc, Snap y el nodo nuevo) y la
    ficha del Acólito en `ASCENDANCY_CHANGES_1_0` con su tercer nodo. La web no
    cita los únicos renombrados ni esas habilidades: nada más que tocar.
  - **El 11, lo primero:** comparar otra vez las notas con la copia, porque
    GGG las edita sin cambiar la dirección. Guardar el texto de la página con
    un receptor local (formulario `POST` a 127.0.0.1) y pasar `diff`; el
    resumen de GGG está en el desplegable del final. Los iconos de «Aerisvane's
    Wings» y «The Dancing Mirage» cambiarán de nombre solos con `data:icons`.
  - **El overlay 0.1.21 no se toca hasta el 11:** el juego sigue con
    interludios hasta que cierren los servidores (11-12, 08:00).
- Al acabar, borrar los dos worktrees. Su `node_modules` es un enlace
  (unión de Windows) a las carpetas de siempre: quitarlo con `rmdir` sin
  borrar lo de dentro, y después `git worktree remove`.

**5. Guías por acto.** Jugar cada acto (o mirar poe2db) y comprobar zonas,
jefes y recompensas. Repasar los dos textos (`actOne.ts` y `actOneEn.ts`, y
así los cuatro actos). Al terminar, cambiar `checkedPatch` y `checkedOn`
**solo en el archivo en español** (`src/guides/actOne.ts` … `actFour.ts`): el
inglés los hereda. Si la 1.0 trae actos nuevos, son guías nuevas.

- La ventanita (rama `ventanita-guia`) usa estas mismas guías: después de
  este paso, llevar los cambios a su rama.
- **Mapas y atlas del overlay** (desde la 0.1.11). En la rama
  `ventanita-guia`, desde `overlay/`: `npm run datos`. Rehace el jefe de cada
  mapa y las misiones del atlas con los archivos del juego y dice cuántos
  mapas entran y salen. Si avisa de que una misión ya no existe, quitarla de
  `overlay/src/atlasTexts.ts` (lo único escrito a mano; el informe lista las
  misiones nuevas: `npm run datos -- --informe`). Si el final del juego ha
  cambiado mucho, apagar la guía del atlas antes que dejarla mal. Después:
  `npx vitest run tests/unit/ventanita`, subir la versión y publicar el
  instalador (README del overlay, «Instalador y versiones nuevas»).
- La ruta de pasivas «bruja-caos-esbirros» sale en ⚠ pero no se ve en la
  web: puede esperar a después del lanzamiento.

**6. Parche y liga en la web.** Seguir
[POE2-1.0-READINESS.md](POE2-1.0-READINESS.md) (`npm run readiness:1.0`).
Antes del 11-12 la auditoría lo da todo por bloqueado por la fecha: es lo
esperado. Lo mínimo, en este orden (así se hizo con la 0.5.5, ver el ensayo abajo):

- Registro de pasivas del importador `.build`: es **otro** archivo que el de
  `data:tree`. En `scripts/build-passive-registry.ts` poner commit, SHA-256,
  bytes, fecha y `TESTED_AGAINST_PATCH` del export nuevo; generarlo con
  `--input`; añadirlo arriba de `REGISTRY_FILES` en
  `server/registry/passiveRegistry.ts` con id `passive-registry.<commit>`.
- Fuentes en `docs/evidence/1.0/` (notas oficiales leídas, captura de
  poe.ninja) y una evidencia por área con `npm run record:evidence`.
- Ficha `1.0` en `patchCompatibility.json` y `patches.json` (con la letra
  de hotfix más reciente).
- En Render → Environment: `DEFAULT_PATCH` y `DEFAULT_LEAGUE` (la liga que
  poe.ninja indexe, no siempre la de evento).

**7. Builds destacadas.** Las de 0.5.5 se apartan solas. Buscar builds de la
1.0 con autor y fuente visibles.

**8. Subir.** Con Luis sin jugar ni emitir:

```
npm run verify:release
```

Hace el lint, `npm run build`, la batería completa, los dos simulacros de
copia y reinicio y las ocho pruebas de humo. Si todo pasa, push (con el sí de
Luis). Comprobar en exilecopilot.com que el árbol dice «árbol 1.0» y que
`npm run data:status -- --target 1.0` ya no tiene ⚠ de datos.

**9. Avisar.** Textos en `docs/promo/lanzamiento-1.0.md`. Steam y Reddit, un
par de días después del lanzamiento (cuando la gente ya está en la campaña).
**No pegar nada hasta acabar el paso 8**, y repasar antes lo que los textos
dicen de los actos.

## Ensayo del 25-11-2026 (tarea 10 del plan)

Se siguieron los pasos como si la 1.0 saliera ese día, con los datos de la
0.5.5. Para el paso 2 se simuló un árbol distinto (el 0.5.2 con etiqueta
«1.0»). Luis estaba jugando: no se lanzó ni la descarga de PoB2 ni
`verify:release`.

**Dónde se atascó (ya arreglado):**

1. **No se veía qué había cambiado.** Los archivos de datos son de una línea
   o de miles: el `git diff` no se lee. Así, el objetos es→en perdió 10
   modificadores y 2 únicos sin decir nada. Ahora `data:tree`, `data:gems` y
   `data:items-en` acaban con un resumen (nuevas, quitadas, cambiadas).
2. **No había forma de saber si poe2db ya tenía el parche.** El resumen de
   gemas lo dice («no ha cambiado ninguna gema»).
3. **`data:status` daba las gemas por buenas** el día del parche: solo miraba
   que tuvieran menos de 30 días. Ahora, si se leyeron antes de la fecha de
   salida, avisa. Tampoco miraba la traducción de objetos: ya tiene su línea.
4. **«Hay cambios en PoB2» salía cada día** (mira la rama de desarrollo).
   Ahora hay una línea «versión publicada», que solo cambia cuando PoB2 saca
   versión.
5. **Dos pruebas del árbol habrían fallado sin motivo** el día 11: llevaban
   escrito «0_5». Ahora usan la versión del árbol que haya.
6. **El orden gemas → PoB2 no estaba escrito.** `data:pob` lee los nombres de
   las gemas.
7. **El documento apuntaba a sitios viejos:** `LANZAMIENTO.md` (los textos
   están en `docs/promo/lanzamiento-1.0.md`) y «los `En`» de las guías (el
   inglés hereda `checkedPatch`).
8. El paso 8 no decía el comando. Es `npm run verify:release`.
9. Aviso de Git «LF will be replaced by CRLF» en las gemas: arreglado en
   `.gitattributes`.

**Sin ensayar (y por qué):**

- `data:pob -- --latest`: la copia de PoB2 no estaba descargada y el
  repositorio pesa cientos de MB. Queda como punto 5 de «Antes».
- `verify:release`: pesado. Se pasa en la tarea 11 (congelar).
- El paso 6 con datos reales: la auditoría no deja antes del 11-12. Se
  ensayó con la 0.5.5 el 22-11 (abajo).

**Visto de paso:** poe2db en inglés ya trae dos gemas que el español no tiene
(Demon Magus, Shroud) con textos internos. No estorban (la web une las gemas
por su identificador y manda el español), pero conviene mirarlas el día 11.

## Ensayo con la 0.5.5 (22-11-2026)

Se revisó la 0.5.5 con este mismo proceso. Resultado: la web puede trabajar
con 0.5.5 con límites visibles; la barrera estricta (`readiness:0.5.5`) sigue
**bloqueada** en 4 de 14 puntos. Fuentes en `docs/evidence/0.5.5/`.

**Qué falló (ya arreglado):**

1. `data:status` decía «todo al día» sin mirar la compatibilidad: la web
   seguía en 0.5.4f. Ahora tiene la línea «Compatibilidad».
2. El registro de pasivas del `.build` no estaba en esta lista y solo admitía
   un archivo: cambiarlo rompía el parche anterior hasta tocar Render. Ahora
   conviven varios y cada parche usa el suyo.
3. Su id (`passiveRegistry.…`) no cumple el formato de `record:evidence`
   (solo minúsculas). Los nuevos se llaman `passive-registry.<commit>`.
4. El mercado exigía el id fijo de 0.5.4f (`poe-ninja-economy-endpoint`),
   y la auditoría prohíbe reutilizarlo: la 1.0 nunca habría tenido mercado.
   Ahora vale la evidencia de mercado de cada parche.
5. Las huellas SHA-256 se calculan sobre bytes y Git en Windows cambia los
   fines de línea. `.gitattributes` fija LF en las fuentes y recibos nuevos.

**Qué sigue bloqueado y por qué (solo se puede hacer en el juego):**

- Copias de objetos con `Ctrl+Alt+C` del cliente, en español y en inglés
  (`npm run record:item-sample`).
- Volver a observar Transmutación, Aumento, Regio y Exaltado en el cliente:
  las únicas observaciones son del 22-08. La web las sigue usando con aviso,
  pero la auditoría estricta no las acepta para un parche nuevo.
- Dos recorridos reales (jugador nuevo y experto) con
  `npm run record:walkthrough`.
- Essences y Alloys: siguen detenidos (ver punto 6).

**Qué sobra o hay que decidir:**

6. La barrera estricta exige las cinco áreas abiertas, también Essences y
   Alloys, que ni la 0.5.4f tenía. Tal como está, `verify:1.0` no puede pasar
   sin revisar Essences y Alloys una a una. O se revisan antes del 11-12, o se
   acepta un área detenida si su bloqueo se ve en la web.
7. La regla «no cambiar `DEFAULT_PATCH` hasta cerrar todo» deja la web
   diciendo un parche viejo durante semanas. Con la 0.5.5 se cambia con
   cobertura `limited` y evidencias propias; la barrera estricta queda para
   poder decir «comprobado del todo».
8. GGG publica muchas letras de hotfix (0.5.5b … 0.5.5h). El id del parche
   es el de contenido (`0.5.5`, `1.0`) y `hotfix` guarda la última letra
   revisada. Leer el índice del foro, no hilo a hilo:
   https://www.pathofexile.com/forum/view-forum/2212
9. poe.ninja solo indexó la liga principal (Runes of Aldur), no la de evento
   (Forbidden Rites). El día 11, mirar `index-state` antes de poner
   `DEFAULT_LEAGUE`.
