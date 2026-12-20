/**
 * Test plan group: markup, editing and copy.
 * Corrections, edits, recorded replies, checklist consistency, reset and
 * clipboard behaviour. Expected results are written by hand from the plan.
 */
import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../src/engine/analyze";
import { deriveReview } from "../src/engine/assemble";
import { EMPTY_EDITS } from "../src/engine/edits";
import {
  formatBrief,
  formatChecklist,
  formatFull,
  formatQuestions,
} from "../src/engine/format";
import { copyText } from "../src/state/clipboard";
import {
  INITIAL_STATE,
  RESET_NOTICE,
  findSupportingWords,
  mergeCorrection,
  reducer,
  type Action,
  type WorkspaceState,
} from "../src/state/editor";
import type { MachineFinding } from "../src/engine/types";
import { BAKERY } from "./fixtures";
import { briefText, questionTexts } from "./helpers";

function run(state: WorkspaceState, ...actions: Action[]): WorkspaceState {
  return actions.reduce(reducer, state);
}

function reviewed(text = BAKERY): WorkspaceState {
  return run(
    INITIAL_STATE,
    { type: "draft/change", text },
    { type: "review/submit", analysis: analyzeRequest(text), notice: "Reviewed." },
  );
}

function idOf(state: WorkspaceState, predicate: (finding: MachineFinding) => boolean): string {
  const finding = state.analysis?.findings.find(predicate);
  if (finding === undefined) throw new Error("finding not found");
  return finding.id;
}

const view = (state: WorkspaceState) => {
  if (state.analysis === null) throw new Error("nothing reviewed");
  return deriveReview(state.analysis, state.edits);
};

describe("corrections", () => {
  const base = reviewed();
  const pagesId = idOf(base, (f) => f.kind === "pages");
  const toUnclear: Action = {
    type: "correction/set",
    id: pagesId,
    correction: { correctedStatus: "Unclear", provenance: "user_edit" },
  };

  it("updates the grouping, counts, brief and checklist together", () => {
    const corrected = run(base, toUnclear);
    const review = view(corrected);
    expect(review.counts).toEqual({ Confirmed: 3, Unclear: 3, Missing: 3 });
    expect(review.checklist.map((row) => row.text)).toEqual(["Contact form"]);
    expect(briefText(review, "Pages")).toBe(
      'To be confirmed (request states "Home, Menu and Contact pages")',
    );
    expect(questionTexts(review).some((q) => /pages/.test(q))).toBe(true);
    const pages = review.items.find((item) => item.id === pagesId);
    expect(pages?.currentStatus).toBe("Unclear");
    expect(pages?.userCorrection?.provenance).toBe("user_edit");
  });

  it("keeps the original machine finding and the original text intact", () => {
    const corrected = run(base, toUnclear);
    const machine = corrected.analysis?.findings.find((f) => f.id === pagesId);
    expect(machine?.status).toBe("Confirmed");
    expect(machine?.sourceQuote).toBe("Home, Menu and Contact pages");
    expect(corrected.analysis?.raw).toBe(BAKERY);
  });

  it("changing it back restores the rows without duplicates", () => {
    const restored = run(base, toUnclear, { type: "correction/undo", id: pagesId });
    const review = view(restored);
    expect(review.counts).toEqual({ Confirmed: 4, Unclear: 2, Missing: 3 });
    expect(review.checklist.map((row) => row.text)).toEqual([
      "Home page",
      "Menu page",
      "Contact page",
      "Contact form",
    ]);
    expect(new Set(review.checklist.map((row) => row.id)).size).toBe(4);
    expect(review.items.find((item) => item.id === pagesId)?.userCorrection).toBeUndefined();
  });

  it("a row cannot be added by upgrading an open feature, then survive a downgrade", () => {
    const start = reviewed("Maybe add payments later.");
    const paymentsId = idOf(start, (f) => f.kind === "feature");
    const upgrade: Action = {
      type: "correction/set",
      id: paymentsId,
      correction: { correctedStatus: "Confirmed", provenance: "user_edit" },
    };
    const upgraded = run(start, upgrade, {
      type: "row/edit",
      id: paymentsId,
      text: "Online payments via card",
    });
    const up = view(upgraded);
    expect(up.checklist.map((row) => row.text)).toEqual(["Online payments via card"]);
    expect(up.checklist[0]?.userMarked).toBe(true);
    expect(briefText(up, "Feature")).toBe("Online payments.");
    expect(questionTexts(up).join(" ")).not.toMatch(/payments included/);

    // The stale row edit must not imply the requirement is still confirmed.
    const downgraded = run(upgraded, { type: "correction/undo", id: paymentsId });
    const down = view(downgraded);
    expect(down.checklist).toEqual([]);
    expect(formatChecklist(down)).not.toContain("Online payments via card");
    // And it returns, once, if the user changes their mind again.
    const again = view(run(downgraded, upgrade));
    expect(again.checklist.map((row) => row.text)).toEqual(["Online payments via card"]);
  });

  it("never passes a user-labelled Missing item off as source-confirmed", () => {
    const start = reviewed();
    const acceptanceId = "missing_acceptance";
    const found = findSupportingWords(BAKERY, "finish ASAP");
    if ("error" in found) throw new Error(found.error);
    const corrected = run(start, {
      type: "correction/set",
      id: acceptanceId,
      correction: {
        correctedStatus: "Confirmed",
        provenance: "user_edit",
        supporting: found.occurrence,
      },
    });
    const review = view(corrected);
    const acceptance = review.items.find((item) => item.id === acceptanceId);
    expect(acceptance?.currentStatus).toBe("Confirmed");
    expect(acceptance?.sourceQuote).toBeNull();
    expect(acceptance?.userCorrection?.supporting?.sourceQuote).toBe("finish ASAP");
    expect(BAKERY.slice(...(acceptance?.userCorrection?.supporting?.offsets ?? [0, 0]))).toBe("finish ASAP");
    expect(briefText(review, "Definition of done")).toBe('"finish ASAP" (User edit)');
    // No checklist row is created from the user's words.
    expect(review.checklist).toHaveLength(4);
  });

  it("asks the user for real supporting wording, and checks it", () => {
    expect(findSupportingWords(BAKERY, "")).toMatchObject({ error: expect.stringMatching(/copy the exact words/i) });
    expect(findSupportingWords(BAKERY, "newsletter sign-up")).toMatchObject({
      error: expect.stringMatching(/not in the original/i),
    });
    expect(findSupportingWords(BAKERY, "e")).toMatchObject({
      error: expect.stringMatching(/more than once/i),
    });
    const needle = "finish ASAP";
    const start = BAKERY.indexOf(needle);
    expect(findSupportingWords(BAKERY, "  finish ASAP ")).toEqual({
      occurrence: { sourceQuote: needle, offsets: [start, start + needle.length] },
    });
    expect(BAKERY.slice(start, start + needle.length)).toBe(needle);
  });

  it("keeps unrelated parts of a correction when another part changes", () => {
    const edits = {
      ...EMPTY_EDITS,
      corrections: { a: { correctedStatus: "Unclear" as const, provenance: "user_edit" as const } },
    };
    const merged = mergeCorrection(edits, "a", { editedSummary: "My wording" });
    expect(merged).toEqual({ correctedStatus: "Unclear", editedSummary: "My wording", provenance: "user_edit" });
    const cleared = mergeCorrection(edits, "a", { editedSummary: "   " });
    expect(cleared).toEqual({ correctedStatus: "Unclear", provenance: "user_edit" });
  });
});

