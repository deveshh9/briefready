/**
 * The paste panel: one labelled input, the privacy notice and the limit,
 * the live count, and the primary action.
 */
import type { FormEvent, ReactNode, RefObject } from "react";
import { MAX_REQUEST_CHARS, countCharacters, countLabel } from "../engine/limits";
import type { Action, WorkspaceState } from "../state/editor";
import { EXAMPLE_REQUEST, PRIVACY_NOTICE } from "../messages";
import { Icon, StatusIcon } from "./ui";

function Backdrop() {
  return (
    <svg className="waves" viewBox="0 0 1440 540" preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: 26 }, (_, i) => (
        <path key={i} d={`M-30 ${140 + i * 8} C220 ${100 + i * 14} 265 ${510 - i * 7} 632 315 S1090 ${-30 + i * 19} 1470 ${250 - i * 6}`} />
      ))}
    </svg>
  );
}

type Props = {
  readonly state: WorkspaceState;
  readonly inputRef: RefObject<HTMLTextAreaElement | null>;
  readonly dispatch: (action: Action) => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export function PastePanel({ state, inputRef, dispatch, onSubmit }: Props): ReactNode {
  const count = countCharacters(state.draft);
  const over = count > MAX_REQUEST_CHARS;
  const describedBy =
    state.error === null ? "request-help request-count" : "request-help request-count request-error";

  const hasText = state.draft.length > 0;
  return (
    <div className="intake">
      <Backdrop />
      <div className="welcome">
        <h2>Clear briefs. <span>Visible unknowns.</span></h2>
        <p>Turn a client message into a project brief, a checklist and the right questions to ask.</p>
      </div>
      <form className="paste-panel" autoComplete="off" noValidate onSubmit={onSubmit}
        aria-labelledby="request-label">
        <div className="paste-heading">
          <label id="request-label" htmlFor="request"><Icon name="request" size={21} />Client request</label>
          <button type="button" className="link-button" onClick={() => {
            dispatch({ type: "draft/change", text: hasText ? "" : EXAMPLE_REQUEST });
            inputRef.current?.focus();
          }}>
            <Icon name={hasText ? "close" : "sample"} size={16} />
            {hasText ? "Clear" : "Try an example"}
          </button>
        </div>
        <div className="composer" data-error={over || state.error !== null}>
          <textarea id="request" ref={inputRef} rows={6} value={state.draft}
            onChange={(event) => dispatch({ type: "draft/change", text: event.target.value })}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            aria-describedby={describedBy} aria-invalid={state.error !== null}
            spellCheck={false} placeholder="Paste your client’s website request here…"
          />
          <div className="composer-foot">
            <p id="request-count" className={over ? "count count-over" : "count"}>
              {over && <Icon name="alert" size={14} />}{countLabel(count)}
            </p>
            <div className="shortcut"><kbd>{navigator.platform.includes("Mac") ? "⌘" : "Ctrl"}</kbd> + <kbd>Enter</kbd></div>
          </div>
        </div>
        {state.error !== null && <p id="request-error" className="form-error" role="alert">{state.error}</p>}
        <div className="paste-actions">
          <p id="request-help" className="help"><Icon name="lock" size={16} />{PRIVACY_NOTICE}</p>
          <button type="submit" className="button button-primary" aria-keyshortcuts="Control+Enter Meta+Enter">Review request <Icon name="arrow" /></button>
        </div>
        {state.error === null && state.notice !== null && !hasText && <p className="notice">{state.notice.text}</p>}
      </form>
      <div className="guide" aria-label="How to read your results">
        {([
          ["Confirmed", "What the client asked for"],
          ["Unclear", "What needs clarification"],
          ["Missing", "What still needs an answer"],
        ] as const).map(([status, hint]) => (
          <div key={status} data-status={status}>
            <StatusIcon status={status} />
            <div><strong>{status}</strong><p>{hint}</p></div>
          </div>
        ))}
      </div>
    </div>
  );
}
