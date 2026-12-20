/**
 * BriefReady. One reducer holds everything that changes while the user works;
 * the review state is derived from the immutable snapshot plus the user's
 * edits, and every view and every copy is rendered from that one state.
 */
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { analyzeRequest } from "./engine/analyze";
import { deriveReview } from "./engine/assemble";
import { EMPTY_EDITS } from "./engine/edits";
import {
  formatBrief,
  formatChecklist,
  formatFull,
  formatQuestions,
  type CopySection,
} from "./engine/format";
import { validateRequest } from "./engine/limits";
import { shownQuestions } from "./engine/questions";
import { INITIAL_STATE, reducer } from "./state/editor";
import { copyText } from "./state/clipboard";
import { COPY_FAILED_NOTICE, copiedNotice, reviewCompleteNotice } from "./messages";
import { PastePanel } from "./components/PastePanel";
import { Workspace } from "./components/Workspace";
import { HelpDialog, PlainTextDialog } from "./components/Dialogs";
import { Icon, LiveRegion } from "./components/ui";

export default function App(): ReactNode {
  const [helpOpen, setHelpOpen] = useState(false);
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  const analysis = state.analysis;
  const review = useMemo(
    () => (analysis === null ? null : deriveReview(analysis, state.edits)),
    [analysis, state.edits],
  );

  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The button that opened a dialog, so focus can return to it when it closes.
  const fallbackTrigger = useRef<HTMLButtonElement | null>(null);
  const helpTrigger = useRef<HTMLButtonElement | null>(null);

  // After a reset, or when input is rejected, focus returns to the input.
  const notice = state.notice;
  useEffect(() => {
    if (notice !== null && state.analysis === null) inputRef.current?.focus();
  }, [notice, state.analysis]);

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const result = validateRequest(state.draft);
    if (!result.ok) {
      dispatch({ type: "review/reject", error: result.error });
      return;
    }
    const next = analyzeRequest(result.raw);
    dispatch({
      type: "review/submit",
      analysis: next,
      notice: reviewCompleteNotice(deriveReview(next, EMPTY_EDITS).counts),
    });
  };

  /** The plain text of one section, exactly as it is copied or shown for copying. */
  const textFor = (section: CopySection): string => {
    if (review === null || analysis === null) return "";
    switch (section) {
      case "brief":
        return formatBrief(review);
      case "checklist":
        return formatChecklist(review);
      case "questions":
        return formatQuestions(shownQuestions(review.questions, state.showAllQuestions));
      case "full":
        return formatFull(review, analysis, state.edits);
    }
  };

  const questionScope = (): { shown: number; total: number } => ({
    shown: review === null ? 0 : shownQuestions(review.questions, state.showAllQuestions).length,
    total: review === null ? 0 : review.questions.length,
  });

  // Success is reported only after the browser confirms the write. Anything
  // else opens the selectable panel with the same text.
  const copy = async (section: CopySection, trigger: HTMLButtonElement): Promise<void> => {
    const text = textFor(section);
    const scope = questionScope();
    if ((await copyText(text)) === "copied") {
      dispatch({ type: "notice/set", text: copiedNotice(section, scope) });
      return;
    }
    fallbackTrigger.current = trigger;
    dispatch({ type: "plain-text/open", section, reason: "copy-failed" });
    dispatch({ type: "notice/set", text: COPY_FAILED_NOTICE });
  };

  const openPlainText = (section: CopySection, trigger: HTMLButtonElement): void => {
    fallbackTrigger.current = trigger;
    dispatch({ type: "plain-text/open", section, reason: "requested" });
  };

  const closePlainText = (): void => {
    dispatch({ type: "plain-text/close" });
    fallbackTrigger.current?.focus();
  };

  return (
    <div className="page">
      <header className="app-header">
        <div className="topbar">
          <h1 className="brand"><img src="/favicon.svg" alt="" width="34" height="34" />BriefReady</h1>
          <div className="header-tools">
            <span className="local-note"><Icon name="shield" size={16} /> Local only</span>

            <button type="button" className="link-button help-trigger" ref={helpTrigger}
              aria-label="How it works" onClick={() => setHelpOpen(true)}>
              <Icon name="help" size={17} /> <span>How it works</span>
            </button>
          </div>
        </div>
      </header>
      {helpOpen && (
        <HelpDialog
          onClose={() => {
            setHelpOpen(false);
            helpTrigger.current?.focus();
          }}
        />
      )}

      <main>
        {analysis === null || review === null ? (
          <PastePanel state={state} inputRef={inputRef} dispatch={dispatch} onSubmit={submit} />
        ) : (
          <Workspace
            state={state}
            analysis={analysis}
            review={review}
            dispatch={dispatch}
            onCopy={copy}
            onPlainText={openPlainText}
          />
        )}
      </main>

      {state.plainText !== null && (
        <PlainTextDialog
          request={state.plainText}
          text={textFor(state.plainText.section)}
          onClose={closePlainText}
        />
      )}

      <LiveRegion notice={state.notice} />
    </div>
  );
}
