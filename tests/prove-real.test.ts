/**
 * "Prove this is real." The bakery example is changed in the ways the plan
 * asks for. Nothing about the first request may leak into the second, and
 * the outputs must follow the new wording rather than a script.
 */
import { describe, expect, it } from "vitest";
import { BAKERY } from "./fixtures";
import {
  briefText,
  checklistText,
  findingOf,
  questionTexts,
  quotes,
  reviewOf,
  summaries,
} from "./helpers";

describe("a different business, page, order, deadline and no form", () => {
  const FLORIST =
    "Please finish by 20 May 2027. I will provide the logo. Include Home, Pricing and Contact pages. Build a modern website for my florist.";
  const review = reviewOf(FLORIST);

  it("follows the new wording", () => {
    expect(briefText(review, "Project")).toBe("Florist website");
    expect(briefText(review, "Pages")).toBe("Home, Pricing, Contact");
    expect(checklistText(review)).toEqual(["Home page", "Pricing page", "Contact page"]);
    expect(briefText(review, "Deadline")).toMatch(/^20 May 2027/);
    expect(briefText(review, "Visual direction")).toBe('To be confirmed (request states "modern")');
  });

  it("drops the form everywhere", () => {
    expect(review.items.some((item) => item.kind === "feature")).toBe(false);
    expect(questionTexts(review).join(" ")).not.toMatch(/form|submissions/i);
  });

  it("asks only about what is still open, with the new page named", () => {
    expect(questionTexts(review)).toEqual([
      'What visual references or style would define "modern"?',
      "What should the website let visitors do, if anything?",
      "Who will provide the website text, pricing details, and photographs?",
      "What must be checked or approved before the website is considered complete?",
    ]);
  });

  it("carries nothing over from the bakery example", () => {
    const everything = JSON.stringify(review).toLowerCase();
    for (const stray of ["bakery", "menu", "contact form", "asAP".toLowerCase()]) {
      expect(everything).not.toContain(stray);
    }
    // The same request gives the same answers every time.
    expect(JSON.stringify(reviewOf(FLORIST))).toBe(JSON.stringify(review));
  });
});

describe("when the client supplies everything", () => {
  const review = reviewOf(
    "Build a website for my bakery. Include Home, Menu and Contact pages. I will provide all text and photos.",
  );

  it("does not ask who will provide what has been identified", () => {
    expect(summaries(review, "Confirmed")).toContain("The client supplies the text and the photographs");
    expect(questionTexts(review).join(" ")).not.toMatch(/who will provide/i);
    expect(review.items.some((item) => item.kind === "content")).toBe(false);
    expect(briefText(review, "Remaining content ownership")).toBeUndefined();
  });

  it("asks only for what is still missing", () => {
    expect(questionTexts(review)).toEqual([
      "What exact delivery date is required?",
      "What should the website let visitors do, if anything?",
      "What must be checked or approved before the website is considered complete?",
    ]);
  });
});

describe("when the client supplies only the text", () => {
  it("asks only about the photographs", () => {
    const review = reviewOf("Build a website for my shop. I will provide the text.");
    expect(questionTexts(review).filter((q) => /who will provide/i.test(q))).toEqual([
      "Who will provide the photographs?",
    ]);
  });
});

