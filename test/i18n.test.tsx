// Blur Reduction in the interface's language (Safelight 3.2.11, #326). Its
// text is keyed by the English: the panel reads it through api.i18n, and what
// it registers (the panel's title) Safelight translates under the same key.
// Every locale file translates every key the extension shows.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { DEFAULT_PARAMS, KINDS } from "../src/model";
import { BlurPanel } from "../src/Panel";
import { bagPatch } from "../src/params";
import { React } from "../src/rt";
import manifest from "../safelight.json";
import { fakeApi } from "./support/fake-api";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  cleanup();
  deactivate();
});

/** Every key Blur Reduction shows: what it registers, and what its panel asks
 *  for with each blur picked. */
function shownKeys(): Set<string> {
  const keys = new Set<string>([manifest.name]);
  for (const kind of KINDS) {
    const rig = fakeApi(bagPatch({ ...DEFAULT_PARAMS, kind }));
    activate(rig.api);
    for (const p of rig.panels) keys.add(p.title);
    render(<BlurPanel />);
    for (const k of rig.asked) keys.add(k);
    cleanup();
    deactivate();
  }
  return keys;
}

describe("Blur Reduction in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", () => {
    const keys = [...shownKeys()].sort();
    for (const code of manifest.languages.available) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) expect(placeholders(table[k]), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("labels its controls in the language in use, and keeps Undo's step names in English", () => {
    const fr = locale("fr");
    const rig = fakeApi({}, undefined, { language: "fr", messages: fr });
    activate(rig.api);
    const view = render(<BlurPanel />);
    const labels = rig.sliders(view.container).map((s) => s.label);
    expect(labels).toContain(fr.Length);
    expect(labels).toContain(fr.Amount);
    expect(labels).not.toContain("Length");
    expect(view.getByText(fr["Trace streak"])).toBeTruthy();
    expect(view.getByText(fr.Restoration)).toBeTruthy();
    fireEvent.click(view.getByText(fr.Focus));
    expect(rig.commits).toEqual(["Blur Reduction: focus blur"]);
  });
});
