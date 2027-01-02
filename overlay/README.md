# Overlay de Exile Copilot (antes «ventanita guía»)

> **Nombre (1-12-2026):** a Luis no le gustaba «ventanita». Desde la 0.1.8 el
> jugador lee siempre «Overlay»: el programa es «Exile Copilot Overlay», el
> instalador `ExileCopilotOverlay-Setup.exe` y la web dice «Overlay de Exile
> Copilot» (`exilecopilot.com/overlay`). Por dentro no se ha tocado nada: la
> rama, `ventanita.cmd`, las variables `VENTANITA_*`, la carpeta de la partida
> (`exile-copilot-ventanita`), el `appId` y la dirección de versiones
> (`exilecopilot.com/ventanita`) siguen igual, para no perder partidas ni
> romper la actualización. Este documento sigue diciendo «ventanita».

Una ventana pequeña encima de Path of Exile 2, al estilo de las guías de
leveo de WoW (Polestar): sigue la zona donde estás y te dice el paso de la
guía de los actos 1 a 6 (las guías de `src/guides`).

> **La 1.0 (11-12-2026) quitó los interludios** y trajo los actos 5 y 6.
> La 0.1.21 y la 0.1.22 aún acababan en el acto 4 («Acto 5: aún sin guía»).
> **Desde la 0.1.23 (12-12-2026)** guía los seis actos: las zonas de los actos 5 y 6
> (`G5_…`, `G6_…`, y sus pueblos `G5_town` y `G6_town`) salen de la tabla de
> zonas de los archivos del juego 1.0, no de un Client.txt. Al llegar a cada
> acto avisa de su resistencia (−40 % y −50 %) y de lo que te dejaste en el
> anterior. De sus recompensas para siempre, los cuatro libros de 2 puntos se
> marcan solos (la 1.0 aún escribe «Has recibido 2 puntos…»); el vial de vida
> y el Cráneo de espíritu no se marcan (el juego no avisa), como casi todas en la 1.0. Si el juego
> vuelve a escribir las demás, se marcan solas, y el libro de la Bestia
> también si lo lees ya en el Refugio del zigurat. Sus jefes aún no tienen frase de muerte vista en un registro:
> dicen «el juego no avisa de su muerte» (desde la 0.1.28). Al
> acabar el acto 6 dice «✓ Acto 6 hecho: campaña acabada. Ahora, los mapas.».
> **Desde la 0.1.25 (13-12-2026)**, lo nuevo de la liga de la 1.0: en cada zona
> donde Varric gana tropas lo dice («Tropas para Varric: Tumba restaurada
> (Caballero errante): si encuentras la Espada del caballero…»), y en una misión
> de Varric (`Conquerors_…`) pone su nombre en vez de «Fuera de la campaña».
> Salen de `src/guides/conquerors.ts`, como las guías de la web. No se marcan:
> el registro no dice cuándo se hacen.
> **Desde la 0.1.26 (13-12-2026)** la cabecera dice la zona en la que estás de
> verdad (`src/areaNames.ts`, de la tabla de zonas del juego), no el nombre del
> paso. En los pasos que juntan varias zonas («Mansión de Ogham» = Las murallas
> de la mansión + la mansión) cada zona tiene su texto (`src/zoneParts.ts`): en
> la de paso, «Cruza las murallas hasta la Mansión de Ogham: allí…», y el jefe y
> la recompensa dicen en qué zona están. Morir en la zona de paso ya no explica
> la pelea del jefe de la siguiente.
> **Desde la 0.1.27 (13-12-2026)** las recompensas de las que la 1.0 no avisa ya
> no piden tecla: dicen «el juego no avisa de esta», no se dan por cogidas ni
> por dejadas y no frenan la guía (`stepReady` solo cuenta la recompensa si el
> registro puede verla o si el jugador la marcó). Con el jefe muerto, «✓ Jefe
> muerto. Si ya tienes +20 de vida, puedes seguir.». Buscado antes en su
> Client.txt (1.0 desde el 11-12 y dos años de 0.5) y en los archivos del juego
> (`Documents/My Games`, `AppData/Local/Path of Exile 2`): ninguna línea ni
> archivo cambia al coger Beira o Cirio («El coleccionista» solo sale en
> pantalla; «Achivement stored» es una vez por cuenta). Única señal nueva
> honrada: la «Voz del emperador» en la Prisión abandonada (6 de 6), pero su
> mejora de frascos se puede cambiar y la guía no la cuenta como recompensa.
> **Desde la 0.1.28 (13-12-2026)** los jefes que no hablan tampoco piden tecla.
> Cinco cierran el paso de la historia y se marcan solos al entrar en la zona
> que su muerte abre (`opens` en `BOSS_SIGNS`, solo si el personaje pisó antes
> la zona del jefe): el rey del óxido → El enredo sombrío, el verdugo → Las
> murallas de la mansión, Balbala → Las puertas de Halani (G2_3, no G2_3a, que
> es la puerta de antes), la reina de la inmundicia → Templo de Kopec y
> Napuatzi → Aggorat. Medido en su Client.txt: 51, 45, 51, 15 y 15 entradas, y
> el jefe solo «seguía vivo» (volvía a hablar) cuando el personaje volvió en
> grupo a ayudar a otro. En la 1.0, el rey y el verdugo, 2 de 2 cada uno. Entre
> matarlo y llegar allí no se sabe nada: el paso no cuenta ese jefe para
> «Luego». Los otros doce de los actos 1-4 y los de los actos 5 y 6 dicen «el
> juego no avisa de su muerte»: no frenan la guía y su zona no lleva ✓ ni «Zona
> hecha» salvo que el jugador los marque (Fin o clic). Ninguno dice una frase
> solo al caer; la voz del personaje de la 1.0 («CharacterAudioEvents») sale al
> azar; Alva en Jiquani habla antes de la pelea, no después. `LOG_FORMAT` 13:
> la primera vez se repasa el registro entero y marca a los ya muertos.
> **Desde la 0.1.31 (23-12-2026)** se marcan solos muchos más jefes. La tabla de
> zonas del juego (`WorldAreas`, 1.0.0.5.3) dice qué tiene que haber pasado para
> que cada zona se abra, así que pisarla lo prueba: Matajefes → la caravana;
> Ekbab, Zalmarath y Azarian → Deshar; Tor Gul → El Acorazado; Zicoatl → Los
> canales de Matlan; Odyg, Siro, Paulius, Nero, Magnus y Lumerius → la zona
> siguiente; los tres sueños → El sueño de Oriana; la Bestia → El refugio del
> zigurat. Torvian → La excavación sale del registro (8 de 8). Los jefes que
> hablan llevan también su zona, por si la frase no se oye (la de Doryani ya no
> sale en la 1.0) o el juego está en inglés. En las islas del acto 4, el
> Encapuchado aparece con el jefe recién muerto: su frase marca al de la isla
> donde estás (`SPEAR_ZONES`), pero solo los tres primeros. Sin señal quedan el
> devorador, Xyclucian, Mektul, el cuarto jefe de las islas, Ursea, el Coloso
> profano, Phanos y Caelus. Comparada con la 0.1.30 sobre el registro entero de
> Luis (8606 zonas): el paso no cambia nunca. `LOG_FORMAT` 14. Las demás
> recompensas siguen sin aviso; el espíritu se marca la primera vez por el logro
> de Steam (`FRGemSkull1/2/3`), sin prometerlo.
> Al repasar el registro entero, lo marcado a mano vuelve a su personaje
> (`keepHandMarks`): hasta la 0.1.30 solo se guardaba lo del que estaba en
> pantalla, y se apuntaba al que jugara al final.
> **No se lee la pantalla** para saber la misión: se probó (Windows lee bien el
> texto), pero GGG solo deja una lectura por pulsación, y para eso ya está Fin.
> También trae las **resistencias por acto**: una línea fija («Resistencias,
> acto 2: 30 % en fuego, hielo y rayo») que, con un clic, enseña la tabla de todos
> los actos y los mapas: lo que quita el juego, lo que hay que leer en la hoja y
> lo que tiene que dar el equipo (`resistanceStages` en `src/run.ts`). Se apaga
> en ⚙ → Avisos → «Resistencias por acto».
> **Desde la 0.1.34 (31-12-2026)**, «¿me lo pongo?»: `Alt+A` con el cursor sobre
> una pieza saca un cartelito junto al ratón que la compara con la que llevas
> (daño, aguante, vida, resistencias; un anillo, contra los dos). Lo calcula
> Path of Building 2 en este equipo, con el personaje entero que da la web
> (`?build=1` en la sincronización, `shared/overlayBuild.ts`). El motor va en un
> proceso aparte (`src/gearWorker.ts`, de 530 a 700 MB, prioridad baja): arranca con
> la primera pieza (de 4 a 9 segundos) y se cierra tras diez minutos sin usarse.
> La cuenta y el texto, sin ventanas: `src/gearTry.ts` (`tests/unit/ventanitaPieza.test.ts`).
> Mide con la primera habilidad que haga daño; en ⚙ → «Pieza» se cambia. **Desde
> la 0.1.35 (01-01-2027)**, si apuntas a una **piedra guía (mapa)**, `Alt+A` no
> arranca Path of Building: avisa al instante de los modificadores peligrosos
> (cruzándolos con tus resistencias si tienes personaje cargado), en ⚙ → «Mapas»
> tienes el botón «Filtro alijo piedras guía» para copiar el filtro listo para
> pegar, y en equipo avisa sin verde si aún no puedes ponértela o si baja el
> colchón de resistencia por encima del tope (y aplica la penalización del acto
> aunque el código de PoB2 no la traiga). **Desde la 0.1.36 (01-01-2027)**, el
> cartelito de `Alt+A` incluye un botón `✕` arriba a la derecha para cerrarlo al
> instante sin robar foco al juego (el resto sigue dejando pasar clics). **Desde
> la 0.1.37 (02-01-2027)**, el copiado de `Alt+A` y `Alt+V` suelta las teclas
> previas con scancode real, reintenta con `Ctrl+C` si el juego ignora
> `Ctrl+Alt+C`, y reconoce también variantes de piedras/rocas guía. No mide
> frascos ni amuletos de carga, y no sabe si cambiaste de equipo hasta que se
> actualiza el personaje. Para probarlo: `VENTANITA_PIEZA=<archivo con la
> pieza>`, `VENTANITA_CAPTURA_AVISO=<png>` y las acciones `pieza` y `habilidad`.
> **Desde la 0.1.29 (15-12-2026)** trae también el **Inspector flotante de
> crafteo** en español e inglés (`Alt+V` con el cursor sobre un objeto en PoE2,
> o «Ver pieza copiada» en `⚙ → Crafteo` y en la bandeja): enseña grados
> (`G1`/`T1` = mejor), huecos libres de prefijos y sufijos, DPS del arma y DPS
> a +20 % de calidad, todos los modificadores que aún pueden salir en esa base
> y nivel de objeto con su probabilidad real por peso (`%`), simulador de orbes
> (Base / Superior / Perfecto), esencias y aleaciones, huesos abisales (`◆` sin
> pesos inventados), augurios compatibles, precio de `poe.ninja` para las
> monedas marcadas y alerta roja cuando un crafteo puede borrar o sobrescribir
> modificadores existentes. Todo sale de los archivos de PoE2 1.0.0.4, sin
> robar foco al juego.
> Lo que sigue en este documento sobre los interludios es de la 0.5: el
> código lo guarda detrás de `setInterludes` (`src/progress.ts`), que también
> cambia las tablas del acto 5 en adelante (`useInterludeTables` en
> `src/objectives.ts`), y las pruebas viejas lo encienden con
> `useGameZeroFive` (`tests/unit/ventanitaCeroCinco.ts`).

