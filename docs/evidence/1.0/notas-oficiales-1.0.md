# Revisión de las notas oficiales de PoE2 1.0 (hasta 1.0.0 Hotfix 2)

- Revisado el 2026-12-12, de madrugada (hora de España).
- Fuente: categoría «Patch Notes» de la web nueva de Grinding Gear Games,
  https://pathofexile2.com/community/patch-notes
- Se leyeron las tres entradas que hay a esa hora:

| Entrada | Dirección | Publicada |
|---|---|---|
| Content Update 1.0.0 — Path of Exile 2: Full Release | https://pathofexile2.com/community/post/683 | 2026-12-08, con añadidos «Updates for 8th December», «Updates for 10/12/26» y «Updates for 11/12/26» (NZT) |
| 1.0.0 Hotfix | https://pathofexile2.com/community/post/1956 | 2026-12-11 (dos cuelgues del cliente y cuatro de instancia) |
| 1.0.0 Hotfix 2 | https://pathofexile2.com/community/post/2301 | 2026-12-12 (avisos de reclutas de la liga en otras ligas, tercer juego de armas fantasma y cuelgues) |

- El cliente instalado ese día es el **1.0.0.2.4**, según el servidor de
  actualizaciones de GGG (`patch.pathofexile2.com:13060`), el mismo del que
  salen los archivos del juego que usa la web.
- Liga nueva: «Conquerors of Wraeclast» (normal, Hardcore y SSF). Las ligas de
  acceso anticipado ya no admiten personajes nuevos.

## Qué dicen, por área

**Texto de objetos (Ctrl+C):** ninguna de las tres entradas cambia el formato
de la copia de objetos. Las notas solo dicen que los modificadores a la vez
fabricados y fracturados se distinguen mejor a la vista, y que la búsqueda del
Mercado del juego se enfoca sola. Sí hay más de 120 bases nuevas (dagas,
trampas, espadas): la web ya las tiene en su lista de objetos (archivos del
juego 1.0.0.2.4).

**Monedas básicas** (Transmutación, Aumento, Regio, Exaltado, Alquimia, Caos,
Divino, Anulación): ninguna entrada cambia su efecto. El Divino aparece solo
como forma de actualizar los valores de únicos retocados. Los textos del juego
de esas monedas están copiados en `monedas-archivos-del-juego-1.0.md`.

**Essences y Alloys:** sí cambian cosas (la Essence of the Breach da calidad
como modificador fracturado; la Celestial Alloy da crítico en armas marciales
en vez de velocidad de ataque; los Fracturing Orbs piden cuatro modificadores
fracturables). La web no las revisa todavía: esa área sigue en
`review-required`.

**Árbol de pasivas:** árbol nuevo de la 1.0, con zonas del Duelista y la
Sombra. Se quita el nodo clave «Dance with Death» (los objetos que lo daban
pasan a «Withering Disintegration»). GGG publicó el export
`grindinggear/poe2-skilltree-export` con el commit 73854d1d («1.0.0 preview»,
2026-12-11 00:09 UTC); no hay otro posterior a la hora de la revisión.

**Mercado:** liga «Conquerors of Wraeclast». Ver
`mercado-poe-ninja-2026-12-12.md`.

## Límites

- Las notas no son el juego: lo que no dicen no está comprobado en el cliente.
- Falta una copia directa de objetos (Ctrl+C) desde el cliente 1.0 en español
  y en inglés; sin ella, la importación de objetos queda limitada.
