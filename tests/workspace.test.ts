/**
 * Workspace behaviour that is pure logic: label and wording changes, the
 * five-question limit, the sentences shown after actions, and whether the
 * stylesheet's colour pairs meet WCAG AA contrast.
 * Expected results are written by hand from the plan.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../src/engine/analyze";
import type { Edits } from "../src/engine/edits";
import { shownQuestions } from "../src/engine/questions";
import type { MachineFinding } from "../src/engine/types";
import {
  BLANK_EDIT_ERROR,
  BLANK_REPLY_ERROR,
  COPY_FAILED_NOTICE,
  EXAMPLE_REQUEST,
  HOW_IT_WORKS_DETAILS,
  HOW_IT_WORKS_LIMITS,
  HOW_IT_WORKS_PRIVACY,
  HOW_IT_WORKS_STEPS,
  PRIVACY_NOTICE,
  RESET_CONFIRM_NOTE,
  RESET_CONFIRM_TEXT,
  RESET_CONFIRM_TITLE,
  REPLY_SOURCE_PLACEHOLDER,
  REPLY_TEXT_PLACEHOLDER,
  checklistProgress,
  copiedNotice,
  plainTextTitle,
  questionsCopyNote,
  reviewCompleteNotice,
  showMoreLabel,
} from "../src/messages";
import { contextAround, selectionAction } from "../src/selection";
import {
  INITIAL_STATE,
  RESET_NOTICE,
  findSupportingWords,
  reducer,
  statusChange,
  summaryChange,
  type Action,
} from "../src/state/editor";
import { BAKERY, CLINIC } from "./fixtures";
import { reviewOf } from "./helpers";

function apply(edits: Edits, action: Action): Edits {
  const state = reducer({ ...INITIAL_STATE, edits }, action);
  return state.edits;
}

const bakery = reviewOf(BAKERY);
const byKind = (kind: MachineFinding["kind"]): MachineFinding => {
  const finding = bakery.items.find((item) => item.kind === kind);
  if (finding === undefined) throw new Error(`no ${kind}`);
  return finding;
};

describe("changing a label", () => {
  const pages = byKind("pages");
  const missing = bakery.items.find((item) => item.id === "missing_acceptance");
  if (missing === undefined) throw new Error("no missing item");

  it("marks a corrected label as the user's and keeps the machine finding", () => {
    const action = statusChange({ ...INITIAL_STATE }.edits, pages, "Unclear");
    expect(action).toEqual({
      type: "correction/set",
      id: pages.id,
      correction: { provenance: "user_edit", correctedStatus: "Unclear" },
    });
  });

  it("choosing the machine's own label again removes the correction", () => {
    const withCorrection = apply(INITIAL_STATE.edits, statusChange(INITIAL_STATE.edits, pages, "Unclear"));
    expect(statusChange(withCorrection, pages, pages.status)).toEqual({
      type: "correction/undo",
      id: pages.id,
    });
  });

  it("keeps a wording change when the label goes back to the machine's", () => {
    const reworded = apply(INITIAL_STATE.edits, summaryChange(INITIAL_STATE.edits, pages.id, "My pages"));
    const action = statusChange(reworded, pages, "Unclear");
    expect(action).toEqual({
      type: "correction/set",
      id: pages.id,
      correction: { provenance: "user_edit", editedSummary: "My pages", correctedStatus: "Unclear" },
    });
  });

  it("a Missing item needs real supporting words before it can be relabelled", () => {
    const found = findSupportingWords(BAKERY, "finish ASAP");
    if ("error" in found) throw new Error(found.error);
    const action = statusChange(INITIAL_STATE.edits, missing, "Confirmed", found.occurrence);
    expect(action).toMatchObject({
      type: "correction/set",
      correction: { correctedStatus: "Confirmed", supporting: { sourceQuote: "finish ASAP" } },
    });
  });

  it("labelling an item Missing drops words the user had identified", () => {
    const found = findSupportingWords(BAKERY, "finish ASAP");
    if ("error" in found) throw new Error(found.error);
    const supported = apply(
      INITIAL_STATE.edits,
      statusChange(INITIAL_STATE.edits, missing, "Confirmed", found.occurrence),
    );
    // Missing is the machine's label here, so nothing of the correction remains.
    expect(statusChange(supported, missing, "Missing")).toEqual({
      type: "correction/undo",
      id: missing.id,
    });
  });

  it("never edits the stored correction object itself", () => {
    const edits = apply(INITIAL_STATE.edits, statusChange(INITIAL_STATE.edits, pages, "Unclear"));
    const before = JSON.stringify(edits);
    statusChange(edits, pages, "Confirmed");
    expect(JSON.stringify(edits)).toBe(before);
  });

  it("blank wording removes a wording change instead of storing it", () => {
    const reworded = apply(INITIAL_STATE.edits, summaryChange(INITIAL_STATE.edits, pages.id, "My pages"));
    expect(summaryChange(reworded, pages.id, "   ")).toEqual({ type: "correction/undo", id: pages.id });
  });
});

describe("sentences shown after actions", () => {
  it("the privacy notice is the one from the specification", () => {
    expect(PRIVACY_NOTICE).toBe(
      "For short website requests in English. Remove passwords, phone numbers and private details first. Your text stays in this tab. Reset or reload clears your work.",
    );
  });

  it("a completed review states the real counts", () => {
    expect(reviewCompleteNotice(bakery.counts)).toBe(
      "Review complete. 4 confirmed, 2 unclear, 3 missing.",
    );
  });

  it("a copy states what was copied, and the scope when questions were cut", () => {
    expect(copiedNotice("brief")).toBe("Brief copied to your clipboard.");
    expect(copiedNotice("checklist")).toBe("Checklist copied to your clipboard.");
    expect(copiedNotice("full")).toBe("Full review copied to your clipboard.");
    expect(copiedNotice("questions", { shown: 5, total: 5 })).toBe(
      "5 questions copied to your clipboard.",
    );
    expect(copiedNotice("questions", { shown: 1, total: 1 })).toBe(
      "1 question copied to your clipboard.",
    );
    expect(copiedNotice("questions", { shown: 5, total: 7 })).toBe(
      'Copied 5 of 7 questions to your clipboard. Choose "Show 2 more questions" to copy the rest.',
    );
    expect(showMoreLabel(2)).toBe("Show 2 more questions");
    expect(showMoreLabel(1)).toBe("Show 1 more question");
  });

  it("a refused copy is reported honestly, and the fallback is named", () => {
    expect(COPY_FAILED_NOTICE).toMatch(/was not allowed by the browser/);
    expect(COPY_FAILED_NOTICE).toMatch(/select and copy yourself/);
    expect(COPY_FAILED_NOTICE).not.toMatch(/copied to your clipboard/);
  });

  it("the plain-text panel is titled by what it holds and why it opened", () => {
    expect(plainTextTitle("brief", true)).toBe("Copy this brief yourself");
    expect(plainTextTitle("checklist", true)).toBe("Copy this checklist yourself");
    expect(plainTextTitle("questions", true)).toBe("Copy these questions yourself");
    expect(plainTextTitle("full", true)).toBe("Copy this full review yourself");
    expect(plainTextTitle("full", false)).toBe("Full review as plain text");
    expect(plainTextTitle("questions", false)).toBe("Questions as plain text");
  });

  it("reset never claims the clipboard was cleared", () => {
    expect(RESET_NOTICE).toMatch(/stays on your clipboard/);
  });

  it("blank input messages name what is missing", () => {
    expect(BLANK_EDIT_ERROR).toMatch(/write something/i);
    expect(BLANK_REPLY_ERROR).toMatch(/where the reply came from/);
    expect(BLANK_REPLY_ERROR).toMatch(/what it said/);
  });

  it("the guide shows the four steps from the specification, each with one detail line", () => {
    expect(HOW_IT_WORKS_STEPS).toEqual([
      "Paste a client request.",
      "Review confirmed, unclear and missing information.",
      "Edit your draft and record client clarifications.",
      "Copy the brief, checklist or questions.",
    ]);
    expect(HOW_IT_WORKS_DETAILS).toHaveLength(HOW_IT_WORKS_STEPS.length);
    expect(HOW_IT_WORKS_PRIVACY).toMatch(/not sent anywhere/i);
    expect(HOW_IT_WORKS_PRIVACY).toMatch(/nothing is saved/i);
    expect(HOW_IT_WORKS_LIMITS).toMatch(/can miss unfamiliar wording/i);
    expect(HOW_IT_WORKS_LIMITS).toMatch(/never decides scope for you/i);
  });

  it("the reset confirmation names what is cleared and leaves the clipboard alone", () => {
    expect(RESET_CONFIRM_TITLE).toBe("Reset workspace?");
    expect(RESET_CONFIRM_TEXT).toBe("This will clear your request, edits and recorded replies.");
    expect(RESET_CONFIRM_NOTE).toMatch(/stays on your clipboard/);
    expect(RESET_CONFIRM_TEXT).not.toMatch(/clipboard/i);
  });

  it("the example request is the bakery message, reviewed by the normal engine", () => {
    expect(EXAMPLE_REQUEST).toBe(BAKERY);
    expect(bakery.counts).toEqual({ Confirmed: 4, Unclear: 2, Missing: 3 });
    expect(bakery.checklist).toHaveLength(4);
    expect(bakery.questions).toHaveLength(5);
  });

  it("the checklist count and the copy note state the real numbers", () => {
    expect(checklistProgress(2, 4)).toBe("2 of 4 items ticked");
    expect(checklistProgress(0, 1)).toBe("0 of 1 item ticked");
    expect(questionsCopyNote(5, 7)).toBe(
      "2 more questions are not shown yet. Copy questions copies the 5 shown.",
    );
    expect(questionsCopyNote(5, 6)).toMatch(/^1 more question is not shown yet\./);
  });

  it("the reply form offers the examples from the specification", () => {
    expect(REPLY_SOURCE_PLACEHOLDER).toBe("For example: Client email");
    expect(REPLY_TEXT_PLACEHOLDER).toBe("For example: Please launch the website on 20 May.");
  });
});

describe("the first five questions", () => {
  it("the bakery example shows its five questions, so nothing is hidden", () => {
    expect(shownQuestions(bakery.questions, false)).toEqual(bakery.questions);
    expect(bakery.questions).toHaveLength(5);
  });

  it("a request with more than five shows the first five until expanded", () => {
    const raw = "Build a modern website. Maybe add payments later. A booking form or a phone link. Finish by 04/05/2027. I also need hosting. What is your price?";
    const review = reviewOf(raw);
    expect(review.questions.length).toBeGreaterThan(5);
    const shown = shownQuestions(review.questions, false);
    expect(shown).toHaveLength(5);
    expect(shown.map((question) => question.id)).toEqual(
      review.questions.slice(0, 5).map((question) => question.id),
    );
    expect(shownQuestions(review.questions, true)).toEqual(review.questions);
    expect(showMoreLabel(review.questions.length - 5)).toBe(
      `Show ${review.questions.length - 5} more questions`,
    );
  });

  it("a settled request shows fewer without inventing questions", () => {
    const raw = "Build a website for my studio. Include Home and Contact pages. I will provide all text and photos. Please finish by 20 May 2027. The site is done when I approve the home page.";
    const review = reviewOf(raw);
    expect(review.questions.length).toBeLessThan(5);
    expect(shownQuestions(review.questions, false)).toEqual(review.questions);
  });
});

describe("selecting an item", () => {
  const timing = byKind("timing");

  it("carries the message that says what is highlighted", () => {
    const action = selectionAction(bakery.items, { kind: "finding", id: timing.id });
    expect(action).toEqual({
      type: "selection/set",
      selection: { kind: "finding", id: timing.id },
      notice: 'Showing "ASAP" in the original.',
    });
  });

  it("a Missing item reports at once that nothing was found", () => {
    const action = selectionAction(bakery.items, { kind: "none", id: "missing_acceptance" });
    expect(action).toMatchObject({ type: "selection/set", notice: /no source phrase was found/i });
  });

  it("deselecting keeps the previous message", () => {
    expect(selectionAction(bakery.items, null)).toEqual({
      type: "selection/set",
      selection: null,
    });
  });
});

describe("the inline source preview", () => {
  const analysis = analyzeRequest(CLINIC);
  const start = CLINIC.indexOf("20 May 2027");

  it("shows the sentence the words are in", () => {
    // A unit ends before its closing full stop, so the preview does too.
    const [from, to] = contextAround(CLINIC, analysis.units, [start, start + 10]);
    expect(CLINIC.slice(from, to)).toBe("Please finish by 20 May 2027");
  });

  it("falls back to a fixed window when no sentence holds the words", () => {
    const raw = "x".repeat(100) + "ASAP" + "y".repeat(100);
    const [from, to] = contextAround(raw, [], [100, 104]);
    expect(from).toBe(40);
    expect(to).toBe(164);
    expect(raw.slice(from, to)).toContain("ASAP");
  });
});

describe("colour contrast meets WCAG AA", () => {
  const css = readFileSync(
    fileURLToPath(new URL("../src/styles.css", import.meta.url)),
    "utf8",
  );
  const variable = (name: string): string => {
    const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    if (match?.[1] === undefined) throw new Error(`no --${name} in styles.css`);
    return match[1];
  };

  const luminance = (hex: string): number => {
    const channel = (index: number): number => {
      const value = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  };

  const contrast = (a: string, b: string): number => {
    const [first, second] = [luminance(a), luminance(b)];
    const high = Math.max(first, second);
    const low = Math.min(first, second);
    return (high + 0.05) / (low + 0.05);
  };

  it("body text, help text and placeholder text", () => {
    const ink = variable("ink");
    const muted = variable("muted");
    for (const background of ["bg", "panel"]) {
      expect(contrast(ink, variable(background)), background).toBeGreaterThanOrEqual(7);
      expect(contrast(muted, variable(background)), background).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(variable("placeholder"), variable("panel"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("placeholder"), variable("field"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, variable("field"))).toBeGreaterThanOrEqual(7);
    expect(contrast(variable("accent"), variable("panel"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("error"), variable("panel"))).toBeGreaterThanOrEqual(4.5);
  });

  it("status badges pair a symbol and a word with readable colour", () => {
    expect(contrast(variable("confirmed-ink"), variable("confirmed-bg"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("unclear-ink"), variable("unclear-bg"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("missing-ink"), variable("missing-bg"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("missing-ink"), variable("panel"))).toBeGreaterThanOrEqual(4.5);
  });

  it("buttons and the highlighted source", () => {
    expect(contrast(variable("button-ink"), variable("button-bg"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("button-ink"), variable("accent-hover"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("button-bg"), variable("panel"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("accent"), variable("tint"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("ink"), variable("highlight"))).toBeGreaterThanOrEqual(7);
    // Control borders only need 3:1 against their background.
    expect(contrast(variable("input-border"), variable("panel"))).toBeGreaterThanOrEqual(3);
    expect(contrast(variable("input-border"), variable("field"))).toBeGreaterThanOrEqual(3);
    expect(contrast(variable("check-line"), variable("panel"))).toBeGreaterThanOrEqual(3);
  });

  it("the dark theme's secondary text stays readable on every surface it is used on", () => {
    const surfaces = ["bg", "panel", "elevated", "field", "control", "tabs-bg", "header-bg"];
    for (const background of surfaces) {
      expect(contrast(variable("ink"), variable(background)), background).toBeGreaterThanOrEqual(7);
      expect(contrast(variable("text-2"), variable(background)), background).toBeGreaterThanOrEqual(4.5);
      expect(contrast(variable("muted"), variable(background)), background).toBeGreaterThanOrEqual(4.5);
    }
    for (const background of ["tint", "accent-soft", "tab-active", "toast-bg"]) {
      expect(contrast(variable("ink"), variable(background)), background).toBeGreaterThanOrEqual(7);
      expect(contrast(variable("muted"), variable(background)), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("selected tabs, accent buttons, toasts and the reset button pair their own colours", () => {
    expect(contrast(variable("tab-ink"), variable("tab-active"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("accent-ink"), variable("accent-soft"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("accent-ink"), variable("accent-soft-hover"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("toast-ink"), variable("toast-bg"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("danger-ink"), variable("missing-ink"))).toBeGreaterThanOrEqual(4.5);
  });

  it("open values and help text keep their contrast inside inputs and panels", () => {
    expect(contrast(variable("unclear-ink"), variable("panel"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("unclear-ink"), variable("field"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("confirmed-ink"), variable("panel"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("error"), variable("field"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("faint"), variable("field"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(variable("accent"), variable("field"))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("motion stays optional", () => {
  const css = readFileSync(
    fileURLToPath(new URL("../src/styles.css", import.meta.url)),
    "utf8",
  ).replace(/\/\*[\s\S]*?\*\//g, "");

  // The whole @media block for one condition, found by matching its braces.
  const block = (condition: string): string => {
    const start = css.indexOf(`@media (${condition}) {`);
    if (start === -1) throw new Error(`no @media (${condition}) block in styles.css`);
    let depth = 0;
    for (let index = css.indexOf("{", start); index < css.length; index += 1) {
      if (css[index] === "{") depth += 1;
      if (css[index] === "}" && (depth -= 1) === 0) return css.slice(start, index + 1);
    }
    throw new Error(`@media (${condition}) block is not closed`);
  };

  it("a reduced-motion preference switches off every transition and animation", () => {
    expect(block("prefers-reduced-motion: reduce")).toMatch(
      /\*, \*::before, \*::after \{\s*transition: none !important;\s*animation: none !important;/,
    );
  });

  it("keyframe animations are declared only for people who have not asked for less motion", () => {
    const elsewhere = css.replace(block("prefers-reduced-motion: no-preference"), "");
    expect(elsewhere).not.toContain("@keyframes");
    // `animation: none` is the one use allowed outside that block.
    expect(elsewhere.match(/animation:(?! none)[^;]+;/g) ?? []).toEqual([]);
  });

  it("transitions are short and use the two shared durations", () => {
    const duration = (name: string): number => {
      const match = css.match(new RegExp(`--${name}: (\\d+)ms`));
      if (match?.[1] === undefined) throw new Error(`no --${name} in styles.css`);
      return Number.parseInt(match[1], 10);
    };
    expect(duration("fast")).toBeLessThanOrEqual(250);
    expect(duration("normal")).toBeLessThanOrEqual(250);
    for (const declaration of css.match(/transition:[^;]+;/g) ?? []) {
      expect(declaration.replace(/var\(--(?:fast|normal)\)/g, ""), declaration).not.toMatch(/\d/);
    }
  });
});