- **Arrancar:** doble clic en `ventanita.cmd` (desde el código) o el acceso
  directo, si la instalaste con el instalador. La primera vez repasa tu
  Client.txt entero (unos segundos); después, solo lo nuevo. Si ya estaba
  abierta, abrirla otra vez la reinicia con la última versión.
  Mientras repasa dice «Repasando Client.txt… 40 %» y enseña la partida de
  antes. El repaso va a trozos y no para nada: ni el ratón ni el juego. En
  esos segundos Re Pág, Av Pág y Fin no hacen nada, y el asa no se mueve.
- **PoE2** tiene que estar en *pantalla completa sin bordes* (o en ventana).

## Qué enseña

- La zona donde estás, en grande, y el texto entero de su paso en la guía,
  **una frase por línea**. El tipo de daño del jefe («pega con rayo») va de su
  color: fuego, hielo, rayo, caos y físico (bronce). También el del segundo
  jefe de la frase («…y Heldra, de la pira negra, con fuego»). Los premios
  («+10 % de resistencia al hielo») no se pintan: el color es para lo que te
  pega. En la vista compacta las frases van seguidas, en dos líneas.
- **La recompensa para siempre** del paso («Para siempre: +10 % resistencia al hielo»)
  con una casilla. Hasta la 0.5 **se marcaba sola** porque el juego escribía
  que la habías recibido; desde la 1.0 (11-12-2026) solo lo escribe con los
  puntos de pasiva («Has recibido 2 puntos de habilidad pasiva de set de
  armas»: el cuervo repicador, Una, los libros), que siguen marcándose solos.
  De las demás, solo se marcan solas las que dejan otra señal: tu primera ascendencia (tu clase
  cambia, «Exploradora» → «Rastreadora», en la siguiente subida de nivel), los
  tres tatuajes de Salones de los muertos (Hinekora cierra cada prueba con su
  frase) y La prueba de los ancestros (Navali te recibe en la sala de
  Hinekora). Las demás dicen «el juego no avisa de esta»: no se pide nada; quien
  quiera llevar la cuenta puede marcarlas (**Fin** o clic). Si el juego vuelve a escribir el mensaje de una que no sean puntos,
  el overlay lo nota con el primero y todas vuelven a marcarse solas. Un
  mensaje de puntos no basta (la 0.1.22 y la 0.1.23 sí lo tomaban por eso, y
  entonces decían «se marca sola» y «te dejaste…» de resistencias cogidas).
- **El jefe de la zona**, cuando el registro deja saber que ha caído (una
  frase que solo se dice entonces): su casilla
  también se marca sola.
- **Casi todos los jefes que no hablan** se marcan solos al entrar en la zona que
  su muerte abre: «se marca al entrar en El enredo sombrío».
