/**
 * Plain-text output: one formatting path for the clipboard and the fallback.
 */
import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../src/engine/analyze";
import { deriveReview } from "../src/engine/assemble";
import {
  formatBrief,
  formatChecklist,
  formatFull,
  formatQuestions,
  SECTION_TITLES,
} from "../src/engine/format";
import { EMPTY_EDITS } from "../src/engine/edits";
import { BAKERY } from "./fixtures";
import { briefLines, checklistText } from "./helpers";

const analysis = analyzeRequest(BAKERY);
const review = deriveReview(analysis, EMPTY_EDITS);

describe("brief copy", () => {
  const text = formatBrief(review);

  it("has a title, one line per field and an explanation of the markers", () => {
    const lines = text.split("\n");
    expect(lines[0]).toBe(SECTION_TITLES.brief);
    for (const line of briefLines(review)) expect(lines).toContain(line);
    expect(text).toContain('"To be confirmed" marks a value the request does not settle');
    expect(text).toContain('Definition of done: To be confirmed');
    expect(text).toContain('Deadline: To be confirmed (request states "ASAP")');
  });

  it("contains only plain text: no markup", () => {
    expect(text).not.toMatch(/[<>]/);
  });
});

describe("checklist copy", () => {
  const text = formatChecklist(review);

  it("uses plain checkbox markers and keeps the open dependency on its row", () => {
    expect(text.split("\n")).toEqual(
      expect.arrayContaining([
        "[ ] Home page",
        "[ ] Menu page",
        "[ ] Contact page",
        "[ ] Contact form — Required fields and submission destination to be confirmed",
      ]),
    );
    expect(text).toContain("not proof of delivery or client approval");
  });

  it("shows a ticked row as ticked", () => {
    const first = review.checklist[0];
    if (first === undefined) throw new Error("no rows");
    const ticked = deriveReview(analysis, { ...EMPTY_EDITS, checks: { [first.id]: true } });
    expect(formatChecklist(ticked).split("\n")).toContain(`[x] ${first.text}`);
  });

  it("has a useful empty state when nothing is confirmed", () => {
    const empty = deriveReview(analyzeRequest("No online payments."), EMPTY_EDITS);
    expect(formatChecklist(empty)).toContain("No confirmed builder work yet");
  });

  it("copies exactly the rows the view shows", () => {
    const lines = formatChecklist(review).split("\n");
    for (const row of checklistText(review)) {
      expect(lines.some((line) => line.startsWith("[ ] " + row) || line.startsWith("[x] " + row))).toBe(true);
    }
  });
});

describe("questions copy", () => {
  it("is a clean numbered message with no editing metadata", () => {
    const text = formatQuestions(review.questions);
    expect(text.split("\n")).toEqual([
      "Hello! Before I start on the website, could you confirm a few things?",
      "",
      "1. What exact delivery date is required?",
      '2. What visual references or style would define "modern"?',
      "3. What information should the contact form collect, and where should submissions go?",
      "4. Who will provide the website text, menu details, and photographs?",
      "5. What must be checked or approved before the website is considered complete?",
      "",
      "Thanks!",
    ]);
    expect(text).not.toMatch(/user edit|user-recorded|ruleId|status/i);
  });

  it("copies only the questions it is given, so a partial copy is visible", () => {
    const partial = formatQuestions(review.questions.slice(0, 2));
    expect(partial).toContain("1. What exact delivery date is required?");
    expect(partial).toContain("2. What visual references");
    expect(partial).not.toContain("3.");
  });

  it("says so when there is nothing to ask", () => {
    expect(formatQuestions([])).toContain("Nothing is open right now");
  });
});

describe("full review copy", () => {
  const text = formatFull(review, analysis, EMPTY_EDITS);

  it("starts with the original, unchanged", () => {
    expect(text).toContain(SECTION_TITLES.full);
    expect(text).toContain("ORIGINAL REQUEST\n" + BAKERY + "\n");
  });

  it("lists every group with its count, evidence for quoted items and the missing marker", () => {
    expect(text).toContain("Confirmed (4)");
    expect(text).toContain("Unclear (2)");
    expect(text).toContain("Missing (3)");
    expect(text).toContain('- Website for a bakery — "website for my bakery"');
    expect(text).toContain('- Visual direction: "modern" is open to interpretation — "modern"');
    expect(text.split("Not identified in request.")).toHaveLength(4);
    expect(text).not.toContain('Not identified in request. —');
  });

  it("contains the brief, the checklist and the questions", () => {
    expect(text).toContain("DRAFT BRIEF\nProject: Bakery website");
    expect(text).toContain("CONFIRMED-DELIVERABLES CHECKLIST\n[ ] Home page");
    expect(text).toContain("QUESTIONS FOR THE CLIENT\n1. What exact delivery date is required?");
  });

  it("states that nothing was changed when nothing was", () => {
    expect(text).toContain("ATTRIBUTED CHANGES\nNone. The outputs are unchanged from the machine review.");
  });

  it("explains what Confirmed does and does not mean", () => {
    expect(text).toContain('does not mean agreed by both sides');
  });
});
