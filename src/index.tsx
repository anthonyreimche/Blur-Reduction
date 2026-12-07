// Blur Reduction, a Safelight extension (GPL-3.0-or-later).
//
// Undoes motion, focus and Gaussian blur by Richardson-Lucy deconvolution of
// linear luminance with total-variation regularization. Registers the
// scene-linear stage (stage.ts) and the Develop panel (Panel.tsx), which also
// edits a mask's in the Masking panel, so a moving subject can be fixed on
// its own.

import { TITLE, stepLabel } from "./edit";
import { BlurPanel } from "./Panel";
import { EDIT_KEYS, EXT_ID, qualified, resetPatch } from "./params";
import { api, initRuntime } from "./rt";
import type { SafelightAPI } from "./safelight";
import { deblurStage } from "./stage";
import { forgetTrace } from "./Trace";

export const PANEL_ID = `${EXT_ID}.panel`;

function reset(): void {
  const dev = api.stores.useDevelopStore.getState();
  dev.setDynParams(resetPatch());
  void dev.commitEdit(stepLabel("reset"), { detail: "All settings" });
}

export function activate(host: SafelightAPI): void {
  initRuntime(host);
  host.registerProcessingStage(deblurStage());
  host.registerPanel({
    id: PANEL_ID,
    title: TITLE,
    component: BlurPanel,
    defaultDock: { module: "develop", direction: "right", width: 280 },
    modules: ["develop"],
    onReset: reset,
    mask: { component: BlurPanel, owns: EDIT_KEYS.map(qualified) },
    switch: { param: qualified("on") },
  });
}

/** The host sweeps the stage, the panel and the canvas tool after every deactivate. */
export function deactivate(): void {
  forgetTrace();
}