- **Los demás jefes que no hablan** (el devorador, Xyclucian, Mektul, Ursea…) dicen «el juego no avisa de su muerte». No se piden:
  quien quiera puede marcarlos con **Fin** o clic, y entonces la zona dice
  «Zona hecha». Fin funciona también con la ventanita minimizada.
- **Los tres interludios**, tras el acto 4, siguen igual que un acto: arriba
  dice «Interludio 1 · paso 3 de 6» y, minimizada, «Holten · 4/6». Re Pág y
  Av Pág pasan de largo del acto 4 al interludio 1 y hasta el final del 3.
  - Sus siete recompensas para siempre se marcan solas (los 2 puntos de Oswin,
    el +5 % de vida, los 2 puntos de Risu, el Pilar de Orbala, el +40 de
    espíritu, los 2 puntos de Hilda y los 2 del final, que da El Encapuchado
    en Marca del rey).
  - **Siora** (Las piedras de Serle) se marca sola con su última frase («La
    niebla permanece...»). Desde el 1-12-2026 también **Elzarah** (con su
    frase o la de Jado), **Azmadi** («Mi imperio... desmoronado...») y
    **Zelina y Zolin** («¡Suficiente, nos rendimos!»). Los otros cinco jefes
    de la historia van a mano, **Fin** al matarlos: Wulfric y Elswyth y Crúor
    de la tormenta solo gritan peleando, y Vornas y Rakkar son bestias.
  - **Isolde y Heldra** (Tierras de cultivo calcinadas) no se pueden marcar
    solas: el juego no escribe nada cuando caen (mirado en 19 entradas a la
    zona, 26-11-2026). Su última línea es un grito de combate cualquiera.
  - **Los seis megalitos** de Las piedras de Serle tampoco dejan línea al
    activarlos (15 entradas a la zona): la ventanita no puede contarlos sola.
  - Los pueblos (El refugio, El bazar de Khari, El claro) no mueven la guía, y
    volver a Marca del rey tampoco te devuelve al acto 4.
  - El cruce de Khari sale en dos pasos: primero la vida, luego Akthi y Anundr.
  - La ruta está en `src/interludes.ts`, con sus fuentes y sus dudas (si Akthi
    y Anundr son obligatorios, el precio del barquero de Holten, algún nombre
    en español sin comprobar).
- **Punta del botín** no tiene jefe: su casilla dice «Objetivo: el tesoro
  enterrado (Farrow)» y se marca sola con la última frase de Farrow en la isla
  («…Lo llevaré a Marca del rey»). Con el juego en otro idioma, **Fin**.
- **Los trozos de mapa** del acto 4 se marcan a mano, con su casilla. Al entrar
  en Punta del botín se dan los cuatro por cogidos: sin ellos la isla no se abre.
- **«Zona hecha: puedes seguir»**, en verde, cuando todo lo que se puede
  comprobar del paso está hecho. Debajo, en grande, **adónde vas**
  («→ Ngakanu y El corazón de la tribu»), y el texto de lo ya hecho se apaga.
- Si el texto del paso empieza solo con el nombre del jefe y ya sale en su
  línea «Jefe:», esa frase no se repite.
- **Las gemas fijas** de la zona (◆ «Gema de habilidad nv. 5: tras el
  verdugo») y **el jefe opcional** que te puedes saltar (○).
- **Lo fijo de la zona que la guía no cuenta** (○ «en Ngakanu hay siempre una
  fosa de Profundidades abisales»). Solo sale en la ventanita: está en
  `ZONE_NOTES` (`src/objectives.ts`), la guía de la web no se toca.
- **Luego:** la siguiente zona que aún tiene algo por hacer y, si la tiene,
  su recompensa para siempre. Las que ya pisaste y no dejan nada se saltan.
- Si una zona sale en dos pasos (El final del viaje, Isla Whakapanu) y el
  primero ya está hecho, al volver enseña el segundo.
- **Nivel de la zona y el tuyo** («zona nv 26 · Exiliada 20», con el nombre
  de tu personaje). En ámbar si vas 3 niveles por debajo; en rojo y con aviso
  si vas 6.
- **Una partida por personaje:** al cambiar de personaje, la ventanita sigue
  la suya (zonas, recompensas, jefes) y guarda la del anterior.
  - El juego no escribe con qué personaje entras. La ventanita lo sabe cuando
    ese personaje sube de nivel, recibe algo o **muere** (desde el 1-12-2026).
    Hasta entonces enseña la partida de antes y apunta lo que pasa.
  - **Lo que marcas a mano** (Fin, las casillas, Re Pág y Av Pág) se apunta
    igual: ya no se desmarca solo en la primera subida de nivel de la sesión.
  - **Si sales a la pantalla de personajes sin haber subido de nivel**, lo
    andado se queda cuando apareciste en la misma zona donde te quedaste y no
    saliste de tu acto. Antes se tiraba siempre: en el registro de Luis pasó
    cinco veces en noviembre de 2026 (la última, del paso 6 al 4 del
    interludio 2). La regla se midió con ese registro, dos años y 37
    personajes: acertó 328 veces y falló 3. Si no encaja (apareces en otra
    zona), se sigue tirando: puede ser otro personaje.
- **Lo que te dejas:** al pasar de acto avisa de las zonas con algo para
  siempre que no pisaste («Te dejaste en el acto 1: Villafrey (+30 de
  espíritu)»). Se va solo tras tres zonas. También al llegar a cada interludio
  («Te dejaste en el interludio 1: Fuerte de los lobos (2 puntos de pasiva)»),
  una vez, al pisar su pueblo por primera vez.
- **Resistencias al cambiar de acto:** al entrar en el acto 2, 3 o 4, o en el
  interludio 1, avisa en ámbar de cuánto bajan («Acto 3: la penalización de
  resistencias es ya de −20 %. Mira tu hoja: apunta a un 30 % en fuego, hielo
  y rayo»). En los interludios sale una sola vez (−40 % a −50 %), no en el 2
  ni en el 3. Las cifras son las de la guía del acto 1. Se va solo tras tres
  zonas, o al abrir las recompensas del acto. La ventanita no sabe cuánta
  resistencia tienes: solo te recuerda que mires.
- **Resistencias por acto:** una línea fija en la campaña; un clic abre la tabla
  de los seis actos y los mapas. Las cifras son las de la guía del acto 1 y el
  30 % que piden las guías; no sabe cuánta resistencia tienes.
- **Recompensas del acto** (Ctrl+Alt+R): ✓ la tienes · ○ no la tienes
  (estuviste y el juego nunca escribió que la recibieras, o ni pisaste la
  zona) · ? estuviste y no se puede saber · · más adelante. En un interludio,
  la lista es la de ese interludio. Debajo, **lo que te falta de los actos e
  interludios anteriores** (como mucho seis líneas y «y N más»). De
  un acto del que el registro no tiene ni una zona (lo jugaste en otro equipo o
  se borró Client.txt) no afirma nada: «De los actos 1, 2 y 3 no vi nada en el
  registro: no sé qué te falta de ahí».
- **Ruta rápida** (icono de la bandeja): se salta Lodazal, la cámara fundida y
  Punta del botín, y dice qué jefes sin premio puedes saltarte.
- Fuera de la campaña (actos e interludios) se queda en una línea que dice
  dónde estás: «En tu guarida», «En mapas» o «Fuera de la campaña».
