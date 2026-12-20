/**
 * Editable draft, checklist and questions. Every value here comes from the one review
 * state, so an edit, a correction or a recorded reply is reflected at once.
 */
import { Fragment, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { BriefField, ChecklistRow, Question, ReviewItem } from "../engine/types";
import { TO_BE_CONFIRMED, USER_CLARIFICATION, USER_EDIT } from "../engine/assemble";
import { INITIAL_QUESTION_LIMIT, shownQuestions } from "../engine/questions";
import type { CopySection } from "../engine/format";
import type { Action } from "../state/editor";
import { splitClarifications } from "../clarifications";
import {
  BLANK_EDIT_ERROR,
  SECTION_LABELS,
  checklistProgress,
  questionsCopyNote,
  showMoreLabel,
} from "../messages";
import { useRefocusOnClose } from "../hooks";
import { Icon, Tag } from "./ui";
import type { WorkspaceProps } from "./shared";

export type OutputActions = {
  readonly onCopy: (section: CopySection, trigger: HTMLButtonElement) => void;
  readonly onPlainText: (section: CopySection, trigger: HTMLButtonElement) => void;
};

/** The section of the workspace that is shown. The findings are drawn by the review pane. */
export type OutputView = "findings" | Exclude<CopySection, "full">;

const BRIEF_HINT = "Edit any field. Open details stay marked “To be confirmed” and your changes are labelled.";
const CHECKLIST_HINT = "Only confirmed deliverables appear here. Tick items to track your progress, not client approval.";
const QUESTIONS_HINT = "Edit the questions, then copy the visible list into your chat or email.";

const EMPTY_CHECKLIST =
  "No confirmed builder work yet. Confirm a deliverable in the review to add it here.";
const EMPTY_QUESTIONS = "Nothing is open right now, so there is nothing to ask.";

const NOTES_KEPT = "Recorded replies stay under this field when you save.";

function SectionHeader({
  id,
  title,
  hint,
  section,
  actions,
  aside,
}: {
  readonly id: string;
  readonly title: string;
  readonly hint: string;
  readonly section: CopySection;
  readonly actions: OutputActions;
  /** Shown beside the title, such as the checklist count. */
  readonly aside?: ReactNode;
}): ReactNode {
  return (
    <>
      <div className="section-head">
        <div className="section-title">
          <h3 id={id}>{title}</h3>
          {aside}
        </div>
        <div className="section-actions">
          <button
            type="button"
            className="button button-accent"
            onClick={(event) => actions.onCopy(section, event.currentTarget)}
          >
            <Icon name="copy" size={16} /> Copy {SECTION_LABELS[section]}
          </button>
          <button
            type="button"
            className="button button-quiet"
            onClick={(event) => actions.onPlainText(section, event.currentTarget)}
          >
            Plain text
          </button>
        </div>
      </div>
      <p className="section-hint">{hint}</p>
    </>
  );
}

/** The field text with each unresolved marker tinted, so open values stand out where they occur. */
function FieldText({ text }: { readonly text: string }): ReactNode {
  return text.split(TO_BE_CONFIRMED).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <em className="tbc">{TO_BE_CONFIRMED}</em>}
      {part}
    </Fragment>
  ));
}

