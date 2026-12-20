/**
 * Which words in the original a selection points at (I1, click-to-source).
 *
 * A selection is resolved from stored offsets only. Nothing is searched for
 * in the text, so an identical word somewhere else can never be highlighted
 * by mistake. A Missing item resolves to no range at all.
 */
import type { ReviewItem, Span, Unit } from "./engine/types";
import type { Action, Selection } from "./state/editor";

export type ResolvedSelection = {
  readonly itemId: string;
  /** Exact `[start, end)` in the original, or null when there is no source. */
  readonly span: Span | null;
  /** What to show and announce about this selection. */
  readonly message: string;
};

export const NO_SOURCE_MESSAGE =
  "No source phrase was found for this item. It was not identified in the request.";

/** Characters shown either side of words that are not inside a sentence. */
const CONTEXT_PAD = 60;

const quoted = (text: string): string => `"${text}"`;

/** What selecting a review item means: its quote, or no source when it is Missing. */
export function selectionFor(item: ReviewItem): Selection {
  return item.currentStatus === "Missing" ? { kind: "none", id: item.id } : { kind: "finding", id: item.id };
}

/** Resolves a selection to the range it highlights. Returns null for no selection. */
export function resolveSelection(
  items: readonly ReviewItem[],
  selection: Selection | null,
): ResolvedSelection | null {
  if (selection === null) return null;
  const item = items.find((candidate) => candidate.id === selection.id);
  const noSource = (id: string): ResolvedSelection => ({ itemId: id, span: null, message: NO_SOURCE_MESSAGE });
  if (item === undefined) return noSource(selection.id);

  switch (selection.kind) {
    case "none":
      return noSource(item.id);

    case "finding":
      return item.offsets === null
        ? noSource(item.id)
        : {
            itemId: item.id,
            span: item.offsets,
            message: `Showing ${quoted(item.sourceQuote)} in the original.`,
          };

    case "supporting": {
      const supporting = item.userCorrection?.supporting;
      return supporting === undefined
        ? noSource(item.id)
        : {
            itemId: item.id,
            span: supporting.offsets,
            message: `Showing ${quoted(supporting.sourceQuote)} in the original. You identified these words yourself.`,
          };
    }

    case "page": {
      const page = item.kind === "pages" ? item.pages.find((p) => p.name === selection.pageName) : undefined;
      return page === undefined
        ? noSource(item.id)
        : {
            itemId: item.id,
            span: page.offsets,
            message: `Showing ${quoted(page.name)} in the original.`,
          };
    }

    case "occurrence": {
      const occurrence = item.kind === "visual" ? item.occurrences[selection.index] : undefined;
      return occurrence === undefined
        ? noSource(item.id)
        : {
            itemId: item.id,
            span: occurrence.offsets,
            message: `Showing ${quoted(occurrence.sourceQuote)} in the original.`,
          };
    }
  }
}

/**
 * The action that selects or deselects an item. Selecting always carries the
 * message that says what is (or is not) highlighted, so the live region and
 * the source pane say the same thing.
 */
export function selectionAction(
  items: readonly ReviewItem[],
  selection: Selection | null,
): Action {
  if (selection === null) return { type: "selection/set", selection: null };
  const resolved = resolveSelection(items, selection);
  return {
    type: "selection/set",
    selection,
    notice: resolved?.message ?? NO_SOURCE_MESSAGE,
  };
}

/**
 * A short range around `span` for an inline preview: the sentence or bullet
 * the words are in when there is one, otherwise a fixed window either side.
 */
export function contextAround(raw: string, units: readonly Unit[], span: Span): Span {
  const unit = units.find((candidate) => candidate.start <= span[0] && span[1] <= candidate.end);
  if (unit !== undefined) return [unit.start, unit.end];
  const start = Math.max(0, span[0] - CONTEXT_PAD);
  const end = Math.min(raw.length, span[1] + CONTEXT_PAD);
  return [start, end];
}
