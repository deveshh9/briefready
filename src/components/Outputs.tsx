/**
 * The editable outputs below the review: draft brief, checklist, questions
 * and the full review to copy. Every value here comes from the one review
 * state, so an edit, a correction or a recorded reply is reflected at once.
 */
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { BriefField, ChecklistRow, Question } from "../engine/types";
import { USER_EDIT } from "../engine/assemble";
import { INITIAL_QUESTION_LIMIT, shownQuestions } from "../engine/questions";
import type { CopySection } from "../engine/format";
import type { Action } from "../state/editor";
import { BLANK_EDIT_ERROR, SECTION_LABELS, showMoreLabel } from "../messages";
import { useRefocusOnClose } from "../hooks";
import { Tag } from "./ui";
import type { WorkspaceProps } from "./shared";

export type OutputActions = {
  readonly onCopy: (section: CopySection, trigger: HTMLButtonElement) => void;
  readonly onPlainText: (section: CopySection, trigger: HTMLButtonElement) => void;
  readonly onShowOriginal: (trigger: HTMLButtonElement) => void;
};

const BRIEF_HINT =
  'A field that shows "To be confirmed" is still open. Choose Edit to change any field. Your text is marked User edit: it is never a quotation from the request.';
const CHECKLIST_HINT =
  "Only work the request confirms appears here. Ticked boxes record your own progress; they are not proof of delivery or client approval.";
const QUESTIONS_HINT =
  "The most important questions come first. Edit any wording, then copy and paste into your own chat or email. Nothing is sent for you.";
const FULL_HINT =
  "One text with the original request, every finding and its evidence, the current brief, checklist, questions and a list of your changes.";

const EMPTY_CHECKLIST =
  "No confirmed builder work yet. Confirm a deliverable in the review to add it here.";
const EMPTY_QUESTIONS = "Nothing is open right now, so there is nothing to ask.";

type Actions = Pick<OutputActions, "onCopy" | "onPlainText" | "onShowOriginal">;

function SectionHeader({
  id,
  title,
  hint,
  section,
  actions,
}: {
  readonly id: string;
  readonly title: string;
  readonly hint: string;
  readonly section: CopySection;
  readonly actions: Actions;
}): ReactNode {
  return (
    <>
      <div className="section-head">
        <h3 id={id}>{title}</h3>
        <div className="section-actions">
          <button
            type="button"
            className="button"
            onClick={(event) => actions.onCopy(section, event.currentTarget)}
          >
            Copy {SECTION_LABELS[section]}
          </button>
          <button
            type="button"
            className="button button-quiet"
            onClick={(event) => actions.onPlainText(section, event.currentTarget)}
          >
            Plain text
          </button>
          <button
            type="button"
            className="button button-quiet narrow-only"
            onClick={(event) => actions.onShowOriginal(event.currentTarget)}
          >
            Show original
          </button>
        </div>
      </div>
      <p className="section-hint">{hint}</p>
    </>
  );
}

function BriefFieldView({
  field,
  dispatch,
}: {
  readonly field: BriefField;
  readonly dispatch: (action: Action) => void;
}): ReactNode {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const editButtonRef = useRefocusOnClose<HTMLButtonElement>(editing);
  const inputId = `brief-input-${field.id}`;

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
    <div className="brief-row">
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
            <span className="field-text">{field.text}</span>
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
                Edit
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
    <li className="check-row">
      <input
        type="checkbox"
        id={checkId}
        checked={row.checked}
        // While the row is being edited its label is replaced, so the box names itself.
        aria-label={editing ? `Tick ${row.text}` : undefined}
        onChange={() => dispatch({ type: "row/toggle", id: row.id })}
      />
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
              Edit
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
              Edit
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

export function Outputs({
  state,
  review,
  dispatch,
  onCopy,
  onPlainText,
  onShowOriginal,
}: WorkspaceProps & OutputActions): ReactNode {
  const visible = shownQuestions(review.questions, state.showAllQuestions);
  const hidden = review.questions.length - visible.length;
  // Expanding removes the button that was pressed, so focus moves to the first
  // question that was hidden.
  const revealedRef = useRef<HTMLButtonElement | null>(null);
  const showAll = state.showAllQuestions;
  useEffect(() => {
    if (showAll) revealedRef.current?.focus();
  }, [showAll]);
  const actions: Actions = { onCopy, onPlainText, onShowOriginal };

  const expand = (): void => {
    dispatch({ type: "questions/showAll" });
    dispatch({
      type: "notice/set",
      text: `Showing all ${review.questions.length} questions.`,
    });
  };

  return (
    <div className="outputs">
      <section className="output" aria-labelledby="brief-heading">
        <SectionHeader
          id="brief-heading"
          title="Draft brief"
          hint={BRIEF_HINT}
          section="brief"
          actions={actions}
        />
        <dl className="brief">
          {review.brief.map((field) => (
            <BriefFieldView key={field.id} field={field} dispatch={dispatch} />
          ))}
        </dl>
      </section>

      <section className="output" aria-labelledby="checklist-heading">
        <SectionHeader
          id="checklist-heading"
          title="Confirmed-deliverables checklist"
          hint={CHECKLIST_HINT}
          section="checklist"
          actions={actions}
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

      <section className="output" aria-labelledby="questions-heading">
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
                <span className="form-help">
                  {" "}
                  {hidden} more {hidden === 1 ? "question is" : "questions are"} not shown yet.
                </span>
              </p>
            )}
          </>
        )}
      </section>

      <section className="output" aria-labelledby="full-heading">
        <SectionHeader
          id="full-heading"
          title="Full review"
          hint={FULL_HINT}
          section="full"
          actions={actions}
        />
      </section>
    </div>
  );
}
