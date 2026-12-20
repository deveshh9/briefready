/**
 * One review item: its label, exact evidence, why it needs attention, the
 * buttons that highlight its words in the original (I1), the user's label and
 * wording corrections, and a reply recorded against an open item (I3).
 */
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { ReviewItem, Status, Unit } from "../engine/types";
import { MISSING_HELP } from "../engine/decide";
import {
  STATUS_ORDER,
  USER_CLARIFICATION,
  USER_EDIT,
  currentSummary,
  isOpen,
} from "../engine/assemble";
import type { Edits } from "../engine/edits";
import {
  findSupportingWords,
  statusChange,
  summaryChange,
  type Action,
  type Selection,
} from "../state/editor";
import {
  BLANK_EDIT_ERROR,
  BLANK_REPLY_ERROR,
  REPLY_REMOVED_NOTICE,
  REPLY_SAVED_NOTICE,
  REPLY_SOURCE_PLACEHOLDER,
  REPLY_TEXT_PLACEHOLDER,
} from "../messages";
import { selectionAction, selectionFor } from "../selection";
import { useRefocusOnClose } from "../hooks";
import { SourcePeek } from "./SourcePeek";
import { Icon, StatusBadge, Tag } from "./ui";

const CATEGORY_LABEL: Record<ReviewItem["category"], string> = {
  objective: "Objective",
  deliverable: "Deliverable",
  feature: "Feature",
  constraint: "Constraint",
  exclusion: "Exclusion",
  date: "Timing",
  responsibility: "Responsibility",
  acceptance: "Acceptance",
};

const REPLY_HELP =
  "Record what the client replied and where the reply came from. Nothing is sent anywhere.";

const NOTE_HELP =
  "Recording a reply does not settle the question by itself. In this version the question stays in the list.";

type Props = {
  readonly expanded: boolean;
  readonly hidden: boolean;
  readonly onToggle: () => void;
  readonly item: ReviewItem;
  readonly items: readonly ReviewItem[];
  readonly edits: Edits;
  readonly raw: string;
  readonly units: readonly Unit[];
  readonly selection: Selection | null;
  /** The range highlighted right now, when this item is the active one. */
  readonly activeSpan: readonly [number, number] | null;
  /** Text of the linked question while it is still open. */
  readonly question: string | null;
  /** True just after a label change moved this item to another group. */
  readonly focusOnMount: boolean;
  readonly onFocused: () => void;
  readonly dispatch: (action: Action) => void;
};

