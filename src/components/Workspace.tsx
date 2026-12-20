import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { resolveSelection } from "../selection";
import { LOCAL_NOTE } from "../messages";
import { OriginalMessage } from "./OriginalMessage";
import { Outputs, type OutputActions, type OutputView } from "./Outputs";
import { ResetDialog, SourceDialog } from "./Dialogs";
import { ReviewPane } from "./ReviewPane";
import { Icon } from "./ui";
import type { WorkspaceProps } from "./shared";

/** Id, label and icon of each section of the review. */
const views = [
  ["findings", "Findings", "findings"],
  ["brief", "Draft brief", "brief"],
  ["checklist", "Checklist", "checklist"],
  ["questions", "Questions", "request"],
] as const;

type View = OutputView;

// Only new notices get a timer. Clearing a source selection must not replay its message.
function Feedback({ message, inSource }: { message: string; inSource: boolean }) {
  const [visible, setVisible] = useState(!inSource);
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => setVisible(false), 3800);
    return () => window.clearTimeout(timer);
  }, [visible]);
  return visible ? <p className="toast">{message}</p> : null;
}

export function Workspace({
  state, analysis, review, dispatch, onCopy, onPlainText,
}: WorkspaceProps & OutputActions): ReactNode {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const originalTrigger = useRef<HTMLButtonElement | null>(null);
  const resetTrigger = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [view, setView] = useState<View>("findings");
  const [resetOpen, setResetOpen] = useState(false);
  const resolved = resolveSelection(review.items, state.selection);
  const firstNotice = useRef(state.notice);
  const completed = review.checklist.filter((row) => row.checked).length;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, []);

  const changeView = (next: View) => {
    setView(next);
    window.scrollTo(0, 0);
  };

  // Left, Right, Home and End move between the sections, as the tab pattern expects.
  const tabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = views.length - 1;
    const target =
      event.key === "ArrowRight" ? (index + 1) % views.length
      : event.key === "ArrowLeft" ? (index - 1 + views.length) % views.length
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (target === null) return;
    const next = views[target];
    if (next === undefined) return;
    event.preventDefault();
    changeView(next[0]);
    tabRefs.current[target]?.focus();
  };

  const openOriginal = (trigger: HTMLButtonElement) => {
    originalTrigger.current = trigger;
    dispatch({ type: "original/open" });
  };

  return (
    <section className="workspace" aria-labelledby="workspace-heading">
      <div className="workspace-bar">
        <h2 id="workspace-heading" tabIndex={-1} ref={headingRef}>Request review</h2>
        <div className="workspace-actions">
          <button className="button button-quiet" ref={resetTrigger} onClick={() => setResetOpen(true)}>
            <Icon name="reset" size={16} /> Reset workspace
          </button>
          <div className="split-action">
            <button className="button button-primary" onClick={(event) => onCopy("full", event.currentTarget)}>
              <Icon name="copy" size={16} /> Copy full review
            </button>
            <button className="button button-primary" title="View full review as plain text"
              aria-label="View full review as plain text" onClick={(event) => onPlainText("full", event.currentTarget)}>
              <Icon name="expand" size={16} />
            </button>
          </div>
        </div>
      </div>
      <div className="workspace-grid">
        <aside className="source-column wide-only" aria-labelledby="original-heading">
          <div className="source-head">
            <h3 id="original-heading"><Icon name="request" /> Original message</h3>
            <button className="button button-quiet" title="Expand original" aria-label="Expand original"
              onClick={(event) => openOriginal(event.currentTarget)}><Icon name="expand" size={16} /></button>
          </div>
          <OriginalMessage raw={analysis.raw} resolved={resolved} />
          <div className="source-foot"><Icon name="shield" size={16} />{LOCAL_NOTE}</div>
        </aside>
        <div className="review-column">
          <button className="button narrow-only mobile-source" onClick={(event) => openOriginal(event.currentTarget)}>
            <Icon name="request" /> Original message <Icon name="expand" size={16} />
          </button>
          <div aria-label="Review sections" className="views" role="tablist">
            {views.map(([id, label, icon], index) => (
              <button
                key={id}
                ref={(node) => { tabRefs.current[index] = node; }}
                role="tab"
                id={`tab-${id}`}
                aria-selected={view === id}
                aria-controls={`panel-${id}`}
                tabIndex={view === id ? 0 : -1}
                onClick={() => changeView(id)}
                onKeyDown={(event) => tabKey(event, index)}
              >
                <Icon name={icon} size={17} />{label}
                {id === "checklist" && <span>{completed}/{review.checklist.length}</span>}
                {id === "questions" && <span>{review.questions.length}</span>}
              </button>
            ))}
          </div>
          {/* Keep hidden panels mounted so partially written edits survive switching views. */}
          <div className="findings-view" role="tabpanel" id="panel-findings" aria-labelledby="tab-findings"
            tabIndex={0} hidden={view !== "findings"}>
            <ReviewPane state={state} analysis={analysis} review={review} dispatch={dispatch} />
          </div>
          <Outputs state={state} analysis={analysis} review={review} dispatch={dispatch}
            onCopy={onCopy} onPlainText={onPlainText} view={view} />
        </div>
      </div>
      {state.originalOpen && (
        <SourceDialog raw={analysis.raw} resolved={resolved} onClose={() => {
          dispatch({ type: "original/close" });
          originalTrigger.current?.focus();
        }} />
      )}
      {resetOpen && (
        <ResetDialog
          onClose={() => {
            setResetOpen(false);
            resetTrigger.current?.focus();
          }}
          onReset={() => dispatch({ type: "reset" })}
        />
      )}
      {state.notice && state.notice !== firstNotice.current && (
        <Feedback key={state.notice.serial} message={state.notice.text}
          inSource={state.notice.text === resolved?.message} />
      )}
    </section>
  );
}
