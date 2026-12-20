/**
 * Synthetic requests used by the tests.
 *
 * The expectations in the test files are written by hand from the plan. They
 * are never produced by running the engine. These fixtures evaluate rules;
 * they are not training data and no fixture receives special treatment in
 * the code.
 */

/** Acceptance example from the submitted proposal. */
export const BAKERY =
  "Build a modern website for my bakery. Include Home, Menu and Contact pages and a contact form. I will provide the logo. Please finish ASAP.";

/** Independent fresh-input check from the test plan. */
export const CLINIC =
  "Build a simple website for my clinic. Include Home and Services pages. No online payments. If time permits, add a blog. I will provide all text and photos. Please finish by 20 May 2027. The site is done when I approve the mobile layout.";

export const BUILD_MODERN_QUICKLY = "Build a modern website quickly";
