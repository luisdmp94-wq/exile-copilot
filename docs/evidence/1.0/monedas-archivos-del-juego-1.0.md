# Monedas básicas en los archivos del juego 1.0.0.2.4 (2026-12-12)

- Leído el 2026-12-12 de los archivos del cliente **1.0.0.2.4**, bajados de los
  servidores de actualización de Grinding Gear Games con
  `npm run data:texts` (`scripts/refresh-game-texts.ts`). La versión la da el
  propio servidor de parches (`patch.pathofexile2.com:13060`).
- Es el texto que el juego enseña en el objeto (tabla `BaseItemTypes` y su
  descripción), en inglés y en español. Queda guardado en
  `server/data/gameTexts.json` (`patch: "1.0.0.2.4"`).

## Efecto de cada moneda, tal como lo escribe el juego

| Español | Inglés | Efecto (inglés) | Efecto (español) |
|---|---|---|---|
| Orbe de transmutación | Orb of Transmutation | Upgrades a Normal item to a Magic item with 1 modifier | Mejora un objeto de normal a mágico y le otorga 1 modificador |
| Orbe de aumento | Orb of Augmentation | Augments a Magic item with a new random modifier | Mejora un objeto mágico agregándole un nuevo modificador aleatorio |
| Orbe regio | Regal Orb | Upgrades a Magic item to a Rare item, adding 1 modifier | Mejora un objeto de mágico a raro y le agrega 1 modificador |
| Orbe de alquimia | Orb of Alchemy | Upgrades a Normal or Magic item to a Rare item with 4 random modifiers | Mejora un objeto normal o mágico a raro y le otorga 4 modificadores |
| Orbe exaltado | Exalted Orb | Augments a Rare item with a new random modifier | Mejora un objeto raro agregándole un nuevo modificador aleatorio |
| Orbe de caos | Chaos Orb | Removes a random modifier and augments a Rare item with a new random modifier | Elimina un modificador aleatorio y mejora un objeto raro con un nuevo modificador aleatorio |
| Orbe divino | Divine Orb | Randomises the numeric values of modifiers on an item | Aleatoriza los valores numéricos de los modificadores de un objeto |
| Orbe de anulación | Orb of Annulment | Removes a random modifier from an item | Elimina un modificador aleatorio de un objeto |

## Conclusión

Las transiciones que enseña la web (normal → mágico → raro, y añadir o quitar
un modificador) coinciden con el texto del juego 1.0. Las notas oficiales de la
1.0 y sus dos arreglos rápidos no cambian ninguna de estas monedas
(`notas-oficiales-1.0.md`).

## Límites

- Es el texto del juego, no una prueba hecha a mano en el cliente: no dice qué
  modificadores pueden salir ni con qué probabilidad.
- La web sigue sin predecir el resultado aleatorio.
