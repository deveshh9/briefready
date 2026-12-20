/**
 * Shared helpers for the engine tests.
 */
import { analyzeRequest, initialReview } from "../src/engine/analyze";
import type { FindingDetails, MachineFinding, ReviewItem, ReviewState } from "../src/engine/types";

/** The review as a user first sees it, before any change. */
export function reviewOf(text: string): ReviewState {
  return initialReview(analyzeRequest(text));
}

export function itemsWith(review: ReviewState, status: ReviewItem["currentStatus"]): ReviewItem[] {
  return review.items.filter((item) => item.currentStatus === status);
}

export function summaries(review: ReviewState, status: ReviewItem["currentStatus"]): string[] {
  return itemsWith(review, status).map((item) => item.summary);
}

export function quotes(review: ReviewState, status: ReviewItem["currentStatus"]): Array<string | null> {
  return itemsWith(review, status).map((item) => item.sourceQuote);
}

export function briefLines(review: ReviewState): string[] {
  return review.brief.map((field) => `${field.label}: ${field.text}`);
}

export function briefText(review: ReviewState, label: string): string | undefined {
  return review.brief.find((field) => field.label === label)?.text;
}

export function checklistText(review: ReviewState): string[] {
  return review.checklist.map((row) => row.text);
}

export function questionTexts(review: ReviewState): string[] {
  return review.questions.map((question) => question.text);
}

/** The single finding that satisfies a predicate. Fails the test if there is not exactly one. */
export function one<T>(items: readonly T[], predicate: (item: T) => boolean, label: string): T {
  const found = items.filter(predicate);
  if (found.length !== 1) {
    throw new Error(`Expected exactly one ${label}, found ${found.length}`);
  }
  return found[0] as T;
}

export function findingOf(review: ReviewState, predicate: (item: ReviewItem) => boolean, label: string): ReviewItem {
  return one(review.items, predicate, label) as ReviewItem;
}

/** Machine findings of one kind, with the kind's own fields available. */
export function byKind<K extends MachineFinding["kind"]>(
  findings: readonly MachineFinding[],
  kind: K,
): Array<MachineFinding & Extract<FindingDetails, { kind: K }>> {
  return findings.filter(
    (finding): finding is MachineFinding & Extract<FindingDetails, { kind: K }> =>
      finding.kind === kind,
  );
}
