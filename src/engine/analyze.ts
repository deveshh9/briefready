/**
 * The engine entry point: `analyzeRequest(raw)` is a pure function.
 *
 *   Pasted text -> validated by the caller -> units and clauses with exact
 *   positions -> candidates checked against their scope -> open-decision
 *   checks -> findings in a fixed order -> ranked questions.
 *
 * The same input and rule set always give the same result and ordering.
 */
import type { MachineFinding, ReviewItem } from "./types";
import { splitClauses, splitUnits } from "./segment";
import { extractFindings } from "./extract";
import { openDecisions } from "./decide";
import { buildQuestions } from "./questions";
import { deriveReview } from "./assemble";
import { EMPTY_EDITS } from "./edits";
import { RULES_VERSION } from "./rules";
import type { Analysis } from "./types";

/** Order the open-decision checks appear in the Missing group. */
const MISSING_ORDER = ["objective", "purpose", "pages", "features", "timing", "form_details", "content", "acceptance"];

function missingRank(key: string): number {
  const head = key.split("@")[0] ?? key;
  return MISSING_ORDER.indexOf(head) === -1 ? MISSING_ORDER.length : MISSING_ORDER.indexOf(head);
}

/** Confirmed, then Unclear, then Missing; each in document or checklist order. */
export function orderFindings(findings: readonly MachineFinding[]): MachineFinding[] {
  return [...findings].sort((a, b) => {
    const group = ["Confirmed", "Unclear", "Missing"].indexOf(a.status) - ["Confirmed", "Unclear", "Missing"].indexOf(b.status);
    if (group !== 0) return group;
    const aKey = a.offsets === null ? 1e9 + missingRank(a.decisionKey) : a.offsets[0];
    const bKey = b.offsets === null ? 1e9 + missingRank(b.decisionKey) : b.offsets[0];
    return aKey - bKey || a.id.localeCompare(b.id);
  });
}

/**
 * Safety net: a source-backed finding is only shown when its quote is an
 * exact slice of the original at its stored position. If a rule ever produced
 * a wrong range, the finding is dropped rather than shown with a guessed
 * highlight. Tests assert that nothing is ever dropped.
 */
export function quoteIsExact(finding: MachineFinding, raw: string): boolean {
  if (finding.status === "Missing") return finding.sourceQuote === null && finding.offsets === null;
  if (finding.offsets === null) return false;
  return raw.slice(finding.offsets[0], finding.offsets[1]) === finding.sourceQuote;
}

export function analyzeRequest(raw: string): Analysis {
  const units = splitUnits(raw);
  const clauses = splitClauses(units);
  const extracted = extractFindings(raw, units, clauses);
  const verified = extracted.filter((finding) => quoteIsExact(finding, raw));
  const findings = orderFindings([...verified, ...openDecisions(verified)]);
  const machineItems: ReviewItem[] = findings.map((finding) => ({
    ...finding,
    currentStatus: finding.status,
  }));
  return {
    raw,
    units,
    clauses,
    findings,
    questions: buildQuestions(machineItems, {}),
    rulesVersion: RULES_VERSION,
  };
}

/** The review as it stands before any user change. */
export function initialReview(analysis: Analysis) {
  return deriveReview(analysis, EMPTY_EDITS);
}
