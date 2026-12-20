/**
 * "Cases the program must handle safely" from the plan, plus close variants.
 * Every expected outcome is written by hand from the plan's table. These test
 * general rules; they are not a lookup table for particular sentences.
 */
import { describe, expect, it } from "vitest";
import { analyzeRequest } from "../src/engine/analyze";
import {
  briefText,
  checklistText,
  findingOf,
  questionTexts,
  quotes,
  reviewOf,
  summaries,
} from "./helpers";

const confirmedQuotes = (text: string) => quotes(reviewOf(text), "Confirmed");
const allQuestions = (text: string) => questionTexts(reviewOf(text)).join(" | ");
const everything = (text: string) =>
  JSON.stringify(reviewOf(text)).toLowerCase();

describe('"Build a modern website quickly"', () => {
  const review = reviewOf("Build a modern website quickly");

  it("confirms only that a website is requested", () => {
    expect(summaries(review, "Confirmed")).toEqual(["A website is requested"]);
    expect(quotes(review, "Confirmed")).toEqual(["website"]);
  });

  it("leaves style and timing unclear, in the request's words", () => {
    expect(quotes(review, "Unclear")).toEqual(["modern", "quickly"]);
    expect(briefText(review, "Visual direction")).toBe('To be confirmed (request states "modern")');
    expect(briefText(review, "Deadline")).toBe('To be confirmed (request states "quickly")');
  });

  it("invents no pages, functions, asset owners or date", () => {
    expect(review.checklist).toEqual([]);
    for (const label of ["Pages", "Required features", "Definition of done"]) {
      expect(briefText(review, label)).toBe("To be confirmed");
    }
    // Content ownership is open, and says so rather than naming an owner.
    expect(briefText(review, "Remaining content ownership")).toMatch(/^To be confirmed/);
    expect(briefText(review, "Project")).toBe("Website. What it is for: To be confirmed");
    expect(everything("Build a modern website quickly")).not.toMatch(/20\d\d/);
  });

  it("does not add a second, missing deadline beside the unclear timing", () => {
    expect(summaries(review, "Missing").filter((s) => /deadline|timing/i.test(s))).toEqual([]);
    expect(allQuestions("Build a modern website quickly").match(/delivery date/g)).toHaveLength(1);
  });

  it("asks first what it is for and when it is needed, then about style, then the rest", () => {
    expect(questionTexts(review)).toEqual([
      "What is the website for, and what should it let visitors do?",
      "What exact delivery date is required?",
      "Which pages should the website have?",
      'What visual references or style would define "modern"?',
      "Who will provide the website text and photographs?",
      "What must be checked or approved before the website is considered complete?",
    ]);
  });
});

describe("vague design wording", () => {
  it('flags "simple", "clean" and "modern" when they describe the look', () => {
    const review = reviewOf("Build a clean and simple website for my studio.");
    const visual = findingOf(review, (item) => item.kind === "visual", "visual");
    expect(visual.currentStatus).toBe("Unclear");
    expect(visual.sourceQuote).toBe("clean and simple");
    expect(questionTexts(review)).toContain(
      'What visual references or style would define "clean and simple"?',
    );
    expect(reviewOf("Build a website for my shop. Make it modern.").items.find((i) => i.kind === "visual")?.sourceQuote).toBe("modern");
    expect(reviewOf("Build a website for my shop. Keep it clean.").items.find((i) => i.kind === "visual")?.sourceQuote).toBe("clean");
  });

  it("does not flag a vague word with nothing to describe", () => {
    expect(reviewOf("simple").items.some((item) => item.kind === "visual")).toBe(false);
  });

  it("does not treat ease of use as visual direction", () => {
    expect(reviewOf("Build a website. It should be simple to use.").items.some((item) => item.kind === "visual")).toBe(false);
  });

  it("keeps the rest of the sentence usable: a modern website is still a website", () => {
    const review = reviewOf("Build a modern website for my bakery.");
    expect(summaries(review, "Confirmed")).toEqual(["Website for a bakery"]);
  });
});

