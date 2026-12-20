/**
 * Questions: stage G of the plan.
 *
 * Each open finding offers one short question tied to its id. Questions are
 * deduplicated by the decision they address, merged when they cover the same
 * gap, and ranked so that the issues that block scope, behaviour, timing,
 * responsibility and acceptance come first. Wording the request itself
 * raises (Unclear) comes before gaps the rules inferred (Missing), and
 * urgency or a conflict moves a question up. The order is stable.
 *
 * Questions invite a decision; none of them implies the answer.
 */
import type {
  Question,
  QuestionCategory,
  ReviewItem,
} from "./types";
import { joinAnd } from "./extract";

type Draft = {
  readonly decisionKey: string;
  readonly text: string;
  readonly category: QuestionCategory;
  readonly rank: number;
  readonly findingIds: readonly string[];
  readonly position: number;
};

/**
 * Base order, lower asked first: what is being built, how big, the deadline,
 * optional extras, the look, what the site must do, who supplies content,
 * and what "finished" means. Hosting and budget come last because they are
 * raised only when the request mentions them.
 */
const RANK: Record<QuestionCategory, number> = {
  objective: 0,
  scope: 10,
  alternatives: 10,
  timing: 20,
  optional: 30,
  feature: 40,
  visual: 45,
  responsibility: 50,
  acceptance: 60,
  hosting: 90,
  budget: 95,
};

/**
 * Wording the request itself contains moves up: a phrase the client wrote
 * ("modern", "ASAP") is settled before a gap the rules inferred. The boost is
 * deliberately small, so a missing deadline or page scope still comes before
 * an unclear style word.
 */
const QUOTED_BOOST = 8;

/** How far urgency or a conflict moves a question up. */
const BOOST = 5;

const quoted = (text: string): string => `"${text}"`;
const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** "If time permits" → "if time permits"; "Unless you disagree" → handled by the caller. */
function readsNaturallyAfterOnly(condition: string): string | null {
  const lower = lowerFirst(condition.trim());
  return /^(?:if|when(?:ever)?|as long as|provided|providing|in case|once)\b/i.test(lower)
    ? lower
    : null;
}

function questionFor(item: ReviewItem): Draft | null {
  if (item.currentStatus === "Confirmed") return null;
  const missing = item.currentStatus === "Missing";
  const quote = item.status === "Missing" ? "" : item.sourceQuote;
  const draft = (
    category: QuestionCategory,
    text: string,
    rank = RANK[category],
  ): Draft => ({
    decisionKey: item.decisionKey,
    text,
    category,
    rank: (missing ? 0 : -QUOTED_BOOST) + rank,
    findingIds: [item.id],
    position: item.offsets?.[0] ?? Number.MAX_SAFE_INTEGER,
  });

  switch (item.kind) {
    case "exclusion":
    case "client_assets":
      return null;

    case "objective":
      if (item.decisionKey === "purpose") return draft("objective", "What is the website for?", 5);
      if (missing) return draft("objective", "What website do you need, and what is it for?");
      return draft("objective", `Do you need a ${item.noun} built? The request says ${quoted(quote)}.`, 5);

    case "pages": {
      if (missing) return draft("scope", "Which pages should the website have?");
      const names = joinAnd(item.pages.map((page) => page.name));
      const conflict =
        item.pages.length > 0 && item.statedCount !== null && item.statedCount !== item.pages.length;
      if (conflict) {
        const count = /^\d+$/.test(item.countWord ?? "") ? item.countWord : lowerFirst(item.countWord ?? "");
        return draft(
          "scope",
          `The request says ${count} ${item.statedCount === 1 ? "page" : "pages"} but lists ${names}. Which pages should the website have?`,
          RANK.scope - BOOST,
        );
      }
      if (item.pages.length === 0) {
        const count = /^\d+$/.test(item.countWord ?? "") ? item.countWord : lowerFirst(item.countWord ?? "");
        return draft("scope", `Which ${count} ${item.statedCount === 1 ? "page" : "pages"} should the website have?`);
      }
      return draft("scope", `Are the ${names} pages part of the work for sure? The request leaves it open.`);
    }

    case "feature": {
      const name = item.name;
      if (item.openReason === "alternative") {
        return draft(
          "alternatives",
          item.alternatives.length >= 2
            ? `Which do you want: ${item.alternatives.slice(0, -1).join(", ")} or ${item.alternatives[item.alternatives.length - 1] ?? ""}?`
            : `The request offers "${item.name}" as one option. Which option do you want?`,
          RANK.alternatives - BOOST,
        );
      }
      if (item.openReason === "conditional" && item.condition !== null) {
        const only = readsNaturallyAfterOnly(item.condition);
        return draft(
          "optional",
          only !== null
            ? `Do you want the ${name} included for sure, or only ${only}?`
            : `Do you want the ${name} included for sure? The request says ${quoted(item.condition)}.`,
        );
      }
      if (item.openReason === "optional") {
        return draft("optional", `Do you want the ${name} included in this project, or left out?`);
      }
      return draft("optional", `Is ${quoted(quote)} part of the work?`);
    }

    case "form_details":
      return draft("feature", `What information should the ${item.formName} collect, and where should submissions go?`);

    case "features":
      return draft("feature", "What should the website let visitors do, if anything?");

    case "timing": {
      // Urgency moves the date question up; it never becomes a date.
      const rank = RANK.timing - (item.urgent ? BOOST : 0);
      const text =
        !missing && item.issue === "conflicting"
          ? `The request gives more than one timing (${joinAnd(item.wordings.map(quoted))}). Which exact delivery date is required?`
          : "What exact delivery date is required?";
      return draft("timing", text, rank);
    }

    case "visual": {
      const runs = [...new Set(item.occurrences.map((occurrence) => quoted(occurrence.sourceQuote)))];
      return draft("visual", `What visual references or style would define ${joinAnd(runs)}?`);
    }

    case "content": {
      const long = item.needed.map((need) =>
        need === "text" ? "website text" : need === "photos" ? "photographs" : need,
      );
      return draft("responsibility", `Who will provide the ${joinAnd(long, true)}?`);
    }

    case "acceptance":
      return draft("acceptance", "What must be checked or approved before the website is considered complete?");

    case "hosting":
      return draft("hosting", "Who will arrange and pay for hosting and the domain?");

    case "budget":
      return draft("budget", "What budget range do you have in mind?");

    default:
      return null;
  }
}

