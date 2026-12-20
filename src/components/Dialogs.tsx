/**
 * Modal panels: the selectable plain-text panel for copying (the fallback when
 * the clipboard is refused, or on request), the original message on narrow
 * screens, the short guide and the reset confirmation.
 *
 * All use the native dialog element. The browser traps focus inside, closes on
 * Escape, and fires the close event, which the owner uses to clear the panel's
 * text and move focus back to the button that opened it.
 */
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { ResolvedSelection } from "../selection";
import type { PlainTextRequest } from "../state/editor";
import {
  HOW_IT_WORKS_DETAILS,
  HOW_IT_WORKS_LIMITS,
  HOW_IT_WORKS_PRIVACY,
  HOW_IT_WORKS_STEPS,
  RESET_CONFIRM_NOTE,
  RESET_CONFIRM_TEXT,
  RESET_CONFIRM_TITLE,
  plainTextTitle,
} from "../messages";
import { OriginalMessage } from "./OriginalMessage";
import { Icon } from "./ui";

/**
 * Opens the dialog when it mounts. It is closed by Escape or its Close button.
 * A long dialog takes focus itself, so it opens scrolled to its title and the
 * Close button is not reached before the content has been read.
 */
function useModalDialog(focusSelf = false) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null || dialog.open) return;
    dialog.showModal();
    // Opening focused the button at the end and scrolled to it; start at the title.
    if (focusSelf) {
      dialog.focus();
      dialog.scrollTop = 0;
    }
  }, [focusSelf]);
  return ref;
}

const COPY_HELP =
  "Select the text and copy it with Ctrl+C (⌘C on a Mac) or your device's Copy command.";
const FAILED_HELP =
  "The browser did not let BriefReady write to the clipboard. The text below is already selected: press Ctrl+C (⌘C on a Mac) or use your device's Copy command, then close this panel.";

type PlainTextProps = {
  readonly request: PlainTextRequest;
  readonly text: string;
  readonly onClose: () => void;
};

export function PlainTextDialog({ request, text, onClose }: PlainTextProps): ReactNode {
  const dialogRef = useModalDialog();
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const failed = request.reason === "copy-failed";

  // The text is selected as soon as the panel opens, so Ctrl+C works at once.
  useEffect(() => {
    areaRef.current?.focus();
    areaRef.current?.select();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby="plain-text-title"
      aria-describedby="plain-text-help"
      onClose={onClose}
    >
      <form method="dialog">
        <h2 id="plain-text-title">{plainTextTitle(request.section, failed)}</h2>
        <p id="plain-text-help">{failed ? FAILED_HELP : COPY_HELP}</p>
        <textarea
          ref={areaRef}
          className="plain-text"
          readOnly
          rows={14}
          value={text}
          aria-label={plainTextTitle(request.section, false)}
          onFocus={(event) => event.currentTarget.select()}
        />
        <div className="dialog-actions">
          <button
            type="button"
            className="button button-quiet"
            onClick={() => {
              areaRef.current?.focus();
              areaRef.current?.select();
            }}
          >
            Select all
          </button>
          <button type="submit" className="button button-primary">
            Close
          </button>
        </div>
      </form>
    </dialog>
  );
}

type SourceProps = {
  readonly raw: string;
  readonly resolved: ResolvedSelection | null;
  readonly onClose: () => void;
};

export function SourceDialog({ raw, resolved, onClose }: SourceProps): ReactNode {
  const dialogRef = useModalDialog();
  return (
    <dialog ref={dialogRef} className="dialog" aria-labelledby="original-title" onClose={onClose}>
      <form method="dialog">
        <h2 id="original-title">Original message</h2>
        <OriginalMessage raw={raw} resolved={resolved} />
        <div className="dialog-actions">
          <button type="submit" className="button button-primary">
            Close
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function HelpDialog({ onClose }: { onClose: () => void }): ReactNode {
  const ref = useModalDialog(true);
  return (
    <dialog
      ref={ref}
      className="dialog small-dialog"
      tabIndex={-1}
      aria-labelledby="help-title"
      aria-describedby="help-privacy help-limits"
      onClose={onClose}
    >
      <form method="dialog">
        <h2 id="help-title">How BriefReady works</h2>
        <ol className="steps">
          {HOW_IT_WORKS_STEPS.map((step, index) => (
            <li key={step}>
              <strong>{step}</strong>
              <span>{HOW_IT_WORKS_DETAILS[index]}</span>
            </li>
          ))}
        </ol>
        <dl className="help-notes">
          <div>
            <dt><Icon name="shield" size={16} /> Privacy</dt>
            <dd id="help-privacy">{HOW_IT_WORKS_PRIVACY}</dd>
          </div>
          <div>
            <dt><Icon name="help" size={16} /> Limitations</dt>
            <dd id="help-limits">{HOW_IT_WORKS_LIMITS}</dd>
          </div>
        </dl>
        <div className="dialog-actions"><button className="button button-primary">Got it</button></div>
      </form>
    </dialog>
  );
}

export function ResetDialog({ onClose, onReset }: { onClose: () => void; onReset: () => void }): ReactNode {
  const ref = useModalDialog();
  return (
    <dialog
      ref={ref}
      className="dialog small-dialog"
      aria-labelledby="reset-title"
      aria-describedby="reset-text"
      onClose={onClose}
    >
      <form method="dialog">
        <div className="reset-head">
          <span className="reset-icon"><Icon name="reset" size={22} /></span>
          <h2 id="reset-title">{RESET_CONFIRM_TITLE}</h2>
        </div>
        <p id="reset-text">{RESET_CONFIRM_TEXT}</p>
        <p className="dialog-note">{RESET_CONFIRM_NOTE}</p>
        <div className="dialog-actions">
          <button className="button">Cancel</button>
          <button type="button" className="button danger" onClick={onReset}>
            <Icon name="reset" size={16} /> Reset workspace
          </button>
        </div>
      </form>
    </dialog>
  );
}
