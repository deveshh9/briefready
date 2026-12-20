/**
 * Assembly: stage H of the plan, run again after every user change.
 *
 * One review state feeds every view. The brief, the checklist and the
 * questions are all derived from the same current items, so a correction,
 * an edit or a recorded reply is reflected everywhere at once and nothing
 * can drift apart. Nothing here mutates a finding.
 */
import type {
  Analysis,
  BriefField,
  ChecklistRow,
  ClarificationNote,
  FindingDetails,
  MachineFinding,
  ReviewItem,
  ReviewState,
  Status,
  UserCorrection,
} from "./types";
import type { Edits } from "./edits";
import { joinAnd } from "./extract";
import { buildQuestions } from "./questions";

/** The marker used wherever a value is unresolved. */
export const TO_BE_CONFIRMED = "To be confirmed";
export const USER_EDIT = "User edit";
export const USER_CLARIFICATION = "User-recorded clarification";

const quoted = (text: string): string => `"${text}"`;
const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const STATUS_ORDER: readonly Status[] = ["Confirmed", "Unclear", "Missing"];

/** The status the review shows now: the user's correction, else the machine's. */
export function currentStatus(
  finding: MachineFinding,
  correction?: UserCorrection,
): Status {
  return correction?.correctedStatus ?? finding.status;
}

/** The summary the review shows now. */
export function currentSummary(item: ReviewItem): string {
  return item.userCorrection?.editedSummary?.trim() || item.summary;
}

export const isConfirmed = (item: ReviewItem): boolean => item.currentStatus === "Confirmed";
export const isOpen = (item: ReviewItem): boolean => !isConfirmed(item);

function ofKind<K extends FindingDetails["kind"]>(
  items: readonly ReviewItem[],
  kind: K,
): Array<ReviewItem & Extract<FindingDetails, { kind: K }>> {
  return items.filter(
    (item): item is ReviewItem & Extract<FindingDetails, { kind: K }> => item.kind === kind,
  );
}

/** Machine findings plus the user's overlays, with the current status computed. */
export function reviewItems(analysis: Analysis, edits: Edits): ReviewItem[] {
  return analysis.findings.map((finding) => ({
    ...finding,
    userCorrection: edits.corrections[finding.id],
    clarificationNote: edits.notes[finding.id],
    currentStatus: currentStatus(finding, edits.corrections[finding.id]),
  }));
}

/** The id of the brief field a recorded reply belongs to. */
function noteTarget(item: ReviewItem): string | null {
  switch (item.kind) {
    case "objective":
      return "project";
    case "pages":
      return "pages";
    case "feature":
      return item.id;
    case "form_details":
      return `feature@${item.formStart}`;
    case "client_assets":
      return item.assets.length > 0 ? item.id : "content";
    case "content":
      return "content";
    case "visual":
      return "visual";
    case "timing":
      return "deadline";
    case "acceptance":
      return "acceptance";
    case "hosting":
      return "hosting";
    case "budget":
      return "budget";
    default:
      return null;
  }
}

