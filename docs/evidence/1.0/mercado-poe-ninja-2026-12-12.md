# Mercado de PoE2 1.0: captura de poe.ninja (2026-12-12)

- Capturado el 2026-12-12, de madrugada (hora de España), con peticiones
  directas desde el equipo de desarrollo.
- Es la misma superficie que usa la web (`server/services/poeninja.ts`).
- Atribución al parche: las notas oficiales de la 1.0
  (https://pathofexile2.com/community/post/683) abren la liga «Conquerors of
  Wraeclast» y cierran la creación de personajes en las ligas de acceso
  anticipado. poe.ninja no publica la versión del juego: la atribución sale de
  esa procedencia, no del JSON.

## Ligas de economía

`GET https://poe.ninja/poe2/api/data/index-state` → `economyLeagues`:

| Liga | Hardcore | Indexada en poe.ninja |
|---|---|---|
| Conquerors of Wraeclast | no | sí |
| HC Conquerors of Wraeclast | sí | no |
| Standard | no | no |
| Hardcore | sí | no |
| Early Access | no | no |
| HC Early Access | sí | no |

`GET https://poe.ninja/poe2/api/economy/leagues` → ["Conquerors of Wraeclast",
"HC Conquerors of Wraeclast", "Standard", "Hardcore", "Early Access",
"HC Early Access"]

Conclusión: solo «Conquerors of Wraeclast» tiene economía indexada.
`DEFAULT_LEAGUE` debe pasar a `Conquerors of Wraeclast`.

## Cotización de muestra (Conquerors of Wraeclast)

`GET https://poe.ninja/poe2/api/economy/exchange/current/overview?league=Conquerors%20of%20Wraeclast&type=Currency`
devolvió 16 líneas a las pocas horas de abrir la liga. Moneda de referencia:
`exalted`.

| Moneda | Valor en orbes exaltados |
|---|---|
| Orb of Transmutation | 0.09091 |
| Orb of Augmentation | 0.04 |
| Regal Orb | 0.4466 |
| Orb of Alchemy | 0.6 |
| Exalted Orb | 1 |
| Chaos Orb | 1.91 |
| Orb of Chance | 2 |
| Divine Orb | 23.69 |

También hay precio de runas (11 líneas) y esencias (21 líneas). Las listas de
únicos (`stash/current/item/overview`, p. ej. `UniqueArmours`) responden pero
aún están vacías.

## Cambio de formato visto ese día

Desde la 1.0 poe.ninja da sus propias imágenes
(`https://assets.poe.ninja/poe2/items/…webp`) en vez de la ruta del servidor de
imágenes de GGG. La web no las usa: conserva las rutas de GGG que ya tenía y saca
el dibujo de lo nuevo de los archivos del juego (`npm run data:icons`).

## Límites

- Es una foto de las primeras horas de la liga: los precios cambian cada hora y
  al principio se mueven mucho. No son garantía.
- La web sigue mostrando la procedencia y la hora de cada consulta.
- Si poe.ninja cae o cambia de liga, la web degrada a caché o deja de mostrar
  precios; no inventa valores.
