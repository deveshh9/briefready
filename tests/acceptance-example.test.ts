/**
 * The acceptance example from the submitted proposal, page 6.
 *
 * This is one synthetic request run through the same engine as every other
 * input. The expected review, brief excerpt, checklist and first five
 * questions are copied by hand from the plan. No rule knows this example.
 */
import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../src/engine/analyze";
import { BAKERY, CLINIC } from "./fixtures";
import {
  briefLines,
  briefText,
  checklistText,
  findingOf,
  one,
  questionTexts,
  quotes,
  reviewOf,
  summaries,
} from "./helpers";

describe("bakery acceptance example", () => {
  const review = reviewOf(BAKERY);

  it("finds 4 Confirmed, 2 Unclear and 3 Missing groups", () => {
    expect(review.counts).toEqual({ Confirmed: 4, Unclear: 2, Missing: 3 });
  });

  it("shows four confirmed findings with their exact evidence", () => {
    expect(summaries(review, "Confirmed")).toEqual([
      "Website for a bakery",
      "Home, Menu and Contact pages",
      "A contact form",
      "The client supplies the logo",
    ]);
    expect(quotes(review, "Confirmed")).toEqual([
      "website for my bakery",
      "Home, Menu and Contact pages",
      "a contact form",
      "I will provide the logo",
    ]);
  });

  it("keeps the three pages as one review group", () => {
    const pages = findingOf(review, (item) => item.kind === "pages", "pages finding");
    expect(pages.status).toBe("Confirmed");
    if (pages.kind === "pages") {
      expect(pages.pages.map((page) => page.name)).toEqual(["Home", "Menu", "Contact"]);
    }
  });

  it("shows two unclear findings, each with its wording", () => {
    expect(summaries(review, "Unclear")[0]).toMatch(/visual direction/i);
    expect(summaries(review, "Unclear")[1]).toMatch(/timing/i);
    expect(quotes(review, "Unclear")).toEqual(["modern", "ASAP"]);
  });

  it("shows three missing groups with no quotation at all", () => {
    const missing = summaries(review, "Missing");
    expect(missing[0]).toMatch(/contact form fields and submission destination/i);
    expect(missing[1]).toBe("Who supplies website text, menu details and photographs beyond the logo");
    expect(missing[2]).toMatch(/acceptance criteria or definition of done/i);
    for (const item of review.items.filter((candidate) => candidate.currentStatus === "Missing")) {
      expect(item.sourceQuote).toBeNull();
      expect(item.offsets).toBeNull();
    }
  });

  it("matches the editable draft excerpt from the plan", () => {
    expect(briefText(review, "Project")).toBe("Bakery website");
    expect(briefText(review, "Pages")).toBe("Home, Menu, Contact");
    expect(briefText(review, "Feature")).toBe(
      "Contact form. Fields and submission destination — To be confirmed",
    );
    expect(briefText(review, "Client-supplied asset")).toBe("Logo");
    expect(briefText(review, "Visual direction")).toBe('To be confirmed (request states "modern")');
    expect(briefText(review, "Deadline")).toBe('To be confirmed (request states "ASAP")');
    expect(briefText(review, "Remaining content ownership")).toBe(
      "To be confirmed (text, menu details, photos)",
    );
    expect(briefText(review, "Definition of done")).toBe("To be confirmed");
  });

  it("lists exactly the confirmed deliverables, with the form dependency on its row", () => {
    expect(checklistText(review)).toEqual(["Home page", "Menu page", "Contact page", "Contact form"]);
    const form = one(review.checklist, (row) => row.text === "Contact form", "form row");
    expect(form.dependencies.join(" ").toLowerCase()).toBe(
      "required fields and submission destination to be confirmed",
    );
  });

  it("keeps the client's logo off the builder checklist", () => {
    expect(review.checklist.map((row) => row.text).join(" ").toLowerCase()).not.toContain("logo");
  });

  it("adds nothing the request did not ask for", () => {
    const everything = JSON.stringify({
      brief: briefLines(review),
      checklist: checklistText(review),
      questions: questionTexts(review),
    }).toLowerCase();
    for (const invented of [
      "e-commerce", "ecommerce", "online ordering", "payment", "booking", "table",
      "admin", "dashboard", "seo", "analytics", "hosting", "framework", "budget",
      "database", "server", "2026", "2027",
    ]) {
      expect(everything).not.toContain(invented);
    }
  });

  it("asks the first five questions from the plan, in order", () => {
    expect(questionTexts(review)).toEqual([
      "What exact delivery date is required?",
      'What visual references or style would define "modern"?',
      "What information should the contact form collect, and where should submissions go?",
      "Who will provide the website text, menu details, and photographs?",
      "What must be checked or approved before the website is considered complete?",
    ]);
    expect(review.questions).toHaveLength(5);
  });

  it("gives each page its own exact position for click-to-source", () => {
    const pages = findingOf(review, (item) => item.kind === "pages", "pages finding");
    if (pages.kind !== "pages") throw new Error("not a pages finding");
    expect(pages.pages.map((page) => BAKERY.slice(page.offsets[0], page.offsets[1]))).toEqual([
      "Home",
      "Menu",
      "Contact",
    ]);
  });

  it("is deterministic: the same input and rules give the same result", () => {
    const first = JSON.stringify(analyzeRequest(BAKERY));
    const second = JSON.stringify(analyzeRequest(BAKERY));
    expect(second).toBe(first);
  });
});