- **La primera vez que llegas a los mapas** (un mapa o el pueblo del final
  del juego), el aviso de resistencias: «Mapas: la penalización de
  resistencias es ya de −60 %. Mira tus resistencias de fuego, hielo y rayo
  en tu hoja». La cifra es la de la guía del acto 1. No dice a cuánto
  apuntar: la guía no lo dice de los mapas. Sale una vez por personaje y se
  va sola tras tres zonas.
- (0.5) **Al acabar el último paso del interludio 3** dice «Campaña acabada: aquí
  termina la guía» y, debajo, lo que te dejaste para siempre. Minimizada:
  «✓ Campaña acabada · 2 pendientes».
- **En tu guarida y en el pueblo del final del juego, lo que te dejaste**
  (desde el 1-12-2026): «A Likewow le faltan 2 recompensas para siempre. Aún
  puedes volver a por ellas», y la lista con su zona y su acto (seis como
  mucho; el resto, con Ctrl+Alt+R). Minimizada, la línea dice «En tu guarida ·
  Likewow: 2 pendientes» (la misma palabra que en la campaña; el texto de antes,
  «a Likewow le faltan 2 para siempre», no cabía con nombres largos ni en el
  pueblo del final: se cortaba 191 de las 448 veces del registro de Luis). Si
  aun así no cabe, se recorta el sitio, no la cuenta. En un mapa, peleando, no
  sale.
  - Cuenta hasta donde llegó el personaje, vaya por donde vaya ahora la guía
    (quien ya acabó vuelve a un pueblo del acto 1 a comprar). El paso más
    lejano que ha pisado no cuenta: aún lo está haciendo.
  - Lleva el nombre del personaje porque, recién entrado al juego, la
    ventanita aún no sabe con cuál juegas: la frase es verdad aunque estés
    con otro.
  - De un personaje viejo puede listar algo que sí cogió: solo sabe lo que el
    juego escribió en Client.txt. Se quita marcándolo a mano en su paso.
- **Volver atrás no lía la guía** (desde el 1-12-2026). La ventanita recuerda
  hasta dónde llegó cada personaje (su último paso en el acto más lejano):
  - Una zona vieja **con paso** (vuelves a la Mansión de Ogham a por el +20 de
    vida) enseña ese paso. «Luego» dice lo que aún te falta para siempre más
    adelante en ese acto y, si no queda nada, «Luego: vuelve a Qimah
    (Interludio 2)»: donde ibas.
  - Un pueblo viejo o una zona de paso de un acto ya pasado, sin estar haciendo
    nada en ese acto (vas a comprar), no mueve la guía. Antes la ponía en
    «Acto 2 · paso 1».
  - Al regresar al acto donde ibas, la guía sigue donde la dejaste, y **no
    repite** «Acto 3: la penalización…» ni «te dejaste atrás…»: esos avisos
    solo salen al llegar más lejos que nunca.
  - Con la campaña acabada, un pueblo viejo o Marca del rey enseñan «Campaña
    acabada» y lo que te dejaste; una prueba de ascendencia enseña su paso y,
    de vuelta en la guarida, la guía vuelve a su sitio.
  - Con la campaña acabada, volver a un paso anterior **del propio interludio
    3** (a Cavernas aulladoras, a por los 2 puntos que te saltaste) tampoco la
    hace olvidar que acabaste: en la zona se ve su paso, con «Luego: nada más
    (campaña acabada)»; en el pueblo, «Campaña acabada» otra vez. Antes, desde
    esa visita, todos los pueblos decían «Interludio 3 · paso 4» y las pruebas
    de ascendencia «Luego: vuelve a Cavernas aulladoras». En el registro de
    Luis pasó con dos de los cuatro personajes que acabaron (20-7 y 16-9-2026).
    Sin acabar la campaña no cambia nada: dentro de un mismo acto la guía manda.
  - En el registro de Luis esto pasaba de verdad: el 25-11-2026, en pleno
    acto 4, fue al pueblo del acto 2 y la guía saltó a «Acto 2 · paso 1» y, al
    volver, repitió el aviso de resistencias del acto 4.

## En mapas y al acabar la campaña (desde la 0.1.11, 3-12-2026)

Pedido por Luis en tres encargos el 3-12-2026. Cuatro cosas, cada una con su
casilla en los ajustes ⚙ (fila «Mapas») y en la bandeja.

**Ficha del jefe.** Al entrar a un mapa, tres líneas como mucho:

```
En mapas · Arroyo
Tierney, el Odioso
Pega con físico
⚠ Vida 1872 de 2280.
```

- Quién es y con qué pega (fuego, hielo, rayo, caos, físico), de su color; si
  envenena o hace sangrar, lo dice. Con dos jefes, una línea cada uno; con
  más, los dos primeros y «y 1 más».
- La tercera línea es **cómo vas tú**, y solo sale con tu personaje pegado
  (abajo): mira la resistencia de los tipos con los que pega ese jefe y tu
  vida. «Vas bien: rayo 75 %.» · «Fuego 67 %: te faltan 8.» · «Caos 25 %: te
  entra el triple · vida 1872 de 2280.» La vida se compara con 30 por nivel,
  la misma cuenta orientativa del Mentor de la web; con más escudo de energía
  que vida, no opina de la vida.
- Minimizada: «Tierney: físico ⚠». **Al entrar en vivo a un mapa con jefe
  conocido se despliega sola 20 segundos** y vuelve a su línea; al arrancar o
  al repasar el registro, no.
- **Si no se sabe el jefe de un mapa, no enseña nada.** Los datos salen de los
  archivos del juego: 148 mapas con jefe en el parche 1.0.1.2.3. Las guaridas,
  las torres y los sitios especiales no traen jefe en esos archivos.
- Con qué pega se **deduce de sus habilidades** en los archivos del juego
  (`scripts/lib/bossDamage.ts`): un ataque pega con físico salvo lo que
  convierta; un hechizo, con su daño base. Un tipo se nombra si lo llevan al
  menos el 15 % de las habilidades que pegan. No dice cuánto pega cada golpe:
  eso no se puede saber sin jugarlo. En tres jefes de los interludios (Elzarah,
  Wulfric, Zolin) el resultado difiere de la ficha antigua de poe2db.

**Tu personaje de la web.** Desde la 0.1.38 se trae con un botón. Sin
personaje, el overlay lo ofrece a la vista, bajo el nombre de la zona:

1. En el overlay: «Traer mi personaje». Abre la web.
2. En la web: «Llevar «tu personaje»». Aparece solo en el overlay.

Quien empieza en la web pulsa «Llevar al overlay», junto al nombre de su
personaje, y después «Traer mi personaje» en el overlay: lo coge de lo copiado,
sin abrir nada.

Cómo funciona: el overlay inventa una clave de un solo uso (32 letras) y abre
`exilecopilot.com/?open=personaje-overlay#clave=<clave>`. Lo que va tras `#` no
llega al servidor con la dirección. Al elegir personaje, la web lo apunta a esa
clave (`POST /api/overlay/pair`) y el overlay lo recoge preguntando cada tres
segundos (`GET /api/overlay/pair/<clave>`). La clave vive en la memoria del
servidor y caduca a los diez minutos; «Cancelar» deja de preguntar.