describe("optional ideas", () => {
  it('"Maybe add payments later" is an open choice, never confirmed work', () => {
    const review = reviewOf("Maybe add payments later.");
    const payments = findingOf(review, (item) => item.kind === "feature", "payments");
    expect(payments.currentStatus).toBe("Unclear");
    expect(payments.sourceQuote).toBe("Maybe add payments later");
    expect(review.checklist).toEqual([]);
    expect(review.items.some((item) => item.kind === "exclusion")).toBe(false);
    expect(review.items.some((item) => item.kind === "exclusion")).toBe(false);
    // The fragment names no website, so what the website is comes first; the
    // payments choice is asked once and never as confirmed work.
    expect(questionTexts(review).filter((q) => /payment/i.test(q))).toEqual([
      "Do you want the online payments included in this project, or left out?",
    ]);
  });

  it('"Maybe blog later" stays off the checklist', () => {
    const review = reviewOf("Maybe blog later.");
    expect(quotes(review, "Unclear")).toEqual(["Maybe blog later"]);
    expect(review.checklist).toEqual([]);
  });

  it("keeps a possibility apart from a real request in the next sentence", () => {
    const review = reviewOf("Maybe add payments later. Add a contact form.");
    expect(summaries(review, "Confirmed")).toEqual(["A contact form"]);
    expect(review.checklist.map((row) => row.text)).toEqual(["Contact form"]);
  });

  it('does not mistake a polite "could you" for uncertainty', () => {
    expect(summaries(reviewOf("Could you add a contact form?"), "Confirmed")).toEqual(["A contact form"]);
  });
});

describe("conditions", () => {
  it('"If time permits, add a gallery" keeps the condition and promises nothing', () => {
    const review = reviewOf("If time permits, add a gallery.");
    const gallery = findingOf(review, (item) => item.kind === "feature", "gallery");
    expect(gallery.currentStatus).toBe("Unclear");
    expect(gallery.sourceQuote).toBe("If time permits, add a gallery");
    expect(review.checklist).toEqual([]);
    expect(questionTexts(review).filter((q) => /gallery/i.test(q))).toEqual([
      "Do you want the gallery included for sure, or only if time permits?",
    ]);
  });

  it("handles the condition written afterwards", () => {
    const review = reviewOf("Add a gallery if time permits.");
    expect(quotes(review, "Unclear")).toEqual(["a gallery if time permits"]);
    expect(review.checklist).toEqual([]);
  });

  it('treats "if possible" as an open choice', () => {
    const review = reviewOf("Include a blog if possible.");
    expect(review.checklist).toEqual([]);
    expect(questionTexts(review).filter((q) => /blog/i.test(q))).toEqual([
      "Do you want the blog included in this project, or left out?",
    ]);
  });
});

describe("exclusions", () => {
  it('"No online payments" confirms the exclusion with the negation kept', () => {
    const review = reviewOf("No online payments.");
    const exclusion = findingOf(review, (item) => item.kind === "exclusion", "exclusion");
    expect(exclusion.currentStatus).toBe("Confirmed");
    expect(exclusion.sourceQuote).toBe("No online payments");
    expect(summaries(review, "Confirmed")).toEqual(["Excluded: online payments"]);
  });

  it("adds neither a payments task nor a missing-payments question", () => {
    expect(checklistText(reviewOf("No online payments."))).toEqual([]);
    expect(allQuestions("Build a website for my shop. Include Home and Contact pages. No online payments. I will provide all text and photos. Finish by 20 May 2027. Done when I approve the home page."))
      .not.toMatch(/payment/i);
  });

  it("keeps the exclusion and confirms the form separately", () => {
    const review = reviewOf("No online payments. Add a contact form.");
    expect(summaries(review, "Confirmed")).toEqual(["Excluded: online payments", "A contact form"]);
    expect(quotes(review, "Confirmed")).toEqual(["No online payments", "a contact form"]);
    expect(review.checklist.map((row) => row.text)).toEqual(["Contact form"]);
  });

  it("names a confirmed feature with the right article, or none for a plural", () => {
    expect(summaries(reviewOf("Add online payments."), "Confirmed")).toEqual(["Online payments"]);
    expect(summaries(reviewOf("Add social media links."), "Confirmed")).toEqual(["Social media links"]);
    expect(summaries(reviewOf("Add an image slider."), "Confirmed")).toEqual(["An image slider"]);
    expect(summaries(reviewOf("Add a blog."), "Confirmed")).toEqual(["A blog"]);
  });

  it("does not let one negative clause suppress a separate positive request", () => {
    const review = reviewOf("I don't need a blog but I need a contact form.");
    expect(quotes(review, "Confirmed")).toEqual(["I don't need a blog", "a contact form"]);
    expect(review.checklist.map((row) => row.text)).toEqual(["Contact form"]);
  });

  it('handles "is not needed" after the thing', () => {
    const review = reviewOf("A blog is not needed. Add a gallery.");
    expect(summaries(review, "Confirmed")).toEqual(["Excluded: blog", "A gallery"]);
    expect(quotes(review, "Confirmed")[0]).toBe("A blog is not needed");
  });

  it("groups several ruled-out things in one clause", () => {
    const review = reviewOf("I don't want a blog, online payments or a gallery.");
    expect(summaries(review, "Confirmed")).toEqual(["Excluded: blog, online payments and gallery"]);
    expect(quotes(review, "Confirmed")).toEqual(["I don't want a blog, online payments or a gallery"]);
  });

  it('does not read "not sure" as a ruling-out', () => {
    const review = reviewOf("I'm not sure about a blog. Add a gallery.");
    expect(review.items.some((item) => item.kind === "exclusion")).toBe(false);
    expect(quotes(review, "Confirmed")).toEqual(["a gallery"]);
  });

  it("does not read a trailing \"doesn't need a database\" as ruling out the form", () => {
    expect(confirmedQuotes("Add a contact form that doesn't need a database.")).toEqual(["a contact form"]);
  });

  it("records the exclusion as a boundary in the brief", () => {
    expect(briefText(reviewOf("No online payments."), "Constraints and exclusions")).toBe(
      'Excluded: online payments (request says "No online payments")',
    );
  });
});

