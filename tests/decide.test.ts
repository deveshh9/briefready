/**
 * Open decisions and question ranking: stages F and G.
 * Covers fewer than five, exactly five and more than five questions,
 * expansion data, ranking, deduplication, combined gaps and settled fields.
 */
import { describe, expect, it } from "vitest";
import { BAKERY } from "./fixtures";
import { questionTexts, reviewOf, summaries } from "./helpers";

describe("how many questions", () => {
  it("asks exactly five for the bakery example, and no more", () => {
    expect(questionTexts(reviewOf(BAKERY))).toHaveLength(5);
  });

  it("asks fewer than five when more is settled", () => {
    const review = reviewOf(
      "Build a website for my cafe. Include Home and Contact pages. I will provide all text and photos. Please finish by 20 May 2027. The site is done when I approve the home page.",
    );
    expect(questionTexts(review)).toEqual(["What should the website let visitors do, if anything?"]);
  });

  it("asks more than five when more is open, in a stable order", () => {
    const review = reviewOf(
      "Build a website quickly. Two pages: Home, About, Contact. Maybe a blog. A booking form or a phone link.",
    );
    expect(questionTexts(review)).toEqual([
      "The request says two pages but lists Home, About and Contact. Which pages should the website have?",
      "Which do you want: booking form or phone link?",
      "What is the website for, and what should it let visitors do?",
      "What exact delivery date is required?",
      "Do you want the blog included in this project, or left out?",
      "Who will provide the website text and photographs?",
      "What must be checked or approved before the website is considered complete?",
    ]);
  });

  it("combines two closely related gaps into one question", () => {
    const review = reviewOf("Build a website quickly.");
    const merged = review.questions.find((question) => /what is the website for/i.test(question.text));
    expect(merged?.text).toBe("What is the website for, and what should it let visitors do?");
    // It stands for both open items.
    expect(merged?.findingIds).toHaveLength(2);
  });

  it("asks only about the purpose when the site must do something else", () => {
    expect(questionTexts(reviewOf("Build a website. Add a contact form."))).toContain("What is the website for?");
  });
});

describe("ranking", () => {
  it("puts an urgent deadline first, ahead of an inferred gap", () => {
    const review = reviewOf(
      "Build a website for my cafe. Include Home and Contact pages. I will provide all text and photos. Please finish ASAP. The site is done when I approve the home page.",
    );
    expect(questionTexts(review)).toEqual([
      "What exact delivery date is required?",
      "What should the website let visitors do, if anything?",
    ]);
  });

  it("puts a page-count conflict and an ambiguous date ahead of wording that is merely unclear", () => {
    const review = reviewOf(
      "Build a modern website for my studio. Two pages: Home, About, Contact. Finish by 04/05/2027. I will provide the logo.",
    );
    expect(questionTexts(review).slice(0, 2)).toEqual([
      "The request says two pages but lists Home, About and Contact. Which pages should the website have?",
      "What exact delivery date is required?",
    ]);
    expect(questionTexts(review)[2]).toBe('What visual references or style would define "modern"?');
  });

  it("puts a missing deadline and missing page scope ahead of an unclear style word", () => {
    const review = reviewOf("Build a modern website for my studio. I will provide the logo.");
    expect(questionTexts(review).slice(0, 3)).toEqual([
      "Which pages should the website have?",
      "What exact delivery date is required?",
      'What visual references or style would define "modern"?',
    ]);
  });

  it("asks about hosting and budget only when the request raises them, and last", () => {
    const hosting = reviewOf("Build a website for my shop. Include Home and Contact pages. I will provide all text and photos. Finish by 20 May 2027. Done when I approve the home page. Add a contact form. I also need hosting.");
    expect(questionTexts(hosting).at(-1)).toBe("Who will arrange and pay for hosting and the domain?");
    const budget = reviewOf("Build a website for my shop. Include Home and Contact pages. I will provide all text and photos. Finish by 20 May 2027. Done when I approve the home page. Add a contact form. How much will it cost?");
    expect(questionTexts(budget).at(-1)).toBe("What budget range do you have in mind?");
  });

  it("asks nothing about hosting or budget when the request does not mention them", () => {
    expect(questionTexts(reviewOf(BAKERY)).join(" ")).not.toMatch(/hosting|domain|budget/i);
  });

  it("asks nothing about hosting when the client already has it, and records a stated budget", () => {
    const settled = reviewOf(
      "Build a website for my shop. Include Home and Contact pages. I will provide all text and photos. Finish by 20 May 2027. Done when I approve the home page. I already have hosting and the domain. My budget is ₹20,000.",
    );
    expect(questionTexts(settled).join(" ")).not.toMatch(/hosting|budget/i);
    expect(summaries(settled, "Confirmed")).toContain("The client already has hosting or the domain");
    expect(summaries(settled, "Confirmed")).toContain("Budget: ₹20,000 (as stated)");
  });

  it("adds deployment to the checklist only when the builder is asked to deploy", () => {
    const review = reviewOf("Build a website for my shop and host it for me.");
    expect(review.checklist.map((row) => row.text)).toContain("Deploy the website");
    expect(reviewOf(BAKERY).checklist.map((row) => row.text)).not.toContain("Deploy the website");
  });
});

describe("deduplication", () => {
  it("does not ask the same thing twice for two open items", () => {
    const review = reviewOf("Maybe add a blog. Maybe add another blog later.");
    expect(questionTexts(review).filter((q) => /blog/i.test(q))).toHaveLength(1);
  });

  it("links every question to the open item it addresses", () => {
    const review = reviewOf(BAKERY);
    for (const question of review.questions) {
      expect(question.findingIds.length).toBeGreaterThan(0);
      for (const id of question.findingIds) {
        const item = review.items.find((candidate) => candidate.id === id);
        expect(item?.currentStatus).not.toBe("Confirmed");
      }
    }
  });
});
