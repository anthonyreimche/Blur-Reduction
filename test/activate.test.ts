import { describe, expect, it } from "vitest";
import { PANEL_ID, activate, deactivate } from "../src/index";
import { DEFAULT_PARAMS } from "../src/model";
import { STAGE_ID, qualified } from "../src/params";
import { fakeApi } from "./support/fake-api";

describe("activate", () => {
  it("registers the stage and a panel titled Blur Reduction that also edits masks", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.stages.map((s) => s.id)).toEqual([STAGE_ID]);
    expect(rig.panels.map((p) => [p.id, p.title])).toEqual([[PANEL_ID, "Blur Reduction"]]);
    expect(rig.panels[0].mask?.owns).toContain(qualified("streakAngle"));
    expect(rig.panels[0].mask?.owns).not.toContain(`${STAGE_ID}.draws`);
    deactivate();
  });

  it("declares the panel's switch on the effect's own param, with no values beside it", () => {
    const rig = fakeApi();
    activate(rig.api);
    expect(rig.panels[0].switch).toEqual({ param: qualified("on") });
    deactivate();
  });

  it("resets to the defaults, off, in one undo step", () => {
    const rig = fakeApi({ [qualified("on")]: true, [qualified("streakLength")]: 40 });
    activate(rig.api);
    rig.panels[0].onReset?.();
    expect(rig.params()[qualified("on")]).toBe(false);
    expect(rig.params()[qualified("streakLength")]).toBe(DEFAULT_PARAMS.streakLength);
    expect(rig.params()[`${STAGE_ID}.draws`]).toBeUndefined();
    expect(rig.commits).toEqual(["Blur Reduction: reset"]);
    deactivate();
  });

  it("leaves a pasted edit's bag and a mask's as they came: the host derives the draw count", () => {
    const rig = fakeApi();
    activate(rig.api);
    const pasted = { [qualified("on")]: true, [qualified("kind")]: 1, [qualified("iterations")]: 40 };
    rig.replace(pasted);
    expect(rig.params()).toEqual(pasted);
    const mask = { [qualified("on")]: true, [qualified("streakLength")]: 30 };
    rig.setMasks([{ id: "m1", bag: mask }]);
    expect(rig.maskBag("m1")).toEqual(mask);
    deactivate();
  });
});
