/**
 * Release checks from the test plan, run over a corpus of synthetic inputs.
 * These are invariants that must hold for every request, not just the
 * examples: exact quotes, null evidence for Missing, stable ids,
 * determinism, positive extraction, and nothing tentative becoming a task.
 */
import { describe, expect, it } from "vitest";
import { analyzeRequest, quoteIsExact } from "../src/engine/analyze";
import { extractFindings } from "../src/engine/extract";
import { splitClauses, splitUnits } from "../src/engine/segment";
import { deriveReview } from "../src/engine/assemble";
import { EMPTY_EDITS } from "../src/engine/edits";
import type { Analysis, MachineFinding } from "../src/engine/types";
import { BAKERY, BUILD_MODERN_QUICKLY, CLINIC } from "./fixtures";

/** Synthetic inputs only. None is real client text. */
const CORPUS: readonly string[] = [
  BAKERY,
  CLINIC,
  BUILD_MODERN_QUICKLY,
  "Build a clean and simple website for my studio.",
  "Maybe add payments later.",
  "Maybe blog later.",
  "If time permits, add a gallery.",
  "No online payments.",
  "No online payments. Add a contact form.",
  "I don't need a blog but I need a contact form.",
  "A blog is not needed. Add a gallery.",
  "I don't want a blog, online payments or a gallery.",
  "I'm not sure about a blog. Add a gallery.",
  "A booking form or a phone link.",
  "Either a booking form or a phone link.",
  "A booking form or just WhatsApp me.",
  "Two pages: Home, About, Contact.",
  "Three pages: Home, About, Contact.",
  "2 pages: Home, Contact.",
  "I need a 5 page website.",
  "Please finish ASAP.",
  "Please finish next Friday.",
  "Finish by 04/05/2027.",
  "Finish by 13/05/2027.",
  "Finish by 20 May 2027.",
  "Finish by 20 May.",
  "Finish by May 2027.",
  "Finish by 20 May 2027 and also by 04/05/2027.",
  "Add a contact form.",
  "Add a contact form that doesn't need a database.",
  "I will provide the logo. Build a website for my cafe. Include Home and Contact pages.",
  "I have no logo. Build a website for my cafe.",
  "I will not provide the text. Build a website for my shop.",
  "Build a website for my shop. I'll send the photos and write the text.",
  "Done when I approve the mobile layout.",
  "When I approve the mobile layout, the site is done.",
  "Definition of done: the home page loads in under two seconds.",
  "Pls make me a internet page thingy asdf qwerty zzz",
  "😀😀😀",
  "<script>alert(1)</script>",
  "asdkjhaskjdh\n\n\t\taskdjhsakd",
  "Build a website for my <b onmouseover=x>bakery</b>. See https://example.com/my-cafe.",
  "<script>alert(1)</script> Build a website for my <img src=x onerror=y> bakery.",
  "Please finish by 20 May 2027. I will provide the logo. Include Home, Pricing and Contact pages. Build a modern website for my florist.",
  "Build a website for my bakery. Include Home, Menu and Contact pages. I will provide all text and photos.",
  "Build a website for my shop. I will provide the text.",
  "build a website for my cafe with home, menu and contact pages",
  "Build a website for my bakery.\nPages:\n- Home\n- Menu\n- Contact\nAdd a blog.",
  "- Include Home and Services pages\n- No online payments\n- I will provide all text and photos",
  "Add a blog. Maybe add a blog later.",
  "🎂 Build a website for my bakery. Include Home and Contact pages.",
  "  Build   a website for my\nbakery!!!   Include Home ,  Contact pages.  ",
  "I will provide the logo. Please finish ASAP. Build a modern website for my bakery. Include Home, Menu and Contact pages and a contact form.",
  "Build a modern website for my dental clinic. Include Home, Services and Contact pages and a contact form. I will provide the logo. Please finish ASAP.",
  "Build a website quickly.",
  "Build a website quickly. Two pages: Home, About, Contact. Maybe a blog. A booking form or a phone link.",
  "Build a website for my cafe. Include Home and Contact pages. I will provide all text and photos. Please finish by 20 May 2027. The site is done when I approve the home page.",
  "Build a website for my studio. Two pages: Home, About, Contact. Finish by 04/05/2027. I will provide the logo.",
  "Build a website for my shop. Include Home and Contact pages. I will provide all text and photos. Finish by 20 May 2027. Done when I approve the home page. Add a contact form. I also need hosting.",
  "Build a website for my shop. Include Home and Contact pages. I will provide all text and photos. Finish by 20 May 2027. Done when I approve the home page. Add a contact form. How much will it cost?",
  "Build a website for my shop and host it for me.",
  "Maybe add a blog. Maybe add another blog later.",
  "Include a blog if possible.",
  "Add a gallery if time permits.",
  "Could you add a contact form?",
  "Build a website. It should be simple to use.",
  "simple",
  "Build a website for my shop. Make it modern.",
];

