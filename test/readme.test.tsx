import { cleanup, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { DEFAULT_PARAMS, KINDS } from "../src/model";
import { BlurPanel } from "../src/Panel";
import { bagPatch } from "../src/params";
import { React } from "../src/rt";
import { fakeApi } from "./support/fake-api";

const README = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "README.md"), "utf8");

/** The bullets of the README's "The controls" section. */
function controlBullets(): string[] {
  const section = README.split(/^## The controls$/m)[1]?.split(/^## /m)[0] ?? "";
  return section.split("\n").filter((line) => /^\s*- \*\*/.test(line));
}

/** Every name the panel shows, across the three blurs. */
function shownNames(): Set<string> {
  const names = new Set<string>();
  for (const kind of KINDS) {
    const rig = fakeApi(bagPatch({ ...DEFAULT_PARAMS, kind }));
    activate(rig.api);
    const view = render(<BlurPanel />);
    for (const s of rig.sliders(view.container)) names.add(s.label);
    for (const el of view.container.querySelectorAll("button, label, h3")) names.add(el.textContent ?? "");
    cleanup();
    deactivate();
  }
  return names;
}

afterEach(() => {
  cleanup();
  deactivate();
});

describe("the README's controls", () => {
  it("names only controls the panel shows", () => {
    const shown = shownNames();
    const named = controlBullets().map((line) => /\*\*(.+?)\*\*/.exec(line)?.[1] ?? "");
    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((name) => !shown.has(name))).toEqual([]);
  });

  it("gives Amount's range as the panel shows it, with no unit", () => {
    const amount = controlBullets().find((line) => line.includes("**Amount**")) ?? "";
    expect(amount).toMatch(/\(0 to 100, default 100\)/);
  });
});