describe("field and row edits", () => {
  const base = reviewed();

  it("an edited brief field shows the user's text, marked as theirs", () => {
    const edited = run(base, { type: "field/edit", id: "acceptance", text: "Client approves the home page" });
    const review = view(edited);
    const field = review.brief.find((f) => f.id === "acceptance");
    expect(field?.text).toBe("Client approves the home page");
    expect(field?.edited).toBe(true);
    expect(field?.open).toBe(false);
    expect(formatBrief(review)).toContain("Definition of done: Client approves the home page (User edit)");
  });

  it("keeps edits and tick states when something else changes", () => {
    const menuId = view(base).checklist.find((row) => row.text === "Menu page")?.id ?? "";
    const visualId = idOf(base, (f) => f.kind === "visual");
    const edited = run(
      base,
      { type: "row/toggle", id: menuId },
      { type: "row/edit", id: menuId, text: "Menu page with prices" },
      { type: "field/edit", id: "acceptance", text: "Client approves the home page" },
      { type: "correction/set", id: visualId, correction: { correctedStatus: "Confirmed", provenance: "user_edit" } },
    );
    const review = view(edited);
    const menu = review.checklist.find((row) => row.id === menuId);
    expect(menu?.checked).toBe(true);
    expect(menu?.text).toBe("Menu page with prices");
    expect(menu?.edited).toBe(true);
    expect(briefText(review, "Definition of done")).toBe("Client approves the home page");
  });

  it("undoes a field edit back to the assembled text", () => {
    const original = briefText(view(base), "Definition of done");
    const undone = view(
      run(
        base,
        { type: "field/edit", id: "acceptance", text: "Changed" },
        { type: "field/undo", id: "acceptance" },
      ),
    );
    expect(briefText(undone, "Definition of done")).toBe(original);
    expect(undone.brief.find((f) => f.id === "acceptance")?.edited).toBe(false);
  });
});

