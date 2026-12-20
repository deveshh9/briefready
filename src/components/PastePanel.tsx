/**
 * The paste panel: one labelled input, the privacy notice and the limit,
 * the live count, and the primary action.
 */
import type { FormEvent, ReactNode, RefObject } from "react";
import { MAX_REQUEST_CHARS, countCharacters, countLabel } from "../engine/limits";
import type { Action, WorkspaceState } from "../state/editor";
import { PRIVACY_NOTICE } from "../messages";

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

  return (
    <form
      className="paste-panel"
      autoComplete="off"
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="request-label"
    >
      <label id="request-label" htmlFor="request">
        Client request
      </label>
      <textarea
        id="request"
        ref={inputRef}
        rows={8}
        value={state.draft}
        // No maxLength: text over the limit must arrive in full, so nothing is
        // ever cut off silently and the error can say exactly how long it is.
        onChange={(event) => dispatch({ type: "draft/change", text: event.target.value })}
        aria-describedby={describedBy}
        aria-invalid={state.error !== null}
        spellCheck={false}
        placeholder="Paste the client's message here"
      />
      <p id="request-help" className="help">
        {PRIVACY_NOTICE}
      </p>
      <p id="request-count" className={over ? "count count-over" : "count"}>
        {countLabel(count)}
      </p>
      {state.error !== null && (
        <p id="request-error" className="form-error" role="alert">
          {state.error}
        </p>
      )}
      <div className="paste-actions">
        <button type="submit" className="button button-primary">
          Review request
        </button>
      </div>
      {state.error === null && state.notice !== null && (
        <p className="notice">{state.notice.text}</p>
      )}
    </form>
  );
}
