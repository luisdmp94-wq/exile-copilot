import { useEffect, useRef, useState } from "react";
import { ChevronDown, ClipboardCopy, Download, PictureInPicture2 } from "lucide-react";
import type { CharacterProfile } from "@shared/domain.js";
import { overlayDownloadPath, type VentanitaStatus } from "@shared/ventanita.js";
import { Badge } from "@/components/ui/badge";
import { texts, useText } from "@/i18n/lang";
import { api } from "@/lib/api";

const TEXT = texts(
  {
    title: "Overlay de Exile Copilot",
    hook: "Los pasos de esta guía, encima del juego mientras juegas.",
    open: "Descargar para Windows",
    testing: "En pruebas",
    lead: "Una ventana pequeña encima de Path of Exile 2. Sigue la zona donde estás y te dice el paso de la guía: actos 1 a 4 y los tres interludios. En mapas, el jefe de cada mapa y con qué pega.",
    points: [
      "Lee el registro del juego (Client.txt) y mira si el juego está delante, para esconderse cuando no juegas. No toca el juego.",
      "No manda nada tuyo, salvo lo que eliges tú: si pegas en él tu código de Path of Building, lo manda a esta web para leerlo (no se guarda); si pegas el que copias aquí, pregunta a esta web por tu personaje para tenerlo al día. Aparte, pregunta aquí de vez en cuando si hay una versión nueva.",
      "Solo para Windows y, de momento, solo en español.",
    ],
    warningTitle: "Windows te avisará al instalarlo",
    warning: "No está firmado, así que sale «Windows protegió su PC». Pulsa «Más información» y después «Ejecutar de todas formas».",
    download: (version: string) => `Descargar para Windows (versión ${version}, unos 120 MB)`,
    notYet: "Todavía no está publicado. Vuelve en unos días.",
    checking: "Mirando si hay una versión publicada…",
    feedback: "Está en pruebas: si algo falla, cuéntalo con «Avisar de un problema», al pie de la página.",
    linkTitle: "Lleva tu personaje al overlay",
    linkLead: "Con él, el overlay te dice si vas bien contra el jefe de cada mapa, qué tienes pendiente y qué pasiva coger al subir de nivel.",
    linkCopy: (name: string) => `Copiar «${name}» para el overlay`,
    linkCopying: "Preparando…",
    linkCopied: "Copiado. Ahora, en el overlay: pulsa el engranaje ⚙ y «Pegar mi personaje».",
    linkManual: "No he podido copiarlo solo. Selecciona este texto, cópialo y, en el overlay, pulsa ⚙ y «Pegar mi personaje»:",
    linkFailed: "No he podido prepararlo. Tu personaje tiene que estar guardado en la web: ábrelo, guárdalo y prueba otra vez.",
    linkNoCharacter: "Primero carga tu personaje en la web. Después tendrás aquí un botón para llevarlo al overlay.",
    linkNote: "Es un texto corto con tus resistencias, tu vida y los consejos del Mentor. Se pega una vez: después, cada vez que actualices aquí este personaje, el overlay lo trae solo al abrirse y al entrar en tu guarida. Lleva una clave que solo sirve para leer este resumen. Más corto: copia tu código en Path of Building 2 y pulsa «Pegar mi personaje» en el overlay, sin pasar por aquí.",
  },
  {
    title: "Exile Copilot overlay",
    hook: "This guide's steps, on top of the game while you play.",
    open: "Download for Windows",
    testing: "In testing",
    lead: "A small window on top of Path of Exile 2. It follows the zone you're in and tells you the guide step: acts 1 to 4 and the three interludes. In maps, each map's boss and what it hits with.",
    points: [
      "It reads the game's log (Client.txt) and checks whether the game is in front, to hide when you're not playing. It doesn't touch the game.",
      "It sends nothing of yours, except what you choose: if you paste your Path of Building code into it, it sends that code to this site to read it (it isn't stored); if you paste the one you copy here, it asks this site for your character to keep it up to date. Besides that, it asks here now and then whether there's a new version.",
      "Windows only and, for now, in Spanish only.",
    ],
    warningTitle: "Windows will warn you when you install it",
    warning: "It isn't signed, so you'll see \"Windows protected your PC\". Click \"More info\" and then \"Run anyway\".",
    download: (version: string) => `Download for Windows (version ${version}, about 120 MB)`,
    notYet: "It isn't published yet. Come back in a few days.",
    checking: "Checking whether a version is published…",
    feedback: "It's in testing: if something fails, tell us with \"Report a problem\" at the bottom of the page.",
    linkTitle: "Take your character to the overlay",
    linkLead: "With it, the overlay tells you whether you're fine against each map's boss, what you have pending and which passive to take when you level up.",
    linkCopy: (name: string) => `Copy "${name}" for the overlay`,
    linkCopying: "Preparing…",
    linkCopied: "Copied. Now, in the overlay: click the gear ⚙ and «Pegar mi personaje».",
    linkManual: "I couldn't copy it for you. Select this text, copy it and, in the overlay, click ⚙ and «Pegar mi personaje»:",
    linkFailed: "I couldn't prepare it. Your character has to be saved on the site: open it, save it and try again.",
    linkNoCharacter: "Load your character on the site first. Then you'll have a button here to take it to the overlay.",
    linkNote: "It's a short text with your resistances, your life and the Mentor's advice, in Spanish like the overlay. You paste it once: after that, every time you update this character here, the overlay fetches it by itself when it opens and when you enter your hideout. It carries a key that only lets it read this summary. Shorter: copy your code in Path of Building 2 and click «Pegar mi personaje» in the overlay, without coming here.",
  },
);

