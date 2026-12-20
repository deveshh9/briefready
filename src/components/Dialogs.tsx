/**
 * Modal panels: the selectable plain-text panel for copying (the fallback when
 * the clipboard is refused, or on request), and the original message on
 * narrow screens.
 *
 * Both use the native dialog element. The browser traps focus inside, closes
 * on Escape, and fires the close event, which the owner uses to clear the
 * panel's text and move focus back to the button that opened it.
 */
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { ResolvedSelection } from "../selection";
import type { PlainTextRequest } from "../state/editor";
import { plainTextTitle } from "../messages";
import { OriginalMessage } from "./OriginalMessage";

/** Opens the dialog when it mounts. It is closed by Escape or its Close button. */
function useModalDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null || dialog.open) return;
    dialog.showModal();
  }, []);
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
