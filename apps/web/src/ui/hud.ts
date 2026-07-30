import { Species } from "@habitat/sim-core";
import { SPECIES_NAMES } from "@habitat/render-core";

export interface HudState {
  populations: Record<Species, number>;
  mode: "observer" | "possession";
  possessedLabel?: string;
  healthPct?: number;
  energyPct?: number;
  paused: boolean;
  timeScale: number;
}

const TIME_SCALE_OPTIONS = [1, 2, 4, 8];

export class Hud {
  private populationEl: HTMLDivElement;
  private modeEl: HTMLDivElement;
  private statsEl: HTMLDivElement;
  private pauseButton: HTMLButtonElement;
  private speedButtons: HTMLButtonElement[] = [];

  constructor(onTogglePause: () => void, onSetTimeScale: (scale: number) => void) {
    const root = document.createElement("div");
    root.className = "hud";

    this.populationEl = document.createElement("div");
    this.populationEl.className = "hud-panel hud-population";
    root.appendChild(this.populationEl);

    this.modeEl = document.createElement("div");
    this.modeEl.className = "hud-panel hud-mode";
    root.appendChild(this.modeEl);

    this.statsEl = document.createElement("div");
    this.statsEl.className = "hud-panel hud-stats";
    this.statsEl.style.display = "none";
    root.appendChild(this.statsEl);

    const hint = document.createElement("div");
    hint.className = "hud-panel hud-hint";
    hint.textContent =
      "Click an animal to possess it · Esc to return to observer mode · Space to eat/attack while possessing";
    root.appendChild(hint);

    const controls = document.createElement("div");
    controls.className = "hud-panel hud-controls";

    this.pauseButton = document.createElement("button");
    this.pauseButton.textContent = "Pause";
    this.pauseButton.onclick = onTogglePause;
    controls.appendChild(this.pauseButton);

    for (const scale of TIME_SCALE_OPTIONS) {
      const button = document.createElement("button");
      button.textContent = `${scale}x`;
      button.onclick = () => onSetTimeScale(scale);
      controls.appendChild(button);
      this.speedButtons.push(button);
    }
    root.appendChild(controls);

    document.body.appendChild(root);
  }

  update(state: HudState): void {
    this.populationEl.innerHTML = Object.entries(state.populations)
      .map(([code, count]) => `${SPECIES_NAMES[Number(code) as Species]}: ${count}`)
      .join("<br>");

    this.modeEl.textContent =
      state.mode === "observer" ? "Observer mode" : `Possessing: ${state.possessedLabel ?? "?"}`;

    if (state.mode === "possession" && state.healthPct !== undefined && state.energyPct !== undefined) {
      this.statsEl.style.display = "block";
      this.statsEl.innerHTML = `
        Health
        <div class="hud-bar"><div class="hud-bar-fill" style="width:${Math.round(state.healthPct * 100)}%"></div></div>
        Energy
        <div class="hud-bar"><div class="hud-bar-fill energy" style="width:${Math.round(state.energyPct * 100)}%"></div></div>
      `;
    } else {
      this.statsEl.style.display = "none";
    }

    this.pauseButton.textContent = state.paused ? "Resume" : "Pause";
    this.pauseButton.classList.toggle("active", state.paused);
    for (let i = 0; i < TIME_SCALE_OPTIONS.length; i++) {
      this.speedButtons[i].classList.toggle(
        "active",
        !state.paused && state.timeScale === TIME_SCALE_OPTIONS[i],
      );
    }
  }
}
