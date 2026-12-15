import { createElement, type ComponentProps, type ComponentType } from "react";
import type { GuidesSection } from "@/sections/GuidesSection";

type GuidesSectionProps = ComponentProps<typeof GuidesSection>;
type GuidesSectionComponent = ComponentType<GuidesSectionProps>;

let resolvedGuidesSection: GuidesSectionComponent | null = null;
let inFlight: Promise<{ default: GuidesSectionComponent }> | null = null;

export function hasPreloadedGuidesSection(): boolean {
  return resolvedGuidesSection !== null;
}

export function PreloadedGuidesSection(props: GuidesSectionProps) {
  return resolvedGuidesSection === null ? null : createElement(resolvedGuidesSection, props);
}

/**
 * Descarga el módulo de guías una sola vez y guarda la referencia síncrona para
 * que ni entrar/recargar en `/guias/*` ni cambiar a la pestaña «Actos» enseñen
 * el cartel «Abriendo las guías…» cuando el módulo ya está disponible.
 */
export function preloadGuidesSection(): Promise<{ default: GuidesSectionComponent }> {
  inFlight ??= import("@/sections/GuidesSection")
    .then((module) => {
      resolvedGuidesSection = module.GuidesSection;
      return { default: module.GuidesSection };
    })
    .catch((error) => {
      inFlight = null;
      throw error;
    });
  return inFlight;
}
