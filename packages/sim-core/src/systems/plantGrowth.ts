import type { Ecs } from "../ecs";
import { environmentGrowthMultiplier } from "../statResolver";

export function run(ecs: Ecs, dt: number): void {
  const multiplier = environmentGrowthMultiplier();
  for (const growth of ecs.plantGrowths.values()) {
    const rate = growth.growthRatePerSecond * growth.growthMultiplier * multiplier;
    growth.growthStage = Math.min(growth.growthStage + rate * dt, 1.0);
  }
}
