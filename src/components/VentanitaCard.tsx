import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, PictureInPicture2 } from "lucide-react";
import { VENTANITA_DOWNLOAD_PATH, type VentanitaStatus } from "@shared/ventanita.js";
import { Badge } from "@/components/ui/badge";
import { texts, useText } from "@/i18n/lang";
import { api } from "@/lib/api";

const TEXT = texts(
  {
    title: "Ventanita para jugar",
    hook: "estos pasos, encima del juego",
    testing: "En pruebas",
    lead: "Una ventana pequeña encima de Path of Exile 2. Sigue la zona donde estás y te dice el paso de la guía: actos 1 a 4 y los tres interludios.",
    points: [
      "Lee el registro del juego (Client.txt) y mira si el juego está delante, para esconderse cuando no juegas. No toca el juego.",
      "No manda nada tuyo. Solo pregunta aquí, de vez en cuando, si hay una versión nueva.",
      "Solo para Windows y, de momento, solo en español.",
    ],
    warningTitle: "Windows te avisará al instalarla",
    warning: "No está firmada, así que sale «Windows protegió su PC». Pulsa «Más información» y después «Ejecutar de todas formas».",
    download: (version: string) => `Descargar para Windows (versión ${version}, unos 120 MB)`,
    notYet: "Todavía no está publicada. Vuelve en unos días.",
    checking: "Mirando si hay una versión publicada…",
    feedback: "Está en pruebas: si algo falla, cuéntalo con «Avisar de un problema», al pie de la página.",
  },
  {
    title: "In-game overlay",
    hook: "these steps, on top of the game",
    testing: "In testing",
    lead: "A small window on top of Path of Exile 2. It follows the zone you're in and tells you the guide step: acts 1 to 4 and the three interludes.",
    points: [
      "It reads the game's log (Client.txt) and checks whether the game is in front, to hide when you're not playing. It doesn't touch the game.",
      "It sends nothing of yours. It only asks here, now and then, whether there's a new version.",
      "Windows only and, for now, in Spanish only.",
    ],
    warningTitle: "Windows will warn you when you install it",
    warning: "It isn't signed, so you'll see \"Windows protected your PC\". Click \"More info\" and then \"Run anyway\".",
    download: (version: string) => `Download for Windows (version ${version}, about 120 MB)`,
    notYet: "It isn't published yet. Come back in a few days.",
    checking: "Checking whether a version is published…",
    feedback: "It's in testing: if something fails, tell us with \"Report a problem\" at the bottom of the page.",
  },
);

/**
 * La ventanita (el overlay), ofrecida como descarga «en pruebas» (plan de
 * lanzamiento, paso V). Vive en la guía del acto, porque es esa guía encima
 * del juego. Cerrada es una línea; abierta, los avisos van antes del botón:
 * qué lee, que no está firmada y que solo está en español. El botón solo sale
 * si hay una versión publicada; la web lo pregunta a su propio servidor, y
 * solo cuando alguien abre la tarjeta.
 */
export function VentanitaCard({ openRequest = 0 }: { openRequest?: number }) {
  const t = useText(TEXT);
  const [open, setOpen] = useState(openRequest > 0);
  // Abrirla desde fuera (la portada, un enlace `?open=ventanita`). Cambia con cada petición.
  const [seenRequest, setSeenRequest] = useState(openRequest);
  if (openRequest !== seenRequest) {
    setSeenRequest(openRequest);
    setOpen(true);
  }
  const [status, setStatus] = useState<VentanitaStatus | null>(null);
  // Se pregunta una sola vez, la primera que se abre.
  const asked = useRef(false);
  useEffect(() => {
    if (!open || asked.current) return;
    asked.current = true;
    api
      .ventanitaStatus()
      .then(setStatus)
      .catch(() => setStatus({ available: false, version: null }));
  }, [open]);

  return (
    <details
      className="group scroll-mt-24 rounded-xl border border-border/70 bg-card/40"
      data-testid="ventanita"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2 text-sm marker:content-none">
        <PictureInPicture2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="font-semibold text-foreground">{t.title}</span>
        <span className="text-muted-foreground">· {t.hook}</span>
        <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-300">
          {t.testing}
        </Badge>
        <ChevronDown className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-border/60 px-4 pb-4 pt-3 sm:px-5">
        <p className="text-sm text-muted-foreground">{t.lead}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-foreground/90">
          {t.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/[0.06] px-3 py-2 text-sm">
          <p className="font-semibold text-amber-200">{t.warningTitle}</p>
          <p className="mt-0.5 text-amber-100/85">{t.warning}</p>
        </div>
        <div className="mt-4" data-testid="ventanita-descarga" data-available={status === null ? "checking" : String(status.available)}>
          {status === null ? (
            <p className="text-sm text-muted-foreground">{t.checking}</p>
          ) : status.available && status.version !== null ? (
            <a
              href={VENTANITA_DOWNLOAD_PATH}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              data-testid="ventanita-descargar"
            >
              <Download className="size-4 shrink-0" aria-hidden="true" />
              {t.download(status.version)}
            </a>
          ) : (
            <p className="text-sm text-muted-foreground" data-testid="ventanita-sin-publicar">
              {t.notYet}
            </p>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t.feedback}</p>
      </div>
    </details>
  );
}