Con personaje, todo está arriba en ⚙: «Ponerlo al día», «Cambiar», «Pegar código
de PoB2» y «Quitar». También en la bandeja, en «Tu personaje». Un código de PoB2
no trae el nombre del personaje: el overlay lo llama como en el juego.

Desde la 0.1.14 también vale pegar un **código de Path of Building 2**: el
overlay lo manda a `exilecopilot.com/api/overlay/from-pob` y recibe el mismo
resumen, sin guardar nada en la web. Es lo único del jugador que el overlay
manda fuera, y solo al pulsar «Pegar código de PoB2» o «Traer mi personaje» con ese código copiado. Así
el personaje se pone al día sin importarlo antes en la página. Si el personaje
traído es de un nivel anterior al actual, la lista del Mentor y los ajustes lo
dicen.

Desde la 0.1.19 el código que se copia en la web lleva una **clave** (`sync`,
32 letras al azar). Con ella el overlay pide a la web, al abrirse y al entrar en
la guarida (como mucho cada cinco minutos), el último personaje de ese visitante
con el mismo nombre y clase: `GET exilecopilot.com/api/overlay/sync/<clave>`.
Así, lo que se actualice en la web llega solo, sin copiar y pegar otra vez
(Luis, 5-12-2026: «he actualizado el personaje en la web pero no se actualiza
el overlay»). Manda la clave y nada más; si no hay red, se queda con el que
tiene, sin avisar. La clave solo deja leer ese resumen; al borrar los datos en
la web deja de valer. El código hecho desde un código de PoB2 no lleva clave.

Desde la 0.1.20, cuando llega una versión nueva del mismo personaje (traída de
la web o pegada a mano) el overlay la compara con la que tenía y lo dice en una
línea: «Arquera, nivel 79. Desde la última vez: fuego 60 → 75 % ✓, vida 1872 →
2050.» (`sinceLast` y `sinceLine` en `src/endgame.ts`). Solo compara números
que trae el código: las cuatro resistencias en mapas y la vida. El ✓ dice que
ese número está en su sitio (resistencia en el 75 %, vida en la cifra
orientativa de su nivel). Lo que baja va aparte («Ha bajado: rayo 75 → 62 %»).
Sin números distintos se queda en «Personaje al día con la web». La línea dura
20 segundos; el último cambio queda apuntado con su día en ⚙.

La ventana puede ser tan alta como la pantalla (antes, 600 píxeles: lo de
abajo se quedaba escondido). Con los ajustes o las recompensas abiertas, las
listas largas (Mentor, atlas, «te falta») se apartan; y si aun así no cabe,
se baja con la rueda del ratón.

Si se pulsa «Pegar código de PoB2» sin él copiado, el aviso dice qué falta (nada
copiado u otra cosa) y ofrece «Traer mi personaje» (`src/paste.ts`).

El código (`EC1.…`, `shared/overlayLink.ts`) lleva nombre, nivel,
resistencias en mapas, vida, hasta 8 consejos y hasta 6 pasivas. Se guarda por
personaje del juego (el que nombra el registro). Si cambias de equipo, se
actualiza en la web y llega solo; lo marcado se conserva en los consejos que sigan
siendo los mismos. «Quitar» lo borra.

**El Mentor te aconseja.** Mientras juegas mapas (en el mapa, bajo la ficha,
y en la guarida o el pueblo del final), hasta 3
consejos del Mentor de la web, una línea cada uno («Amuleto: vida» · «Hueco de
runa vacío en las botas» · «Árbol: Chacra de vida (3 puntos)»). Cada uno tiene
✓ (hecho) y ✕ («no avisar más», con «deshacer» unos segundos); al quitar uno
sube el siguiente. Solo reglas: nada de IA. Sin personaje pegado, nada.

**Al subir de nivel**, una línea 20 segundos: «Nivel 77: un punto. Siguiente:
Chacra de vida (a 3 puntos).» La pasiva sale del consejero del árbol de la web
(`shared/passiveTreeAdvice.ts`), que viaja en el código. Los puntos ganados
desde que copiaste se descuentan en orden; cuando se acaba la lista, pide
copiar otra vez. Sin personaje pegado o sin consejo de árbol, nada.

**Guía del atlas, en pequeño.** En la guarida o el pueblo del final, con la
campaña acabada o habiendo pisado ya un mapa:

- «Tu siguiente paso»: subir las resistencias que tengas por debajo del 75 %
  (si hay personaje pegado) o, si no, la primera misión sin marcar.
- Las 7 misiones del atlas que tiene un jugador al empezar mapas, con dónde
  se hacen y una frase de qué dan. **Se marcan a mano** (clic): el registro
  del juego no escribe cuándo se completa una misión. Las hechas bajan al
  final, tachadas. Se guardan por personaje.
- Nombres, orden, sitio y pelea final salen de los archivos del juego. La
  frase de «qué te da» es lo único escrito a mano: `src/atlasTexts.ts`. Dos
  misiones («Legado de los precursores» y «Caza de Hilda») no tienen la
  recompensa en los archivos: enseñan «Final: Derrota a…» con el texto del
  juego, hasta que Luis pegue la suya.
- Hecha pequeña a propósito: la 1.0 puede cambiar el final del juego.

**Regenerar los datos** (el día de un parche), desde `overlay/`:

```
npm run datos                     mapas y misiones, del parche en curso
npm run datos -- --informe        además lo enseña todo
npm run datos -- --jefe Vornas    con qué pega un monstruo cualquiera
```

Escribe `src/data/mapas.ts` y `src/data/atlas.ts` y avisa si una misión de
`atlasTexts.ts` ya no existe. Después: pruebas, versión nueva y publicar.

## Ayuda al morir (encendida de serie)

El registro del juego apunta cada muerte («Fulano ha muerto.»). **A la segunda
muerte en la misma zona**, la ventanita se despliega sola unos 25 segundos,
aunque la lleves minimizada, y enseña lo que tiene de esa zona:

- **Cómo pelea el jefe**, con las frases de la guía del acto: las fases del
  jefe final («Desde el 75 %: se vuelve lobo…») o el consejo del jefe de esa
  zona. Solo si la guía habla de ese jefe; de los demás no se inventa nada.
- **Con qué te pegan y cuánta resistencia quita ese tramo** («En este tramo el
  juego te quita −40 % a −50 %»), con la cifra de la guía. Si el jefe pega
  solo con físico (Azmadi, al final del interludio 2) dice «Aquí te pegan con
  físico» y no manda a mirar fuego, hielo y rayo: contra el daño físico la
  guía no trae qué hacer, y no se inventa.
- **Si vas por debajo del nivel de la zona.**
- **Si el paso es opcional**, que puedes seguir y volver más tarde.

Después vuelve sola a su línea. El botón de minimizar la cierra antes.

- La cuenta es de la zona donde estás: pasar por el pueblo entre intentos no
  la borra; irte a otra zona, sí.
- Solo cuentan tus muertes: las de otro del grupo, no.
- En los interludios la guía no trae cómo pelea cada jefe: ahí salen las
  resistencias, el nivel y si es opcional.
