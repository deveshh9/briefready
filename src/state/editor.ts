/**
 * Workspace state: everything that changes while the user works.
 *
 * All request-specific state lives in this one reducer, so "Reset workspace"
 * is a single transition back to the initial state and nothing can be left
 * behind. Nothing is persisted: React memory only, so a reload starts clean.
 *
 * The machine findings are never edited. User changes are stored beside them
 * in `edits`, and the review is re-derived from both after every change.
 */
import type {
  Analysis,
  ClarificationNote,
  Span,
  UserCorrection,
} from "../engine/types";
import { EMPTY_EDITS, type Edits } from "../engine/edits";
import type { CopySection } from "../engine/format";

export type PlainTextReason = "copy-failed" | "requested";

/** What the selectable plain-text panel is showing and why it opened. */
export type PlainTextRequest = {
  readonly section: CopySection;
  readonly reason: PlainTextReason;
};

/**
 * The active selection in the review. A Missing item is selected with
 * `kind: "none"`: it has no source, so nothing is highlighted.
 */
export type Selection =
  | { readonly kind: "finding"; readonly id: string }
  | { readonly kind: "page"; readonly id: string; readonly pageName: string }
  | { readonly kind: "occurrence"; readonly id: string; readonly index: number }
  | { readonly kind: "none"; readonly id: string };

export type Notice = { readonly serial: number; readonly text: string };

export type WorkspaceState = {
  /** The editable input, kept apart from the reviewed snapshot. */
  readonly draft: string;
  readonly error: string | null;
  /** The immutable snapshot and everything derived from it. Null until reviewed. */
  readonly analysis: Analysis | null;
  readonly edits: Edits;
  readonly selection: Selection | null;
  readonly showAllQuestions: boolean;
  readonly plainText: PlainTextRequest | null;
  readonly notice: Notice | null;
};

export const INITIAL_STATE: WorkspaceState = {
  draft: "",
  error: null,
  analysis: null,
  edits: EMPTY_EDITS,
  selection: null,
  showAllQuestions: false,
  plainText: null,
  notice: null,
};

export type Action =
  | { readonly type: "draft/change"; readonly text: string }
  | { readonly type: "review/submit"; readonly analysis: Analysis; readonly notice: string }
  | { readonly type: "review/reject"; readonly error: string }
  | { readonly type: "correction/set"; readonly id: string; readonly correction: UserCorrection }
  | { readonly type: "correction/undo"; readonly id: string }
  | { readonly type: "note/set"; readonly id: string; readonly note: ClarificationNote }
  | { readonly type: "note/remove"; readonly id: string }
  | { readonly type: "field/edit"; readonly id: string; readonly text: string }
  | { readonly type: "field/undo"; readonly id: string }
  | { readonly type: "row/edit"; readonly id: string; readonly text: string }
  | { readonly type: "row/undo"; readonly id: string }
  | { readonly type: "row/toggle"; readonly id: string }
  | { readonly type: "question/edit"; readonly id: string; readonly text: string }
  | { readonly type: "question/undo"; readonly id: string }
  | { readonly type: "selection/set"; readonly selection: Selection | null; readonly notice?: string }
  | { readonly type: "questions/showAll" }
  | { readonly type: "plain-text/open"; readonly section: CopySection; readonly reason: PlainTextReason }
  | { readonly type: "plain-text/close" }
  | { readonly type: "notice/set"; readonly text: string }
  | { readonly type: "reset" };

/** Text shown after a reset. It says plainly that the clipboard is not touched. */
export const RESET_NOTICE =
  "Workspace reset. Anything you already copied stays on your clipboard.";

function nextNotice(state: WorkspaceState, text: string): Notice {
  return { serial: (state.notice?.serial ?? 0) + 1, text };
}

function without<T>(record: Readonly<Record<string, T>>, id: string): Readonly<Record<string, T>> {
  const { [id]: _removed, ...rest } = record;
  return rest;
}