describe("alternatives", () => {
  it('"A booking form or a phone link" asks which option; promises neither', () => {
    const review = reviewOf("A booking form or a phone link.");
    const choice = review.items.find((item) => item.kind === "feature");
    expect(choice?.currentStatus).toBe("Unclear");
    expect(choice?.sourceQuote).toBe("A booking form or a phone link");
    expect(review.checklist).toEqual([]);
    expect(questionTexts(review)[0]).toBe("Which do you want: booking form or phone link?");
    expect(review.items.filter((item) => item.kind === "feature")).toHaveLength(1);
  });

  it("works with 'either'", () => {
    expect(questionTexts(reviewOf("Either a booking form or a phone link."))[0]).toBe(
      "Which do you want: booking form or phone link?",
    );
  });

  it("keeps the choice open when the other option is not recognised", () => {
    const review = reviewOf("A booking form or just WhatsApp me.");
    expect(review.checklist).toEqual([]);
    expect(questionTexts(review)[0]).toMatch(/Which option do you want\?$/);
  });
});

describe("counts", () => {
  it('"Two pages: Home, About, Contact" flags the disagreement and commits nothing', () => {
    const review = reviewOf("Two pages: Home, About, Contact.");
    const pages = findingOf(review, (item) => item.kind === "pages", "pages");
    expect(pages.currentStatus).toBe("Unclear");
    expect(pages.sourceQuote).toBe("Two pages: Home, About, Contact");
    expect(review.checklist).toEqual([]);
    expect(questionTexts(review)[0]).toBe(
      "The request says two pages but lists Home, About and Contact. Which pages should the website have?",
    );
    expect(briefText(review, "Pages")).toBe(
      'To be confirmed (request states "Two pages: Home, About, Contact")',
    );
  });

  it("confirms a matching count as a control", () => {
    const review = reviewOf("Three pages: Home, About, Contact.");
    expect(quotes(review, "Confirmed")).toEqual(["Three pages: Home, About, Contact"]);
    expect(checklistText(review)).toEqual(["Home page", "About page", "Contact page"]);
    expect(reviewOf("2 pages: Home, Contact.").checklist.map((row) => row.text)).toEqual([
      "Home page",
      "Contact page",
    ]);
  });

  it("does not invent pages to fill a count", () => {
    const review = reviewOf("I need a 5 page website.");
    expect(review.checklist).toEqual([]);
    expect(questionTexts(review)).toContain("Which 5 pages should the website have?");
  });
});

