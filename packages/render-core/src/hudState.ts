import type { Species } from "@habitat/sim-core";

export interface HudState {
  populations: Record<Species, number>;
  mode: "observer" | "possession";
  possessedLabel?: string;
  healthPct?: number;
  energyPct?: number;
  paused: boolean;
  timeScale: number;
}

export const TIME_SCALE_OPTIONS = [1, 2, 4, 8] as const;