function buildBrief(items: readonly ReviewItem[], edits: Edits): BriefField[] {
  const fields: BriefField[] = [];

  /** Adds a field. A user edit replaces the text; recorded replies are appended as labelled additions. */
  const add = (id: string, label: string, text: string, sourceIds: readonly string[]): void => {
    const editedText = edits.fields[id];
    const notes = items
      .filter((item) => item.clarificationNote !== undefined && noteTarget(item) === id)
      .map((item) => item.clarificationNote as ClarificationNote);
    const additions = notes
      .map((note) => ` ${USER_CLARIFICATION} (${note.source}): ${quoted(note.text)}.`)
      .join("");
    // A recorded reply is a separate sentence, so the field text ends first.
    const base = editedText ?? text;
    const separator = additions.length > 0 && !/[.!?]$/.test(base) ? "." : "";
    const shown = base + separator + additions;
    fields.push({
      id,
      label,
      text: shown,
      draft: base,
      open: /\bTo be confirmed\b/.test(base) || base.trim() === "",
      edited: editedText !== undefined,
      sourceIds,
    });
  };

  /** How an open value is shown: the marker plus the request's own wording. */
  const openWording = (quote: string): string =>
    `${TO_BE_CONFIRMED} (request states ${quoted(quote)})`;

  // Project
  const objective = ofKind(items, "objective").find((item) => item.decisionKey === "objective");
  if (objective !== undefined) {
    let text = TO_BE_CONFIRMED;
    if (isConfirmed(objective)) {
      const supporting = objective.userCorrection?.supporting;
      if (objective.status === "Missing") {
        // A Missing item has no source. The value can only be words the user identified.
        text =
          supporting !== undefined
            ? `${capitalise(supporting.sourceQuote)} (${USER_EDIT})`
            : TO_BE_CONFIRMED;
      } else if (objective.status === "Unclear") {
        text = `${capitalise(objective.noun)} (${USER_EDIT}: you marked this as confirmed)`;
      } else if (objective.subject !== null) {
        text =
          objective.noun === "website"
            ? `${capitalise(objective.subject)} website`
            : `${capitalise(objective.subject)} ${objective.noun}`;
      } else {
        text = `Website. What it is for: ${TO_BE_CONFIRMED}`;
      }
    } else if (objective.status !== "Missing") {
      text = openWording(objective.sourceQuote);
    }
    add("project", "Project", text, [objective.id]);
  }

  // Pages
  const pages = ofKind(items, "pages");
  if (pages.length > 0) {
    const names = [
      ...new Set(pages.filter(isConfirmed).flatMap((item) => item.pages.map((page) => page.name))),
    ];
    const openPages = pages.find((item) => isOpen(item) && item.status !== "Missing");
    add(
      "pages",
      "Pages",
      names.length > 0
        ? names.join(", ")
        : openPages !== undefined && openPages.status !== "Missing"
          ? openWording(openPages.sourceQuote)
          : TO_BE_CONFIRMED,
      pages.map((item) => item.id),
    );
  }

  // Features: confirmed work first, then open possibilities, then a gap.
  const features = ofKind(items, "feature");
  for (const feature of features.filter(isConfirmed)) {
    add(
      feature.id,
      "Feature",
      `${capitalise(feature.name)}.` +
        (feature.needsDetails === "form"
          ? ` Fields and submission destination — ${TO_BE_CONFIRMED}`
          : ""),
      [feature.id],
    );
  }
  for (const feature of features.filter(isOpen)) {
    add(
      feature.id,
      "Open feature",
      feature.status === "Missing" ? TO_BE_CONFIRMED : `${capitalise(feature.name)} — ${openWording(feature.sourceQuote)}`,
      [feature.id],
    );
  }
  const missingFeatures = ofKind(items, "features").find(isOpen);
  if (missingFeatures !== undefined) {
    add("features", "Required features", TO_BE_CONFIRMED, [missingFeatures.id]);
  }

  // Client-supplied assets
  for (const assets of ofKind(items, "client_assets")) {
    if (assets.assets.length === 0) continue;
    add(
      assets.id,
      "Client-supplied asset",
      isConfirmed(assets)
        ? joinAnd(assets.assets)
        : assets.status === "Missing"
          ? TO_BE_CONFIRMED
          : openWording(assets.sourceQuote),
      [assets.id],
    );
  }

  // Remaining content ownership
  const content = ofKind(items, "content")[0];
  if (content !== undefined) {
    const supporting = content.userCorrection?.supporting;
    if (isOpen(content)) {
      add("content", "Remaining content ownership", `${TO_BE_CONFIRMED} (${content.needed.join(", ")})`, [content.id]);
    } else {
      add(
        "content",
        "Remaining content ownership",
        supporting !== undefined ? `${quoted(supporting.sourceQuote)} (${USER_EDIT})` : TO_BE_CONFIRMED,
        [content.id],
      );
    }
  }

  // Visual direction
  const visual = ofKind(items, "visual")[0];
  if (visual !== undefined) {
    const runs = joinAnd([
      ...new Set(visual.occurrences.map((occurrence) => quoted(occurrence.sourceQuote))),
    ]);
    add(
      "visual",
      "Visual direction",
      isOpen(visual) ? `${TO_BE_CONFIRMED} (request states ${runs})` : `${runs} (${USER_EDIT}: you marked this as confirmed)`,
      [visual.id],
    );
  }

  // Deadline
  const timing = ofKind(items, "timing")[0];
  if (timing !== undefined) {
    let text = TO_BE_CONFIRMED;
    if (isConfirmed(timing)) {
      text =
        timing.status === "Confirmed"
          ? `${timing.wordings[0] ?? ""} (the client's requested date; not a promise that it can be met)`
          : `${joinAnd(timing.wordings)} (${USER_EDIT}: you marked this as settled)`;
    } else if (timing.status !== "Missing") {
      text = `${TO_BE_CONFIRMED} (request states ${joinAnd(timing.wordings.map(quoted))})`;
    }
    add("deadline", "Deadline", text, [timing.id]);
  }

  // Constraints and exclusions
  const exclusions = ofKind(items, "exclusion").filter(isConfirmed);
  add(
    "exclusions",
    "Constraints and exclusions",
    exclusions.length > 0
      ? exclusions
          // An exclusion is always source-backed; a Missing one cannot exist.
          .map((item) => `Excluded: ${joinAnd(item.items)} (request says ${quoted(item.sourceQuote ?? "")})`)
          .join("; ")
      : "None identified in request.",
    exclusions.map((item) => item.id),
  );

  // Definition of done
  const acceptance = ofKind(items, "acceptance")[0];
  if (acceptance !== undefined) {
    const supporting = acceptance.userCorrection?.supporting;
    add(
      "acceptance",
      "Definition of done",
      isConfirmed(acceptance) && acceptance.status !== "Missing" && acceptance.condition !== null
        ? `Done when ${acceptance.condition} (a stated condition; approval has not been given yet)`
        : isConfirmed(acceptance) && acceptance.status === "Missing"
          ? supporting !== undefined
            ? `${quoted(supporting.sourceQuote)} (${USER_EDIT})`
            : TO_BE_CONFIRMED
          : TO_BE_CONFIRMED,
      [acceptance.id],
    );
  }

  // Decisions raised only when the request mentions them
  const hosting = ofKind(items, "hosting")[0];
  if (hosting !== undefined) {
    add(
      "hosting",
      "Hosting and deployment",
      !isConfirmed(hosting)
        ? hosting.status === "Missing" ? TO_BE_CONFIRMED : openWording(hosting.sourceQuote)
        : hosting.arrangement === "builder"
          ? `The builder deploys the website. Where it is hosted — ${TO_BE_CONFIRMED}`
          : "The client already has hosting or the domain.",
      [hosting.id],
    );
  }
  const budget = ofKind(items, "budget")[0];
  if (budget !== undefined) {
    add(
      "budget",
      "Budget",
      isConfirmed(budget) && budget.amount !== null
        ? `${budget.amount} (as stated)`
        : budget.status === "Missing" ? TO_BE_CONFIRMED : openWording(budget.sourceQuote),
      [budget.id],
    );
  }

  return fields;
}