- **En un mapa** (desde el 1-12-2026), a la segunda muerte en el mismo mapa
  recuerda las resistencias y lo que quitan los mapas (−60 %, de la guía).
  Nada más: de las mecánicas de los mapas no hay datos, y no se inventan (el
  jefe va en su ficha, arriba). Volver al mismo mapa pasando por la guarida no borra la cuenta
  (es lo que pasa 88 de cada 143 veces en el registro de Luis); otro mapa, sí.
- **«Aceptar»** (desde la 0.1.10, pedido por Luis con una captura del juego):
  la caja tiene dos salidas, «Aceptar» y «no avisar más». «Aceptar» la cierra
  ya y no se repite en esa zona aunque mueras más; en otra zona vuelve a
  avisar. «no avisar más» la apaga para siempre.
- Se apaga en la bandeja («Ayuda al morir») o en los ajustes ⚙.

## Teclas

| Tecla | Qué hace |
| --- | --- |
| Re Pág / Av Pág | Paso anterior / siguiente |
| Fin | Marcar al jefe del paso si no habla; si no, su recompensa; y si el paso no tiene recompensa, su jefe u objetivo |
| Ctrl+Alt+R | Ver o cerrar las recompensas del acto |

**Moverla:** arrastra el asa ⠿ de la izquierda de la cabecera. No se puede
sacar de la pantalla. Si otro programa ya usa una de las teclas, la ventanita
lo avisa.

**Minimizar:** el botón **–**, junto al engranaje, la deja en una línea con la
zona y el paso («Salones de los muertos · 9/15»), tan ancha como ese texto.
Con la zona hecha enseña adónde vas: «✓ La excavación → Ngakanu y El corazón
de la tribu». **▢** la despliega. Minimizada solo enseña lo que te dejaste al
cambiar de acto.

La línea no pasa del ancho normal de la ventanita. Si el nombre no cabe (7 de
los 76 pasos: «Páramo de los mastodontes y La llanura de huesos»…), se recorta
el nombre y la cuenta se lee siempre: «Páramo de los mastodontes y La llanura
de … · 8/13». Con la zona hecha manda la siguiente; si de la hecha solo
quedarían dos letras («✓ L…»), se queda el ✓ solo.

**Cuánto llevas del acto:** una raya fina en el borde de abajo, desplegada y
minimizada. Cuenta los pasos de antes y, si el paso que ves ya está hecho,
ese también (paso 6 de 13 sin acabar: 5 de 13). No ocupa sitio: va sobre el
margen. Fuera de la campaña no sale.

**Pendiente:** mientras sigues en la campaña, una línea pequeña bajo el pie
recuerda lo que quedó sin coger **en los actos de antes** («Pendiente: +20 de
vida · Mansión de Ogham (acto 1)»; con varias, «3 recompensas para siempre ·
Ctrl+Alt+R»). Minimizada: «Keth · 6/13 · 1 pendiente». Del acto en curso no
dice nada: sus zonas se hacen en cualquier orden y casi todo saldría como
pendiente (medido con el registro de Luis: en el acto 4 decía cinco). Su ✕ la
apaga para siempre.

**No avisar más:** al quitar con la ✕ el aviso de resistencias o el de «te
dejaste…», sale unos segundos «Quitado. no avisar más»: pulsarlo apaga ese
tipo de aviso para siempre. La ayuda al morir lo lleva en su caja. Todo se
vuelve a encender en los ajustes (⚙), en la fila «Avisos», o en el icono de
la bandeja.

**Ajustes:** el engranaje ⚙ de la derecha de la cabecera abre los ajustes en
la propia ventanita: ruta completa o rápida, tamaño, fondo, compacta, solo con
PoE2 delante, recompensas del acto, volver a su sitio, elegir Client.txt,
empezar de cero (pide un segundo clic) y cerrarla. Solo el asa, el engranaje,
la casilla y los ajustes cogen el ratón; el resto deja pasar los clics al juego.
Las letras llevan una sombra fina: con el fondo «Claro» sobre nieve o arena la
caja se queda gris, y sin sombra no se leían.

**Solo con PoE2 delante:** al cambiar de ventana (Alt+Tab) se esconde y vuelve
con el juego. Se mira qué programa está delante preguntando a Windows, no al
juego. Se puede quitar en los ajustes («Solo con PoE2 delante»).

Las teclas solo son suyas mientras se ve con el juego delante. Al cambiar de
ventana las suelta: Re Pág, Av Pág y Fin funcionan normal en el navegador o en
otro juego aunque la ventanita siga abierta.

**Icono ámbar de la bandeja** (abajo a la derecha; Windows 11 lo guarda tras
la flecha ^): el mismo menú con clic izquierdo o derecho, y además «Ocultar».

## Qué hace y qué no

- Solo **lee** `Client.txt` (carpeta `logs` del juego, Steam o independiente).
  Mira siete cosas: el cambio de zona (`Generating level 48 area "G1_2"`,
  igual en cualquier idioma), la subida de nivel («Exiliada (Liche) es ahora
  nivel 51» o «is now level»), el mensaje de una recompensa recibida («ha
  recibido +10% a la resistencia al hielo» o «You have received…»; la 1.0 ya
  solo lo escribe con los puntos de pasiva), unas pocas frases que ciertos personajes del juego dicen
  solo al caer un jefe o al dar una recompensa,
  la vuelta a la pantalla de entrada, quién se une o sale de tu zona y cuándo
  muere tu personaje («Fulano ha muerto.» o «has been slain»). El
  resto (chat, cuenta) se descarta al leerlo.
- **Nombres:** guarda el nombre de tus personajes, para tener una partida de
  cada uno. De los demás jugadores no guarda el nombre: solo una huella que
  no se puede leer, para no confundir su nivel o sus recompensas con los tuyos.
- No lee la memoria del juego ni le inyecta nada. Solo cuando pulsas el atajo
  del inspector de crafteo (p. ej. `Alt+V`) o el de medir una pieza (`Alt+A`) con PoE2 delante pide una vez al
  juego copiar el texto avanzado del objeto bajo el cursor (`Ctrl+Alt+C`, una
  lectura por pulsación manual). No pide cuenta ni contraseña. Del equipo solo
  sale lo que eliges: un código de PoB2 que pegues, la clave de tu personaje
  de la web para traerlo al día (ver «Tu personaje de la web») o los
  nombres de monedas marcadas para consultar su precio público en `exilecopilot.com`.
- **El portapapeles** solo se lee a petición tuya: al pulsar «Traer mi
  personaje» o «Pegar código de PoB2», al medir una pieza (`Alt+A`) o al abrir/releer el inspector de
  crafteo (`Alt+V` / «Ver pieza copiada»), una vez por pulsación, como exigen las normas de GGG («una vez por
  pulsación manual»).
- **No lee la pantalla.** Las normas de GGG para herramientas
  (pathofexile.com/developer/docs, «API Policies and Third-Party
  Requirements», leídas el 26-11-2026) solo dejan leer la pantalla o el
  portapapeles «una vez por pulsación manual de tecla», nunca con un
  temporizador. Leer el registro sí vale, si el jugador sabe qué se hace con
  él: es lo que cuenta este apartado. Por eso los megalitos de Serle o la
  muerte de Isolde y Heldra, que el registro no escribe, no se leen de la
  pantalla.
- La versión instalada, y solo ella, pregunta al arrancar (y cada diez minutos)
  si hay versión nueva: baja un archivo pequeño de la dirección de descargas
  y, si hace falta, el instalador. No manda nada. Se quita en los ajustes:
  «Buscar versiones nuevas».
