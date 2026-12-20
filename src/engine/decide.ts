/**
 * Open decisions: stage F of the plan.
 *
 * Compares what was found with a short checklist of decisions a website
 * request has to settle, and adds a Missing finding for each one the request
 * does not answer. A Missing finding is a prompt to check, never proof that
 * the writer omitted something: it carries no quote by construction.
 *
 * The checklist: what is being built and why, which pages, what the site must
 * do, the deadline, form details (only when a form is confirmed), who supplies
 * content the client has not covered, and the definition of done.
 */
import type { FindingDetails, MachineFinding } from "./types";
import { DETAIL_PAGES } from "./rules";
import { joinAnd, missingFinding } from "./extract";

/** Help shown with every Missing finding. */
export const MISSING_HELP = "Not identified in this request — please review.";

function ofKind<K extends FindingDetails["kind"]>(
  findings: readonly MachineFinding[],
  kind: K,
): Array<MachineFinding & Extract<FindingDetails, { kind: K }>> {
  return findings.filter(
    (finding): finding is MachineFinding & Extract<FindingDetails, { kind: K }> =>
      finding.kind === kind,
  );
}

/** Adds one Missing finding for every decision the request leaves unanswered. */
export function openDecisions(findings: readonly MachineFinding[]): MachineFinding[] {
  const added: MachineFinding[] = [];
  const objective = ofKind(findings, "objective")[0];
  const confirmedFeatures = ofKind(findings, "feature").filter(
    (finding) => finding.status === "Confirmed",
  );
  const confirmedPages = ofKind(findings, "pages")
    .filter((finding) => finding.status === "Confirmed")
    .flatMap((finding) => finding.pages.map((page) => page.name));
  const provided = ofKind(findings, "client_assets")
    .filter((finding) => finding.status === "Confirmed")
    .flatMap((finding) => finding.assets);

  if (objective === undefined) {
    added.push(
      missingFinding("objective", {
        category: "objective",
        ruleId: "check.objective",
        summary: "What website is being requested",
        reviewReason:
          "The rules did not recognise a request for a website in this text. Read the original yourself; the wording may be unfamiliar to the rules.",
        decisionKey: "objective",
        details: { kind: "objective", subject: null, noun: "website" },
      }),
    );
  } else if (objective.status === "Confirmed" && objective.subject === null) {
    added.push(
      missingFinding("purpose", {
        category: "objective",
        ruleId: "check.purpose",
        summary: "What the website is for",
        reviewReason:
          "A website is requested, but the request does not say what it is for. That shapes every later decision.",
        decisionKey: "purpose",
        details: { kind: "objective", subject: null, noun: objective.noun },
      }),
    );
  }

  if (ofKind(findings, "pages").length === 0) {
    added.push(
      missingFinding("pages", {
        category: "deliverable",
        ruleId: "check.pages",
        summary: "Page scope: which pages the site should have",
        reviewReason:
          "No page names or page count were recognised. Nothing is added to the checklist for pages until this is known.",
        decisionKey: "pages",
        details: { kind: "pages", pages: [], statedCount: null, countWord: null },
      }),
    );
  }

  if (objective !== undefined && confirmedFeatures.length === 0) {
    added.push(
      missingFinding("features", {
        category: "feature",
        ruleId: "check.features",
        summary: "Required features: what the site should let visitors do",
        reviewReason:
          "No feature was confirmed. A site can be information only, so this asks what is wanted rather than assuming a form or anything else.",
        decisionKey: "features",
        details: { kind: "features" },
      }),
    );
  }

  if (ofKind(findings, "timing").length === 0) {
    added.push(
      missingFinding("timing", {
        category: "date",
        ruleId: "check.timing",
        summary: "Deadline",
        reviewReason:
          "No date or timing wording was recognised. The rules never fill in a date.",
        decisionKey: "timing",
        details: { kind: "timing", issue: null, wordings: [], urgent: false },
      }),
    );
  }

  // Details are asked only for forms the request actually confirms.
  for (const form of confirmedFeatures.filter((finding) => finding.needsDetails === "form")) {
    const start = form.offsets?.[0] ?? 0;
    added.push(
      missingFinding(`form_details@${start}`, {
        category: "feature",
        ruleId: "check.form_details",
        summary: `${form.name.replace(/^\w/, (c) => c.toUpperCase())} fields and submission destination`,
        reviewReason: `The request asks for a ${form.name} but does not say which fields it needs or where submissions should go. No server or database is assumed.`,
        decisionKey: `form_details@${start}`,
        details: { kind: "form_details", formName: form.name, formStart: start },
      }),
    );
  }

  // Who supplies content. A logo commitment does not settle anything else.
  const hasText = provided.includes("Text");
  const hasPhotos = provided.includes("Photographs");
  const needed: Array<{ short: string; long: string }> = [];
  if (!hasText) needed.push({ short: "text", long: "website text" });
  for (const name of confirmedPages) {
    const details = `${name.toLowerCase()} details`;
    if (DETAIL_PAGES.includes(name) && !hasText && !provided.includes(`${name} details`)) {
      if (!needed.some((item) => item.short === details)) needed.push({ short: details, long: details });
    }
  }
  if (!hasPhotos) needed.push({ short: "photos", long: "photographs" });
  if (needed.length > 0) {
    const beyond = provided.length > 0 ? ` beyond the ${joinAnd(provided.map((label) => label.toLowerCase()))}` : "";
    added.push(
      missingFinding("content", {
        category: "responsibility",
        ruleId: "check.content",
        summary: `Who supplies ${joinAnd(needed.map((item) => item.long))}${beyond}`,
        reviewReason:
          provided.length > 0
            ? `The request says the client provides ${joinAnd(provided.map((label) => `the ${label.toLowerCase()}`))}. It does not say who supplies ${joinAnd(needed.map((item) => `the ${item.long}`))}.`
            : `The request does not say who supplies ${joinAnd(needed.map((item) => `the ${item.long}`))}.`,
        decisionKey: "content",
        details: {
          kind: "content",
          needed: needed.map((item) => item.short),
          provided,
        },
      }),
    );
  }

  if (ofKind(findings, "acceptance").length === 0) {
    added.push(
      missingFinding("acceptance", {
        category: "acceptance",
        ruleId: "check.acceptance",
        summary: "Acceptance criteria or definition of done",
        reviewReason:
          "No wording about what must be checked or approved was recognised. Without it, there is no agreed point at which the work is finished.",
        decisionKey: "acceptance",
        details: { kind: "acceptance", condition: null },
      }),
    );
  }

  return added;
}
