import { useRef, useState, type RefObject } from "react";
import { Info, Pencil } from "lucide-react";
import { isSecondWeaponSetSlot, type CharacterProfile, type Item, type Recommendation } from "@shared/domain.js";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EquipmentPanel } from "@/components/EquipmentPanel";
import { ItemDetailDialog } from "@/components/ItemDetailDialog";
import { BuildMemorySection } from "@/components/BuildMemorySection";
import type { JournalState } from "@/hooks/useJournal";
import { texts, useText } from "@/i18n/lang";

const TEXT = texts(
  {
    equipment: "Equipo",
    unverified: (count: number) =>
      `${count} ${count === 1 ? "dato" : "datos"} sin comprobar — mira «Qué sé y qué no»`,
    editProfile: "Editar personaje",
    editHint: "Nivel, resistencias y habilidades: rellénalo rápido con una captura o un código de PoB2.",
    restoring: "Restaurando tu último personaje…",
  },
  {
    equipment: "Equipment",
    unverified: (count: number) =>
      `${count} unverified ${count === 1 ? "detail" : "details"} — see “What I know and what I don't”`,
    editProfile: "Edit character",
    editHint: "Level, resistances and skills: fill them in fast with a screenshot or a PoB2 code.",
    restoring: "Restoring your last character…",
  },
);

interface ExpedienteSectionProps {
  profile: CharacterProfile | null;
  restoring: boolean;
  /** Ids del contenido dominante del Caso Abierto. Vacío = ninguna celda señalada. */
  highlightedItemIds: Set<string>;
  /** Recomendaciones vigentes: el diálogo de objeto enseña las que lo citan. */
  recommendations: Recommendation[];
  /** Datos no verificados del caso abierto; alimenta el aviso discreto. */
  limitations: string[];
  focusedItemId: string | null;
  onFocusHandled: () => void;
  dialogTriggerRef: RefObject<HTMLElement | null>;
  /** Lleva la atención al Caso Abierto (navegación objeto → caso). */
  onShowOpenCase: () => void;
  /** Notifica al mentor contextual qué pieza está inspeccionando el jugador. */
  onInspectItem?: (item: Item) => void;
  /** Restaura el contexto de área cuando termina la inspección. */
  onInspectionEnd?: () => void;
  onEditExpediente: () => void;
  /**
   * Abre «Añadir equipo»: pegar piezas sin pasar por el formulario entero.
   * Con `"second-set"`, la pieza que se pegue va al juego de armas 2.
   */
  onAddGear?: (target?: "second-set") => void;
  /** Quita una pieza del equipo y lo guarda. */
  onRemoveItem?: (itemId: string) => Promise<boolean>;
  /** Cambia el juego de armas 1 por el 2 y lo guarda. */
  onSwapWeaponSets?: () => Promise<boolean>;
  journal: JournalState;
  profilePersisted: boolean;
  savingProfile: boolean;
  onSaveProfile: () => void;
  onOpenCrafting: (itemId: string) => void;
  /** Identidad del contexto para mantener sincronizada la marca de la paperdoll. */
  mentorContextId?: string;
}

/**
 * Columna «Expediente»: quién es el personaje y qué lleva puesto.
 *
 * Es una vista de SOLO LECTURA derivada del perfil guardado. No es una segunda
 * instancia de `CharacterSection`: el editor completo sigue siendo único y vive
 * en el panel lateral «Editar expediente».
 */