export function ReviewItemView({
  expanded, hidden, onToggle,
  item,
  items,
  edits,
  raw,
  units,
  selection,
  activeSpan,
  question,
  focusOnMount,
  onFocused,
  dispatch,
}: Props): ReactNode {
  const [editingWording, setEditingWording] = useState(false);
  const [wording, setWording] = useState("");
  const [wordingError, setWordingError] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<Status | null>(null);
  const [supportText, setSupportText] = useState("");
  const [supportError, setSupportError] = useState<string | null>(null);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replySource, setReplySource] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);

  // Focus comes back to the button that opened a form when it closes, and to
  // "Record a reply" when a reply is removed.
  const editButtonRef = useRefocusOnClose<HTMLButtonElement>(editingWording);
  const replyButtonRef = useRefocusOnClose<HTMLButtonElement>(replyOpen);
  const recordButtonRef = useRefocusOnClose<HTMLButtonElement>(item.clarificationNote !== undefined);
  const bothReplyRefs = (node: HTMLButtonElement | null): void => {
    replyButtonRef.current = node;
    recordButtonRef.current = node;
  };
  const statusRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (!focusOnMount) return;
    statusRef.current?.focus();
    onFocused();
  }, [focusOnMount, onFocused]);

  const active = selection !== null && selection.id === item.id;
  const mainSelected = active && (selection.kind === "finding" || selection.kind === "none");
  const supporting = item.userCorrection?.supporting;
  const corrected =
    item.userCorrection?.correctedStatus !== undefined &&
    item.userCorrection.correctedStatus !== item.status;
  const hasCorrection = item.userCorrection !== undefined;
  const note = item.clarificationNote;

  const onStatus = (value: string): void => {
    const next = STATUS_ORDER.find((status) => status === value);
    if (next === undefined || next === item.currentStatus) return;
    if (item.status !== "Missing" || next === "Missing") {
      // Source-backed item, or back to Missing: the label changes at once.
      dispatch(statusChange(edits, item, next));
      return;
    }
    // The rules found no words for this item. Ask for real ones first.
    setSupportText("");
    setSupportError(null);
    setPendingStatus(next);
  };

  const saveSupport = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (pendingStatus === null) return;
    const found = findSupportingWords(raw, supportText);
    if ("error" in found) {
      setSupportError(found.error);
      return;
    }
    dispatch(statusChange(edits, item, pendingStatus, found.occurrence));
    setPendingStatus(null);
    setSupportText("");
  };

  const saveWording = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const text = wording.trim();
    if (text === "") {
      setWordingError(BLANK_EDIT_ERROR);
      return;
    }
    dispatch(summaryChange(edits, item.id, text));
    setEditingWording(false);
    setWordingError(null);
  };

  const saveReply = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const text = replyText.trim();
    const source = replySource.trim();
    if (text === "" || source === "") {
      setReplyError(BLANK_REPLY_ERROR);
      return;
    }
    dispatch({
      type: "note/set",
      id: item.id,
      note: { text, source, provenance: "user_recorded_clarification" },
    });
    dispatch({ type: "notice/set", text: REPLY_SAVED_NOTICE });
    setReplyOpen(false);
    setReplyError(null);
  };

  const pagePressed = (name: string): boolean =>
    selection !== null &&
    selection.kind === "page" &&
    selection.id === item.id &&
    selection.pageName === name;
  const occurrencePressed = (index: number): boolean =>
    selection !== null &&
    selection.kind === "occurrence" &&
    selection.id === item.id &&
    selection.index === index;
  const supportingPressed = selection !== null && selection.kind === "supporting" && selection.id === item.id;

  return (
    <li
      hidden={hidden}
      className="review-item"
      data-status={item.currentStatus}
      data-active={active ? "true" : "false"}
    >
      <button type="button" className="item-toggle" aria-expanded={expanded}
        aria-controls={`detail-${item.id}`} onClick={onToggle}>
        <span className="item-top">
          <StatusBadge status={item.currentStatus} />
          <span className="item-category">{CATEGORY_LABEL[item.category]}</span>
          {hasCorrection && <Tag><Icon name="edit" size={12} />{USER_EDIT}</Tag>}
          {note && <Tag className="tag-reply"><Icon name="reply" size={12} />Reply recorded</Tag>}
        </span>
        <span className="item-summary">{currentSummary(item)}</span>
        <Icon name="chevron" />
      </button>
      <div className="item-detail" id={`detail-${item.id}`} hidden={!expanded}>
        <p className="item-evidence">
          {item.status === "Missing" ? (
            "Not identified in request."
          ) : (
            <>
              In the request: <q className="item-quote">{item.sourceQuote}</q>
            </>
          )}
        </p>
        {item.currentStatus === "Missing" && item.status !== "Missing" && <p className="item-help">{MISSING_HELP}</p>}
        {supporting !== undefined && (
          <p className="item-supporting">
            Words you identified: <q>{supporting.sourceQuote}</q> <Tag>{USER_EDIT}</Tag>
          </p>
        )}
        <p className="item-reason">{item.reviewReason}</p>

        <div className="item-actions">
          <button
            type="button"
            className="button button-small"
            aria-pressed={mainSelected}
            onClick={() =>
              dispatch(selectionAction(items, mainSelected ? null : selectionFor(item)))
            }
          >
            <Icon name="link" size={15} /> {item.currentStatus === "Missing" ? "Check source" : mainSelected ? "Clear highlight" : "Show in original"}
          </button>
          {item.kind === "pages" && item.status !== "Missing" && (
            <span className="picker">
              <span className="picker-label">Pages:</span>
              {item.pages.map((page) => (
                <button
                  key={page.offsets[0]}
                  type="button"
                  className="button button-small"
                  aria-pressed={pagePressed(page.name)}
                  aria-label={`Show ${page.name} in the original`}
                  onClick={() =>
                    dispatch(
                      selectionAction(
                        items,
                        pagePressed(page.name) ? null : { kind: "page", id: item.id, pageName: page.name },
                      ),
                    )
                  }
                >
                  {page.name}
                </button>
              ))}
            </span>
          )}
          {item.kind === "visual" && item.status !== "Missing" && item.occurrences.length > 1 && (
            <span className="picker">
              <span className="picker-label">Each word:</span>
              {item.occurrences.map((occurrence, index) => (
                <button
                  key={occurrence.offsets[0]}
                  type="button"
                  className="button button-small"
                  aria-pressed={occurrencePressed(index)}
                  aria-label={`Show ${occurrence.sourceQuote}, occurrence ${index + 1}`}
                  onClick={() =>
                    dispatch(
                      selectionAction(
                        items,
                        occurrencePressed(index)
                          ? null
                          : { kind: "occurrence", id: item.id, index },
                      ),
                    )
                  }
                >
                  {occurrence.sourceQuote} ({index + 1})
                </button>
              ))}
            </span>
          )}
          {supporting !== undefined && (
            <button
              type="button"
              className="button button-small"
              aria-pressed={supportingPressed}
              onClick={() =>
                dispatch(
                  selectionAction(
                    items,
                    supportingPressed ? null : { kind: "supporting", id: item.id },
                  ),
                )
              }
            >
              Show your words
            </button>
          )}
        </div>

        {active && activeSpan !== null && <SourcePeek raw={raw} units={units} span={activeSpan} />}

        {corrected && (
          <p className="item-machine">
            Machine label: {item.status}
            {item.status === "Missing" ? (
              " — Not identified in request."
            ) : (
              <>
                {" — "}
                <q>{item.sourceQuote}</q>{" "}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => dispatch(selectionAction(items, { kind: "finding", id: item.id }))}
                >
                  Show its words
                </button>
              </>
            )}
          </p>
        )}

        {question !== null && (
          <p className="item-question">
            <span className="picker-label">Question to ask:</span> {question}
          </p>
        )}

        <div className="item-correction">
          <label htmlFor={`${item.id}-status`}>Your label</label>
          <select
            ref={statusRef}
            id={`${item.id}-status`}
            value={pendingStatus ?? item.currentStatus}
            aria-describedby="label-help"
            onChange={(event) => onStatus(event.target.value)}
          >
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          {editingWording ? (
            <form className="inline-form" onSubmit={saveWording} noValidate>
              <label htmlFor={`${item.id}-wording`}>Wording</label>
              <input
                id={`${item.id}-wording`}
                autoFocus
                value={wording}
                onChange={(event) => {
                  setWording(event.target.value);
                  setWordingError(null);
                }}
                aria-invalid={wordingError !== null}
              />
              {wordingError !== null && (
                <p className="form-error" role="alert">
                  {wordingError}
                </p>
              )}
              <div className="form-actions">
                <button type="submit" className="button button-small">
                  Save wording
                </button>
                <button
                  type="button"
                  className="button button-small button-quiet"
                  onClick={() => setEditingWording(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              ref={editButtonRef}
              type="button"
              className="button button-small"
              onClick={() => {
                setWording(currentSummary(item));
                setEditingWording(true);
              }}
            >
              Edit wording
            </button>
          )}
          {hasCorrection && (
            <button
              type="button"
              className="button button-small button-quiet"
              onClick={() => dispatch({ type: "correction/undo", id: item.id })}
            >
              Undo changes
            </button>
          )}
        </div>

        {pendingStatus !== null && (
          <form className="inline-form" onSubmit={saveSupport} noValidate>
            <p id={`${item.id}-support-help`} className="form-help">
              The rules found no words for this item. To label it {pendingStatus}, copy the exact words
              from the original that support that.
            </p>
            <label htmlFor={`${item.id}-support`}>Words from the original</label>
            <input
              id={`${item.id}-support`}
              autoFocus
              value={supportText}
              onChange={(event) => {
                setSupportText(event.target.value);
                setSupportError(null);
              }}
              aria-describedby={`${item.id}-support-help`}
              aria-invalid={supportError !== null}
            />
            {supportError !== null && (
              <p className="form-error" role="alert">
                {supportError}
              </p>
            )}
            <div className="form-actions">
              <button type="submit" className="button button-small">
                Save label
              </button>
              <button
                type="button"
                className="button button-small button-quiet"
                onClick={() => setPendingStatus(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {note !== undefined && !replyOpen ? (
          <div className="item-note">
            <p className="note-line">
              <Icon name="reply" size={15} />
              <span className="note-body">
                <span className="note-head"><Tag>{USER_CLARIFICATION}</Tag> <span className="note-source">{note.source}</span></span>
                <q className="note-text">{note.text}</q>
              </span>
            </p>
            <p className="item-help">{NOTE_HELP}</p>
            <div className="form-actions">
              <button
                ref={replyButtonRef}
                type="button"
                className="button button-small"
                onClick={() => {
                  setReplySource(note.source);
                  setReplyText(note.text);
                  setReplyOpen(true);
                }}
              >
                Edit reply
              </button>
              <button
                type="button"
                className="button button-small button-quiet"
                onClick={() => {
                  dispatch({ type: "note/remove", id: item.id });
                  dispatch({ type: "notice/set", text: REPLY_REMOVED_NOTICE });
                }}
              >
                Remove reply
              </button>
            </div>
          </div>
        ) : (
          (isOpen(item) || replyOpen) &&
          (replyOpen ? (
            <form className="inline-form" onSubmit={saveReply} noValidate>
              <p id={`${item.id}-reply-help`} className="form-help">
                {REPLY_HELP}
              </p>
              <label htmlFor={`${item.id}-reply-source`}>Where the reply came from</label>
              <input
                id={`${item.id}-reply-source`}
                autoFocus
                value={replySource}
                placeholder={REPLY_SOURCE_PLACEHOLDER}
                aria-describedby={`${item.id}-reply-help`}
                onChange={(event) => {
                  setReplySource(event.target.value);
                  setReplyError(null);
                }}
              />
              <label htmlFor={`${item.id}-reply-text`}>What it said</label>
              <input
                id={`${item.id}-reply-text`}
                value={replyText}
                placeholder={REPLY_TEXT_PLACEHOLDER}
                aria-describedby={`${item.id}-reply-help`}
                aria-invalid={replyError !== null}
                onChange={(event) => {
                  setReplyText(event.target.value);
                  setReplyError(null);
                }}
              />
              {replyError !== null && (
                <p className="form-error" role="alert">
                  {replyError}
                </p>
              )}
              <p className="form-help">{NOTE_HELP}</p>
              <div className="form-actions">
                <button type="submit" className="button button-small">
                  Save reply
                </button>
                <button
                  type="button"
                  className="button button-small button-quiet"
                  onClick={() => setReplyOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              ref={bothReplyRefs}
              type="button"
              className="button button-small"
              onClick={() => {
                setReplySource("");
                setReplyText("");
                setReplyError(null);
                setReplyOpen(true);
              }}
            >
              Record a reply
            </button>
          ))
        )}
      </div>
    </li>
  );
}
