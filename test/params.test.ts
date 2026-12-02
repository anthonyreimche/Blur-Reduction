import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS } from "../src/model";
import { EDIT_KEYS, STAGE_ID, bagPatch, qualified, readParams, resetPatch, shownValue, uniformParams } from "../src/params";

describe("params", () => {
  it("names keys under the stage", () => {
    expect(STAGE_ID).toBe("blur-reduction.deblur");
    expect(qualified("streakLength")).toBe("blur-reduction.deblur.streakLength");
  });

  it("reads an empty bag as the defaults", () => {
    expect(readParams({})).toEqual(DEFAULT_PARAMS);
  });

  it("round-trips an edit through the bag", () => {
    const p = { ...DEFAULT_PARAMS, on: true, kind: "focus" as const, focusRadius: 4.2, iterations: 35, suppression: 0, amount: 70 };
    expect(readParams(bagPatch(p))).toEqual(p);
  });

  it("clamps, rounds and ignores what isn't a number", () => {
    const p = readParams({
      [qualified("streakLength")]: 400,
      [qualified("streakAngle")]: -120,
      [qualified("iterations")]: 12.6,
      [qualified("kind")]: 7,
      [qualified("amount")]: Number.NaN,
      [qualified("on")]: 1,
    });
    expect(p).toMatchObject({ streakLength: 100, streakAngle: -90, iterations: 13, kind: "gaussian", amount: 100, on: true });
  });

  it("writes only the edit, never a draw count", () => {
    expect(bagPatch({ ...DEFAULT_PARAMS, on: true }, ["streakLength"])).toEqual({ [qualified("streakLength")]: 10 });
    expect(Object.keys(resetPatch()).sort()).toEqual(EDIT_KEYS.map(qualified).sort());
  });

  it("reads the stage's uniform values, by their own keys, as the edit", () => {
    expect(uniformParams({})).toEqual(DEFAULT_PARAMS);
    expect(uniformParams({ on: true, kind: 1, focusRadius: 4.2, iterations: 35.4, amount: 300 })).toEqual({
      ...DEFAULT_PARAMS,
      on: true,
      kind: "focus",
      focusRadius: 4.2,
      iterations: 35,
      amount: 100,
    });
  });

  it("snaps a value to its slider's step for display", () => {
    expect(shownValue("focusRadius", 2.3456)).toBe(2.3);
    expect(shownValue("streakAngle", -45.26)).toBe(-45.5);
    expect(shownValue("iterations", 20)).toBe(20);
    expect(Object.is(shownValue("streakAngle", -0.1), 0)).toBe(true);
  });
});
