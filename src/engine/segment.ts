/**
 * Segmentation: stage A and B of the plan.
 *
 * The original text is never changed. It is only cut into pieces that each
 * remember where they came from, as half-open ranges `[start, end)` in UTF-16
 * code units, so that `raw.slice(start, end)` gives back the exact text.
 *
 *   units   sentences and bullets (a soft-wrapped line continues its sentence)
 *   clauses pieces of a unit split at useful boundaries, keeping a leading
 *           condition tied to the clause it governs
 */
import type { Clause, ClauseRole, Unit, UnitKind } from "./types";
import {
  BULLET_RE,
  CLAUSE_SEPARATOR_RE,
  CONDITION_LEAD_RE,
  NEW_CLAUSE_START_RE,
  STRONG_SEPARATOR_RE,
} from "./rules";

/**
 * Sentence-ending punctuation, then any closing quotes, then whitespace or
 * the end of the line. Requiring what follows keeps "20.5.2027" in one piece.
 */
const SENTENCE_END_RE = /[.!?]+["'”’)]*(?=\s|$)/g;

/** Index just past the last non-space character in `[from, to)`, or `from`. */
function lastNonSpace(line: string, from: number, to: number): number {
  let end = to;
  while (end > from && /\s/.test(line[end - 1] ?? "")) end -= 1;
  return end;
}

/** Trims both ends of a range inside `text`. Returns null when nothing is left. */
export function trimSpan(
  text: string,
  start: number,
  end: number,
): readonly [number, number] | null {
  const slice = text.slice(start, end);
  const lead = slice.length - slice.trimStart().length;
  const kept = slice.trim();
  if (kept.length === 0) return null;
  return [start + lead, start + lead + kept.length];
}

/**
 * True when the sentence carries on after a dot, as in "approx. five pages".
 * Only a full stop gets this allowance: abbreviations never end in "!" or "?".
 * A closing quote, a capital or a digit after the dot ends the sentence.
 */
function continuesAfterDot(punctuation: string, rest: string): boolean {
  if (!punctuation.startsWith(".")) return false;
  const first = rest.trimStart().charAt(0);
  return first !== "" && first === first.toLowerCase() && first !== first.toUpperCase();
}

/** Where sentences end in `line`: the punctuation itself is not part of the sentence. */
function sentenceEnds(line: string, from: number): Array<{ start: number; end: number }> {
  const ends: Array<{ start: number; end: number }> = [];
  for (const match of line.matchAll(SENTENCE_END_RE)) {
    const start = match.index;
    const end = start + match[0].length;
    if (start < from) continue;
    if (continuesAfterDot(match[0], line.slice(end))) continue;
    ends.push({ start, end });
  }
  return ends;
}

/** Cuts the original into sentences and bullets without altering a character. */
export function splitUnits(raw: string): Unit[] {
  const spans: Array<{ kind: UnitKind; start: number; end: number }> = [];
  let openStart = -1;
  let openEnd = -1;
  let openKind: UnitKind = "sentence";

  const close = (): void => {
    if (openStart !== -1 && openEnd > openStart) {
      spans.push({ kind: openKind, start: openStart, end: openEnd });
    }
    openStart = -1;
  };

  let lineStart = 0;
  for (;;) {
    const newline = raw.indexOf("\n", lineStart);
    const lineStop = newline === -1 ? raw.length : newline;
    const lineEnd =
      lineStop > lineStart && raw[lineStop - 1] === "\r" ? lineStop - 1 : lineStop;
    const line = raw.slice(lineStart, lineEnd);

    const bullet = BULLET_RE.exec(line);
    const contentStart = bullet ? bullet[0].length : line.search(/\S/);

    if (contentStart === -1) {
      // A blank line ends whatever came before it.
      close();
    } else {
      // A bullet, the first text after a finished sentence, or a line after a
      // bullet starts a unit. Otherwise the line continues the unit still open
      // (a soft wrap in the middle of a sentence).
      if (bullet || openStart === -1 || openKind === "bullet") {
        close();
        openStart = lineStart + contentStart;
        openKind = bullet ? "bullet" : "sentence";
      }
      let cursor = contentStart;
      for (const boundary of sentenceEnds(line, contentStart)) {
        const before = lastNonSpace(line, cursor, boundary.start);
        if (before > cursor) openEnd = lineStart + before;
        close();
        const restStart = line.slice(boundary.end).search(/\S/);
        if (restStart === -1) {
          cursor = -1;
          break;
        }
        cursor = boundary.end + restStart;
        openStart = lineStart + cursor;
        openKind = "sentence";
      }
      if (cursor !== -1) {
        const last = lastNonSpace(line, cursor, line.length);
        if (last > cursor) openEnd = lineStart + last;
      }
    }

    if (newline === -1) break;
    lineStart = newline + 1;
  }
  close();

  return spans.map((span, index) => ({
    index,
    kind: span.kind,
    start: span.start,
    end: span.end,
    text: raw.slice(span.start, span.end),
  }));
}

/** Whether a colon is a real boundary and not part of a URL or a clock time. */
function colonIsBoundary(after: string): boolean {
  return !/^(?:\/\/|\d)/.test(after);
}

/** "Friday, 20 May 2027": a comma before a date keeps the date together. */
const DATE_LIKE_START_RE =
  /^[ \t]*(?:\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;

/** Cuts each unit into clauses. All positions are absolute, into the original. */
export function splitClauses(units: readonly Unit[]): Clause[] {
  const clauses: Clause[] = [];

  for (const unit of units) {
    const cuts: number[] = [0];
    for (const match of unit.text.matchAll(CLAUSE_SEPARATOR_RE)) {
      const separatorStart = match.index;
      const separatorEnd = separatorStart + match[0].length;
      const after = unit.text.slice(separatorEnd);
      const strong = STRONG_SEPARATOR_RE.test(match[0]);
      const isBoundary =
        strong ||
        (match[0] === ":"
          ? colonIsBoundary(after)
          : !DATE_LIKE_START_RE.test(after) && NEW_CLAUSE_START_RE.test(after));
      if (!isBoundary) continue;
      // A joining word such as "but" or "and" belongs to what follows it.
      cuts.push(/^\w/.test(match[0]) ? separatorStart : separatorEnd);
    }
    cuts.push(unit.text.length);

    const pieces: Array<readonly [number, number]> = [];
    for (let i = 0; i + 1 < cuts.length; i += 1) {
      const trimmed = trimSpan(unit.text, cuts[i] ?? 0, cuts[i + 1] ?? 0);
      if (trimmed !== null) pieces.push(trimmed);
    }

    let governed = false;
    pieces.forEach(([localStart, localEnd], index) => {
      const text = unit.text.slice(localStart, localEnd);
      // A leading "If …" clause is a condition only when something follows it.
      const role: ClauseRole =
        CONDITION_LEAD_RE.test(text) && index < pieces.length - 1
          ? "condition"
          : "statement";
      clauses.push({
        unitIndex: unit.index,
        index,
        role,
        governed,
        start: unit.start + localStart,
        end: unit.start + localEnd,
        text,
      });
      governed = role === "condition";
    });
  }

  return clauses;
}
