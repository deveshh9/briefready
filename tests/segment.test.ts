/**
 * Stage A and B: preserving the source and segmenting it.
 * Every position is a half-open range of UTF-16 code units into the
 * untouched original, so slicing must give back exactly the stored text.
 */
import { describe, expect, it } from "vitest";
import { splitClauses, splitUnits } from "../src/engine/segment";
import { BAKERY } from "./fixtures";

function expectExactSpans(raw: string, pieces: ReadonlyArray<{ start: number; end: number; text: string }>) {
  for (const piece of pieces) {
    expect(raw.slice(piece.start, piece.end)).toBe(piece.text);
    expect(piece.end).toBeGreaterThan(piece.start);
  }
}

describe("units", () => {
  it("splits the bakery request into four sentences without changing a character", () => {
    const units = splitUnits(BAKERY);
    expect(units.map((unit) => unit.text)).toEqual([
      "Build a modern website for my bakery",
      "Include Home, Menu and Contact pages and a contact form",
      "I will provide the logo",
      "Please finish ASAP",
    ]);
    expectExactSpans(BAKERY, units);
    expect(units.every((unit) => unit.kind === "sentence")).toBe(true);
  });

  it("positions each unit by a local match, so repeated words do not collide", () => {
    const raw = "Add a blog. Maybe add a blog later.";
    const units = splitUnits(raw);
    expect(units).toHaveLength(2);
    expect(units[1]?.start).toBe(raw.indexOf("Maybe"));
    // The closing full stop is not part of the sentence.
    expect(units[1]?.end).toBe(raw.length - 1);
    expect(units[1]?.text).toBe("Maybe add a blog later");
    // The second "blog" sits inside the second unit, not the first.
    const second = units[1];
    if (second === undefined) throw new Error("missing unit");
    const local = second.text.indexOf("blog");
    expect(raw.slice(second.start + local, second.start + local + 4)).toBe("blog");
    expect(second.start + local).toBe(raw.lastIndexOf("blog"));
  });

  it("recognises bullets as their own units", () => {
    const raw = "- Include Home and Services pages\n- No online payments\n* I will provide all text and photos";
    const units = splitUnits(raw);
    expect(units.map((unit) => unit.text)).toEqual([
      "Include Home and Services pages",
      "No online payments",
      "I will provide all text and photos",
    ]);
    expect(units.every((unit) => unit.kind === "bullet")).toBe(true);
    expectExactSpans(raw, units);
  });

  it("keeps a label line and the page-name bullets under it", () => {
    const raw = "Build a website.\nPages:\n- Home\n- Menu\n- Contact\nAdd a blog.";
    const units = splitUnits(raw);
    expect(units.map((unit) => unit.text)).toEqual([
      "Build a website",
      "Pages:",
      "Home",
      "Menu",
      "Contact",
      "Add a blog",
    ]);
    expectExactSpans(raw, units);
  });

  it("joins a soft-wrapped line to the sentence it continues", () => {
    const raw = "Include Home, Menu and Contact\npages and a contact form.";
    const units = splitUnits(raw);
    expect(units).toHaveLength(1);
    expect(units[0]?.text).toBe("Include Home, Menu and Contact\npages and a contact form");
    expectExactSpans(raw, units);
  });

  it("does not end a sentence at a dot followed by a lowercase word", () => {
    const units = splitUnits("I need approx. five pages. Done.");
    expect(units.map((unit) => unit.text)).toEqual(["I need approx. five pages", "Done"]);
  });

  it("does not split inside a decimal or a date", () => {
    const units = splitUnits("Finish by 20.5.2027 please");
    expect(units.map((unit) => unit.text)).toEqual(["Finish by 20.5.2027 please"]);
  });

  it("handles leading whitespace, blank lines and Windows line endings", () => {
    const raw = "  Build a website.\r\n\r\n  Add a blog.  ";
    const units = splitUnits(raw);
    expect(units.map((unit) => unit.text)).toEqual(["Build a website", "Add a blog"]);
    expectExactSpans(raw, units);
  });

  it("keeps punctuation, casing and emoji exactly as received", () => {
    const raw = "🎂 Build a WEBSITE!!!   for my 🥐 bakery…";
    const units = splitUnits(raw);
    // End-of-sentence marks are not part of the sentence; everything else is kept.
    expect(units.map((unit) => unit.text)).toEqual(["🎂 Build a WEBSITE", "for my 🥐 bakery…"]);
    expectExactSpans(raw, units);
    expect(raw.slice(units[0]?.start ?? -1, (units[0]?.start ?? 0) + 2)).toBe("🎂");
  });
});

describe("clauses", () => {
  const clausesOf = (raw: string) => splitClauses(splitUnits(raw));

  it("keeps a comma-separated page list together", () => {
    const raw = "Include Home, Menu and Contact pages and a contact form";
    const clauses = clausesOf(raw);
    expect(clauses.map((clause) => clause.text)).toEqual([raw]);
  });

  it("ties a leading condition to the clause it governs", () => {
    const raw = "If time permits, add a gallery";
    const clauses = clausesOf(raw);
    expect(clauses.map((clause) => clause.text)).toEqual(["If time permits,", "add a gallery"]);
    expect(clauses[0]?.role).toBe("condition");
    expect(clauses[1]?.governed).toBe(true);
    expect(clauses[1]?.role).toBe("statement");
  });

  it("separates sentences, so one negative clause cannot suppress the next request", () => {
    const clauses = clausesOf("No online payments. Add a contact form.");
    expect(clauses.map((clause) => clause.text)).toEqual(["No online payments", "Add a contact form"]);
  });

  it("starts a new clause at a new subject or request verb", () => {
    const clauses = clausesOf("I don't need a blog, I need a contact form");
    expect(clauses.map((clause) => clause.text)).toEqual(["I don't need a blog,", "I need a contact form"]);
  });

  it("does not start a new clause inside a list of ruled-out things", () => {
    const clauses = clausesOf("I don't want a blog, online payments or a gallery");
    expect(clauses).toHaveLength(1);
  });

  it("does not split inside a date", () => {
    const clauses = clausesOf("Finish by Friday, 20 May 2027 please");
    expect(clauses.map((clause) => clause.text)).toEqual(["Finish by Friday, 20 May 2027 please"]);
  });

  it("always splits at a semicolon, a colon or a contrast", () => {
    expect(clausesOf("No blog; add a gallery").map((c) => c.text)).toEqual(["No blog;", "add a gallery"]);
    expect(clausesOf("Two pages: Home, About, Contact").map((c) => c.text)).toEqual([
      "Two pages:",
      "Home, About, Contact",
    ]);
    expect(clausesOf("I don't need a blog but I need a contact form").map((c) => c.text)).toEqual([
      "I don't need a blog",
      "but I need a contact form",
    ]);
  });

  it("stores exact positions for every clause", () => {
    for (const raw of [
      "If time permits, add a gallery",
      "I don't need a blog but I need a contact form",
      "  Build a website for my bakery.  I will provide the logo.  ",
    ]) {
      expectExactSpans(raw, clausesOf(raw));
    }
  });
});