describe("recorded replies (I3)", () => {
  const base = reviewed();
  const timingId = idOf(base, (f) => f.kind === "timing");
  const note: Action = {
    type: "note/set",
    id: timingId,
    note: { text: "launch 20 May", source: "Client email", provenance: "user_recorded_clarification" },
  };

  it("shows the note in the brief as a labelled addition, with its source", () => {
    const review = view(run(base, note));
    expect(briefText(review, "Deadline")).toBe(
      'To be confirmed (request states "ASAP"). User-recorded clarification (Client email): "launch 20 May".',
    );
  });

  it("leaves the original wording, the machine finding and the question alone", () => {
    const state = run(base, note);
    const review = view(state);
    const timing = review.items.find((item) => item.id === timingId);
    expect(timing?.sourceQuote).toBe("ASAP");
    expect(timing?.currentStatus).toBe("Unclear");
    expect(state.analysis?.raw).toBe(BAKERY);
    expect(questionTexts(review)).toContain("What exact delivery date is required?");
    expect(review.questions).toHaveLength(5);
  });

  it("never infers a year or treats the email as verified", () => {
    const review = view(run(base, note));
    expect(briefText(review, "Deadline")).not.toMatch(/\b20\d\d\b/);
    expect(JSON.stringify(review.brief)).not.toContain("verified");
  });

  it("carries the attribution into the full review but not into the client questions", () => {
    const state = run(base, note);
    const review = view(state);
    const full = formatFull(review, state.analysis ?? analyzeRequest(""), state.edits);
    expect(full).toContain('User-recorded clarification (Client email): "launch 20 May".');
    const questions = formatQuestions(review.questions);
    expect(questions).not.toContain("launch");
    expect(questions).not.toContain("Client email");
    expect(questions).not.toContain("User");
  });

  it("rejects a blank reply and lets the user remove one", () => {
    const blank = run(base, { type: "note/set", id: timingId, note: { text: "   ", source: "Chat", provenance: "user_recorded_clarification" } });
    expect(blank).toBe(base);
    const noSource = run(base, { type: "note/set", id: timingId, note: { text: "Monday", source: " ", provenance: "user_recorded_clarification" } });
    expect(noSource).toBe(base);
    const removed = view(run(base, note, { type: "note/remove", id: timingId }));
    expect(briefText(removed, "Deadline")).toBe('To be confirmed (request states "ASAP")');
  });

  it("accepts a reply against a Missing item too", () => {
    const review = view(
      run(base, {
        type: "note/set",
        id: "missing_acceptance",
        note: { text: "I sign off the staging site", source: "Phone call", provenance: "user_recorded_clarification" },
      }),
    );
    expect(briefText(review, "Definition of done")).toBe(
      'To be confirmed. User-recorded clarification (Phone call): "I sign off the staging site".',
    );
  });
});

describe("question edits", () => {
  it("keeps an edited question when the list is re-ranked, and when it returns", () => {
    const base = reviewed();
    const visualId = idOf(base, (f) => f.kind === "visual");
    const questionId = "q_visual";
    const hide: Action = {
      type: "correction/set",
      id: visualId,
      correction: { correctedStatus: "Confirmed", provenance: "user_edit" },
    };
    const edited = run(base, { type: "question/edit", id: questionId, text: "Which sites do you like the look of?" });
    expect(view(edited).questions.find((q) => q.id === questionId)?.text).toBe("Which sites do you like the look of?");
    expect(view(run(edited, hide)).questions.some((q) => q.id === questionId)).toBe(false);
    const back = view(run(edited, hide, { type: "correction/undo", id: visualId }));
    expect(back.questions.find((q) => q.id === questionId)?.text).toBe("Which sites do you like the look of?");
    expect(back.questions.map((q) => q.id)).toEqual(view(base).questions.map((q) => q.id));
  });
});

describe("copied text matches the view", () => {
  const base = reviewed();

  it("brief: one line per field, exactly as shown, plus attribution for edits", () => {
    const state = run(base, { type: "field/edit", id: "acceptance", text: "Client approves the home page" });
    const review = view(state);
    const lines = formatBrief(review).split("\n");
    // Unchanged fields are copied exactly as shown.
    for (const field of review.brief.filter((f) => !f.edited)) {
      expect(lines).toContain(`${field.label}: ${field.text}`);
    }
    // An edited field is copied with its text and is marked as the user's.
    expect(lines).toContain("Definition of done: Client approves the home page (User edit)");
  });

  it("records a corrected label in the review, with what it was", () => {
    const pagesId = idOf(base, (f) => f.kind === "pages");
    const state = run(base, {
      type: "correction/set",
      id: pagesId,
      correction: { correctedStatus: "Unclear", provenance: "user_edit" },
    });
    const review = view(state);
    const full = formatFull(review, state.analysis ?? analyzeRequest(""), state.edits);
    expect(full).toContain("[User edit: was Confirmed]");
    expect(full).toContain("label changed from Confirmed to Unclear");
  });
});

