import type { SiteSettings } from "@/lib/types";

export function getThemeVariant(settings: SiteSettings) {
  return {
    mode: settings.themeMode,
    density: settings.themeDensity,
    isReading: settings.themeMode === "reading",
    isCompact: settings.themeDensity === "compact"
  };
}
