/**
 * The review in three groups: Confirmed, Unclear and Missing.
 */
import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import type { Question, ReviewItem, Status } from "../engine/types";
import { STATUS_ORDER } from "../engine/assemble";
import type { Action } from "../state/editor";
import { resolveSelection } from "../selection";
import { ReviewItemView } from "./ReviewItemView";
import { StatusIcon } from "./ui";
import type { WorkspaceProps } from "./shared";

const GROUP_NOTE: Record<Status, string> = {
  Confirmed: "The request says this, in these words.",
  Unclear: "The words are there, but the meaning is open.",
  Missing: "Not identified in request. Check the original yourself: the rules may have missed it.",
};

/** The text of the question that covers an item, while one is still open. */
function questionFor(questions: readonly Question[], item: ReviewItem): string | null {
  return questions.find((question) => question.findingIds.includes(item.id))?.text ?? null;
}

export function ReviewPane({ state, analysis, review, dispatch }: WorkspaceProps): ReactNode {
  const resolved = resolveSelection(review.items, state.selection);
  // A label change moves the item into another group, which rebuilds its row.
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
    if (after !== item.currentStatus) setFocusId(item.id);
  };
  const clearFocus = useCallback((): void => setFocusId(null), []);

  return (
    <div className="review-pane">
      <p id="label-help" className="review-help">
        Every item has a label you can change and wording you can edit. Your changes are marked User
        edit; the machine&rsquo;s own label and quote stay visible with the item.
      </p>
      {STATUS_ORDER.map((status) => {
        const members = review.items.filter((item) => item.currentStatus === status);
        const headingId = `group-${status.toLowerCase()}`;
        return (
          <section key={status} className="review-group" aria-labelledby={headingId}>
            <h3 id={headingId} className="group-heading">
              <StatusIcon status={status} />
              <span>{status}</span>
              <span className="count">
                {members.length} {members.length === 1 ? "item" : "items"}
              </span>
            </h3>
            <p className="group-note">{GROUP_NOTE[status]}</p>
            {members.length === 0 ? (
              <p className="empty-state">None.</p>
            ) : (
              <ul className="review-list">
                {members.map((item) => (
                  <ReviewItemView
                    key={item.id}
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
            )}
          </section>
        );
      })}
    </div>
  );
}