function BriefFieldView({
  field,
  items,
  dispatch,
}: {
  readonly field: BriefField;
  readonly items: readonly ReviewItem[];
  readonly dispatch: (action: Action) => void;
}): ReactNode {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const editButtonRef = useRefocusOnClose<HTMLButtonElement>(editing);
  const inputId = `brief-input-${field.id}`;
  // The field's own words and the replies recorded against it are shown apart.
  const { text: ownText, notes } = splitClarifications(field, items);

  const save = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const next = text.trim();
    if (next === "") {
      setError(BLANK_EDIT_ERROR);
      return;
    }
    dispatch({ type: "field/edit", id: field.id, text: next });
    setEditing(false);
    setError(null);
  };

  return (
    <div className="brief-row" data-open={field.open}>
      <dt className="brief-label">
        {field.label}
        {field.edited && <Tag>{USER_EDIT}</Tag>}
      </dt>
      <dd className="brief-value">
        {editing ? (
          <form className="inline-form" onSubmit={save} noValidate>
            <label htmlFor={inputId}>Your text for {field.label}</label>
            <input
              id={inputId}
              autoFocus
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setError(null);
              }}
              aria-invalid={error !== null}
            />
            {notes.length > 0 && <p className="form-help">{NOTES_KEPT}</p>}
            {error !== null && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button type="submit" className="button button-small">
                Save
              </button>
              <button
                type="button"
                className="button button-small button-quiet"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <span className="field-text"><FieldText text={ownText} /></span>
            <span className="row-actions">
              <button
                ref={editButtonRef}
                type="button"
                className="button button-small"
                aria-label={`Edit ${field.label}`}
                onClick={() => {
                  setText(field.draft);
                  setEditing(true);
                }}
              >
                <Icon name="edit" size={15} /> Edit
              </button>
              {field.edited && (
                <button
                  type="button"
                  className="button button-small button-quiet"
                  onClick={() => dispatch({ type: "field/undo", id: field.id })}
                >
                  Undo edit
                </button>
              )}
            </span>
            {notes.length > 0 && (
              <ul className="clarifications" aria-label={`Recorded clarifications for ${field.label}`}>
                {notes.map((note, index) => (
                  <li key={index}>
                    <Icon name="reply" size={15} />
                    <span className="note-body">
                      <span className="note-head"><Tag>{USER_CLARIFICATION}</Tag> <span className="note-source">{note.source}</span></span>
                      <q className="note-text">{note.text}</q>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </dd>
    </div>
  );
}

function ChecklistRowView({
  row,
  dispatch,
}: {
  readonly row: ChecklistRow;
  readonly dispatch: (action: Action) => void;
}): ReactNode {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const editButtonRef = useRefocusOnClose<HTMLButtonElement>(editing);
  const checkId = `check-${row.id}`;
  const inputId = `check-input-${row.id}`;

  const save = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const next = text.trim();
    if (next === "") {
      setError(BLANK_EDIT_ERROR);
      return;
    }
    dispatch({ type: "row/edit", id: row.id, text: next });
    setEditing(false);
    setError(null);
  };

  return (
    <li className="check-row" data-checked={row.checked ? "true" : "false"}>
      <span className="checkbox">
        <input
          type="checkbox"
          id={checkId}
          checked={row.checked}
          // While the row is being edited its label is replaced, so the box names itself.
          aria-label={editing ? `Tick ${row.text}` : undefined}
          onChange={() => dispatch({ type: "row/toggle", id: row.id })}
        />
        <svg className="box" viewBox="0 0 20 20" aria-hidden="true">
          <rect className="box-bg" x="0.75" y="0.75" width="18.5" height="18.5" rx="5.5" />
          <path className="tick" d="m5.5 10.5 3 3 6-7" />
        </svg>
      </span>
      {editing ? (
        <form className="inline-form" onSubmit={save} noValidate>
          <label htmlFor={inputId}>New wording for this row</label>
          <input
            id={inputId}
            autoFocus
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            aria-invalid={error !== null}
          />
          {error !== null && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="button button-small">
              Save
            </button>
            <button
              type="button"
              className="button button-small button-quiet"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="check-body">
          <label htmlFor={checkId}>{row.text}</label>
          {row.edited && <Tag>{USER_EDIT}</Tag>}
          {row.userMarked && (
            <span className="row-note">User edit: you marked its source as confirmed</span>
          )}
          <span className="row-actions">
            <button
              ref={editButtonRef}
              type="button"
              className="button button-small"
              aria-label={`Edit checklist row ${row.text}`}
              onClick={() => {
                setText(row.text);
                setEditing(true);
              }}
            >
              <Icon name="edit" size={15} /> Edit
            </button>
            {row.edited && (
              <button
                type="button"
                className="button button-small button-quiet"
                onClick={() => dispatch({ type: "row/undo", id: row.id })}
              >
                Undo edit
              </button>
            )}
          </span>
        </div>
      )}
      {row.dependencies.length > 0 && (
        <ul className="dependencies" aria-label="Open work this row depends on">
          {row.dependencies.map((dependency) => (
            <li key={dependency}>Depends on: {dependency}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

function QuestionView({
  question,
  number,
  edited,
  editButtonRef,
  dispatch,
}: {
  readonly question: Question;
  readonly number: number;
  readonly edited: boolean;
  readonly editButtonRef: (node: HTMLButtonElement | null) => void;
  readonly dispatch: (action: Action) => void;
}): ReactNode {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ownRef = useRefocusOnClose<HTMLButtonElement>(editing);
  const inputId = `question-input-${question.id}`;

  const save = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const next = text.trim();
    if (next === "") {
      setError(BLANK_EDIT_ERROR);
      return;
    }
    dispatch({ type: "question/edit", id: question.id, text: next });
    setEditing(false);
    setError(null);
  };

  return (
    <li className="question">
      {editing ? (
        <form className="inline-form" onSubmit={save} noValidate>
          <label htmlFor={inputId}>Your question {number}</label>
          <input
            id={inputId}
            autoFocus
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
            aria-invalid={error !== null}
          />
          {error !== null && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="button button-small">
              Save
            </button>
            <button
              type="button"
              className="button button-small button-quiet"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="question-body">
          <span className="question-text">{question.text}</span>
          {edited && <Tag>{USER_EDIT}</Tag>}
          <span className="row-actions">
            <button
              ref={(node) => {
                ownRef.current = node;
                editButtonRef(node);
              }}
              type="button"
              className="button button-small"
              aria-label={`Edit question ${number}`}
              onClick={() => {
                setText(question.text);
                setEditing(true);
              }}
            >
              <Icon name="edit" size={15} /> Edit
            </button>
            {edited && (
              <button
                type="button"
                className="button button-small button-quiet"
                onClick={() => dispatch({ type: "question/undo", id: question.id })}
              >
                Undo edit
              </button>
            )}
          </span>
        </div>
      )}
    </li>
  );
}

const panelProps = (id: Exclude<CopySection, "full">) => ({
  role: "tabpanel" as const,
  id: `panel-${id}`,
  "aria-labelledby": `tab-${id}`,
  tabIndex: 0,
});

export function Outputs({
  state,
  review,
  dispatch,
  onCopy,
  onPlainText,
  view,
}: WorkspaceProps & OutputActions & { view: OutputView }): ReactNode {
  const visible = shownQuestions(review.questions, state.showAllQuestions);
  const hidden = review.questions.length - visible.length;
  const ticked = review.checklist.filter((row) => row.checked).length;
  // Expanding removes the button that was pressed, so focus moves to the first
  // question that was hidden.
  const revealedRef = useRef<HTMLButtonElement | null>(null);
  const showAll = state.showAllQuestions;
  useEffect(() => {
    if (showAll) revealedRef.current?.focus();
  }, [showAll]);
  const actions = { onCopy, onPlainText };

  const expand = (): void => {
    dispatch({ type: "questions/showAll" });
    dispatch({
      type: "notice/set",
      text: `Showing all ${review.questions.length} questions.`,
    });
  };

  return (
    <div className="outputs">
      <section className="output" hidden={view !== "brief"} {...panelProps("brief")}>
        <SectionHeader id="brief-heading" title="Draft brief" hint={BRIEF_HINT} section="brief" actions={actions} />
        <dl className="brief">
          {review.brief.map((field) => (
            <BriefFieldView key={field.id} field={field} items={review.items} dispatch={dispatch} />
          ))}
        </dl>
      </section>

      <section className="output" hidden={view !== "checklist"} {...panelProps("checklist")}>
        <SectionHeader
          id="checklist-heading"
          title="Deliverables checklist"
          hint={CHECKLIST_HINT}
          section="checklist"
          actions={actions}
          aside={review.checklist.length > 0 ? (
            <p className="check-progress">
              <span id="checklist-count" className="check-count">{checklistProgress(ticked, review.checklist.length)}</span>
              <progress className="progress" max={review.checklist.length} value={ticked} aria-labelledby="checklist-count" />
            </p>
          ) : undefined}
        />
        {review.checklist.length === 0 ? (
          <p className="empty-state">{EMPTY_CHECKLIST}</p>
        ) : (
          <ul className="checklist">
            {review.checklist.map((row) => (
              <ChecklistRowView key={row.id} row={row} dispatch={dispatch} />
            ))}
          </ul>
        )}
      </section>

      <section className="output" hidden={view !== "questions"} {...panelProps("questions")}>
        <SectionHeader
          id="questions-heading"
          title="Questions for the client"
          hint={QUESTIONS_HINT}
          section="questions"
          actions={actions}
        />
        {review.questions.length === 0 ? (
          <p className="empty-state">{EMPTY_QUESTIONS}</p>
        ) : (
          <>
            <ol className="questions" id="questions-list">
              {visible.map((question, index) => (
                <QuestionView
                  key={question.id}
                  question={question}
                  number={index + 1}
                  edited={state.edits.questions[question.id] !== undefined}
                  editButtonRef={
                    showAll && index === INITIAL_QUESTION_LIMIT
                      ? (node) => {
                          revealedRef.current = node;
                        }
                      : () => undefined
                  }
                  dispatch={dispatch}
                />
              ))}
            </ol>
            {hidden > 0 && (
              <p className="more-questions">
                <button
                  type="button"
                  className="button"
                  aria-controls="questions-list"
                  onClick={expand}
                >
                  {showMoreLabel(hidden)}
                </button>
                <span className="form-help">{questionsCopyNote(visible.length, review.questions.length)}</span>
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
