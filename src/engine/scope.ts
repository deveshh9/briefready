/**
 * Scope checks: stage D of the plan.
 *
 * A candidate is never judged on the matched words alone. This module looks at
 * the clause the candidate sits in and asks, in order:
 *
 *   1. Is it ruled out by a negating word?        "No online payments"
 *   2. Is it one of several offered options?      "a booking form or a phone link"
 *   3. Is it governed by a condition?             "If time permits, add a gallery"
 *   4. Is it only a possibility?                  "Maybe add payments later"
 *
 * Only a candidate that passes all four is left as a clear request. When the
 * rules cannot place a phrase reliably it says so instead of guessing.
 */
import type { Clause, Span } from "./types";
import {
  ALTERNATIVE_AFTER_RE,
  ALTERNATIVE_BEFORE_RE,
  CONDITION_TRAIL_RE,
  matchAll,
  NEGATION_MASK_RE,
  NEGATOR_RE,
  POST_NEGATION_RE,
  SOFT_CONDITION_RE,
  SUBJECT_COULD_RE,
  UNCERTAIN_RE,
} from "./rules";

/** Absolute `[start, end)` of a candidate inside the original. */
export type Mention = { readonly start: number; readonly end: number };

export type Scope =
  | { readonly kind: "confirmed" }
  | { readonly kind: "unscoped" }
  | {
      readonly kind: "negated";
      /** Start of the ruling-out wording. */
      readonly start: number;
      /** End of the ruling-out wording when it follows the mention. */
      readonly end: number | null;
    }
  | { readonly kind: "alternative" }
  | { readonly kind: "conditional"; readonly start: number; readonly condition: string }
  | { readonly kind: "optional"; readonly start: number };

function overlaps(a: Span, b: Span): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

/** The clause of a unit that contains a position. */
export function clauseFor(
  clauses: readonly Clause[],
  unitIndex: number,
  position: number,
): Clause | null {
  return (
    clauses.find(
      (clause) =>
        clause.unitIndex === unitIndex &&
        clause.start <= position &&
        position < clause.end,
    ) ?? null
  );
}

/** The clause that comes just before another clause of the same unit. */
export function clauseBefore(
  clauses: readonly Clause[],
  clause: Clause,
): Clause | null {
  return (
    clauses.find(
      (candidate) =>
        candidate.unitIndex === clause.unitIndex &&
        candidate.index === clause.index - 1,
    ) ?? null
  );
}

/** Wording such as "not sure" that contains a negator without ruling anything out. */
function maskedRanges(clause: Clause): Span[] {
  return matchAll(NEGATION_MASK_RE, clause.text).map(
    (match) =>
      [
        clause.start + (match.index ?? 0),
        clause.start + (match.index ?? 0) + match[0].length,
      ] as const,
  );
}

/**
 * A possibility word after the mention only counts when it directly follows
 * it: "add a blog later" is an option, "a form with maybe a file upload" is a
 * confirmed form.
 */
const TIGHT_GAP_RE = /^\s*(?:[a-z]{1,3}\s+){0,2}$/i;

export type ScopeOptions = {
  /**
   * False for findings whose own wording contains "when", such as a finish
   * condition ("done when I approve the layout"): that "when" is part of the
   * statement, not a condition hanging over a request.
   */
  readonly conditionMatters?: boolean;
};

/** Decides what the surrounding words do to a candidate. */
export function classifyMention(
  raw: string,
  clauses: readonly Clause[],
  unitIndex: number,
  mention: Mention,
  options: ScopeOptions = {},
): Scope {
  const conditionMatters = options.conditionMatters ?? true;
  const clause = clauseFor(clauses, unitIndex, mention.start);
  if (clause === null) return { kind: "unscoped" };

  const masked = maskedRanges(clause);
  const before = raw.slice(clause.start, mention.start);
  const after = raw.slice(mention.end, clause.end);

  // 1. Ruled out by a negating word earlier in the same clause.
  for (const match of matchAll(NEGATOR_RE, clause.text)) {
    const start = clause.start + (match.index ?? 0);
    const end = start + match[0].length;
    if (masked.some((range) => overlaps(range, [start, end]))) continue;
    if (end <= mention.start) return { kind: "negated", start, end: null };
  }
  // 1b. Ruled out by wording just after the mention: "a blog is not needed".
  const post = POST_NEGATION_RE.exec(after);
  if (post !== null) {
    return { kind: "negated", start: mention.start, end: mention.end + post[0].length };
  }

  // 2. One of several offered options. This is checked to the end of the
  //    sentence, not just the clause, because "a booking form or just call
  //    me" is still a choice even though "just" starts a new clause.
  const unitEnd = clauses.reduce(
    (latest, other) => (other.unitIndex === unitIndex ? Math.max(latest, other.end) : latest),
    clause.end,
  );
  if (
    ALTERNATIVE_AFTER_RE.test(raw.slice(mention.end, unitEnd)) ||
    ALTERNATIVE_BEFORE_RE.test(before)
  ) {
    return { kind: "alternative" };
  }

  // 3. Governed by a condition.
  const trail = conditionMatters ? CONDITION_TRAIL_RE.exec(clause.text) : null;
  const trailStart = trail === null ? -1 : clause.start + trail.index;
  let condition: string | null = null;
  let conditionStart = clause.start;
  if (!conditionMatters) {
    condition = null;
  } else if (clause.role === "condition") {
    condition = clause.text;
  } else if (clause.governed) {
    const previous = clauseBefore(clauses, clause);
    if (previous !== null && previous.role === "condition") {
      condition = previous.text;
      conditionStart = previous.start;
    }
  } else if (trailStart >= 0) {
    condition = raw.slice(trailStart, clause.end);
    conditionStart = trailStart;
  }
  if (condition !== null) {
    const cleaned = condition.trim().replace(/,$/, "").trim();
    if (SOFT_CONDITION_RE.test(cleaned)) {
      return { kind: "optional", start: conditionStart };
    }
    return { kind: "conditional", start: conditionStart, condition: cleaned };
  }

  // 4. Only a possibility.
  const markers = [
    ...matchAll(UNCERTAIN_RE, clause.text).map((match) => ({
      start: clause.start + (match.index ?? 0),
      end: clause.start + (match.index ?? 0) + match[0].length,
    })),
    ...matchAll(SUBJECT_COULD_RE, clause.text).map((match) => ({
      start: clause.start + (match.index ?? 0),
      end: clause.start + (match.index ?? 0) + match[0].length,
    })),
  ];

  const leading = markers.filter((marker) => marker.end <= mention.start);
  const trailing = markers.filter(
    (marker) =>
      marker.start >= mention.end &&
      TIGHT_GAP_RE.test(raw.slice(mention.end, marker.start)),
  );
  const relevant = leading.length > 0 ? leading : trailing;
  if (relevant.length > 0) {
    const start = Math.min(...relevant.map((marker) => marker.start));
    return { kind: "optional", start: Math.min(start, mention.start) };
  }

  return { kind: "confirmed" };
}
