/**
 * Wording for results and errors. Pure constants and functions, so what the
 * interface says is tested like any other logic and the same sentence is used
 * by the visible status line and the live region.
 */
import type { CopySection } from "./engine/format";
import type { Status } from "./engine/types";

/** Shown next to the input before anything is analysed. */
export const PRIVACY_NOTICE =
  "For short website requests in English. Remove passwords, phone numbers and private details first. Your text stays in this tab. Reset or reload clears your work.";

/** Shown with a quiet indicator in the workspace. */
export const LOCAL_NOTE = "Processed in this tab. Your text was not sent.";

/** The sample a first-time user can load with one action. It is only text: the normal engine reviews it. */
export const EXAMPLE_REQUEST =
  "Build a modern website for my bakery. Include Home, Menu and Contact pages and a contact form. I will provide the logo. Please finish ASAP.";

/** The "How it works" dialog. */
export const HOW_IT_WORKS_STEPS: readonly string[] = [
  "Paste a client request.",
  "Review confirmed, unclear and missing information.",
  "Edit your draft and record client clarifications.",
  "Copy the brief, checklist or questions.",
];
export const HOW_IT_WORKS_PRIVACY =
  "Everything happens in this tab. Your text is not sent anywhere and nothing is saved: Reset or reload clears your work. Remove passwords, phone numbers and private details first.";
export const HOW_IT_WORKS_LIMITS =
  "BriefReady reads short English website requests with a small set of rules. It can miss unfamiliar wording, so check the original message and correct anything it gets wrong. It never decides scope for you: a confirmed item only means the request says it.";
/** One line under each step, in the same order. */
export const HOW_IT_WORKS_DETAILS: readonly string[] = [
  "Use a short message in English. Remove passwords, phone numbers and private details first.",
  "Open a finding to see the exact words it came from.",
  "Your changes are labelled and stay separate from the original request.",
  "Take them to your own chat or email. Copy your work before you reset or reload.",
];

/** The confirmation before a reset. */
export const RESET_CONFIRM_TITLE = "Reset workspace?";
export const RESET_CONFIRM_TEXT = "This will clear your request, edits and recorded replies.";
export const RESET_CONFIRM_NOTE = "Anything you already copied stays on your clipboard.";

/** Hints inside the form that records a client reply. */
export const REPLY_SOURCE_PLACEHOLDER = "For example: Client email";
export const REPLY_TEXT_PLACEHOLDER = "For example: Please launch the website on 20 May.";

/** The completion count above the checklist. */
export function checklistProgress(done: number, total: number): string {
  return `${done} of ${total} ${total === 1 ? "item" : "items"} ticked`;
}

/** Said under the questions when copying would take only the ones shown. */
export function questionsCopyNote(shown: number, total: number): string {
  const hidden = total - shown;
  return `${hidden} more ${hidden === 1 ? "question is" : "questions are"} not shown yet. Copy questions copies the ${shown} shown.`;
}

export const COPY_FAILED_NOTICE =
  "Copying was not allowed by the browser. The text is shown in a panel for you to select and copy yourself.";

export const REPLY_SAVED_NOTICE =
  "Reply recorded. It appears in the brief as a User-recorded clarification. The question stays open.";

export const REPLY_REMOVED_NOTICE = "Reply removed.";

export const BLANK_EDIT_ERROR = "Write something, or cancel.";

export const BLANK_REPLY_ERROR = "Write both where the reply came from and what it said.";

/** Short names used in button labels. */
export const SECTION_LABELS: Record<CopySection, string> = {
  brief: "brief",
  checklist: "checklist",
  questions: "questions",
  full: "full review",
};

/** Titles of the selectable plain-text panel, by section and why it opened. */
const PLAIN_TEXT_TITLES: Record<CopySection, { readonly failed: string; readonly requested: string }> = {
  brief: { failed: "Copy this brief yourself", requested: "Brief as plain text" },
  checklist: { failed: "Copy this checklist yourself", requested: "Checklist as plain text" },
  questions: { failed: "Copy these questions yourself", requested: "Questions as plain text" },
  full: { failed: "Copy this full review yourself", requested: "Full review as plain text" },
};

export function plainTextTitle(section: CopySection, copyFailed: boolean): string {
  return PLAIN_TEXT_TITLES[section][copyFailed ? "failed" : "requested"];
}

export function reviewCompleteNotice(counts: Record<Status, number>): string {
  return `Review complete. ${counts.Confirmed} confirmed, ${counts.Unclear} unclear, ${counts.Missing} missing.`;
}

/**
 * What to say after a copy. For questions, the scope of the copy is stated
 * whenever the list was cut to the first five.
 */
export function copiedNotice(
  section: CopySection,
  scope: { readonly shown: number; readonly total: number } = { shown: 0, total: 0 },
): string {
  switch (section) {
    case "brief":
      return "Brief copied to your clipboard.";
    case "checklist":
      return "Checklist copied to your clipboard.";
    case "full":
      return "Full review copied to your clipboard.";
    case "questions": {
      if (scope.total > scope.shown) {
        return `Copied ${scope.shown} of ${scope.total} questions to your clipboard. Choose "Show ${scope.total - scope.shown} more questions" to copy the rest.`;
      }
      return `${scope.total} ${scope.total === 1 ? "question" : "questions"} copied to your clipboard.`;
    }
  }
}

/** The label of the button that reveals the questions beyond the first five. */
export function showMoreLabel(hidden: number): string {
  return `Show ${hidden} more question${hidden === 1 ? "" : "s"}`;
}
