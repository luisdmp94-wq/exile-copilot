import { GUIDES, setInterludes } from "../../overlay/src/progress";

/**
 * Las pruebas escritas para la 0.5 (con interludios) la llaman nada más cargar,
 * antes de que sus `describe` lean las rutas. Vuelve a poner los interludios y la
 * tarjeta «Interludios» de las resistencias, que la guía de la 1.0 ya no trae.
 */
export function useGameZeroFive(): void {
  setInterludes(true);
  const cards = GUIDES[0]?.blocks.find((block) => block.id === "resistencias")?.cards;
  if (cards && !cards.some((card) => card.title === "Interludios")) {
    const at = cards.findIndex((card) => card.title === "Acto 5");
    cards.splice(at, 2, { title: "Interludios", text: "−40 % a −50 %" });
  }
}