describe("clipboard", () => {
  it("reports success only when the browser confirms the write", async () => {
    let written = "";
    const outcome = await copyText("hello", { writeText: async (text) => { written = text; } });
    expect(outcome).toBe("copied");
    expect(written).toBe("hello");
  });

  it("reports unavailable when the write is refused", async () => {
    const refusing = { writeText: () => Promise.reject(new DOMException("Denied", "NotAllowedError")) };
    expect(await copyText("hello", refusing)).toBe("unavailable");
  });

  it("reports unavailable when the API is absent or incomplete", async () => {
    expect(await copyText("hello", undefined)).toBe("unavailable");
    expect(await copyText("hello", {} as { writeText: never })).toBe("unavailable");
  });
});

describe("reset and reload isolation", () => {
  it("reset clears the input, snapshot, results, edits, selection, fallback text and errors", () => {
    const base = reviewed();
    const pagesId = idOf(base, (f) => f.kind === "pages");
    const timingId = idOf(base, (f) => f.kind === "timing");
    const state = run(
      base,
      { type: "field/edit", id: "acceptance", text: "Changed" },
      { type: "correction/set", id: pagesId, correction: { correctedStatus: "Unclear", provenance: "user_edit" } },
      {
        type: "note/set",
        id: timingId,
        note: { text: "Monday", source: "Chat", provenance: "user_recorded_clarification" },
      },
      { type: "question/edit", id: "q_visual", text: "Edited question" },
      { type: "row/toggle", id: view(base).checklist[0]?.id ?? "" },
      { type: "selection/set", selection: { kind: "finding", id: pagesId } },
      { type: "questions/showAll" },
      { type: "plain-text/open", section: "brief", reason: "copy-failed" },
      { type: "review/reject", error: "Too long" },
    );
    // Everything above really was recorded before the reset.
    expect(state.edits.corrections[pagesId]).toBeDefined();
    expect(state.edits.notes[timingId]).toBeDefined();
    expect(state.edits.fields.acceptance).toBe("Changed");
    expect(state.edits.questions.q_visual).toBe("Edited question");
    expect(Object.values(state.edits.checks)).toContain(true);
    expect(state.showAllQuestions).toBe(true);

    const reset = reducer(state, { type: "reset" });
    expect(reset.draft).toBe("");
    expect(reset.error).toBeNull();
    expect(reset.analysis).toBeNull();
    expect(reset.edits).toEqual(EMPTY_EDITS);
    expect(reset.selection).toBeNull();
    expect(reset.plainText).toBeNull();
    expect(reset.showAllQuestions).toBe(false);
    expect(reset.notice?.text).toBe(RESET_NOTICE);
  });

  it("does not imply that reset erases the clipboard", () => {
    expect(RESET_NOTICE).toMatch(/stays on your clipboard/i);
    expect(RESET_NOTICE).not.toMatch(/clipboard (is |has been )?(cleared|erased|emptied)/i);
  });

  it("a rejected review keeps the input for correction", () => {
    const state = run(
      INITIAL_STATE,
      { type: "draft/change", text: "x".repeat(5001) },
      { type: "review/reject", error: "Too long" },
    );
    expect(state.draft).toHaveLength(5001);
    expect(state.error).toBe("Too long");
  });

  it("a second request after reset carries nothing from the first", () => {
    const first = run(reviewed(), {
      type: "note/set",
      id: "missing_acceptance",
      note: { text: "about the bakery", source: "Chat", provenance: "user_recorded_clarification" },
    });
    const second = run(
      reducer(first, { type: "reset" }),
      { type: "draft/change", text: "Build a website for my clinic." },
      { type: "review/submit", analysis: analyzeRequest("Build a website for my clinic."), notice: "Reviewed." },
    );
    expect(JSON.stringify(second)).not.toContain("bakery");
    expect(JSON.stringify(second)).not.toContain("about the bakery");
    expect(view(second).items.some((item) => item.clarificationNote !== undefined)).toBe(false);
  });

  it("starts clean with nothing persisted between page loads", () => {
    expect(INITIAL_STATE.draft).toBe("");
    expect(INITIAL_STATE.analysis).toBeNull();
    expect(INITIAL_STATE.edits).toEqual(EMPTY_EDITS);
  });
});
