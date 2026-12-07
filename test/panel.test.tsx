import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { DEFAULT_PARAMS } from "../src/model";
import { BlurPanel } from "../src/Panel";
import { STAGE_ID, bagPatch, qualified } from "../src/params";
import { React } from "../src/rt";
import { fakeApi, MaskContext } from "./support/fake-api";

function setup(params: Record<string, unknown> = {}) {
  const rig = fakeApi(params);
  activate(rig.api);
  const view = render(<BlurPanel />);
  const labels = () => rig.sliders(view.container).map((s) => s.label);
  const slider = (label: string) => {
    const found = rig.sliders(view.container).find((s) => s.label === label);
    if (!found) throw new Error(`no slider ${label}`);
    return found;
  };
  const button = (label: string) => {
    const found = [...view.container.querySelectorAll("button")].find((b) => b.textContent === label);
    if (!found) throw new Error(`no button ${label}`);
    return found;
  };
  return { rig, view, labels, slider, button };
}

afterEach(() => {
  cleanup();
  deactivate();
});

const on = bagPatch({ ...DEFAULT_PARAMS, on: true });

/** Characters core's Slider label column (80 px of 11 px type) holds on one line. */
const LABEL_ROOM = 11;

describe("the panel", () => {
  it("shows Motion's controls, a trace button and the shared ones", () => {
    const { labels, view } = setup();
    expect(labels()).toEqual(["Length", "Angle", "Iterations", "Suppression", "Amount"]);
    expect([...view.container.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Motion", "Focus", "Gaussian", "Trace streak"]);
    expect(view.container.querySelector("input[type=checkbox]")).toBeNull();
    expect(view.container.querySelector("label")).toBeNull();
  });

  it("shows the defaults and ranges", () => {
    const { slider } = setup();
    expect(slider("Length")).toMatchObject({ value: 10, min: 0, max: 100, step: 0.5, defaultValue: 10 });
    expect(slider("Angle")).toMatchObject({ value: 0, min: -90, max: 90 });
    expect(slider("Iterations")).toMatchObject({ value: 20, min: 1, max: 100, step: 1 });
    expect(slider("Amount")).toMatchObject({ value: 100, min: 0, max: 100 });
  });

  it("gives each blur its own tooltip", () => {
    const { button, view } = setup(bagPatch({ ...DEFAULT_PARAMS, kind: "motion" }));
    expect(button("Motion").getAttribute("title")).toMatch(/streak/);
    expect(button("Focus").getAttribute("title")).toMatch(/out of focus/);
    expect(button("Gaussian").getAttribute("title")).toMatch(/soft, even blur/);
    expect(view.container.querySelector("[role=radiogroup]")?.parentElement?.getAttribute("title")).toBeNull();
  });

  it("groups the sliders tightly, as the core panels do", () => {
    const { view } = setup();
    const groups = [...view.container.querySelectorAll("[data-stack]")].filter((el) => el.querySelector(":scope > [data-slider]"));
    expect(groups.map((g) => g.getAttribute("data-gap"))).toEqual(["2", "2"]);
    expect(groups.map((g) => g.querySelectorAll(":scope > [data-slider]").length)).toEqual([2, 3]);
  });

  it("pads its body as the core panels in the dock do, and adds nothing to a mask's inset", () => {
    const { view } = setup();
    expect((view.container.firstElementChild as HTMLElement).style.padding).toBe("12px");
    const rig = fakeApi();
    rig.setMasks([{ id: "m1", bag: on }]);
    activate(rig.api);
    const mask = render(
      <MaskContext.Provider value="m1">
        <BlurPanel />
      </MaskContext.Provider>,
    );
    expect((mask.container.firstElementChild as HTMLElement).style.padding).toBe("");
  });

  it("keeps every slider label short enough for core's label column, naming the rest in a tooltip", () => {
    const { labels, slider } = setup();
    expect(labels().filter((l) => l.length > LABEL_ROOM)).toEqual([]);
    expect(slider("Suppression").title).toMatch(/^Noise suppression/);
  });

  it.each(["motion", "focus", "gaussian"] as const)("heads the shared sliders as a section, so no bare gap splits the %s blur's rows", (kind) => {
    const { view } = setup(bagPatch({ ...DEFAULT_PARAMS, kind }));
    const section = view.container.querySelector("[data-section]");
    expect(section?.querySelector("h3")?.textContent).toBe("Restoration");
    const top = section?.previousElementSibling;
    const sliderGroups = [...(top?.children ?? [])].filter((el) => el.matches("[data-stack]") && el.querySelector("[data-slider]"));
    expect(sliderGroups).toHaveLength(1);
  });

  it.each(["motion", "focus", "gaussian"] as const)("spaces the %s blur's Restoration heading as Detail spaces its section headings", (kind) => {
    const { view } = setup(bagPatch({ ...DEFAULT_PARAMS, kind }));
    const outer = view.container.firstElementChild as HTMLElement;
    const section = view.container.querySelector("[data-section]");
    expect(section?.parentElement).toBe(outer);
    expect(outer.getAttribute("data-gap")).toBe("4");
    const top = section?.previousElementSibling;
    expect(top?.matches("[data-stack]")).toBe(true);
    expect(top?.getAttribute("data-gap")).toBe("6");
    expect(top?.querySelector(":scope > [role=radiogroup]")).not.toBeNull();
  });

  it("shows a stored value snapped to its slider's step", () => {
    const { slider } = setup(bagPatch({ ...DEFAULT_PARAMS, streakLength: 12.26, streakAngle: -45.26 }));
    expect(slider("Length").value).toBe(12.5);
    expect(slider("Angle").value).toBe(-45.5);
  });

  it("changes the blur, showing its own radius", () => {
    const { rig, button, labels } = setup(on);
    act(() => void fireEvent.click(button("Focus")));
    expect(rig.params()[qualified("kind")]).toBe(1);
    expect(labels()).toEqual(["Radius", "Iterations", "Suppression", "Amount"]);
    expect(rig.commits).toEqual(["Blur Reduction: focus blur"]);
    act(() => void fireEvent.click(button("Gaussian")));
    expect(rig.params()[qualified("kind")]).toBe(2);
    expect(rig.commits.at(-1)).toBe("Blur Reduction: gaussian blur");
  });

  it("writes a drag live and commits on release", () => {
    const { rig, slider } = setup(on);
    act(() => slider("Length").onChange(25));
    act(() => slider("Length").onChange(30));
    expect(rig.params()[qualified("streakLength")]).toBe(30);
    expect(rig.params()[`${STAGE_ID}.draws`]).toBeUndefined();
    expect(rig.commits).toEqual([]);
    act(() => slider("Length").onCommit?.());
    expect(rig.commits).toEqual(["Blur Reduction: length"]);
  });

  it("clamps what a typed value puts out of range", () => {
    const { rig, slider } = setup(on);
    act(() => slider("Angle").onChange(400));
    expect(rig.params()[qualified("streakAngle")]).toBe(90);
  });
});

describe("tracing a streak", () => {
  const drag = (el: Element, from: [number, number], to: [number, number]) => {
    fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: from[0], clientY: from[1] });
    fireEvent.pointerMove(el, { pointerId: 1, buttons: 1, clientX: to[0], clientY: to[1] });
    fireEvent.pointerUp(el, { pointerId: 1, clientX: to[0], clientY: to[1] });
  };

  function armed(params: Record<string, unknown> = {}) {
    const s = setup(params);
    act(() => void fireEvent.click(s.button("Trace streak")));
    const tool = s.rig.tool();
    if (!tool) throw new Error("the trace didn't take the canvas");
    const overlay = render(React.createElement(tool.overlay, { rect: { x: 0, y: 0, w: 100, h: 100 } }));
    const surface = () => overlay.container.querySelector("[data-trace-surface]") as Element;
    return { ...s, tool, surface };
  }

  it("takes the canvas, zoomable, and shows the button held", () => {
    const { tool, button } = armed();
    expect(tool.zoomable).toBe(true);
    expect(button("Trace streak").getAttribute("data-active")).toBe("true");
    expect(button("Trace streak").getAttribute("title")).toMatch(/Drag along a streak/);
  });

  it("sets Motion's length and angle from a drag, switches it on, and lets the canvas go", () => {
    const { rig, surface } = armed(bagPatch({ ...DEFAULT_PARAMS, streakLength: 3 }));
    // 1 % across and 1.5 % up of a 6000 x 4000 photo: 60 px right, 60 px up.
    act(() => drag(surface(), [100, 500], [110, 485]));
    expect(rig.params()[qualified("on")]).toBe(true);
    expect(rig.params()[qualified("kind")]).toBe(0);
    expect(rig.params()[qualified("streakLength")]).toBe(Math.round(Math.hypot(60, 60) * 2) / 2);
    expect(rig.params()[qualified("streakAngle")]).toBe(45);
    expect(rig.commits).toEqual(["Blur Reduction: trace streak (Motion · Length 85 · Angle 45)"]);
    expect(rig.tool()).toBeNull();
  });

  it("draws the streak being traced with core's line, a mark only, in no colour of its own", () => {
    const { surface } = armed();
    act(() => {
      fireEvent.pointerDown(surface(), { pointerId: 1, button: 0, clientX: 100, clientY: 500 });
      fireEvent.pointerMove(surface(), { pointerId: 1, clientX: 160, clientY: 440 });
    });
    const line = surface().querySelector('[data-handle="line"]');
    expect([line?.getAttribute("x1"), line?.getAttribute("y1"), line?.getAttribute("x2"), line?.getAttribute("y2")]).toEqual(["100", "500", "160", "440"]);
    expect(surface().querySelectorAll("svg > *")).toHaveLength(1);
    expect(surface().innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  it("ignores a click and stays armed", () => {
    const { rig, surface } = armed(on);
    act(() => drag(surface(), [100, 500], [102, 501]));
    expect(rig.commits).toEqual([]);
    expect(rig.tool()).not.toBeNull();
  });

  it("stands down when Escape or another tool takes the canvas", () => {
    const first = armed(on);
    act(() => first.tool.onEscape?.());
    act(() => first.rig.takeCanvas());
    expect(first.button("Trace streak").getAttribute("data-active")).toBe("false");
    act(() => void fireEvent.click(first.button("Trace streak")));
    expect(first.rig.tool()).not.toBeNull();
    act(() => first.rig.takeCanvas());
    expect(first.button("Trace streak").getAttribute("data-active")).toBe("false");
  });

  it("lets the canvas go when the button is pressed again", () => {
    const { rig, button } = armed(on);
    act(() => void fireEvent.click(button("Trace streak")));
    expect(rig.tool()).toBeNull();
  });
});

describe("tracing with the photo's panel and a mask's panel both open", () => {
  function both() {
    const rig = fakeApi(on);
    rig.setMasks([{ id: "m1", bag: on }]);
    activate(rig.api);
    const photo = render(<BlurPanel />);
    const mask = render(
      <MaskContext.Provider value="m1">
        <BlurPanel />
      </MaskContext.Provider>,
    );
    const traceButton = (view: typeof photo) => {
      const found = [...view.container.querySelectorAll("button")].find((b) => b.textContent === "Trace streak");
      if (!found) throw new Error("no Trace streak button");
      return found;
    };
    const held = (view: typeof photo) => traceButton(view).getAttribute("data-active");
    return { rig, photo, mask, traceButton, held };
  }

  it("shows only the panel that armed it as held, and hands over when the other arms", () => {
    const { photo, mask, traceButton, held } = both();
    act(() => void fireEvent.click(traceButton(mask)));
    expect([held(photo), held(mask)]).toEqual(["false", "true"]);
    act(() => void fireEvent.click(traceButton(photo)));
    expect([held(photo), held(mask)]).toEqual(["true", "false"]);
  });

  it("keeps the mask's trace armed when the photo's panel goes away or changes blur", () => {
    const { rig, photo, mask, traceButton, held } = both();
    act(() => void fireEvent.click(traceButton(mask)));
    const focus = [...photo.container.querySelectorAll("button")].find((b) => b.textContent === "Focus");
    act(() => void fireEvent.click(focus as Element));
    photo.unmount();
    expect(rig.tool()).not.toBeNull();
    expect(held(mask)).toBe("true");
  });
});