export function ExpedienteSection({
  profile,
  restoring,
  highlightedItemIds,
  recommendations,
  limitations,
  focusedItemId,
  onFocusHandled,
  dialogTriggerRef,
  onShowOpenCase,
  onInspectItem,
  onInspectionEnd,
  onEditExpediente,
  onAddGear,
  onRemoveItem,
  onSwapWeaponSets,
  journal,
  profilePersisted,
  savingProfile,
  onSaveProfile,
  onOpenCrafting,
  mentorContextId,
}: ExpedienteSectionProps) {
  const t = useText(TEXT);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const items = profile?.items ?? [];
  // El objeto abierto es el elegido aquí o el que pide el Caso Abierto
  // (navegación recomendación → objeto). Se deriva: nada de setState en render.
  const openItemId = selectedItemId ?? focusedItemId;
  const selectedItem: Item | null = items.find((item) => item.id === openItemId) ?? null;
  const mentorItemId = mentorContextId?.startsWith("item:")
    ? mentorContextId.slice("item:".length)
    : null;
  const activeEquipmentItemId = selectedItemId ?? mentorItemId ?? focusedItemId;

  const closeDetail = () => {
    const wasOpen = selectedItemId !== null || focusedItemId !== null;
    const wasDirectSelection = selectedItemId !== null;
    setSelectedItemId(null);
    if (focusedItemId !== null) onFocusHandled();
    // Una elección directa permanece como contexto del Mentor aunque se cierre
    // el detalle. La navegación desde una recomendación sí vuelve al contexto base.
    if (wasOpen && !wasDirectSelection) onInspectionEnd?.();
  };

  const relatedRecommendations = recommendations.filter(
    (rec) => selectedItem !== null && rec.relatedItemIds.includes(selectedItem.id),
  );

  // true mientras el diálogo se cierra por «Ver recomendaciones»: el foco no
  // vuelve al disparador sino al Caso Abierto, que es el destino real.
  const navigationTarget = useRef<"case" | "crafting" | null>(null);
  const goToOpenCase = () => {
    navigationTarget.current = "case";
    closeDetail();
    onShowOpenCase();
  };
  const goToCrafting = (itemId: string) => {
    navigationTarget.current = "crafting";
    closeDetail();
    onOpenCrafting(itemId);
  };

  if (restoring) {
    return (
      <section className="superficie-panel flex flex-col gap-4 p-5" aria-busy="true">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-64 w-full" />
        <RestoringText />
      </section>
    );
  }

  if (profile === null) return null;

  return (
    <section
      className="dossier-panel superficie-panel flex flex-col gap-5 p-5 sm:p-6"
      aria-labelledby="expediente-equipo-titulo"
    >
      {/* Nombre, clase, nivel y estado de guardado viven en la franja del
          personaje (CharacterStrip), visible en las tres áreas. */}
      <div className="flex flex-col gap-1.5">
        {/* El editor va arriba y destacado: abajo del todo, tras el equipo y la
            memoria de la build, casi no se veía. */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="expediente-equipo-titulo"
            className="dossier-title text-lg font-semibold leading-tight text-foreground"
          >
            {t.equipment}
          </h2>
          <Button
            type="button"
            size="sm"
            onClick={onEditExpediente}
            data-testid="abrir-editor-expediente"
          >
            <Pencil className="size-4" aria-hidden="true" />
            {t.editProfile}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t.editHint}</p>
        {limitations.length > 0 && (
          <p
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            data-testid="expediente-limitaciones"
          >
            <Info className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{t.unverified(limitations.length)}</span>
          </p>
        )}
      </div>

      <EquipmentPanel
        items={profile.items}
        highlightedItemIds={highlightedItemIds}
        activeItemId={activeEquipmentItemId}
        onSelectItem={(item, trigger) => {
          dialogTriggerRef.current = trigger;
          setSelectedItemId(item.id);
          onInspectItem?.(item);
        }}
        onAddItem={onAddGear}
      />

      <BuildMemorySection
        profile={profile}
        journal={journal}
        profilePersisted={profilePersisted}
        savingProfile={savingProfile}
        onSaveProfile={onSaveProfile}
      />

      <ItemDetailDialog
        item={selectedItem}
        triggerRef={dialogTriggerRef}
        relatedRecommendations={relatedRecommendations}
        onOpenChange={(open) => {
          if (!open) closeDetail();
        }}
        onReplace={
          onAddGear
            ? () => {
                // Cambiar un arma del juego 2 es pegar otra en el juego 2.
                const secondSet = selectedItem !== null && isSecondWeaponSetSlot(selectedItem.slot);
                closeDetail();
                onAddGear(secondSet ? "second-set" : undefined);
              }
            : undefined
        }
        onSwapWeaponSets={
          onSwapWeaponSets
            ? () => {
                void onSwapWeaponSets().then((swapped) => {
                  if (swapped) closeDetail();
                });
              }
            : undefined
        }
        onRemove={
          onRemoveItem
            ? (itemId) => {
                void onRemoveItem(itemId).then((removed) => {
                  if (removed) closeDetail();
                });
              }
            : undefined
        }
        onGoToRecommendations={goToOpenCase}
        onGoToCrafting={goToCrafting}
        getCloseFocusTarget={() => {
          const target = navigationTarget.current;
          navigationTarget.current = null;
          if (target === "case") return document.getElementById("caso-abierto");
          if (target === "crafting") return document.getElementById("crafting-workspace-title");
          return null;
        }}
      />
    </section>
  );
}

function RestoringText() {
  const t = useText(TEXT);
  return <p className="text-sm text-muted-foreground">{t.restoring}</p>;
}