- Guarda la partida en `%APPDATA%\exile-copilot-ventanita\estado.json`, la
  misma carpeta abierta desde el código o instalada.

## Instalador y versiones nuevas

Para pasársela a alguien que no tiene el código. Desde el 29-11-2026 la web
la ofrece «en pruebas» (plan de lanzamiento, paso V): su tarjeta está en la
guía de cada acto y en `exilecopilot.com/ventanita`. El botón de descarga
solo sale cuando hay una versión publicada.

- **Hacerlo:** en `overlay/`, `npm run instalador`. Salen tres archivos en
  `release/` (fuera de git), siempre con el mismo nombre:
  `ExileCopilotOverlay-Setup.exe` (unos 120 MB; hasta la 0.1.7,
  `ExileCopilotVentanita-Setup.exe`), su `.blockmap` y `latest.yml`. `npm run empaquetar` deja solo la carpeta
  `release/win-unpacked`, sin instalador, para probar rápido.
- **Publicar una versión:** subir `version` en `package.json`, hacer el
  instalador y crear en GitHub una «release» nueva del repositorio
  `luisdmp94-wq/exile-copilot` con esos tres archivos, marcada como la
  última («latest»). Nada más: la web redirige
  `exilecopilot.com/ventanita/<archivo>` a la última release
  (`shared/ventanita.ts` y `server/ventanita.ts`, en `main`), y a los diez
  minutos la tarjeta enseña la versión nueva. La web solo deja pasar esos
  nombres (los nuevos y los de hasta la 0.1.7) y ofrece el instalador que
  nombra `latest.yml`.
- **Qué hace el instalador:** se instala para tu usuario (no pide permisos de
  administrador), pone un acceso directo en el escritorio y en el menú Inicio
  y abre la ventanita. Desinstalar no borra la partida.
- **Sin firmar:** Windows enseña «Windows protegió su PC» la primera vez
  (Más información → Ejecutar de todas formas). Quitarlo cuesta un
  certificado de firma de código, de pago.
- **Icono propio (desde la 0.1.9):** el logo de la web (`public/favicon.svg`,
  el rombo dorado con las dos espadas) en `build/icon.ico` (16 a 256 px) y en
  `src/icono-bandeja.png` (32 px, la bandeja). Se dibujan con un guion de
  Python y Pillow (`icono.py`, scratchpad de la sesión del 1-12-2026; si no
  está, recrearlo: en 16-32 px van trazos más gruesos y sin las puntas). El
  `.exe` lo lleva con `signExecutable: false`: electron-builder 26 edita el
  icono y el nombre con `resedit`, sin descargar nada (lo que fallaba sin modo
  desarrollador era la descarga de `signAndEditExecutable`). De paso Windows
  ya lo llama «Exile Copilot Overlay» y no «Electron».
- **Versiones nuevas:** la instalada mira `publish.url` de `package.json`
  (`https://exilecopilot.com/ventanita`). Mientras no haya release, la
  búsqueda falla en silencio. Cada versión nueva baja el instalador entero
  (120 MB): como los archivos se llaman siempre igual, no puede bajar solo lo
  que cambió.
- **Cómo se actualiza:** baja la versión de fondo y la instala **al cerrar la
  ventanita**; nunca reinicia nada a media partida por su cuenta. Los ajustes
  dicen «La 0.1.1 ya está bajada: se instala sola al cerrar la ventanita».
- **Cartel de versión nueva (desde la 0.1.12):** con la versión ya bajada sale
  una línea a la vista, también minimizada: «Versión X lista. [Instalar
  ahora] ✕». «Instalar ahora» (y la misma orden en la bandeja) cierra el
  overlay, instala en silencio y lo abre otra vez (`installUpdateNow` en
  `updates.ts`: `quitAndInstall(true, true)`). La ✕ lo deja para luego: no
  vuelve a salir hasta que se abra otra vez, y se instala al cerrar como
  siempre. Nació el 4-12-2026: Luis jugó un rato con la 0.1.10 teniendo la
  0.1.11 bajada, porque solo lo decían los ajustes.
- **Probado (4-12-2026), aislado:** el cartel desplegado y minimizado, la ✕ y
  que el botón llega a la orden (`VENTANITA_VERSION_LISTA=0.1.99` finge una
  versión bajada, solo en capturas; ahí «Instalar ahora» no instala, apunta
  `installAsked`). **Sin probar:** la instalación de verdad al pulsarlo; no
  se puede sin pisar la instalación del jugador.
- **Probado (26-11-2026), aislado:** la carpeta empaquetada arranca, lee el
  registro y nota la ventana de delante; una 0.1.0 encontró una 0.1.1 en un
  servidor de este mismo equipo (`VENTANITA_ACTUALIZAR_URL`), la bajó y lo
  avisó.
- **Probado (29-11-2026), aislado y en silencio:** el instalador de la 0.1.0
  instala (en una carpeta de prueba, con su acceso directo); abierta, baja la
  0.1.1; al cerrarla se instala sola y al abrirla otra vez ya es la 0.1.1 y
  dice «al día»; el desinstalador quita el programa y el acceso directo y
  deja la partida.
- **Probado (1-12-2026), igual, con la 0.1.2:** la 0.1.1 instalada baja la
  0.1.2, al cerrarla se instala sola y al abrirla otra vez dice «al día» y
  enseña los textos nuevos; el desinstalador deja la partida. Ojo al probar:
  si la instalada se cierra en modo captura no instala la versión bajada;
  hay que cerrarla de forma normal (otra ventanita que le pida el sitio).
- **Probado (1-12-2026, 02:00), igual, con la 0.1.3:** la 0.1.2 instalada
  baja la 0.1.3, al cerrarla se instala sola y al abrirla otra vez dice «al
  día»; el desinstalador deja la partida.
- **Probado (1-12-2026, 13:45), igual, con la 0.1.4:** la 0.1.3 instalada
  baja la 0.1.4, al cerrarla se instala sola y al abrirla otra vez dice «al
  día»; el desinstalador deja la partida.
- **Probado (1-12-2026, 14:30), igual, con la 0.1.5:** la 0.1.4 instalada
  baja la 0.1.5, al cerrarla se instala sola y al abrirla otra vez dice «al
  día»; el desinstalador deja la partida.
- **Probado (1-12-2026, 15:40), igual, con la 0.1.6:** la 0.1.5 instalada
  baja la 0.1.6, al cerrarla se instala sola y al abrirla otra vez dice «al
  día»; el desinstalador deja la partida.
- **Probado (1-12-2026, 16:05), igual, con la 0.1.7:** la 0.1.6 instalada
  baja la 0.1.7, al cerrarla se instala sola y al abrirla otra vez dice «al
  día»; el desinstalador deja la partida.
- **Probado (1-12-2026, 17:20), igual, con la 0.1.8 y el cambio de nombre:**
  la 0.1.7 instalada («Exile Copilot Ventanita») baja la 0.1.8, al cerrarla se
  instala sola y queda un solo programa, «Exile Copilot Overlay.exe», en la
  misma carpeta; los accesos directos del escritorio y del menú Inicio pasan
  a llamarse «Exile Copilot Overlay» (no queda el viejo); abierta otra vez
  dice 0.1.8 y «al día»; el desinstalador quita programa y accesos y deja la
  partida.