/**
 * Builds the ranked question list from the current review items. Edited
 * question text is kept by id, so an edit survives when the order changes or
 * a question disappears and comes back.
 */
export function buildQuestions(
  items: readonly ReviewItem[],
  editedText: Readonly<Record<string, string>>,
): Question[] {
  const drafts = new Map<string, Draft>();
  const byText = new Map<string, Draft>();

  for (const item of items) {
    const draft = questionFor(item);
    if (draft === null || drafts.has(draft.decisionKey)) continue;
    // Two open items that ask exactly the same thing are one conversation.
    const same = byText.get(draft.text);
    if (same !== undefined) {
      drafts.set(same.decisionKey, {
        ...same,
        findingIds: [...same.findingIds, ...draft.findingIds],
      });
      continue;
    }
    drafts.set(draft.decisionKey, draft);
    byText.set(draft.text, draft);
  }

  // "What is it for?" and "what should it do?" are one conversation.
  const purpose = drafts.get("purpose");
  const features = drafts.get("features");
  if (purpose !== undefined && features !== undefined) {
    drafts.set("purpose", {
      ...purpose,
      text: "What is the website for, and what should it let visitors do?",
      findingIds: [...purpose.findingIds, ...features.findingIds],
    });
    drafts.delete("features");
  }

  return [...drafts.values()]
    .sort(
      (a, b) =>
        a.rank - b.rank || a.position - b.position || a.decisionKey.localeCompare(b.decisionKey),
    )
    .map((draft) => ({
      id: `q_${draft.decisionKey}`,
      decisionKey: draft.decisionKey,
      text: editedText[`q_${draft.decisionKey}`]?.trim() || draft.text,
      category: draft.category,
      rank: draft.rank,
      findingIds: draft.findingIds,
    }));
}

/** How many questions are shown before the user asks for the rest. */
export const INITIAL_QUESTION_LIMIT = 5;

/** The questions shown at first: the top five, or all of them when there are fewer. */
export function initialQuestions(questions: readonly Question[]): Question[] {
  return questions.slice(0, INITIAL_QUESTION_LIMIT);
}

/** The questions in the list right now: the first five, or all of them once expanded. */
export function shownQuestions(questions: readonly Question[], showAll: boolean): Question[] {
  return showAll ? [...questions] : initialQuestions(questions);
}
