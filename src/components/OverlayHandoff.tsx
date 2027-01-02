import { useEffect, useState } from "react";
import { Check, PictureInPicture2, X } from "lucide-react";
import type { CharacterProfile } from "@shared/domain.js";
import { readCharacterLevel } from "@shared/domain.js";
import { ascendancyIn, classIn } from "@shared/classNames.js";
import { UNNAMED_IMPORT } from "@shared/overlayLink.js";
import { Button } from "@/components/ui/button";
import { texts, useLang, useText } from "@/i18n/lang";
import { api } from "@/lib/api";

const TEXT = texts(
  {
    ask: "¿Qué personaje llevo al overlay?",
    take: (name: string, level: string) => `Llevar «${name}»${level}`,
    level: (level: number) => `, nivel ${level}`,
    taking: "Llevándolo…",
    other: "Es otro: pegar su código",
    pasteLabel: "En Path of Building 2: Importar/Exportar → Generar → Copiar. Pégalo aquí:",
    pastePlaceholder: "eN…",
    pasteGo: "Llevarlo al overlay",
    noPob: "No uso Path of Building",
    sent: (name: string) => `Hecho: «${name}» va para el overlay.`,
    sentHint: "Vuelve al juego. Aparece solo en unos segundos.",
    copied: (name: string) => `Copiado: «${name}».`,
    copiedHint: "Ahora, en el overlay, pulsa «Traer mi personaje».",
    noOverlay: "Aún no tengo el overlay",
    manual: "No he podido copiarlo solo. Copia este texto y, en el overlay, pulsa «Traer mi personaje»:",
    failed: "No ha salido. Prueba otra vez; si sigue igual, vuelve a pulsar «Traer mi personaje» en el overlay.",
    unreadable: "No he podido leer ese código. Cópialo otra vez en Path of Building 2.",
    close: "Cerrar",
  },
  {
    ask: "Which character goes to the overlay?",
    take: (name: string, level: string) => `Take "${name}"${level}`,
    level: (level: number) => `, level ${level}`,
    taking: "Taking it…",
    other: "Another one: paste its code",
    pasteLabel: "In Path of Building 2: Import/Export → Generate → Copy. Paste it here:",
    pastePlaceholder: "eN…",
    pasteGo: "Take it to the overlay",
    noPob: "I don't use Path of Building",
    sent: (name: string) => `Done: "${name}" is on its way to the overlay.`,
    sentHint: "Go back to the game. It shows up by itself in a few seconds.",
    copied: (name: string) => `Copied: "${name}".`,
    copiedHint: "Now, in the overlay, click «Traer mi personaje».",
    noOverlay: "I don't have the overlay yet",
    manual: "I couldn't copy it for you. Copy this text and, in the overlay, click «Traer mi personaje»:",
    failed: "It didn't work. Try again; if it keeps failing, click «Traer mi personaje» in the overlay again.",
    unreadable: "I couldn't read that code. Copy it again in Path of Building 2.",
    close: "Close",
  },
);

type Status = "idle" | "busy" | "sent" | "copied" | "failed" | "unreadable";

/**
 * «Llevar al overlay» (2-1-2027). Dos entradas y la misma caja, arriba del todo:
 * - Con `pairKey`: el overlay abrió la web y espera un personaje. Se elige y
 *   llega solo, sin copiar nada.
 * - Sin ella: el jugador ya estaba en la web. Se copia el código y se le dice
 *   el único botón que tiene que pulsar en el overlay.
 */