describe("dates", () => {
  it('"ASAP" keeps the wording and gives no date', () => {
    const review = reviewOf("Please finish ASAP.");
    expect(quotes(review, "Confirmed")).toEqual([]);
    expect(quotes(review, "Unclear")).toEqual(["ASAP"]);
    expect(briefText(review, "Deadline")).toBe('To be confirmed (request states "ASAP")');
  });

  it('"Next Friday" is never turned into a calendar date', () => {
    const review = reviewOf("Please finish next Friday.");
    expect(quotes(review, "Confirmed")).toEqual([]);
    expect(briefText(review, "Deadline")).toBe('To be confirmed (request states "next Friday")');
    expect(JSON.stringify(review)).not.toMatch(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+\d/i);
  });

  it('"04/05/2027" asks for day/month clarification', () => {
    const review = reviewOf("Finish by 04/05/2027.");
    const timing = findingOf(review, (item) => item.kind === "timing", "timing");
    expect(timing.currentStatus).toBe("Unclear");
    expect(timing.sourceQuote).toBe("04/05/2027");
    expect(timing.reviewReason).toContain("4 May or 5 April");
    expect(questionTexts(review).filter((q) => /delivery date/i.test(q))).toEqual([
      "What exact delivery date is required?",
    ]);
  });

  it("reads a numeric date only when one number rules out the other order", () => {
    expect(quotes(reviewOf("Finish by 13/05/2027."), "Confirmed")).toEqual(["13/05/2027"]);
  });

  it('"Finish by 20 May 2027" records the date without a promise', () => {
    const review = reviewOf("Finish by 20 May 2027.");
    expect(quotes(review, "Confirmed")).toEqual(["20 May 2027"]);
    expect(briefText(review, "Deadline")).toBe(
      "20 May 2027 (the client's requested date; not a promise that it can be met)",
    );
    // A settled field raises no question about it.
    expect(questionTexts(review).filter((q) => /date|deliver|when/i.test(q))).toEqual([]);
  });

  it("keeps a missing year or day open", () => {
    expect(quotes(reviewOf("Finish by 20 May."), "Confirmed")).toEqual([]);
    expect(briefText(reviewOf("Finish by 20 May."), "Deadline")).toBe('To be confirmed (request states "20 May")');
    expect(briefText(reviewOf("Finish by May 2027."), "Deadline")).toBe('To be confirmed (request states "May 2027")');
  });

  it("does not resolve two different timings by taking the last one", () => {
    const review = reviewOf("Finish by 20 May 2027 and also by 04/05/2027.");
    const timings = review.items.filter((item) => item.kind === "timing");
    expect(timings).toHaveLength(1);
    expect(timings[0]?.currentStatus).toBe("Unclear");
    expect(review.items.filter((item) => item.kind === "timing" && item.status === "Confirmed")).toHaveLength(0);
    expect(questionTexts(review).filter((q) => /date/i.test(q))).toHaveLength(1);
  });

  it("keeps a clear date when the request also says it is urgent", () => {
    expect(quotes(reviewOf("Finish by 20 May 2027. I need it quickly."), "Confirmed")).toEqual(["20 May 2027"]);
  });
});

describe("a contact form", () => {
  it("confirms the form and leaves its details open together", () => {
    const review = reviewOf("Add a contact form.");
    expect(summaries(review, "Confirmed")).toEqual(["A contact form"]);
    expect(quotes(review, "Confirmed")).toEqual(["a contact form"]);
    expect(summaries(review, "Missing")).toContain("Contact form fields and submission destination");
    expect(review.checklist.map((row) => row.text)).toEqual(["Contact form"]);
    expect(questionTexts(review).filter((q) => /form/i.test(q))).toEqual([
      "What information should the contact form collect, and where should submissions go?",
    ]);
  });

  it("does not infer a server or a database", () => {
    const review = reviewOf("Add a contact form. Build a website for my cafe.");
    const text = summaries(review, "Confirmed").concat(review.checklist.map((row) => row.text)).join(" ").toLowerCase();
    expect(text).not.toMatch(/server|database|backend/);
  });

  it("asks nothing about a form that is not confirmed", () => {
    expect(allQuestions("Maybe add a contact form.")).not.toMatch(/submissions/);
  });
});

