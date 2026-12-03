import { useState } from "react";
import { Scale } from "lucide-react";
import type { CharacterProfile, Item } from "@shared/domain.js";
import { FoundItemCard } from "@/components/FoundItemCard";
import { ItemCompareCard } from "@/components/ItemCompareCard";
import { texts, useText } from "@/i18n/lang";
import { hasWornGear } from "@/lib/foundItem";
import { cn } from "@/lib/utils";

/** Contra qué se compara la pieza: la que el personaje lleva puesta, u otra que también se pega. */
export type PieceCompareMode = "worn" | "two";

const TEXT = texts(
  {
    title: "Compara una pieza",
    modes: "Con qué la comparo",
    worn: "Con la que llevo puesta",
    two: "Con otra pieza",
  },
  {
    title: "Compare an item",
    modes: "What to compare it with",
    worn: "With what I'm wearing",
    two: "With another item",
  },
);

interface PieceCompareToolProps {
  patch: string;
  profile: CharacterProfile | null;
  /** Pieza que llega ya leída desde otra área («Compararla con otra»). */
  preset?: { item: Item; seq: number } | null;
  /** Otra parte de la web pide abrir uno de los dos modos. Cambia con cada `seq`. */
  modeRequest?: { mode: PieceCompareMode; seq: number } | null;
}

/**
 * Un solo sitio para mirar una pieza (plan de lanzamiento, paso 2). Antes eran
 * dos tarjetas con dos nombres, «¿Me sirve lo que he encontrado?» y «¿Cuál de
 * estas dos es mejor?». Ahora es una pregunta: con qué la comparo. Sin equipo
 * guardado solo se puede comparar con otra pieza, y no se pregunta.
 *
 * Las dos siguen montadas: lo pegado en una no se pierde al mirar la otra.
 */
export function PieceCompareTool({ patch, profile, preset = null, modeRequest = null }: PieceCompareToolProps) {
  const t = useText(TEXT);
  const canWorn = profile !== null && hasWornGear(profile);
  const [mode, setMode] = useState<PieceCompareMode>(canWorn ? "worn" : "two");
  const [seenRequest, setSeenRequest] = useState<number | null>(null);
  if (modeRequest !== null && modeRequest.seq !== seenRequest) {
    setSeenRequest(modeRequest.seq);
    setMode(modeRequest.mode);
  }
  // Una pieza que llega ya leída va a la casilla A de «con otra pieza».
  const [seenPreset, setSeenPreset] = useState<number | null>(null);
  if (preset !== null && preset.seq !== seenPreset) {
    setSeenPreset(preset.seq);
    setMode("two");
  }
  const shown: PieceCompareMode = canWorn ? mode : "two";

  return (
    <section
      className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-5"
      aria-labelledby="mirar-pieza-titulo"
      data-testid="mirar-pieza"
    >
      <h2 id="mirar-pieza-titulo" className="flex items-center gap-2 text-lg font-semibold text-foreground">
        <Scale className="size-5 shrink-0 text-primary" aria-hidden="true" />
        {t.title}
      </h2>
      {canWorn && (
        <div
          className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-secondary/40 p-1"
          role="tablist"
          aria-label={t.modes}
          data-testid="mirar-pieza-modos"
        >
          {(["worn", "two"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={shown === option}
              onClick={() => setMode(option)}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-semibold transition-colors",
                shown === option ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
              data-testid={`mirar-pieza-modo-${option}`}
            >
              {t[option]}
            </button>
          ))}
        </div>
      )}
      {canWorn && profile !== null && (
        <div className="mt-3" hidden={shown !== "worn"}>
          <FoundItemCard embedded patch={patch} profile={profile} />
        </div>
      )}
      <div className="mt-3" hidden={shown !== "two"}>
        <ItemCompareCard embedded patch={patch} profile={profile} preset={preset} />
      </div>
    </section>
  );
}