/**
 * Checklist rows come only from confirmed builder work. Client inputs and
 * exclusions never appear. Rows are derived, so a downgraded requirement
 * leaves the list and returns without duplicates when it is restored.
 */
function buildChecklist(items: readonly ReviewItem[], edits: Edits): ChecklistRow[] {
  const rows: ChecklistRow[] = [];

  const push = (id: string, text: string, dependencies: readonly string[], sourceId: string): void => {
    const editedText = edits.rows[id];
    rows.push({
      id,
      text: editedText === undefined ? text : editedText,
      checked: edits.checks[id] ?? false,
      edited: editedText !== undefined,
      dependencies,
      userMarked: items.find((item) => item.id === sourceId)?.status !== "Confirmed",
      sourceId,
    });
  };

  for (const item of items.filter(isConfirmed)) {
    if (item.kind === "pages") {
      for (const page of item.pages) {
        push(
          `page:${page.offsets[0]}`,
          /page$/i.test(page.name) ? page.name : `${page.name} page`,
          [],
          item.id,
        );
      }
    } else if (item.kind === "feature") {
      push(
        item.id,
        capitalise(item.name),
        item.needsDetails === "form"
          ? ["Required fields and submission destination to be confirmed"]
          : [],
        item.id,
      );
    } else if (item.kind === "hosting" && item.arrangement === "builder") {
      push(item.id, "Deploy the website", ["Hosting arrangements to be confirmed"], item.id);
    }
  }

  return rows;
}

/** One object from which the review, brief, checklist, questions and copies are rendered. */
export function deriveReview(analysis: Analysis, edits: Edits): ReviewState {
  const items = reviewItems(analysis, edits);
  const counts: Record<Status, number> = { Confirmed: 0, Unclear: 0, Missing: 0 };
  for (const item of items) counts[item.currentStatus] += 1;
  return {
    items,
    brief: buildBrief(items, edits),
    checklist: buildChecklist(items, edits),
    questions: buildQuestions(items, edits.questions),
    counts,
  };
}
