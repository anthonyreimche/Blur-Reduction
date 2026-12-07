// The param-bag contract: the edit under the stage's qualified keys, the
// switch as a boolean and the blur as its index in KINDS. The pass's draw
// count, `draws`, is a derived uniform the stage works out from the edit on
// every frame (stage.ts), so no bag ever holds it.

import { DEFAULT_PARAMS, KINDS, RANGES, type Kind, type NumericKey, type Params } from "./model";
import type { UniformValue } from "./safelight";

export const EXT_ID = "blur-reduction";
export const STAGE_ID = `${EXT_ID}.deblur`;

export type EditKey = keyof Params;
export const EDIT_KEYS: readonly EditKey[] = ["on", "kind", "streakLength", "streakAngle", "focusRadius", "gaussRadius", "iterations", "suppression", "amount"];
/** What the pass reads; the switch and the amount only reach the inline. */
export const PASS_KEYS: readonly EditKey[] = ["kind", "streakLength", "streakAngle", "focusRadius", "gaussRadius", "iterations", "suppression"];
export const NUMERIC_KEYS: readonly NumericKey[] = ["streakLength", "streakAngle", "focusRadius", "gaussRadius", "iterations", "suppression", "amount"];
export const DRAWS_KEY = "draws" as const;

/** The labels the stage's uniforms carry (history, presets). */
export const LABELS: Record<EditKey, string> = {
  on: "Enabled",
  kind: "Blur",
  streakLength: "Length",
  streakAngle: "Angle",
  focusRadius: "Focus radius",
  gaussRadius: "Gaussian radius",
  iterations: "Iterations",
  suppression: "Noise suppression",
  amount: "Amount",
};

/** The blurs' names as the panel's segments and History show them. */
export const KIND_LABELS: Record<Kind, string> = { motion: "Motion", focus: "Focus", gaussian: "Gaussian" };

/** The panel's short names, for core's one-line label column: one blur's
 *  controls show at a time, so its radii read short, and Noise suppression
 *  keeps its full name in a tooltip. */
export const PANEL_LABELS: Partial<Record<EditKey, string>> = {
  focusRadius: "Radius",
  gaussRadius: "Radius",
  suppression: "Suppression",
};

const WHOLE: ReadonlySet<NumericKey> = new Set<NumericKey>(["iterations", "suppression", "amount"]);

export const qualified = (key: EditKey): string => `${STAGE_ID}.${key}`;

type Bag = Readonly<Record<string, unknown>>;
export type Patch = Record<string, number | boolean>;

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function clampTo(key: NumericKey, v: number): number {
  const { min, max } = RANGES[key];
  const clamped = Math.min(Math.max(v, min), max);
  return WHOLE.has(key) ? Math.round(clamped) : clamped;
}

/** `v` on its slider's step grid, as core's Slider snaps what it emits; the Slider prints `value` raw. */
export function shownValue(key: NumericKey, v: number): number {
  const { min, step } = RANGES[key];
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number((Math.round((v - min) / step) * step + min).toFixed(decimals)) || 0;
}

/** A missing or non-finite value reads as the default. */
function readEdit(valueOf: (key: EditKey) => unknown): Params {
  const out: Params = { ...DEFAULT_PARAMS };
  for (const key of EDIT_KEYS) {
    const v = valueOf(key);
    if (key === "on") {
      if (typeof v === "boolean") out.on = v;
      else if (finite(v)) out.on = v >= 0.5;
    } else if (!finite(v)) continue;
    else if (key === "kind") out.kind = KINDS[Math.min(Math.max(Math.round(v), 0), KINDS.length - 1)];
    else out[key] = clampTo(key, v);
  }
  return out;
}

/** `bag` is the host's untyped per-photo bag. */
export const readParams = (bag: Bag): Params => readEdit((key) => bag[qualified(key)]);

/** The stage's uniform values, by their own keys, as its `deriveUniforms` gets them. */
export const uniformParams = (values: Readonly<Record<string, UniformValue>>): Params => readEdit((key) => values[key]);

/** A param as the bag holds it. */
export function bagValue(p: Params, key: EditKey): number | boolean {
  if (key === "kind") return KINDS.indexOf(p.kind);
  return p[key];
}

/** `keys` of the edit. */
export function bagPatch(p: Params, keys: readonly EditKey[] = EDIT_KEYS): Patch {
  const out: Patch = {};
  for (const key of keys) out[qualified(key)] = bagValue(p, key);
  return out;
}

export const resetPatch = (): Patch => bagPatch(DEFAULT_PARAMS);
