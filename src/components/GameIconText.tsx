import { Fragment, useMemo, useState } from "react";
import { useIconMatcher } from "@/lib/gameIcons";

/**
 * Un texto con el icono del juego delante de cada moneda, runa o esencia que
 * nombra (8-12-2026). El novato reconoce antes el dibujo que el nombre, y más
 * si juega en otro idioma.
 *
 * El texto no cambia: solo se le pone delante el icono, la primera vez que
 * sale cada objeto. La imagen se pide al servidor de imágenes de GGG; si no
 * carga, se esconde y el texto se queda igual.
 */
export function GameIconText({ text }: { text: string }) {
  const matcher = useIconMatcher();
  const pieces = useMemo(() => (matcher === null ? [text] : matcher(text)), [matcher, text]);
  return (
    <>
      {pieces.map((piece, index) =>
        typeof piece === "string" ? (
          <Fragment key={index}>{piece}</Fragment>
        ) : (
          <Fragment key={index}>
            <GameIcon src={piece.icon} />
            {piece.text}
          </Fragment>
        ),
      )}
    </>
  );
}

function GameIcon({ src }: { src: string }) {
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
