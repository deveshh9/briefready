/**
 * I1, click-to-source: resolving a selection to the exact words it highlights.
 */
import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../src/engine/analyze";
import { deriveReview } from "../src/engine/assemble";
import { EMPTY_EDITS } from "../src/engine/edits";
import { findSupportingWords, type Selection } from "../src/state/editor";
import { NO_SOURCE_MESSAGE, resolveSelection, selectionFor } from "../src/selection";
import { BAKERY } from "./fixtures";
import { reviewOf } from "./helpers";

const review = reviewOf(BAKERY);
const pages = review.items.find((item) => item.kind === "pages");
const timing = review.items.find((item) => item.kind === "timing");
const missing = review.items.find((item) => item.kind === "form_details");
const slice = (span: readonly [number, number] | null): string | null =>
  span === null ? null : BAKERY.slice(span[0], span[1]);

describe("selecting an item highlights its actual words", () => {
  it("selecting the timing item highlights ASAP and no other word", () => {
    if (timing === undefined) throw new Error("no timing");
    const resolved = resolveSelection(review.items, selectionFor(timing));
    expect(slice(resolved?.span ?? null)).toBe("ASAP");
    expect(resolved?.span?.[0]).toBe(BAKERY.indexOf("ASAP"));
    expect(resolved?.message).toBe('Showing "ASAP" in the original.');
  });

  it("selecting a listed page highlights that page, not an identical word elsewhere", () => {
    if (pages === undefined || pages.kind !== "pages") throw new Error("no pages");
    const menu = pages.pages.find((page) => page.name === "Menu");
    if (menu === undefined) throw new Error("no Menu");
    const selection: Selection = { kind: "page", id: pages.id, pageName: "Menu" };
    expect(slice(resolveSelection(review.items, selection)?.span ?? null)).toBe("Menu");
    expect(resolveSelection(review.items, selection)?.span).toEqual(menu.offsets);
    // The whole finding highlights the whole quote instead.
    expect(slice(resolveSelection(review.items, selectionFor(pages))?.span ?? null)).toBe(
      "Home, Menu and Contact pages",
    );
  });

  it("switching items replaces the highlight: there is only ever one", () => {
    if (pages === undefined || timing === undefined) throw new Error("missing items");
    const first = resolveSelection(review.items, selectionFor(pages));
    const second = resolveSelection(review.items, selectionFor(timing));
    expect(slice(first?.span ?? null)).toBe("Home, Menu and Contact pages");
    expect(slice(second?.span ?? null)).toBe("ASAP");
    expect(second?.span).not.toEqual(first?.span);
  });

  it("a Missing item immediately clears the highlight and says why", () => {
    if (missing === undefined) throw new Error("no missing item");
    const selection = selectionFor(missing);
    expect(selection.kind).toBe("none");
    const resolved = resolveSelection(review.items, selection);
    expect(resolved?.span).toBeNull();
    expect(resolved?.message).toBe(NO_SOURCE_MESSAGE);
    expect(NO_SOURCE_MESSAGE).toMatch(/no source phrase was found/i);
  });

  it("deselecting clears the highlight", () => {
    expect(resolveSelection(review.items, null)).toBeNull();
  });

  it("an unknown selection points at nothing rather than guessing", () => {
    const resolved = resolveSelection(review.items, { kind: "finding", id: "nope" });
    expect(resolved?.span).toBeNull();
    expect(resolved?.message).toBe(NO_SOURCE_MESSAGE);
  });

  it("highlights a repeated style word at the place that was selected", () => {
    const raw = "Build a simple website. Keep it simple.";
    const twice = reviewOf(raw);
    const visual = twice.items.find((item) => item.kind === "visual");
    if (visual === undefined || visual.kind !== "visual") throw new Error("no visual");
    const second = resolveSelection(twice.items, { kind: "occurrence", id: visual.id, index: 1 });
    expect(raw.slice(second?.span?.[0] ?? -1, second?.span?.[1] ?? -1)).toBe("simple");
    expect(second?.span?.[0]).toBe(raw.lastIndexOf("simple"));
  });
});

describe("the Round 2 judge check for I1", () => {
  it("Menu, then ASAP, then the Missing form details", () => {
    if (pages === undefined || timing === undefined || missing === undefined) throw new Error("missing items");
    const menu = resolveSelection(review.items, { kind: "page", id: pages.id, pageName: "Menu" });
    expect(slice(menu?.span ?? null)).toBe("Menu");
    const asap = resolveSelection(review.items, selectionFor(timing));
    expect(slice(asap?.span ?? null)).toBe("ASAP");
    const none = resolveSelection(review.items, selectionFor(missing));
    expect(none?.span).toBeNull();
  });
});

describe("words the user identified", () => {
  it("highlight exactly those words, labelled as the user's", () => {
    const analysis = analyzeRequest(BAKERY);
    const found = findSupportingWords(BAKERY, "finish ASAP");
    if ("error" in found) throw new Error(found.error);
    const withSupport = deriveReview(analysis, {
      ...EMPTY_EDITS,
      corrections: {
        missing_acceptance: { correctedStatus: "Confirmed", provenance: "user_edit", supporting: found.occurrence },
      },
    });
    const resolved = resolveSelection(withSupport.items, { kind: "supporting", id: "missing_acceptance" });
    expect(slice(resolved?.span ?? null)).toBe("finish ASAP");
    expect(resolved?.message).toMatch(/you identified these words yourself/i);
  });
});