/**
 * El overlay (antes «la ventanita»: el nombre visible cambió el 1-12-2026;
 * por dentro los archivos y los `data-testid` conservan el viejo), ofrecido como descarga «en pruebas» (plan de
 * lanzamiento, paso V). Vive en la guía del acto, porque es esa guía encima
 * del juego. Cerrada es una tarjeta con su botón; abierta, los avisos van antes del botón:
 * qué lee, que no está firmada y que solo está en español. El botón solo sale
 * si hay una versión publicada; la web lo pregunta a su propio servidor, y
 * solo cuando alguien abre la tarjeta.
 */
export function VentanitaCard({ openRequest = 0, profile = null }: { openRequest?: number; profile?: CharacterProfile | null }) {
  const t = useText(TEXT);
  // El «código para el overlay»: se pide al pulsar y se copia. Si el navegador no deja copiar, se enseña para copiarlo a mano.
  const [link, setLink] = useState<{ state: "idle" | "busy" | "copied" | "failed" } | { state: "manual"; code: string }>({ state: "idle" });
  const copyLink = async () => {
    if (!profile) return;
    setLink({ state: "busy" });
    try {
      const { code } = await api.overlayLink(profile.id);
      try {
        await navigator.clipboard.writeText(code);
        setLink({ state: "copied" });
      } catch {
        setLink({ state: "manual", code });
      }
    } catch {
      setLink({ state: "failed" });
    }
  };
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
      .catch(() => setStatus({ available: false, version: null, file: null }));
  }, [open]);

  return (
    <details
      className="group scroll-mt-24 rounded-xl border border-primary/45 bg-primary/[0.06]"
      data-testid="ventanita"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      {/* Luis, 1-12-2026: «casi no se nota». Cerrada era una línea gris; ahora es
          una tarjeta con su icono y un botón a la vista. El botón abre la tarjeta:
          los avisos siguen yendo antes de la descarga de verdad. */}
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2.5 rounded-xl px-4 py-3 marker:content-none sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <PictureInPicture2 className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 basis-48">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-base font-semibold text-foreground">{t.title}</span>
            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-300">
              {t.testing}
            </Badge>
          </span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{t.hook}</span>
        </span>
        <span
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors group-open:hidden hover:bg-primary/90 sm:w-auto"
          data-testid="ventanita-abrir"
        >
          <Download className="size-4 shrink-0" aria-hidden="true" />
          {t.open}
        </span>
        <ChevronDown className="ml-auto hidden size-5 shrink-0 rotate-180 text-muted-foreground group-open:block" aria-hidden="true" />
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
              href={overlayDownloadPath(status.file)}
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
        <div className="mt-4 rounded-lg border border-border/60 bg-background/40 px-3 py-3" data-testid="ventanita-personaje">
          <p className="text-sm font-semibold text-foreground">{t.linkTitle}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t.linkLead}</p>
          {profile === null ? (
            <p className="mt-2 text-sm text-muted-foreground" data-testid="ventanita-personaje-falta">
              {t.linkNoCharacter}
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void copyLink()}
                disabled={link.state === "busy"}
                className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-md border border-primary/50 bg-primary/10 px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-primary/20 disabled:opacity-60"
                data-testid="ventanita-personaje-copiar"
              >
                <ClipboardCopy className="size-4 shrink-0" aria-hidden="true" />
                {link.state === "busy" ? t.linkCopying : t.linkCopy(profile.name.trim() || "…")}
              </button>
              <div aria-live="polite" data-testid="ventanita-personaje-estado" data-state={link.state}>
                {link.state === "copied" && <p className="mt-2 text-sm text-emerald-300">{t.linkCopied}</p>}
                {link.state === "failed" && <p className="mt-2 text-sm text-amber-200">{t.linkFailed}</p>}
                {link.state === "manual" && (
                  <>
                    <p className="mt-2 text-sm text-amber-200">{t.linkManual}</p>
                    <textarea
                      readOnly
                      rows={3}
                      value={link.code}
                      onFocus={(event) => event.currentTarget.select()}
                      className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1 font-mono text-xs text-foreground"
                    />
                  </>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{t.linkNote}</p>
            </>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{t.feedback}</p>
      </div>
    </details>
  );
}