export function reducer(state: WorkspaceState, action: Action): WorkspaceState {
  switch (action.type) {
    case "draft/change":
      return { ...state, draft: action.text, error: null };

    case "review/submit":
      // A new review starts from the machine result: no edits, selection or
      // fallback text can carry over from a previous request.
      return {
        ...state,
        error: null,
        analysis: action.analysis,
        edits: EMPTY_EDITS,
        selection: null,
        showAllQuestions: false,
        plainText: null,
        notice: nextNotice(state, action.notice),
      };

    case "review/reject":
      // The input is kept exactly as typed so the user can correct it.
      return { ...state, error: action.error, notice: nextNotice(state, action.error) };

    case "correction/set": {
      const edits: Edits = {
        ...state.edits,
        corrections: { ...state.edits.corrections, [action.id]: action.correction },
      };
      return { ...state, edits };
    }

    case "correction/undo":
      return {
        ...state,
        edits: { ...state.edits, corrections: without(state.edits.corrections, action.id) },
      };

    case "note/set": {
      // Blank replies are not recorded.
      if (action.note.text.trim() === "" || action.note.source.trim() === "") return state;
      const edits: Edits = {
        ...state.edits,
        notes: { ...state.edits.notes, [action.id]: action.note },
      };
      return { ...state, edits };
    }

    case "note/remove":
      return { ...state, edits: { ...state.edits, notes: without(state.edits.notes, action.id) } };

    case "field/edit":
      return {
        ...state,
        edits: { ...state.edits, fields: { ...state.edits.fields, [action.id]: action.text } },
      };

    case "field/undo":
      return {
        ...state,
        edits: { ...state.edits, fields: without(state.edits.fields, action.id) },
      };

    case "row/edit":
      return {
        ...state,
        edits: { ...state.edits, rows: { ...state.edits.rows, [action.id]: action.text } },
      };

    case "row/undo":
      return { ...state, edits: { ...state.edits, rows: without(state.edits.rows, action.id) } };

    case "row/toggle":
      return {
        ...state,
        edits: {
          ...state.edits,
          checks: { ...state.edits.checks, [action.id]: !state.edits.checks[action.id] },
        },
      };

    case "question/edit":
      return {
        ...state,
        edits: {
          ...state.edits,
          questions: { ...state.edits.questions, [action.id]: action.text },
        },
      };

    case "question/undo":
      return {
        ...state,
        edits: { ...state.edits, questions: without(state.edits.questions, action.id) },
      };

    case "selection/set":
      return {
        ...state,
        selection: action.selection,
        notice: action.notice === undefined ? state.notice : nextNotice(state, action.notice),
      };

    case "questions/showAll":
      return { ...state, showAllQuestions: true };

    case "plain-text/open":
      return {
        ...state,
        plainText: { section: action.section, reason: action.reason },
      };

    case "plain-text/close":
      // Closing clears the text as well, so nothing from this copy lingers.
      return { ...state, plainText: null };

    case "notice/set":
      return { ...state, notice: nextNotice(state, action.text) };

    case "reset":
      return { ...INITIAL_STATE, notice: nextNotice(state, RESET_NOTICE) };

    default:
      return state;
  }
}

/**
 * Finds the exact words a user says support a Missing item. The words must
 * occur once and once only, so a highlight can never land on an unrelated
 * identical phrase somewhere else in the original.
 */
export function findSupportingWords(
  raw: string,
  text: string,
): { occurrence: { sourceQuote: string; offsets: Span } } | { error: string } {
  const needle = text.trim();
  if (needle === "") {
    return { error: "Copy the exact words from the original that support this." };
  }
  const first = raw.indexOf(needle);
  if (first === -1) {
    return {
      error: "Those exact words are not in the original. Copy them from the original message, keeping the same spelling and punctuation.",
    };
  }
  if (raw.indexOf(needle, first + 1) !== -1) {
    return {
      error: "Those words appear more than once in the original. Copy a longer phrase so the right place can be highlighted.",
    };
  }
  return { occurrence: { sourceQuote: needle, offsets: [first, first + needle.length] } };
}

/** Merges a change into an existing correction so unrelated parts are kept. */
export function mergeCorrection(
  edits: Edits,
  id: string,
  patch: Partial<UserCorrection>,
): UserCorrection {
  const existing = edits.corrections[id];
  const merged: UserCorrection = { ...existing, ...patch, provenance: "user_edit" };
  // Drop empty optional fields so a correction never carries blank values.
  if (merged.editedSummary !== undefined && merged.editedSummary.trim() === "") {
    delete merged.editedSummary;
  }
  return merged;
}