const analyses = CORPUS.map((raw) => analyzeRequest(raw));

describe("exact evidence", () => {
  it("every Confirmed or Unclear finding has an exact quote at the right range", () => {
    for (const [index, raw] of CORPUS.entries()) {
      const analysis = analyses[index];
      if (analysis === undefined) throw new Error("missing analysis");
      for (const finding of analysis.findings) {
        const id = finding.id;
        if (finding.status === "Missing") continue;
        if (finding.offsets === null) throw new Error(`source-backed finding without offsets: ${id}`);
        expect(raw.slice(finding.offsets[0], finding.offsets[1]), id).toBe(finding.sourceQuote);
        expect(finding.sourceQuote.trim().length, id).toBeGreaterThan(0);
      }
    }
  });

  it("Missing findings have no quote and no position", () => {
    for (const analysis of analyses) {
      for (const finding of analysis.findings.filter((f) => f.status === "Missing")) {
        expect(finding.sourceQuote).toBeNull();
        expect(finding.offsets).toBeNull();
        expect(finding.id.startsWith("missing_")).toBe(true);
      }
    }
  });

  it("nothing is ever dropped by the quote safety check", () => {
    // A request with nothing recognisable extracts nothing; that is fine.
    // What must never happen is a finding with a wrong range reaching the UI.
    let checked = 0;
    for (const raw of CORPUS) {
      const extracted = extractFindings(raw, splitUnits(raw), splitClauses(splitUnits(raw)));
      checked += extracted.length;
      expect(extracted.filter((finding) => !quoteIsExact(finding, raw))).toEqual([]);
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("units and clauses slice exactly to their stored text", () => {
    for (const [index, raw] of CORPUS.entries()) {
      const analysis = analyses[index];
      if (analysis === undefined) throw new Error("missing analysis");
      for (const unit of analysis.units) expect(raw.slice(unit.start, unit.end)).toBe(unit.text);
      for (const clause of analysis.clauses) expect(raw.slice(clause.start, clause.end)).toBe(clause.text);
    }
  });

  it("each page in a group and each repeated occurrence slices to its own text", () => {
    for (const [index, raw] of CORPUS.entries()) {
      for (const finding of analyses[index]?.findings ?? []) {
        if (finding.kind === "pages") {
          // The brief uses the canonical name; the original keeps its own casing.
          for (const page of finding.pages) {
            expect(raw.slice(page.offsets[0], page.offsets[1]).toLowerCase()).toBe(page.name.toLowerCase());
          }
        }
        if (finding.kind === "visual") {
          for (const occurrence of finding.occurrences) {
            expect(raw.slice(occurrence.offsets[0], occurrence.offsets[1])).toBe(occurrence.sourceQuote);
          }
        }
      }
    }
  });
});

describe("stable identity and determinism", () => {
  it("ids are unique within a request", () => {
    for (const analysis of analyses) {
      const ids = analysis.findings.map((finding) => finding.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("ids come from the position in the request, not from display order", () => {
    const analysis = analyzeRequest(BAKERY);
    const pages = analysis.findings.find((f) => f.kind === "pages");
    if (pages === undefined || pages.offsets === null) throw new Error("no pages");
    expect(pages.id).toBe(`pages@${BAKERY.indexOf("Home")}`);
    expect(pages.id).toBe(`pages@${pages.offsets[0]}`);
  });

  it("the same input and rules give the same result and ordering", () => {
    for (const [index, raw] of CORPUS.entries()) {
      expect(JSON.stringify(analyzeRequest(raw))).toBe(JSON.stringify(analyses[index]));
    }
  });

  it("findings are ordered by group, then by position, then checklist order", () => {
    const order = ["Confirmed", "Unclear", "Missing"];
    for (const analysis of analyses) {
      const groups = analysis.findings.map((f) => order.indexOf(f.status));
      expect([...groups].sort((a, b) => a - b)).toEqual(groups);
      const positions = analysis.findings.map((f) => f.offsets?.[0] ?? 1e9);
      for (let i = 1; i < analysis.findings.length; i += 1) {
        const a = analysis.findings[i - 1];
        const b = analysis.findings[i];
        if (a === undefined || b === undefined || a.status !== b.status) continue;
        expect(positions[i] ?? 0).toBeGreaterThanOrEqual(positions[i - 1] ?? 0);
      }
    }
  });

  it("questions are linked to findings and ordered by rank", () => {
    for (const [index, raw] of CORPUS.entries()) {
      const analysis = analyses[index];
      if (analysis === undefined) throw new Error("missing analysis");
      const review = deriveReview(analysis, EMPTY_EDITS);
      for (let i = 1; i < review.questions.length; i += 1) {
        expect((review.questions[i]?.rank ?? 0)).toBeGreaterThanOrEqual(review.questions[i - 1]?.rank ?? 0);
      }
      const ids = new Set(analysis.findings.map((f) => f.id));
      for (const question of review.questions) {
        expect(question.findingIds.length).toBeGreaterThan(0);
        for (const id of question.findingIds) expect(ids.has(id)).toBe(true);
      }
      void raw;
    }
  });
});

describe("conservative by construction", () => {
  it("does extract: clear requests produce confirmed findings", () => {
    for (const raw of [BAKERY, CLINIC, "Add a contact form.", "Two pages: Home, Contact."]) {
      const confirmed = analyzeRequest(raw).findings.filter((f) => f.status === "Confirmed");
      expect(confirmed.length, raw).toBeGreaterThan(0);
    }
  });

  it("never turns tentative, conditional, alternative or excluded work into a task", () => {
    const open = [
      "Maybe add payments later.",
      "Maybe blog later.",
      "If time permits, add a gallery.",
      "A booking form or a phone link.",
      "No online payments.",
      "I don't need a blog but I need a contact form.",
    ];
    for (const raw of open) {
      const review = deriveReview(analyzeRequest(raw), EMPTY_EDITS);
      const rows = review.checklist.map((row) => row.text.toLowerCase()).join(" | ");
      expect(rows, raw).not.toMatch(/payment|blog|gallery|booking form|phone link/);
    }
  });

  it("never puts a client-supplied asset or an exclusion on the checklist", () => {
    for (const analysis of analyses) {
      const review = deriveReview(analysis, EMPTY_EDITS);
      for (const row of review.checklist) {
        expect(row.text.toLowerCase()).not.toMatch(/^logo$|^text$|photograph|excluded/);
        const source = analysis.findings.find((f) => f.id === row.sourceId);
        expect(source?.status).toBe("Confirmed");
        expect(["pages", "feature", "hosting"]).toContain(source?.kind);
      }
    }
  });

  it("never invents a year", () => {
    for (const [index, raw] of CORPUS.entries()) {
      const review = deriveReview(analyses[index] ?? analyzeRequest(""), EMPTY_EDITS);
      const years = (JSON.stringify(review).match(/\b(19|20)\d\d\b/g) ?? []).map(Number);
      const stated = (raw.match(/\b(19|20)\d\d\b/g) ?? []).map(Number);
      for (const year of years) expect(stated, `${raw}: ${year}`).toContain(year);
    }
  });

  it("keeps the original identical after review, edits and a recorded reply", () => {
    const analysis = analyzeRequest(BAKERY);
    const timing = analysis.findings.find((f) => f.kind === "timing");
    const review = deriveReview(analysis, {
      ...EMPTY_EDITS,
      corrections: { [analysis.findings.find((f) => f.kind === "pages")?.id ?? ""]: { correctedStatus: "Unclear", provenance: "user_edit" } },
      notes: { [timing?.id ?? ""]: { text: "launch 20 May", source: "Client email", provenance: "user_recorded_clarification" } },
      fields: { acceptance: "Changed" },
    });
    expect(review.items.length).toBe(analysis.findings.length);
    expect(JSON.stringify(analyzeRequest(BAKERY))).toBe(JSON.stringify(analysis));
    const machine: MachineFinding | undefined = analysis.findings.find((f) => f.kind === "timing");
    expect(machine?.sourceQuote).toBe("ASAP");
  });

  it("works with leading and trailing whitespace and punctuation", () => {
    const raw = "  \n  Build a website for my bakery.  \n ";
    const analysis: Analysis = analyzeRequest(raw);
    const objective = analysis.findings.find((f) => f.kind === "objective");
    expect(raw.slice(objective?.offsets?.[0] ?? -1, objective?.offsets?.[1] ?? -1)).toBe("website for my bakery");
  });
});
