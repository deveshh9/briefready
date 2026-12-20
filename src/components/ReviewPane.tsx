/**
 * The findings: one filter row with live counts and one accordion list, in the
 * order Confirmed, Unclear, Missing.
 */
import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import type { Question, ReviewItem, Status } from "../engine/types";
import { STATUS_ORDER } from "../engine/assemble";
import type { Action } from "../state/editor";
import { resolveSelection, selectionAction, selectionFor } from "../selection";
import { ReviewItemView } from "./ReviewItemView";
import { StatusIcon } from "./ui";
import type { WorkspaceProps } from "./shared";

const GROUP_NOTE: Record<Status, string> = {
  Confirmed: "Explicitly stated in the request",
  Unclear: "Wording that needs clarification",
  Missing: "No supporting phrase identified",
};

/** The text of the question that covers an item, while one is still open. */
function questionFor(questions: readonly Question[], item: ReviewItem): string | null {
  return questions.find((question) => question.findingIds.includes(item.id))?.text ?? null;
}

export function ReviewPane({ state, analysis, review, dispatch }: WorkspaceProps): ReactNode {
  const [filter, setFilter] = useState<Status | "All">("All");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const ordered = STATUS_ORDER.flatMap((status) =>
    review.items.filter((item) => item.currentStatus === status),
  );
  const visible = ordered.filter((item) => filter === "All" || item.currentStatus === filter);
  const allOpen = visible.every((item) => expanded.has(item.id));
  const resolved = resolveSelection(review.items, state.selection);
  // A label change may move an item to a different group or filter.
  // Its id is remembered so focus can land on the label control in the new group.
  const [focusId, setFocusId] = useState<string | null>(null);

  const dispatchKeepingPlace = (action: Action): void => {
    dispatch(action);
    if (action.type !== "correction/set" && action.type !== "correction/undo") return;
    const item = review.items.find((candidate) => candidate.id === action.id);
    if (item === undefined) return;
    const after =
      action.type === "correction/set"
        ? (action.correction.correctedStatus ?? item.currentStatus)
        : item.status;
    if (after !== item.currentStatus) {
      setFocusId(item.id);
      if (filter !== "All") setFilter(after);
      if (state.selection?.id === item.id) dispatch(selectionAction(review.items, null));
    }
  };
  const clearFocus = useCallback((): void => setFocusId(null), []);

  return (
    <div className="review-pane">
      <p id="label-help" className="visually-hidden">
        You can change any label. Your changes are marked User edit and the original finding stays visible.
      </p>
      <div className="filters" role="group" aria-label="Filter findings">
        {(["All", ...STATUS_ORDER] as const).map((status) => (
          <button key={status} data-status={status} aria-pressed={filter === status}
            title={status === "All" ? "Show all findings" : GROUP_NOTE[status]}
            onClick={() => {
              setFilter(status);
              dispatch(selectionAction(review.items, null));
            }}>
            {status !== "All" && <StatusIcon status={status} />}
            {status} <span>{status === "All" ? ordered.length : review.counts[status]}</span>
          </button>
        ))}
        {visible.length > 0 && (
          <button className="link-button expand-all" onClick={() => {
            const next = new Set(expanded);
            for (const item of visible) {
              if (allOpen) next.delete(item.id);
              else next.add(item.id);
            }
            setExpanded(next);
            if (allOpen) dispatch(selectionAction(review.items, null));
          }}>{allOpen ? "Collapse all" : "Expand all"}</button>
        )}
      </div>
      {visible.length === 0 && <p className="empty-state">No {filter.toLowerCase()} findings.</p>}
      <ul className="review-list" aria-label="Review findings">
        {ordered.map((item) => (
          <ReviewItemView
            key={item.id}
            hidden={filter !== "All" && filter !== item.currentStatus}
            expanded={expanded.has(item.id)}
            onToggle={() => {
              const next = new Set(expanded);
              if (next.has(item.id)) {
                next.delete(item.id);
                if (state.selection?.id === item.id) dispatch(selectionAction(review.items, null));
              } else {
                next.add(item.id);
                dispatch(selectionAction(review.items, selectionFor(item)));
              }
              setExpanded(next);
            }}
            item={item}
            items={review.items}
            edits={state.edits}
            raw={analysis.raw}
            units={analysis.units}
            selection={state.selection}
            activeSpan={resolved !== null && resolved.itemId === item.id ? resolved.span : null}
            question={questionFor(review.questions, item)}
            focusOnMount={focusId === item.id}
            onFocused={clearFocus}
            dispatch={dispatchKeepingPlace}
          />
        ))}
      </ul>
    </div>
  );
}
