/**
 * Control de paráfrasis del primer día (30-11-2026): 20 de las 30 preguntas
 * de `primerDiaPreguntas.ts`, dichas con otras palabras, como las escribiría
 * alguien nuevo en un chat (jerga, «boss», «skill», «resis», sin el nombre
 * exacto de la cosa).
 *
 * Se escribieron ANTES de leer las reglas del Mentor (`firstDayQuestions.ts`)
 * y antes de tocar la lista de temas de la IA. Las dos primeras de ejemplo son
 * de Luis («¿cómo reseteo los talentos?», «¿qué personaje me pillo?»).
 * No retocarlas para que «salgan bien». En cuanto se arregle algo mirándolas,
 * pasan a ser de regresión y hace falta otro juego para una prueba limpia.
 *
 * `de`: el número de la pregunta original (1 a 30) que dice lo mismo.
 */
export const PRIMER_DIA_PARAFRASIS = [
  { de: 1, pregunta: "¿qué personaje me pillo?" },
  { de: 2, pregunta: "acabo de instalar el juego y no sé ni qué hacer" },
  { de: 4, pregunta: "¿hay personajes nuevos con la actualización?" },
  { de: 5, pregunta: "no sé si ir con arco o con ballesta" },
  { de: 9, pregunta: "¿cómo le meto más soportes a una skill?" },
  { de: 10, pregunta: "me dice que no tengo espíritu suficiente, ¿eso qué es?" },
  { de: 12, pregunta: "me matan todo el rato, ¿qué hago mal?" },
  { de: 13, pregunta: "tengo las resis fatal, ¿cómo las arreglo?" },
  { de: 14, pregunta: "¿a cuánto tengo que llevar el fuego, el frío y el rayo?" },
  { de: 15, pregunta: "¿qué defensa me pongo, la de aguantar golpes o la de esquivar?" },
  { de: 16, pregunta: "se me acaban las pociones en mitad del boss" },
  { de: 17, pregunta: "¿en qué gasto los puntos del árbol?" },
  { de: 18, pregunta: "¿cómo reseteo los talentos?" },
  { de: 20, pregunta: "¿a qué nivel me dan la subclase?" },
  { de: 22, pregunta: "el boss del primer acto me revienta" },
  { de: 25, pregunta: "ya me he pasado la historia, ¿y ahora qué?" },
  { de: 27, pregunta: "me ha salido un orbe de transmutación, ¿qué hago con él?" },
  { de: 28, pregunta: "me ha salido un casco amarillo, ¿me lo pongo o no?" },
  { de: 29, pregunta: "tengo un montón de oro y no sé qué comprar" },
  { de: 30, pregunta: "quiero comprarle un arma a otro jugador, ¿cómo va?" },
] as const;
