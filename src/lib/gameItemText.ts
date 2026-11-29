/**
 * ¿Lo pegado es el texto de una pieza copiada del juego (Ctrl+C o Ctrl+Alt+C)?
 * El cliente la empieza siempre por «Clase de objeto:» (español) o «Item
 * Class:» (inglés). Sirve para que una caja de preguntas no trate una pieza
 * como una pregunta.
 */
export function looksLikeGameItemText(text: string): boolean {
  return /^\s*(?:item class|clase de objeto)\s*:/i.test(text) && /\n/.test(text.trim());
}
