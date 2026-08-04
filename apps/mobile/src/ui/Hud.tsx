import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SPECIES_NAMES, TIME_SCALE_OPTIONS, type HudState } from "@habitat/render-core";
import { Species } from "@habitat/sim-core";

interface Props {
  state: HudState;
  onTogglePause: () => void;
  onSetTimeScale: (scale: number) => void;
}

/** Native counterpart to apps/web's Hud — same `HudState` shape, rendered as RN views instead
 * of DOM elements, with the click/Esc/Space hint replaced by the on-screen touch controls. */
export function Hud({ state, onTogglePause, onSetTimeScale }: Props) {
  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.panel}>
        {Object.entries(state.populations).map(([code, count]) => (
          <Text key={code} style={styles.text}>
            {SPECIES_NAMES[Number(code) as Species]}: {count}
          </Text>
        ))}
      </View>

      <View style={styles.panel}>
        <Text style={styles.text}>
          {state.mode === "observer" ? "Observer mode" : `Possessing: ${state.possessedLabel ?? "?"}`}
        </Text>
      </View>

      {state.mode === "possession" && state.healthPct !== undefined && state.energyPct !== undefined && (
        <View style={styles.panel}>
          <Text style={styles.text}>Health</Text>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${Math.round(state.healthPct * 100)}%` }]} />
          </View>
          <Text style={styles.text}>Energy</Text>
          <View style={styles.bar}>
            <View style={[styles.barFill, styles.barFillEnergy, { width: `${Math.round(state.energyPct * 100)}%` }]} />
          </View>
        </View>
      )}

      <View style={[styles.panel, styles.controls]}>
        <TouchableOpacity style={[styles.button, state.paused && styles.buttonActive]} onPress={onTogglePause}>
          <Text style={styles.text}>{state.paused ? "Resume" : "Pause"}</Text>
        </TouchableOpacity>
        {TIME_SCALE_OPTIONS.map((scale) => (
          <TouchableOpacity
            key={scale}
            style={[styles.button, !state.paused && state.timeScale === scale && styles.buttonActive]}
            onPress={() => onSetTimeScale(scale)}
          >
            <Text style={styles.text}>{scale}x</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: "absolute", top: 50, left: 10, right: 10, gap: 8 },
  panel: { backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 6, padding: 8, marginBottom: 4 },
  controls: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  text: { color: "white", fontSize: 13 },
  button: { backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 4, paddingVertical: 6, paddingHorizontal: 10 },
  buttonActive: { backgroundColor: "rgba(255,255,255,0.4)" },
  bar: { height: 8, backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 4, overflow: "hidden", marginTop: 2, marginBottom: 4 },
  barFill: { height: "100%", backgroundColor: "#e05555" },
  barFillEnergy: { backgroundColor: "#4a9de0" },
});