describe("client assets", () => {
  it('"I will provide the logo" is a client responsibility, not builder work', () => {
    const review = reviewOf("I will provide the logo. Build a website for my cafe. Include Home and Contact pages.");
    expect(summaries(review, "Confirmed")).toEqual([
      "The client supplies the logo",
      "Website for a cafe",
      "Home and Contact pages",
    ]);
    expect(checklistText(review)).toEqual(["Home page", "Contact page"]);
    const content = findingOf(review, (item) => item.kind === "content", "content");
    if (content.kind === "content") expect(content.needed).toEqual(["text", "photos"]);
  });

  it("does not assume text and photographs are covered by the logo", () => {
    expect(allQuestions("I will provide the logo. Build a website for my cafe.")).toMatch(
      /Who will provide the website text and photographs\?/,
    );
  });

  it('records "I have no logo" as open, not as an exclusion', () => {
    const review = reviewOf("I have no logo. Build a website for my cafe.");
    expect(summaries(review, "Unclear")).toEqual(["Who supplies the logo is not settled"]);
    expect(review.items.some((item) => item.kind === "exclusion")).toBe(false);
  });

  it('records "I will not provide the text" as open', () => {
    expect(summaries(reviewOf("I will not provide the text. Build a website for my shop."), "Unclear")).toEqual([
      "Who supplies the text is not settled",
    ]);
  });

  it("covers content the client names in other wording", () => {
    const review = reviewOf("Build a website for my shop. I'll send the photos and write the text.");
    expect(summaries(review, "Confirmed")).toContain("The client supplies the text and the photographs");
    expect(questionTexts(review).join(" ")).not.toMatch(/Who will provide/);
  });
});

describe("acceptance", () => {
  it('"Done when I approve the mobile layout" records the condition, not the approval', () => {
    const review = reviewOf("Done when I approve the mobile layout.");
    const acceptance = findingOf(review, (item) => item.kind === "acceptance", "acceptance");
    expect(acceptance.currentStatus).toBe("Confirmed");
    expect(acceptance.sourceQuote).toBe("Done when I approve the mobile layout");
    expect(acceptance.summary).toBe("Stated finish condition: I approve the mobile layout");
    expect(questionTexts(review).filter((q) => /complete|approve/i.test(q))).toEqual([]);
  });

  it("handles the condition written first", () => {
    expect(quotes(reviewOf("When I approve the mobile layout, the site is done."), "Confirmed")).toEqual([
      "When I approve the mobile layout, the site is done",
    ]);
  });

  it("handles an explicit definition", () => {
    expect(summaries(reviewOf("Definition of done: the home page loads in under two seconds."), "Confirmed")).toEqual([
      "Stated finish condition: the home page loads in under two seconds",
    ]);
  });
});

describe("unknown wording fails safely", () => {
  const inputs = [
    "Pls make me a internet page thingy asdf qwerty zzz",
    "😀😀😀",
    "<script>alert(1)</script>",
    "asdkjhaskjdh\n\n\t\taskdjhsakd",
    "Build a website for my <b onmouseover=x>bakery</b>. See https://example.com/my-cafe.",
  ];

  it("never throws and never confirms anything unsupported", () => {
    for (const input of inputs) {
      const analysis = analyzeRequest(input);
      expect(analysis.raw).toBe(input);
      const confirmed = analysis.findings.filter((finding) => finding.status === "Confirmed");
      for (const finding of confirmed) {
        // Anything confirmed must be a plain, exact quote of the request.
        expect(input.slice(finding.offsets?.[0] ?? -1, finding.offsets?.[1] ?? -1)).toBe(finding.sourceQuote);
      }
    }
  });

  it("still gives a way forward: the decision checklist as open items", () => {
    const review = reviewOf("Pls make me a internet page thingy asdf qwerty zzz");
    expect(review.counts.Confirmed).toBe(0);
    expect(questionTexts(review)[0]).toBe("What website do you need, and what is it for?");
    expect(review.questions.length).toBeGreaterThan(2);
  });

  it("treats markup as text and does not execute it", () => {
    const review = reviewOf("<script>alert(1)</script> Build a website for my <img src=x onerror=y> bakery.");
    expect(review.counts.Confirmed).toBe(1);
    expect(quotes(review, "Confirmed")).toEqual(["website for my <img src=x onerror=y> bakery"]);
  });
});