- **Probado (1-12-2026, 18:30), igual, con la 0.1.9 y el icono:** el `.exe`
  empaquetado enseña el icono nuevo (sacado con `ExtractAssociatedIcon`) y
  dice «Exile Copilot Overlay» 0.1.9; la 0.1.8 instalada baja la 0.1.9, al
  cerrarla se instala sola, dice «al día» y sigue habiendo un solo acceso
  directo; el desinstalador deja la partida. La bandeja no se puede capturar:
  sin mirar en pantalla.
- **Sin probar:** instalarla con doble clic en un equipo que no sea este (el
  aviso de Windows, el acceso directo, que se abra sola al acabar). Eso lo
  prueba una persona.

## Límites conocidos

- El registro no dice con qué personaje entras: lo nombra cuando sube de
  nivel, recibe una recompensa o muere. Hasta entonces (los primeros minutos
  tras entrar) la ventanita lo supone: enseña la partida del personaje
  anterior, salvo que aparezcas en la zona de la campaña donde se quedó otro
  personaje tuyo (y solo uno): entonces enseña la de ese. La guarida, los
  sitios de la liga y la orilla del río no dicen nada. En cuanto sale el
  nombre, lo andado pasa a la partida correcta. Medido con el registro de
  Luis (617 entradas en las que después salió el nombre): creer siempre en el
  anterior acertaba 530 veces; así, 565. Lo que falla es casi todo entrar en
  la guarida con varios personajes que ya acabaron. Una suposición que no se
  llega a confirmar no guarda nada: al volver a la pantalla de entrada queda
  todo como estaba.
- Con el juego en un idioma que no sea español o inglés no hay nombres: una
  sola partida, y volver a la orilla del río desde un acto posterior cuenta
  como personaje nuevo.
- «Pisaste la zona» no es «cogiste la recompensa»: por eso existe la casilla.
- **Jefes:** el registro no dice «jefe muerto». Solo se marcan los que dicen
  (ellos o alguien a su lado) una frase únicamente al caer, y solo con el
  juego en español. Los que no hablan se marcan al entrar en la zona que
  abren (o con el Encapuchado en las islas); los pocos que no abren ninguna, a
  mano. Si se te olvida marcar uno, la guía sigue igual: solo esa zona se
  queda sin su «Zona hecha». De los nueve de los interludios, cuatro se
  marcan solos (Siora, Elzarah, Azmadi, y Zelina y Zolin) y los otros cinco
  no dejan ninguna línea al caer: están buscadas en el registro.
- **Después de los interludios** solo hay la guía pequeña del atlas y la ficha
  del jefe (apartado «En mapas y al acabar la campaña»). Si vuelves a
  una prueba de ascendencia (acto 2 o 3) enseña el paso de la campaña, que
  habla de la primera vez que la hiciste.
- **La ficha del jefe no sabe el nivel del mapa ni sus modificadores**: dice
  con qué pega el jefe, no cuánto. Y «cómo vas» usa lo que copiaste de la web:
  si cambias de equipo y no copias otra vez, opina con lo viejo (la fecha de
  la copia se ve en los ajustes).
- El sitio de «Legado de los maji» sale «Caer Tarth» (el primero de la misión
  en los archivos); el juego enseña el del paso en que vayas («Quid de la
  nada» más adelante).
- Una sesión entera sin subir de nivel ni recibir una recompensa no nombra al
  personaje: si después vuelves a la pantalla de entrada, las zonas de esa
  sesión no quedan apuntadas (pasa más en los interludios, donde se sube poco).
- Los jefes que sueltan la recompensa para siempre del paso (Beira, Kabala,
  Quijada negra…) y los opcionales no tienen casilla: de los primeros avisaba
  la recompensa al recibirla. En la 1.0 no avisa nada: su recompensa se marca
  a mano. Se buscó otra señal en dos años de registro (12-12-2026) y no la hay:
  esos jefes solo gritan peleando, y lo mismo gritan cuando pierdes; los PNJ
  que entregan libros y mejoras no dejan sus diálogos en el registro; y las
  pasivas asignadas no cuadran con niveles y recompensas.
- En la 1.0, lo que pisaste sin marcar no se da por perdido («te dejaste…»,
  «Pendiente»): el registro ya no puede saber si lo cogiste. Solo se avisa de
  las zonas clave que no pisaste, y de los premios de puntos que pisaste sin
  cogerlos, si el registro ya ha dicho alguno de puntos de ese personaje.
- Con dos libros de 2 puntos en el mismo acto, si usas los dos en el pueblo
  puede marcar primero el otro; al usar el segundo quedan bien los dos.
- Las islas del acto 4 se hacen en cualquier orden; el resumen las ordena
  como la guía.

## Código

`src/zones.ts` une cada paso de la guía con sus códigos de zona (sacados de
un Client.txt real). `src/progress.ts` elige el paso; `src/run.ts` lleva la
partida (zonas, recompensas, nivel, lo que te dejas); `src/characters.ts`
reparte los eventos entre tus personajes; `src/objectives.ts`
dice cómo se nota en el registro cada recompensa y cada jefe; `src/place.ts`
la mantiene dentro de la pantalla. `src/interludes.ts` guarda la ruta de los
tres interludios (19 zonas, con fuentes y sus códigos `P1_1`…`P3_7`). Por
dentro son tres actos más (5, 6 y 7): `progress.ts` los une a las guías
(`routeOf`, `actOfCode`, `stageName` da el nombre que ve el jugador) y
`objectives.ts` lleva sus recompensas y sus jefes. Tests: `tests/unit/ventanita.test.ts`. Tipos:
`npx tsc -p overlay`.

El final del juego (0.1.11): `src/endgame.ts` (puro) hace la ficha del jefe,
los pendientes, la línea de nivel y la guía del atlas; `src/data/mapas.ts` y
`src/data/atlas.ts` son datos generados por `scripts/refresh-game-data.mts`
(`npm run datos`) con la regla de `scripts/lib/bossDamage.ts`;
`src/atlasTexts.ts` es lo único escrito a mano. El código del personaje es
`shared/overlayLink.ts` (lo escribe la web en `server/overlay/overlayLink.ts`).
Tests: `tests/unit/ventanitaFinal.test.ts` y `tests/unit/overlayLink.test.ts`.
Para probar sin tocar el portapapeles: `VENTANITA_PEGAR=<archivo con el
código>` y la acción de prueba `pegar`.

La ventana se coloca siempre con `setBounds` (posición y tamaño juntos): con
la pantalla al 125 %, `setPosition` la hace crecer un píxel en cada llamada.

**El hilo principal no se puede parar.** Para notar el asa con los clics
pasando al juego, Electron pide a Windows cada movimiento del ratón
(`setIgnoreMouseEvents(true, { forward: true })`), y Windows espera la
respuesta de ese hilo: si se queda leyendo, el ratón de todo el equipo se
para. Pasó el 26-11-2026 con el repaso de Client.txt (194 MB de un tirón).
Por eso `ClientLogTail` lee en trozos de 1 MB y suelta el hilo entre uno y
otro, y `main.ts` no pide los movimientos del ratón mientras dura el repaso
ni en las capturas de prueba (`passThrough`).