describe("other ways of writing the same things", () => {
  it("reads a lowercase page list", () => {
    const review = reviewOf("build a website for my cafe with home, menu and contact pages");
    expect(summaries(review, "Confirmed")).toEqual(["Website for a cafe", "Home, Menu and Contact pages"]);
    expect(checklistText(review)).toEqual(["Home page", "Menu page", "Contact page"]);
  });

  it("reads a page list written as bullets under a label", () => {
    const raw = "Build a website for my bakery.\nPages:\n- Home\n- Menu\n- Contact\nAdd a blog.";
    const review = reviewOf(raw);
    const pages = findingOf(review, (item) => item.kind === "pages", "pages");
    expect(pages.currentStatus).toBe("Confirmed");
    if (pages.kind === "pages") {
      expect(pages.pages.map((page) => page.name)).toEqual(["Home", "Menu", "Contact"]);
      for (const page of pages.pages) {
        expect(raw.slice(page.offsets[0], page.offsets[1])).toBe(page.name.toLowerCase() === "home" ? "Home" : page.name);
      }
      // The group's own quote runs from the label to the last bullet, newlines included.
      expect(pages.sourceQuote).toBe("Pages:\n- Home\n- Menu\n- Contact");
    }
    expect(checklistText(review)).toEqual(["Home page", "Menu page", "Contact page", "Blog"]);
  });

  it("reads bullets that are whole sentences", () => {
    const raw = "- Include Home and Services pages\n- No online payments\n- I will provide all text and photos";
    const review = reviewOf(raw);
    expect(summaries(review, "Confirmed")).toEqual([
      "Home and Services pages",
      "Excluded: online payments",
      "The client supplies the text and the photographs",
    ]);
    expect(quotes(review, "Confirmed")).toEqual([
      "Home and Services pages",
      "No online payments",
      "I will provide all text and photos",
    ]);
  });

  it("keeps two occurrences of a phrase apart", () => {
    const raw = "Add a blog. Maybe add a blog later.";
    const review = reviewOf(raw);
    const blogs = review.items.filter((item) => item.kind === "feature");
    expect(blogs.map((blog) => blog.currentStatus)).toEqual(["Confirmed", "Unclear"]);
    // The first is the plain request; the second starts at the word that
    // makes it a possibility, so the highlight lands on the right occurrence.
    expect(blogs.map((blog) => blog.offsets?.[0])).toEqual([raw.indexOf("a blog"), raw.indexOf("Maybe")]);
    expect(blogs.map((blog) => blog.sourceQuote)).toEqual(["a blog", "Maybe add a blog later"]);
    for (const blog of blogs) {
      expect(raw.slice(blog.offsets?.[0] ?? -1, blog.offsets?.[1] ?? -1)).toBe(blog.sourceQuote);
    }
  });

  it("positions a quote correctly after an emoji, which is two code units", () => {
    const raw = "🎂 Build a website for my bakery. Include Home and Contact pages.";
    const objective = findingOf(reviewOf(raw), (item) => item.kind === "objective", "objective");
    expect(objective.offsets?.[0]).toBe(raw.indexOf("website"));
    expect(raw.slice(objective.offsets?.[0] ?? -1, objective.offsets?.[1] ?? -1)).toBe("website for my bakery");
  });

  it("keeps extra spaces and a line break inside a quote", () => {
    const raw = "  Build   a website for my\nbakery!!!   Include Home ,  Contact pages.  ";
    const review = reviewOf(raw);
    expect(quotes(review, "Confirmed")).toEqual(["website for my\nbakery", "Home ,  Contact pages"]);
    expect(briefText(review, "Project")).toBe("Bakery website");
    expect(briefText(review, "Pages")).toBe("Home, Contact");
  });

  it("finds the same findings when the sentences are reordered", () => {
    const reordered =
      "I will provide the logo. Please finish ASAP. Build a modern website for my bakery. Include Home, Menu and Contact pages and a contact form.";
    const a = reviewOf(BAKERY);
    const b = reviewOf(reordered);
    expect(b.counts).toEqual(a.counts);
    expect([...quotes(b, "Confirmed")].sort()).toEqual([...quotes(a, "Confirmed")].sort());
    expect([...quotes(b, "Unclear")].sort()).toEqual([...quotes(a, "Unclear")].sort());
    expect(questionTexts(b)).toEqual(questionTexts(a));
    // Document order is kept: the logo now comes first.
    expect(summaries(b, "Confirmed")[0]).toBe("The client supplies the logo");
  });

  it("names the new page when Menu is replaced", () => {
    const review = reviewOf(
      "Build a modern website for my dental clinic. Include Home, Services and Contact pages and a contact form. I will provide the logo. Please finish ASAP.",
    );
    expect(briefText(review, "Project")).toBe("Dental clinic website");
    expect(questionTexts(review)).toContain("Who will provide the website text, services details, and photographs?");
    expect(JSON.stringify(review).toLowerCase()).not.toContain("menu");
  });
});