export function OverlayHandoff({
  pairKey,
  profile,
  onImport,
  onCreate,
  onSave,
  onSent,
  onGetOverlay,
  onClose,
}: {
  pairKey: string | null;
  /** El personaje abierto en la web; null si no hay ninguno suyo. */
  profile: CharacterProfile | null;
  /** Carga un código de Path of Building; false si no se pudo leer. */
  onImport: (code: string) => Promise<boolean>;
  onCreate: () => void;
  /** Guarda el personaje abierto si aún no lo está; null si no se pudo. */
  onSave: () => Promise<CharacterProfile | null>;
  /** El overlay que esperaba ya tiene su personaje. */
  onSent: () => void;
  onGetOverlay: () => void;
  onClose: () => void;
}) {
  const t = useText(TEXT);
  const { lang } = useLang();
  const [status, setStatus] = useState<Status>("idle");
  const [manualCode, setManualCode] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [code, setCode] = useState("");
  // Recién cargado de un código: en cuanto la web lo tenga abierto, se lleva sin otro clic.
  const [importedOver, setImportedOver] = useState<{ id: string | null } | null>(null);

  const take = async () => {
    setStatus("busy");
    try {
      const saved = await onSave();
      if (!saved) return setStatus("failed");
      if (pairKey !== null) {
        await api.overlayPair(pairKey, saved.id);
        onSent();
        return setStatus("sent");
      }
      const link = await api.overlayLink(saved.id);
      try {
        await navigator.clipboard.writeText(link.code);
        setManualCode(null);
      } catch {
        setManualCode(link.code);
      }
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  const importThenTake = async () => {
    setStatus("busy");
    const before = profile?.id ?? null;
    if (!(await onImport(code.trim()))) return setStatus("unreadable");
    setImportedOver({ id: before });
  };
  const arrived = importedOver !== null && profile !== null && profile.id !== importedOver.id;
  useEffect(() => {
    if (!arrived) return;
    const timer = window.setTimeout(() => {
      setImportedOver(null);
      setPasting(false);
      void take();
    }, 0);
    return () => window.clearTimeout(timer);
    // `take` usa el personaje de este mismo dibujado: basta con saber que ha llegado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrived]);

  // Sin clave, el botón que abre esta caja ya es la orden: se copia al abrirla.
  useEffect(() => {
    if (pairKey !== null) return;
    const timer = window.setTimeout(() => void take(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const busy = status === "busy";
  const done = status === "sent" || status === "copied";
  // Un código de Path of Building no trae el nombre: se dice su ascendencia o su clase.
  const ownName = profile?.name.trim() ?? "";
  const name =
    profile && (ownName === "" || ownName === UNNAMED_IMPORT)
      ? (profile.ascendancy ? ascendancyIn(lang, profile.ascendancy) : null) || classIn(lang, profile.characterClass)
      : ownName;
  const level = profile ? readCharacterLevel(profile) : null;
  const paste = profile === null || pasting;

  return (
    <section
      className="relative mb-4 mt-4 rounded-xl border border-primary/50 bg-primary/[0.08] px-4 py-3.5 pr-12 sm:px-5 sm:pr-12"
      aria-live="polite"
      data-testid="llevar-overlay"
      data-state={status}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t.close}
        className="absolute right-2 top-2 inline-flex size-9 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
        data-testid="llevar-overlay-cerrar"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
      {done ? (
        <div>
          <p className="flex items-center gap-2 text-base font-semibold text-emerald-300">
            <Check className="size-5 shrink-0" aria-hidden="true" />
            {status === "sent" ? t.sent(name) : manualCode === null ? t.copied(name) : null}
          </p>
          <p className="mt-0.5 text-sm text-foreground">
            {status === "sent" ? t.sentHint : manualCode === null ? t.copiedHint : t.manual}
          </p>
          {status === "copied" && manualCode !== null && (
            <textarea
              readOnly
              rows={3}
              value={manualCode}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-2 w-full rounded-md border border-border bg-background px-2 py-1 font-mono text-xs text-foreground"
            />
          )}
          {status === "copied" && (
            <button type="button" onClick={onGetOverlay} className="mt-1 min-h-9 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
              {t.noOverlay}
            </button>
          )}
        </div>
      ) : (
        <div>
          <p className="flex items-center gap-2 text-base font-semibold text-foreground">
            <PictureInPicture2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
            {t.ask}
          </p>
          {paste ? (
            <form
              className="mt-2"
              onSubmit={(event) => {
                event.preventDefault();
                void importThenTake();
              }}
            >
              <label htmlFor="llevar-overlay-codigo" className="text-sm text-muted-foreground">
                {t.pasteLabel}
              </label>
              <textarea
                id="llevar-overlay-codigo"
                rows={2}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder={t.pastePlaceholder}
                spellCheck={false}
                className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 font-mono text-xs text-foreground"
                data-testid="llevar-overlay-codigo"
              />
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                <Button type="submit" disabled={busy || code.trim() === ""} data-testid="llevar-overlay-pegar">
                  {busy ? t.taking : t.pasteGo}
                </Button>
                <button type="button" onClick={onCreate} className="min-h-9 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
                  {t.noPob}
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Button type="button" onClick={() => void take()} disabled={busy} className="h-auto min-h-9 max-w-full shrink whitespace-normal text-left" data-testid="llevar-overlay-este">
                {busy ? t.taking : t.take(name, level?.known ? t.level(level.level) : "")}
              </Button>
              <button
                type="button"
                onClick={() => setPasting(true)}
                className="min-h-9 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                data-testid="llevar-overlay-otro"
              >
                {t.other}
              </button>
            </div>
          )}
          {(status === "failed" || status === "unreadable") && (
            <p className="mt-2 text-sm text-amber-200">{status === "failed" ? t.failed : t.unreadable}</p>
          )}
        </div>
      )}
    </section>
  );
}
