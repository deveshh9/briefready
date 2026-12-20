/**
 * The brief shows a field's own words and the replies recorded against it
 * apart. The split must always rebuild exactly the text the engine made, so
 * the screen and the copy never disagree. Expected values are written by hand.
 */
import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../src/engine/analyze";
import { deriveReview, USER_CLARIFICATION } from "../src/engine/assemble";
import type { BriefField, ClarificationNote, ReviewState } from "../src/engine/types";
import { INITIAL_STATE, reducer, type Action } from "../src/state/editor";
import { splitClarifications } from "../src/clarifications";
import { BAKERY } from "./fixtures";
import { reviewOf } from "./helpers";

function reviewAfter(raw: string, actions: readonly Action[]): ReviewState {
  let state = reducer(INITIAL_STATE, {
    type: "review/submit",
    analysis: analyzeRequest(raw),
    notice: "",
  });
  for (const action of actions) state = reducer(state, action);
  if (state.analysis === null) throw new Error("the review was not started");
  return deriveReview(state.analysis, state.edits);
}

const sentence = (note: ClarificationNote): string =>
  ` ${USER_CLARIFICATION} (${note.source}): "${note.text}".`;

const fieldOf = (review: ReviewState, id: string): BriefField => {
  const field = review.brief.find((candidate) => candidate.id === id);
  if (field === undefined) throw new Error(`no ${id} field`);
  return field;
};

const reply = (id: string, source: string, text: string): Action => ({
  type: "note/set",
  id,
  note: { text, source, provenance: "user_recorded_clarification" },
});

const bakery = reviewOf(BAKERY);
const timing = bakery.items.find((item) => item.kind === "timing");
if (timing === undefined) throw new Error("no timing item");

describe("splitting a brief field from its recorded replies", () => {
  it("a field without replies is shown whole", () => {
    for (const field of bakery.brief) {
      expect(splitClarifications(field, bakery.items)).toEqual({ text: field.text, notes: [] });
    }
  });

  it("a recorded reply is shown apart from the field's own words", () => {
    const note = { text: "launch 20 May", source: "Client email", provenance: "user_recorded_clarification" as const };
    const review = reviewAfter(BAKERY, [reply(timing.id, note.source, note.text)]);
    const deadline = fieldOf(review, "deadline");
    // What the engine made, and what a copy still contains.
    expect(deadline.text).toBe(
      'To be confirmed (request states "ASAP"). User-recorded clarification (Client email): "launch 20 May".',
    );
    expect(splitClarifications(deadline, review.items)).toEqual({
      text: 'To be confirmed (request states "ASAP").',
      notes: [note],
    });
  });

  it("a reply that itself contains the label is still read as one reply", () => {
    const note = { text: 'User-recorded clarification (Phone): "yes."', source: "Chat", provenance: "user_recorded_clarification" as const };
    const review = reviewAfter(BAKERY, [reply(timing.id, note.source, note.text)]);
    const split = splitClarifications(fieldOf(review, "deadline"), review.items);
    expect(split.notes).toEqual([note]);
  });

  it("a reply on another field is not shown under this one", () => {
    const objective = bakery.items.find((item) => item.kind === "objective");
    if (objective === undefined) throw new Error("no objective item");
    const review = reviewAfter(BAKERY, [reply(objective.id, "Client email", "A bakery")]);
    expect(splitClarifications(fieldOf(review, "deadline"), review.items).notes).toEqual([]);
    expect(splitClarifications(fieldOf(review, "project"), review.items).notes).toEqual([
      { text: "A bakery", source: "Client email", provenance: "user_recorded_clarification" },
    ]);
  });

  it("an edited field keeps its replies apart, after a full stop when one is needed", () => {
    const review = reviewAfter(BAKERY, [
      { type: "field/edit", id: "deadline", text: "Launch 20 May" },
      reply(timing.id, "Client email", "Confirmed by phone"),
    ]);
    const deadline = fieldOf(review, "deadline");
    const split = splitClarifications(deadline, review.items);
    expect(split.text).toBe("Launch 20 May.");
    expect(split.notes.map(sentence).join("")).toBe(' User-recorded clarification (Client email): "Confirmed by phone".');
    expect(split.text + split.notes.map(sentence).join("")).toBe(deadline.text);
  });

  it("several replies each appear once, in the brief's order, and always rebuild its text", () => {
    const feature = bakery.items.find((item) => item.kind === "feature");
    const form = bakery.items.find((item) => item.kind === "form_details");
    const visual = bakery.items.find((item) => item.kind === "visual");
    if (feature === undefined || form === undefined || visual === undefined) {
      throw new Error("the example no longer has a form, form details and a visual item");
    }
    const review = reviewAfter(BAKERY, [
      reply(feature.id, "Call", "Name, email and message"),
      reply(form.id, "Client email", "Send it to hello@example.com"),
      reply(visual.id, "Client email", "Warm and simple"),
      reply(timing.id, "Chat", "By 20 May"),
    ]);
    const shown = review.brief.map((field) => splitClarifications(field, review.items));
    for (const [index, field] of review.brief.entries()) {
      const split = shown[index];
      if (split === undefined) throw new Error("no split");
      expect(split.text + split.notes.map(sentence).join("")).toBe(field.text);
    }
    expect(shown.flatMap((split) => split.notes).map((note) => note.text)).toEqual([
      "Name, email and message",
      "Send it to hello@example.com",
      "Warm and simple",
      "By 20 May",
    ]);
    // The form and its details belong to one field, so that field shows both replies.
    const featureField = shown[review.brief.findIndex((field) => field.id === feature.id)];
    expect(featureField?.notes).toHaveLength(2);
  });

  it("text the engine did not build from replies is shown whole rather than split wrongly", () => {
    const deadline = fieldOf(bakery, "deadline");
    const odd: BriefField = { ...deadline, text: `${deadline.text} Added by hand.` };
    expect(splitClarifications(odd, bakery.items)).toEqual({ text: odd.text, notes: [] });
  });
});