describe("clinic fresh-input check (independent of the bakery example)", () => {
  const review = reviewOf(CLINIC);

  it("confirms the named pages, the exclusion, the assets, the date and the finish condition", () => {
    expect(summaries(review, "Confirmed")).toEqual([
      "Website for a clinic",
      "Home and Services pages",
      "Excluded: online payments",
      "The client supplies the text and the photographs",
      "Deadline: 20 May 2027 (requested date)",
      "Stated finish condition: I approve the mobile layout",
    ]);
    expect(quotes(review, "Confirmed")).toEqual([
      "website for my clinic",
      "Home and Services pages",
      "No online payments",
      "I will provide all text and photos",
      "20 May 2027",
      "done when I approve the mobile layout",
    ]);
  });

  it("leaves the blog tentative and the style vague", () => {
    const blog = findingOf(review, (item) => item.kind === "feature", "blog");
    expect(blog.currentStatus).toBe("Unclear");
    expect(blog.sourceQuote).toBe("If time permits, add a blog");
    const visual = findingOf(review, (item) => item.kind === "visual", "visual");
    expect(visual.sourceQuote).toBe("simple");
  });

  it("finds one open group: what the site must do", () => {
    expect(review.counts).toEqual({ Confirmed: 6, Unclear: 2, Missing: 1 });
    expect(summaries(review, "Missing")).toEqual([
      "Required features: what the site should let visitors do",
    ]);
  });

  it("does not import anything from the bakery example", () => {
    const everything = JSON.stringify({
      brief: briefLines(review),
      checklist: checklistText(review),
      questions: questionTexts(review),
    }).toLowerCase();
    for (const stray of ["menu", "form", "logo", "booking", "asap"]) {
      expect(everything).not.toContain(stray);
    }
    expect(review.questions.map((question) => question.text)).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/delivery date/i)]),
    );
  });

  it("adds no payment task and no deadline question", () => {
    expect(checklistText(review)).toEqual(["Home page", "Services page"]);
    expect(questionTexts(review).join(" ")).not.toMatch(/payment|date/i);
  });

  it("asks what the site needs to do, after the tentative blog and the vague style", () => {
    expect(questionTexts(review)).toEqual([
      "Do you want the blog included for sure, or only if time permits?",
      'What visual references or style would define "simple"?',
      "What should the website let visitors do, if anything?",
    ]);
  });

  it("records the exclusion as a boundary and the date without a promise", () => {
    expect(briefText(review, "Constraints and exclusions")).toBe(
      'Excluded: online payments (request says "No online payments")',
    );
    expect(briefText(review, "Deadline")).toBe(
      "20 May 2027 (the client's requested date; not a promise that it can be met)",
    );
    expect(briefText(review, "Definition of done")).toBe(
      "Done when I approve the mobile layout (a stated condition; approval has not been given yet)",
    );
    expect(briefText(review, "Open feature")).toBe(
      'Blog — To be confirmed (request states "If time permits, add a blog")',
    );
  });
});
