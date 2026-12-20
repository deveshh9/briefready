/**
 * The editing overlays: everything the user changed, kept apart from the
 * machine findings so the original judgement stays inspectable.
 */
import type { ClarificationNote, UserCorrection } from "./types";

export type Edits = {
  /** Finding id → label or wording the user corrected. */
  readonly corrections: Readonly<Record<string, UserCorrection>>;
  /** Finding id → reply the user recorded against an open item. */
  readonly notes: Readonly<Record<string, ClarificationNote>>;
  /** Brief field id → text the user typed. */
  readonly fields: Readonly<Record<string, string>>;
  /** Checklist row id → text the user typed. */
  readonly rows: Readonly<Record<string, string>>;
  /** Checklist row id → ticked or not. */
  readonly checks: Readonly<Record<string, boolean>>;
  /** Question id → text the user typed. */
  readonly questions: Readonly<Record<string, string>>;
};

export const EMPTY_EDITS: Edits = {
  corrections: {},
  notes: {},
  fields: {},
  rows: {},
  checks: {},
  questions: {},
};
