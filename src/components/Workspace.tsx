/**
 * The workspace shown after a review: heading and reset, the original beside
 * the review, and the editable outputs below.
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { STATUS_ORDER } from "../engine/assemble";
import { resolveSelection } from "../selection";
import { LOCAL_NOTE } from "../messages";
import { OriginalMessage } from "./OriginalMessage";
import { Outputs, type OutputActions } from "./Outputs";
import { SourceDialog } from "./Dialogs";
import { ReviewPane } from "./ReviewPane";
import { StatusBadge } from "./ui";
import type { WorkspaceProps } from "./shared";

const LEGEND: Record<(typeof STATUS_ORDER)[number], string> = {
  Confirmed: "the request says it, in these words",
  Unclear: "the words are there, the meaning is open",
  Missing: "not identified in request; please review",
};

export function Workspace({
  state,
  analysis,
  review,
  dispatch,
  onCopy,
  onPlainText,
}: WorkspaceProps & Pick<OutputActions, "onCopy" | "onPlainText">): ReactNode {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const originalTrigger = useRef<HTMLButtonElement | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const resolved = resolveSelection(review.items, state.selection);

  // Reading starts at the workspace heading when a review appears.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const closeOriginal = (): void => {
    dispatch({ type: "original/close" });
    originalTrigger.current?.focus();
  };

  return (
    <section className="workspace" aria-labelledby="workspace-heading">
      <div className="workspace-bar">
        <div className="workspace-title">
          <h2 id="workspace-heading" tabIndex={-1} ref={headingRef} className="workspace-heading">
            Review of your request
          </h2>
          <p className="local-note">{LOCAL_NOTE}</p>
        </div>
        <button
          type="button"
          className="button button-quiet"
          onClick={() => dispatch({ type: "reset" })}
        >
          Reset workspace
        </button>
      </div>
      <p className="notice">{state.notice?.text}</p>

      <ul className="legend" aria-label="What the labels mean">
        {STATUS_ORDER.map((status) => (
          <li key={status}>
            <StatusBadge status={status} />
            <span>{LEGEND[status]}</span>
          </li>
        ))}
      </ul>

      <div className="workspace-grid">
        <aside className="source-column wide-only" aria-labelledby="original-heading">
          <h3 id="original-heading" className="panel-heading">
            Original message
          </h3>
          <OriginalMessage raw={analysis.raw} resolved={resolved} />
        </aside>

        <div className="review-column">
          <ReviewPane
            state={state}
            analysis={analysis}
            review={review}
            dispatch={dispatch}
          />
          <details
            className="original-details narrow-only"
            onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
          >
            <summary>Original message</summary>
            {detailsOpen && <OriginalMessage raw={analysis.raw} resolved={resolved} />}
          </details>
        </div>
      </div>

      <Outputs
        state={state}
        analysis={analysis}
        review={review}
        dispatch={dispatch}
        onCopy={onCopy}
        onPlainText={onPlainText}
        onShowOriginal={(trigger) => {
          originalTrigger.current = trigger;
          dispatch({ type: "original/open" });
        }}
      />

      {state.originalOpen && (
        <SourceDialog raw={analysis.raw} resolved={resolved} onClose={closeOriginal} />
      )}
    </section>
  );
}
