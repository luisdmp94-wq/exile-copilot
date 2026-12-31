/**
 * La build que la web le da al overlay para comparar piezas (31-12-2026).
 *
 * Luis: «¿podrías añadir esto al overlay?» (medir una pieza con Path of Building
 * sin salir del juego). El «código para el overlay» solo lleva números y frases;
 * para medir una pieza hace falta el personaje entero. Lo prepara la web, que ya
 * sabe escribir el XML de PoB2 desde cualquier personaje (también los que no
 * vienen de PoB2), y la cuenta la hace el overlay en el ordenador del jugador.
 *
 * Solo viaja si el overlay lo pide (`build`): los overlays de antes no lo reciben.
 */
import { z } from "zod";

export const OverlayBuildSchema = z.object({
  /** El XML de PoB2 comprimido (deflate) en base64. */
  xml: z.string().min(20).max(400_000),
  /** Con qué habilidades se puede medir, la de daño principal primero; `group` es su sitio en el XML (1 = la primera). */
  skills: z.array(z.object({ name: z.string().min(1).max(80), group: z.number().int().min(1).max(200) })).max(8),
});
export type OverlayBuild = z.infer<typeof OverlayBuildSchema>;
