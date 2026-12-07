// Where an edit goes: the scope a panel was handed (the photo's bag in the
// dock, a mask's in the Masking panel). A live change writes the keys it
// touched; a gesture ends with one commit, one undo step.
// Each change reads the scope as it is now, as drags outrun renders.

import type { Params } from "./model";
import { bagPatch, readParams, type EditKey } from "./params";
import type { ParamScope } from "./safelight";

export const TITLE = "Blur Reduction";

export const read = (scope: ParamScope): Params => readParams(scope.getParams());

export function write(scope: ParamScope, next: Params, keys: readonly EditKey[]): void {
  scope.setParams(bagPatch(next, keys));
}

/** An undo step's label, the same for every step the extension makes. */
export const stepLabel = (what: string): string => `${TITLE}: ${what}`;

export const commit = (scope: ParamScope, what: string, detail?: string): void =>
  scope.commit(stepLabel(what), detail ? { detail } : undefined);
