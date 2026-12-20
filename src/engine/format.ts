/**
 * Plain text for the clipboard and the selectable fallback.
 *
 * There is exactly one formatting path: these functions produce both the text
 * that is copied and the text shown in the fallback panel, so the two cannot
 * disagree. Everything is plain text. Unresolved markers and the attribution
 * of user changes are carried wherever the facts are copied.
 */
import type { Analysis, ReviewItem, ReviewState } from "./types";
import type { Edits } from "./edits";
import {
  STATUS_ORDER,
  USER_CLARIFICATION,
  USER_EDIT,
  currentSummary,
} from "./assemble";

export type CopySection = "brief" | "checklist" | "questions" | "full";

export const SECTION_TITLES: Record<CopySection, string> = {
  brief: "BRIEFREADY — DRAFT BRIEF",
  checklist: "BRIEFREADY — CONFIRMED-DELIVERABLES CHECKLIST",
  questions: "BRIEFREADY — QUESTIONS FOR THE CLIENT",
  full: "BRIEFREADY — FULL REVIEW",
};

const quoted = (text: string): string => `"${text}"`;

export function formatBrief(review: ReviewState): string {
  const lines = review.brief.map(
    (field) => `${field.label}: ${field.text}${field.edited ? ` (${USER_EDIT})` : ""}`,
  );
  return [
    SECTION_TITLES.brief,
    "",
    ...lines,
    "",
    `"To be confirmed" marks a value the request does not settle. "${USER_EDIT}" and "${USER_CLARIFICATION}" mark text you added yourself, not wording from the request.`,
  ].join("\n");
}

export function formatChecklist(review: ReviewState): string {
  const rows = review.checklist.map((row) => {
    const marks = [
      row.dependencies.length > 0 ? ` — ${row.dependencies.join(" ")}` : "",
      row.edited ? ` (${USER_EDIT}: wording changed)` : "",
      row.userMarked && !row.edited ? ` (${USER_EDIT}: you marked its source as confirmed)` : "",
    ].join("");
    return `[${row.checked ? "x" : " "}] ${row.text}${marks}`;
  });
  return [
    SECTION_TITLES.checklist,
    "",
    ...(rows.length > 0 ? rows : ["No confirmed builder work yet. Confirm a deliverable in the review to add it here."]),
    "",
    "Only work the request confirms appears here. Ticked boxes record your own progress; they are not proof of delivery or client approval.",
  ].join("\n");
}

/**
 * A clean, numbered message the user can paste into their own chat or email.
 * It carries no editing metadata: it is for the client, not for the reviewer.
 */
export function formatQuestions(questions: readonly { readonly text: string }[]): string {
  if (questions.length === 0) {
    return [SECTION_TITLES.questions, "", "Nothing is open right now, so there is nothing to ask."].join("\n");
  }
  return [
    "Hello! Before I start on the website, could you confirm a few things?",
    "",
    ...questions.map((question, index) => `${index + 1}. ${question.text}`),
    "",
    "Thanks!",
  ].join("\n");
}

/** "- Summary — "quote"" for source-backed items; Missing items have no quotation. */
function reviewLine(item: ReviewItem): string {
  const summary = currentSummary(item);
  const changed =
    item.userCorrection === undefined
      ? ""
      : item.userCorrection.correctedStatus !== undefined &&
          item.userCorrection.correctedStatus !== item.status
        ? ` [${USER_EDIT}: was ${item.status}]`
        : "";
  if (item.status === "Missing") {
    return `- ${summary} — Not identified in request.${changed}`;
  }
  return `- ${summary} — ${quoted(item.sourceQuote)}${changed}`;
}

/** Everything the user changed, each with who changed it. */
export function attributedChanges(review: ReviewState, edits: Edits): string[] {
  const lines: string[] = [];
  for (const item of review.items) {
    const label = item.summary;
    const correction = item.userCorrection;
    if (correction?.correctedStatus !== undefined && correction.correctedStatus !== item.status) {
      lines.push(
        `- ${label}: ${USER_EDIT} — label changed from ${item.status} to ${correction.correctedStatus}${correction.supporting ? ` using the words ${quoted(correction.supporting.sourceQuote)}` : ""}`,
      );
    }
    if (correction?.editedSummary !== undefined && correction.editedSummary.trim() !== "") {
      lines.push(`- ${label}: ${USER_EDIT} — wording changed to "${correction.editedSummary.trim()}"`);
    }
    if (item.clarificationNote !== undefined) {
      lines.push(
        `- ${label}: ${USER_CLARIFICATION} (${item.clarificationNote.source}): ${quoted(item.clarificationNote.text)}. This note does not settle the question by itself.`,
      );
    }
  }
  for (const field of review.brief) {
    if (field.edited) lines.push(`- Brief field "${field.label}": ${USER_EDIT} — "${field.text}"`);
  }
  for (const row of review.checklist) {
    if (row.edited) lines.push(`- Checklist row: ${USER_EDIT} — "${row.text}"`);
  }
  for (const question of review.questions) {
    const edited = edits.questions[question.id];
    if (edited !== undefined && edited.trim() !== "") {
      lines.push(`- Question: ${USER_EDIT} — "${edited.trim()}"`);
    }
  }
  return lines;
}

/** The original, the findings with evidence, and every output and change. */
export function formatFull(review: ReviewState, analysis: Analysis, edits: Edits): string {
  const groups = STATUS_ORDER.map((status) => {
    const members = review.items.filter((item) => item.currentStatus === status);
    return [
      `${status} (${members.length})`,
      ...(members.length > 0
        ? members.map(reviewLine)
        : ["- None."]),
      "",
    ];
  }).flat();

  const changes = attributedChanges(review, edits);
  const questionLines = review.questions.map((question, index) => `${index + 1}. ${question.text}`);

  return [
    SECTION_TITLES.full,
    "",
    "ORIGINAL REQUEST",
    analysis.raw,
    "",
    "REVIEW",
    ...groups,
    "DRAFT BRIEF",
    ...review.brief.map(
      (field) => `${field.label}: ${field.text}${field.edited ? ` (${USER_EDIT})` : ""}`,
    ),
    "",
    "CONFIRMED-DELIVERABLES CHECKLIST",
    ...(review.checklist.length > 0
      ? review.checklist.map(
          (row) =>
            `[${row.checked ? "x" : " "}] ${row.text}${row.dependencies.length > 0 ? ` — ${row.dependencies.join(" ")}` : ""}${row.edited ? ` (${USER_EDIT})` : ""}${row.userMarked ? ` (${USER_EDIT}: you marked its source as confirmed)` : ""}`,
        )
      : ["No confirmed builder work."]),
    "",
    "QUESTIONS FOR THE CLIENT",
    ...(questionLines.length > 0 ? questionLines : ["Nothing to ask right now."]),
    "",
    "ATTRIBUTED CHANGES",
    ...(changes.length > 0 ? changes : ["None. The outputs are unchanged from the machine review."]),
    "",
    '"Confirmed" means the request says it. It does not mean agreed by both sides, checked for feasibility or approved.',
  ].join("\n");
}
