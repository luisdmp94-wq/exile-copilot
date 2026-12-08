import { Fragment, useMemo, useState } from "react";
import { useIconFinder } from "@/lib/gameIcons";

/**
 * Un texto con el icono del juego delante de cada moneda, runa, gema o único
 * que nombra (8-12-2026). El novato reconoce antes el dibujo que el nombre, y
 * más si juega en otro idioma.
 *
 * El texto no cambia: solo se le pone delante el icono, la primera vez que
 * sale cada objeto. La imagen se pide fuera (`shared/gameIcons.ts`); si no
 * carga, se esconde y el texto se queda igual.
 */
export function GameIconText({ text }: { text: string }) {
  const finder = useIconFinder();
  const pieces = useMemo(() => (finder === null ? [text] : finder.split(text)), [finder, text]);
  return (
    <>
      {pieces.map((piece, index) =>
        typeof piece === "string" ? (
          <Fragment key={index}>{piece}</Fragment>
        ) : (
          <Fragment key={index}>
            <GameIconImage src={piece.icon} />
            {piece.text}
          </Fragment>
        ),
      )}
    </>
  );
}

/**
 * El icono de un nombre exacto (una gema en una lista, un botón): nada si la
 * web no lo conoce. A diferencia de `GameIconText`, aquí no se busca dentro de
 * una frase, así que valen también los nombres de una sola palabra.
 */
export function GameIcon({ name }: { name: string }) {
  const finder = useIconFinder();
  const src = finder?.of(name) ?? null;
  return src === null ? null : <GameIconImage src={src} />;
}

function GameIconImage({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setBroken(true)}
      className="mr-1 inline-block h-[1.35em] w-[1.35em] object-contain align-[-0.3em]"
      data-testid="icono-juego"
    />
  );
}
