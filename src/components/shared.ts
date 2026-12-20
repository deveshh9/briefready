/**
 * Small shared props for the workspace views.
 */
import type { Analysis, ReviewState } from "../engine/types";
import type { Action, WorkspaceState } from "../state/editor";

export type WorkspaceProps = {
  readonly state: WorkspaceState;
  /** The reviewed snapshot. Never null inside the workspace. */
  readonly analysis: Analysis;
  readonly review: ReviewState;
  readonly dispatch: (action: Action) => void;
};
