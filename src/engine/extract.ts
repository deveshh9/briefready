/**
 * Candidate extraction: stages C and D of the plan.
 *
 * Everything here is a pure function of the original text. Rules find
 * candidates; the scope checker says what the surrounding words do to each
 * one; only then is a finding built. A finding never stores a quote that is
 * not an exact slice of the original.
 */
import type {
  Category,
  Clause,
  FindingDetails,
  MachineFinding,
  PageRef,
  Span,
  TimingIssue,
  Unit,
} from "./types";
import {
  ACCEPTANCE_DONE_WHEN_RE,
  ACCEPTANCE_EXPLICIT_RE,
  ACCEPTANCE_IS_DONE_WHEN_RE,
  ACCEPTANCE_WHEN_FIRST_RE,
  ALL_CONTENT_RE,
  ALTERNATIVE_BETWEEN_RE,
  ASSET_TERMS,
  BUILDER_HOSTS_RE,
  BUDGET_AMOUNT_RE,
  BUDGET_TOPIC_RE,
  CLIENT_HAS_HOSTING_RE,
  CLIENT_HAS_RE,
  CLIENT_LACKS_RE,
  CLIENT_PROVIDES_RE,
  DATE_DAY_MONTH_RE,
  DATE_DAY_MONTH_YEAR_RE,
  DATE_DAY_OF_MONTH_RE,
  DATE_MONTH_DAY_RE,
  DATE_MONTH_DAY_YEAR_RE,
  DATE_MONTH_ONLY_RE,
  DATE_MONTH_YEAR_RE,
  DATE_NUMERIC_FULL_RE,
  DATE_NUMERIC_SHORT_RE,
  FEATURE_RULES,
  FORM_FALSE_LEAD_RE,
  HAS_FALSE_LEAD_RE,
  HOSTING_TOPIC_RE,
  matchAll,
  MONTH_NAMES,
  PAGE_COUNT_RE,
  PAGE_LABEL_RE,
  PAGE_LIST_END_RE,
  PAGE_NAME_RE,
  PAGE_NOUN_FOLLOW_RE,
  PAGE_SEPARATOR_RE,
  RELATIVE_TIMING_RE,
  REQUEST_VERB_RE,
  STYLE_REQUEST_RE,
  SUBJECT_STOP_RE,
  URGENCY_RE,
  USABILITY_FOLLOW_RE,
  VAGUE_BEFORE_NOUN_RE,
  WEBSITE_NOUN_RE,
  canonicalPageName,
  cleanSubject,
  countValue,
} from "./rules";
import { classifyMention, clauseFor, type Scope } from "./scope";

/* ------------------------------------------------------------ helpers */

const capitalise = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** "a, b and c"; with `oxford`, "a, b, and c". */
export function joinAnd(items: readonly string[], oxford = false): string {
  const only = items[0];
  if (items.length === 1 || only === undefined) return only ?? "";
  const head = items.slice(0, -1).join(", ");
  const last = items[items.length - 1] ?? "";
  if (items.length === 2) return `${head} and ${last}`;
  return oxford ? `${head}, and ${last}` : `${head} and ${last}`;
}

/** "a, b or c" */
function joinOr(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} or ${items[items.length - 1] ?? ""}`;
}

function overlaps(a: Span, b: Span): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

function isInside(span: Span, consumed: readonly Span[]): boolean {
  return consumed.some((taken) => overlaps(taken, span));
}

/** Whether a global pattern has any match. `.test` on a global pattern is stateful. */
function hasMatch(pattern: RegExp, text: string): boolean {
  return matchAll(pattern, text).length > 0;
}

function isCapitalised(word: string): boolean {
  const first = word.charAt(0);
  return first !== first.toLowerCase();
}

function isPlural(word: string): boolean {
  return /s$/i.test(word) && !/(?:ss|us|is|news)$/i.test(word);
}

/** "a contact form", "an image slider", and no article before a plural such as "online payments". */
function withIndefiniteArticle(name: string): string {
  if (isPlural(name.split(" ").pop() ?? name)) return name;
  return (/^[aeiou]/i.test(name) ? "an " : "a ") + name;
}

/** End of the clause that contains a position. */
function clauseEndAt(clauses: readonly Clause[], unitIndex: number, position: number): number {
  return clauseFor(clauses, unitIndex, position)?.end ?? position;
}

function unitIndexAt(units: readonly Unit[], position: number): number {
  return units.find((unit) => unit.start <= position && position < unit.end)?.index ?? -1;
}

/** Local range of a match inside a unit's text. */
function localRange(match: RegExpExecArray): readonly [number, number] {
  const start = match.index ?? 0;
  return [start, start + match[0].length];
}

const ARTICLE_BEFORE_RE = /\b(?:a|an|the)\s+$/i;
const PRONOUN_BEFORE_RE = /\b(?:i|we|you|it|they)\s+$/i;

/** Widens a match to include a leading article, so the quote reads "a contact form". */
function withArticle(text: string, start: number, end: number): readonly [number, number] {
  const article = ARTICLE_BEFORE_RE.exec(text.slice(0, start));
  return article === null ? [start, end] : [start - article[0].length, end];
}

/** Widens ruling-out wording to include a subject, so it reads "I don't need a blog". */
function withPronoun(text: string, start: number): number {
  const pronoun = PRONOUN_BEFORE_RE.exec(text.slice(0, start));
  return pronoun === null ? start : start - pronoun[0].length;
}

/* ------------------------------------------------------------ building */

type Core = {
  readonly category: Category;
  readonly ruleId: string;
  readonly summary: string;
  readonly reviewReason: string;
  readonly decisionKey: string;
  readonly details: FindingDetails;
};

function sourceFinding(
  key: string,
  raw: string,
  span: Span,
  core: Core,
  status: "Confirmed" | "Unclear",
): MachineFinding {
  const [start, end] = span;
  return {
    id: `${key}@${start}`,
    category: core.category,
    summary: core.summary,
    ruleId: core.ruleId,
    reviewReason: core.reviewReason,
    decisionKey: core.decisionKey,
    linkedQuestionId: `q_${core.decisionKey}`,
    provenance: "original_request",
    status,
    sourceQuote: raw.slice(start, end),
    offsets: [start, end],
    ...core.details,
  };
}

/** A Missing finding. It has no quote and no position by construction. */
export function missingFinding(key: string, core: Core): MachineFinding {
  return {
    id: `missing_${key}`,
    category: core.category,
    summary: core.summary,
    ruleId: core.ruleId,
    reviewReason: core.reviewReason,
    decisionKey: key,
    linkedQuestionId: `q_${key}`,
    provenance: "original_request",
    status: "Missing",
    sourceQuote: null,
    offsets: null,
    ...core.details,
  };
}

function scopeReason(scope: Scope): string {
  switch (scope.kind) {
    case "alternative":
      return "The request offers a choice here instead of committing to one option. Do not promise both. Ask which one is wanted.";
    case "conditional":
      return `The request attaches the condition "${scope.condition}". Until it is known whether the condition holds, this is not promised work.`;
    case "optional":
      return "The wording makes this a possibility rather than a request. It stays out of confirmed work until the client decides.";
    case "unscoped":
      return "The rules could not place this phrase reliably. Check it against the original.";
    default:
      return "This needs review.";
  }
}

/* --------------------------------------------------------------- pages */

type PageCandidate = {
  /** Unit the names are in; used to find their clause. */
  readonly unitIndex: number;
  /** The whole candidate, including any "Two pages:" and the "pages" noun. */
  span: Span;
  /** Just the names. */
  readonly names: Span;
  readonly pages: readonly PageRef[];
  statedCount: number | null;
  countWord: string | null;
};

type ExclusionCandidate = {
  /** Start of the clause the ruled-out wording is in. Groups one finding per clause. */
  readonly clauseStart: number;
  /** Start of the quote: the negating words, not the mention. */
  readonly start: number;
  readonly end: number;
  readonly item: string;
};

function groupPageNames(
  text: string,
): Array<Array<{ start: number; end: number; matched: string }>> {
  const groups: Array<Array<{ start: number; end: number; matched: string }>> = [];
  for (const match of matchAll(PAGE_NAME_RE, text)) {
    const [start, end] = localRange(match);
    const occurrence = { start, end, matched: match[0] };
    const current = groups[groups.length - 1];
    const last = current?.[current.length - 1];
    if (
      current !== undefined &&
      last !== undefined &&
      PAGE_SEPARATOR_RE.test(text.slice(last.end, occurrence.start))
    ) {
      current.push(occurrence);
    } else {
      groups.push([occurrence]);
    }
  }
  return groups;
}

/** Finds page lists inside one unit, in document order. */
function pageCandidatesInUnit(unit: Unit): PageCandidate[] {
  const text = unit.text;
  const candidates: PageCandidate[] = [];

  for (const group of groupPageNames(text)) {
    const first = group[0];
    const last = group[group.length - 1];
    if (first === undefined || last === undefined) continue;

    const after = text.slice(last.end);
    const noun = PAGE_NOUN_FOLLOW_RE.exec(after);
    let end = last.end;
    if (noun !== null) {
      // The noun follows straight after the last name, space included.
      end = last.end + noun[0].length;
    } else {
      // Without the word "pages", a bare list only counts when every name is
      // capitalised and the list ends cleanly.
      const clean =
        group.length >= 2 &&
        group.every((occurrence) => isCapitalised(occurrence.matched)) &&
        PAGE_LIST_END_RE.test(after);
      if (!clean) continue;
    }

    candidates.push({
      unitIndex: unit.index,
      span: [unit.start + first.start, unit.start + end],
      names: [unit.start + first.start, unit.start + last.end],
      pages: group.map((occurrence) => ({
        name: canonicalPageName(occurrence.matched),
        offsets: [unit.start + occurrence.start, unit.start + occurrence.end],
      })),
      statedCount: null,
      countWord: null,
    });
  }

  // "Two pages: Home, About, Contact" ties a stated count to the list after it.
  for (const count of matchAll(PAGE_COUNT_RE, text)) {
    const [countStart, countEnd] = localRange(count);
    const word = count[1] ?? "";
    const value = countValue(word);
    if (value === null) continue;
    const following = candidates.find(
      (candidate) => candidate.span[0] === unit.start + countEnd,
    );
    if (following !== undefined) {
      following.statedCount = value;
      following.countWord = word;
      following.span = [unit.start + countStart, following.span[1]];
    } else {
      candidates.push({
        unitIndex: unit.index,
        span: [unit.start + countStart, unit.start + countEnd],
        names: [unit.start + countStart, unit.start + countEnd],
        pages: [],
        statedCount: value,
        countWord: word,
      });
    }
  }

  return candidates.sort((a, b) => a.span[0] - b.span[0]);
}

/** The text of a unit when it is nothing but one page name, such as a bullet "- Home". */
function pageNameOnly(text: string): string | null {
  const cleaned = text.replace(/[,.;]+$/, "").trim();
  return new RegExp(`^(?:${PAGE_NAME_RE.source})$`, "i").test(cleaned) ? cleaned : null;
}

/**
 * "Pages:" on a line of its own, followed by lines that are each a page
 * name. Returns the one group and the units it covers.
 */
function labelledBulletPages(
  units: readonly Unit[],
): { candidate: PageCandidate; covered: number[] } | null {
  for (let i = 0; i < units.length; i += 1) {
    const label = units[i];
    if (label === undefined || !PAGE_LABEL_RE.test(label.text)) continue;
    const pages: PageRef[] = [];
    const covered = [i];
    for (let j = i + 1; j < units.length; j += 1) {
      const line = units[j];
      if (line === undefined) break;
      const name = pageNameOnly(line.text);
      if (name === null) break;
      pages.push({
        name: canonicalPageName(name),
        offsets: [line.start, line.start + line.text.length],
      });
      covered.push(j);
    }
    const last = pages[pages.length - 1];
    const first = pages[0];
    if (last === undefined || first === undefined) continue;
    return {
      covered,
      candidate: {
        unitIndex: covered[1] ?? i,
        span: [label.start, last.offsets[1]],
        names: [first.offsets[0], last.offsets[1]],
        pages,
        statedCount: null,
        countWord: null,
      },
    };
  }
  return null;
}

function pagesToFindings(
  candidates: readonly PageCandidate[],
  raw: string,
  clauses: readonly Clause[],
  exclusions: ExclusionCandidate[],
): MachineFinding[] {
  const findings: MachineFinding[] = [];

  for (const candidate of candidates) {
    const [namesStart, namesEnd] = candidate.names;
    const scope = classifyMention(raw, clauses, candidate.unitIndex, {
      start: namesStart,
      end: namesEnd,
    });
    const clauseStart = clauseFor(clauses, candidate.unitIndex, namesStart)?.start ?? namesStart;

    if (scope.kind === "negated") {
      exclusions.push({
        clauseStart,
        start: withPronoun(raw, scope.start),
        end: candidate.span[1],
        item: `${joinAnd(candidate.pages.map((page) => page.name))} ${
          candidate.pages.length === 1 ? "page" : "pages"
        }`,
      });
      continue;
    }

    const countLabel = `${candidate.countWord ?? ""} ${
      candidate.statedCount === 1 ? "page" : "pages"
    }`;

    if (candidate.pages.length === 0) {
      findings.push(
        sourceFinding(
          "pages",
          raw,
          candidate.span,
          {
            category: "deliverable",
            ruleId: "pages.count_only",
            summary: `${capitalise(countLabel)} ${candidate.statedCount === 1 ? "is" : "are"} expected, but which pages is not stated`,
            reviewReason:
              "The request gives a number of pages but no names. The rules do not invent pages to fill the count. Ask which pages are wanted.",
            decisionKey: "pages",
            details: {
              kind: "pages",
              pages: [],
              statedCount: candidate.statedCount,
              countWord: candidate.countWord,
            },
          },
          "Unclear",
        ),
      );
      continue;
    }

    const conflict =
      candidate.statedCount !== null && candidate.statedCount !== candidate.pages.length;
    const details: FindingDetails = {
      kind: "pages",
      pages: candidate.pages,
      statedCount: candidate.statedCount,
      countWord: candidate.countWord,
    };
    const names = joinAnd(candidate.pages.map((page) => page.name));

    if (scope.kind === "confirmed" && !conflict) {
      findings.push(
        sourceFinding(
          "pages",
          raw,
          candidate.span,
          {
            category: "deliverable",
            ruleId: "pages.named",
            summary: `${names} ${candidate.pages.length === 1 ? "page" : "pages"}`,
            reviewReason: `The request names ${candidate.pages.length} ${
              candidate.pages.length === 1 ? "page" : "pages"
            } directly. Only these pages enter the checklist.`,
            decisionKey: "pages",
            details,
          },
          "Confirmed",
        ),
      );
      continue;
    }

    // Open: quote from the governing wording to the end of the clause.
    let span = candidate.span;
    if (scope.kind === "conditional" || scope.kind === "optional") {
      span = [
        Math.min(scope.start, span[0]),
        Math.max(span[1], clauseEndAt(clauses, candidate.unitIndex, namesStart)),
      ];
    }
    findings.push(
      sourceFinding(
        "pages",
        raw,
        span,
        {
          category: "deliverable",
          ruleId: conflict ? "pages.count_conflict" : "pages.open",
          summary: conflict
            ? "Page list: the count and the names disagree"
            : "Pages: not a firm request yet",
          reviewReason: conflict
            ? `The request says "${countLabel.trim()}" but lists ${
                candidate.pages.length
              }: ${names}. The rules do not choose between the count and the list, so none of these pages enter the checklist yet.`
            : scopeReason(scope),
          decisionKey: "pages",
          details,
        },
        "Unclear",
      ),
    );
  }

  return findings;
}

/* ------------------------------------------------------ client assets */

function assetsIn(phrase: string): Array<{ key: string; label: string; end: number }> {
  const found: Array<{ key: string; label: string; end: number }> = [];
  for (const term of ASSET_TERMS) {
    for (const match of matchAll(term.pattern, phrase)) {
      found.push({ key: term.key, label: term.label, end: (match.index ?? 0) + match[0].length });
    }
  }
  return found.sort((a, b) => a.end - b.end);
}

/** Asset labels in the table's order (logo, text, photographs, …), without repeats. */
function uniqueLabels(assets: readonly { key: string; label: string }[]): string[] {
  const order = ASSET_TERMS.map((term) => term.key);
  const byKey = new Map(assets.map((asset) => [asset.key, asset.label]));
  return order.filter((key) => byKey.has(key)).map((key) => byKey.get(key) ?? "");
}

type AssetStatement = { span: Span; unitIndex: number; labels: string[]; all: boolean };

/** Reads the object of "I will provide …" and keeps the range that covers its assets. */
function assetStatement(unit: Unit, match: RegExpExecArray, object: string): AssetStatement | null {
  const all = hasMatch(ALL_CONTENT_RE, object);
  const assets = assetsIn(object);
  if (assets.length === 0 && !all) return null;
  const objectStart = (match.index ?? 0) + match[0].length - object.length;
  const lastAsset = assets[assets.length - 1];
  const end = all ? objectStart + object.trimEnd().length : objectStart + (lastAsset?.end ?? 0);
  return {
    span: [unit.start + (match.index ?? 0), unit.start + end],
    unitIndex: unit.index,
    labels: all ? ["Text", "Photographs"] : uniqueLabels(assets),
    all,
  };
}

function clientAssetFindings(
  raw: string,
  units: readonly Unit[],
  clauses: readonly Clause[],
): MachineFinding[] {
  const findings: MachineFinding[] = [];
  const list = (labels: readonly string[]): string =>
    joinAnd(labels.map((label) => `the ${label.toLowerCase()}`));

  for (const unit of units) {
    const statements: Array<AssetStatement & { ruleId: string }> = [];
    for (const match of matchAll(CLIENT_PROVIDES_RE, unit.text)) {
      const statement = assetStatement(unit, match, match[2] ?? "");
      if (statement !== null) statements.push({ ...statement, ruleId: "client_assets.provides" });
    }
    for (const match of matchAll(CLIENT_HAS_RE, unit.text)) {
      const object = match[2] ?? "";
      if (HAS_FALSE_LEAD_RE.test(object)) continue;
      const statement = assetStatement(unit, match, object);
      if (statement !== null) statements.push({ ...statement, ruleId: "client_assets.has" });
    }

    for (const statement of statements) {
      const scope = classifyMention(raw, clauses, unit.index, {
        start: statement.span[0],
        end: statement.span[1],
      });
      findings.push(
        sourceFinding(
          "client_assets",
          raw,
          statement.span,
          {
            category: "responsibility",
            ruleId: statement.ruleId,
            summary: `The client supplies ${list(statement.labels)}`,
            reviewReason: statement.all
              ? "The client says they will provide all of the content."
              : `The client says they will provide ${list(statement.labels)}. This does not cover any other content.`,
            decisionKey: `client_assets@${statement.span[0]}`,
            details: { kind: "client_assets", assets: statement.labels },
          },
          scope.kind === "confirmed" ? "Confirmed" : "Unclear",
        ),
      );
    }

    for (const match of matchAll(CLIENT_LACKS_RE, unit.text)) {
      const assets = assetsIn(match[1] ?? "");
      if (assets.length === 0) continue;
      const [start, end] = localRange(match);
      const labels = uniqueLabels(assets);
      findings.push(
        sourceFinding(
          "client_lacks",
          raw,
          [unit.start + start, unit.start + end],
          {
            category: "responsibility",
            ruleId: "client_assets.lacks",
            summary: `Who supplies ${list(labels)} is not settled`,
            reviewReason: `The request says the client does not have ${list(
              labels,
            )}. Who provides ${labels.length === 1 ? "it" : "them"} instead is open.`,
            decisionKey: `client_lacks@${unit.start + start}`,
            details: { kind: "client_assets", assets: [] },
          },
          "Unclear",
        ),
      );
    }
  }

  return findings;
}

/* ------------------------------------------------------------ features */

type FeatureMention = {
  readonly ruleKey: string;
  readonly name: string;
  readonly details: "form" | null;
  readonly span: Span;
  readonly unitIndex: number;
  readonly scope: Scope;
};

/** Adjectives that do not change what a generic "form" is called. */
const GENERIC_FORM_LEADS = new Set([
  "simple", "short", "quick", "long", "basic", "new", "small", "big", "online",
  "main", "single", "separate", "same", "free", "easy", "general", "another",
]);

function featureMentionsInUnit(
  unit: Unit,
  raw: string,
  clauses: readonly Clause[],
  consumed: readonly Span[],
): FeatureMention[] {
  const mentions: FeatureMention[] = [];
  const taken = (): Span[] => mentions.map((mention) => mention.span);

  for (const rule of FEATURE_RULES) {
    for (const match of matchAll(rule.pattern, unit.text)) {
      const [rawStart, rawEnd] = localRange(match);
      const rawSpan: Span = [unit.start + rawStart, unit.start + rawEnd];
      const before = unit.text.slice(0, rawStart);
      if (isInside(rawSpan, consumed)) continue;
      if (rule.notAfter?.test(before)) continue;
      if (rule.key === "form" && FORM_FALSE_LEAD_RE.test(before)) continue;
      if (isInside(rawSpan, taken())) continue;

      const [start, end] = withArticle(unit.text, rawStart, rawEnd);
      const span: Span = [unit.start + start, unit.start + end];
      if (isInside(span, taken())) continue;
      const lead = (match[1] ?? "").toLowerCase();
      mentions.push({
        ruleKey: rule.key,
        name:
          rule.key === "form" && lead.length > 0 && !GENERIC_FORM_LEADS.has(lead)
            ? `${lead} form`
            : rule.name,
        details: rule.details ?? null,
        span,
        unitIndex: unit.index,
        scope: classifyMention(raw, clauses, unit.index, { start: span[0], end: span[1] }),
      });
    }
  }
  return mentions.sort((a, b) => a.span[0] - b.span[0]);
}

function featureFindings(
  mentions: readonly FeatureMention[],
  raw: string,
  clauses: readonly Clause[],
  exclusions: ExclusionCandidate[],
): MachineFinding[] {
  const findings: MachineFinding[] = [];
  const handled = new Set<number>();
  const lower = (name: string): string => name.toLowerCase();

  for (const mention of mentions) {
    if (handled.has(mention.span[0])) continue;
    const scope = mention.scope;
    const [mentionStart, mentionEnd] = mention.span;
    const clause = clauseFor(clauses, mention.unitIndex, mentionStart);

    if (scope.kind === "negated") {
      // Ruled out by wording before it, or right after it ("a blog is not needed").
      const after = scope.end !== null;
      exclusions.push({
        clauseStart: clause?.start ?? mentionStart,
        start: after ? mentionStart : withPronoun(raw, scope.start),
        end: scope.end ?? mentionEnd,
        item: lower(mention.name),
      });
      handled.add(mentionStart);
      continue;
    }

    if (scope.kind === "alternative") {
      // Join every option in this sentence that is tied to this one by "or".
      const group: FeatureMention[] = [mention];
      let last = mention;
      for (;;) {
        const next = mentions.find(
          (other) =>
            other.unitIndex === mention.unitIndex &&
            other.span[0] >= last.span[1] &&
            ALTERNATIVE_BETWEEN_RE.test(raw.slice(last.span[1], other.span[0])),
        );
        if (next === undefined) break;
        group.push(next);
        last = next;
      }
      const options = [...new Set(group.map((other) => lower(other.name)))];
      const span: Span = [
        Math.min(...group.map((other) => other.span[0])),
        Math.max(...group.map((other) => other.span[1])),
      ];
      for (const other of group) handled.add(other.span[0]);
      findings.push(
        sourceFinding(
          "feature",
          raw,
          span,
          {
            category: "feature",
            ruleId: "feature.alternative",
            summary: `${capitalise(joinOr(options))}: a choice, not both`,
            reviewReason: `The request says "${raw.slice(span[0], span[1])}". That offers options rather than asking for everything. Ask which one is wanted before promising any of them.`,
            decisionKey: `feature@${span[0]}`,
            details: {
              kind: "feature",
              featureKey: "alternative",
              name: joinOr(options),
              needsDetails: group.some((other) => other.details === "form") ? "form" : null,
              openReason: "alternative",
              // Only the options the rules recognised; a lone one means the
              // other side of the "or" was not understood.
              alternatives: options,
              condition: null,
            },
          },
          "Unclear",
        ),
      );
      continue;
    }

    // The same feature asked for twice in the same way is one finding.
    if (
      scope.kind === "confirmed" &&
      findings.some(
        (finding) =>
          finding.kind === "feature" &&
          finding.status === "Confirmed" &&
          finding.featureKey === mention.ruleKey &&
          finding.name === lower(mention.name),
      )
    ) {
      continue;
    }

    const details: FindingDetails = {
      kind: "feature",
      featureKey: mention.ruleKey,
      name: lower(mention.name),
      needsDetails: mention.details,
      openReason:
        scope.kind === "conditional" || scope.kind === "optional" ? scope.kind : null,
      alternatives: [],
      condition: scope.kind === "conditional" ? scope.condition : null,
    };
    const decisionKey = `feature@${mentionStart}`;

    if (scope.kind === "confirmed") {
      findings.push(
        sourceFinding(
          "feature",
          raw,
          mention.span,
          {
            category: "feature",
            ruleId: `feature.${mention.ruleKey}`,
            summary: capitalise(withIndefiniteArticle(mention.name)),
            reviewReason:
              `The request asks for ${withIndefiniteArticle(mention.name)} directly.` +
              (mention.details === "form"
                ? " Which fields it needs and where submissions go are not stated, so no server or database is assumed."
                : ""),
            decisionKey,
            details,
          },
          "Confirmed",
        ),
      );
      continue;
    }

    // Open: quote from the governing wording to the end of the clause.
    const span: Span = [
      scope.kind === "conditional" || scope.kind === "optional"
        ? Math.min(scope.start, mentionStart)
        : mentionStart,
      Math.max(mentionEnd, clause?.end ?? mentionEnd),
    ];
    const summary =
      scope.kind === "conditional"
        ? `${capitalise(mention.name)}: only under a condition`
        : scope.kind === "optional"
          ? `${capitalise(mention.name)}: a possibility, not a request`
          : `${capitalise(mention.name)}: needs review`;
    findings.push(
      sourceFinding(
        "feature",
        raw,
        span,
        {
          category: "feature",
          ruleId: `feature.${mention.ruleKey}.open`,
          summary,
          reviewReason: scopeReason(scope),
          decisionKey,
          details,
        },
        "Unclear",
      ),
    );
  }

  return findings;
}

/** One exclusion finding per clause, quoting the ruling-out words. */
function exclusionFindings(
  candidates: readonly ExclusionCandidate[],
  raw: string,
): MachineFinding[] {
  const findings: MachineFinding[] = [];
  const groups = new Map<number, ExclusionCandidate[]>();
  for (const candidate of candidates) {
    const group = groups.get(candidate.clauseStart);
    if (group !== undefined) group.push(candidate);
    else groups.set(candidate.clauseStart, [candidate]);
  }
  for (const group of groups.values()) {
    const items = [...new Set(group.map((candidate) => candidate.item))];
    const span: Span = [
      Math.min(...group.map((candidate) => candidate.start)),
      Math.max(...group.map((candidate) => candidate.end)),
    ];
    findings.push(
      sourceFinding(
        "exclusion",
        raw,
        span,
        {
          category: "exclusion",
          ruleId: "exclusion.negation",
          summary: `Excluded: ${joinAnd(items)}`,
          reviewReason: `The request rules out ${joinAnd(
            items,
          )}. This becomes a boundary in the brief. It adds no task and raises no question.`,
          decisionKey: `exclusion@${span[0]}`,
          details: { kind: "exclusion", items },
        },
        "Confirmed",
      ),
    );
  }
  return findings;
}

/* ------------------------------------------------------------ objective */

function objectiveFinding(
  raw: string,
  units: readonly Unit[],
  clauses: readonly Clause[],
): MachineFinding | null {
  for (const unit of units) {
    const verbs = matchAll(REQUEST_VERB_RE, unit.text).map((match) => match.index ?? 0);
    const matches: Array<{ start: number; end: number; noun: string }> = [];
    for (const match of matchAll(WEBSITE_NOUN_RE, unit.text)) {
      const [start, end] = localRange(match);
      // A website noun needs an action before it or a "for …" after it.
      const hasFor = /^\s+for\s+/.test(unit.text.slice(end));
      const hasVerb = verbs.some((index) => index < start && start - index <= 80);
      if (hasFor || hasVerb) matches.push({ start, end, noun: match[0] });
    }
    const chosen =
      matches.find((match) => !/^blogs?$/i.test(match.noun)) ?? matches[0];
    if (chosen === undefined) continue;

    // "website for my bakery": take the subject after "for", up to a stop word.
    let subject: string | null = null;
    let quoteEnd = chosen.end;
    const after = unit.text.slice(chosen.end);
    const forMatch = /^\s+for\s+/.exec(after);
    if (forMatch !== null) {
      const rest = after.slice(forMatch[0].length);
      const stop = SUBJECT_STOP_RE.exec(rest);
      const subjectLength = stop === null ? rest.length : stop.index;
      subject = cleanSubject(rest.slice(0, subjectLength));
      if (subject !== null) quoteEnd = chosen.end + forMatch[0].length + subjectLength;
    }

    const start = unit.start + chosen.start;
    const scope = classifyMention(raw, clauses, unit.index, {
      start,
      end: unit.start + chosen.end,
    });
    if (scope.kind === "negated") continue;

    const noun = chosen.noun.toLowerCase().replace(/\s+/g, " ");
    const nounShort = /^web\s?sites?$/.test(noun) ? "website" : noun;
    const proper = subject !== null && isCapitalised(subject);
    const article = subject !== null && !proper && !isPlural(subject) ? "a " : "";
    const summary =
      subject === null
        ? `A ${nounShort} is requested`
        : `${capitalise(nounShort)} for ${article}${subject}`;
    return sourceFinding(
      "objective",
      raw,
      [start, unit.start + quoteEnd],
      {
        category: "objective",
        ruleId: "objective.website",
        summary,
        reviewReason:
          subject === null
            ? `The request asks for a ${nounShort} but does not say what it is for. That stays open.`
            : `The request asks for a ${nounShort} for ${article}${subject}. This shows what was asked for, not that the scope is agreed.`,
        decisionKey: "objective",
        details: { kind: "objective", subject, noun: nounShort },
      },
      scope.kind === "confirmed" ? "Confirmed" : "Unclear",
    );
  }
  return null;
}

/* -------------------------------------------------------------- visual */

function visualFinding(
  raw: string,
  units: readonly Unit[],
  clauses: readonly Clause[],
): MachineFinding | null {
  const hits: Array<{ span: Span; run: string; unitIndex: number }> = [];
  for (const unit of units) {
    const found: Array<{ span: Span; run: string }> = [];
    for (const pattern of [VAGUE_BEFORE_NOUN_RE, STYLE_REQUEST_RE]) {
      for (const match of matchAll(pattern, unit.text)) {
        const run = match[1] ?? "";
        const [start, end] = localRange(match);
        // "simple to use" is about usability, not looks.
        if (USABILITY_FOLLOW_RE.test(unit.text.slice(end))) continue;
        const runStart = unit.text.indexOf(run, start);
        const span: Span = [unit.start + runStart, unit.start + runStart + run.length];
        if (found.some((taken) => overlaps(taken.span, span))) continue;
        found.push({ span, run });
      }
    }
    for (const hit of found) {
      hits.push({ span: hit.span, run: hit.run, unitIndex: unit.index });
    }
  }
  const first = hits[0];
  if (first === undefined) return null;
  const scope = classifyMention(raw, clauses, first.unitIndex, {
    start: first.span[0],
    end: first.span[1],
  });
  if (scope.kind === "negated") return null;

  const runs = [...new Set(hits.map((hit) => hit.run))];
  return sourceFinding(
    "visual",
    raw,
    first.span,
    {
      category: "constraint",
      ruleId: "visual.vague",
      summary: `Visual direction: ${joinAnd(runs.map((run) => `"${run}"`))} is open to interpretation`,
      reviewReason: `${joinAnd(runs.map((run) => `"${run}"`))} says something about the look but not what it actually is. Ask for references or examples.`,
      decisionKey: "visual",
      details: {
        kind: "visual",
        terms: runs.map((run) => run.toLowerCase()),
        occurrences: hits.map((hit) => ({ sourceQuote: hit.run, offsets: hit.span })),
      },
    },
    "Unclear",
  );
}

/* -------------------------------------------------------------- timing */

type TimingCandidate = {
  readonly span: Span;
  readonly wording: string;
  readonly issue: TimingIssue | null;
  readonly note: string;
  readonly priority: number;
};

/** "04/05" read day-first is "4 May"; read month-first it is "5 April". */
function ambiguousNote(a: string, b: string): string {
  const dayFirst = MONTH_NAMES[Number(b) - 1];
  const monthFirst = MONTH_NAMES[Number(a) - 1];
  if (dayFirst === undefined || monthFirst === undefined) return "two different dates";
  return `${Number(a)} ${dayFirst} or ${Number(b)} ${monthFirst}`;
}

function timingCandidates(units: readonly Unit[]): TimingCandidate[] {
  const candidates: TimingCandidate[] = [];
  const add = (
    unit: Unit,
    start: number,
    end: number,
    issue: TimingIssue | null,
    priority: number,
    note = "",
  ): void => {
    candidates.push({
      span: [unit.start + start, unit.start + end],
      wording: unit.text.slice(start, end),
      issue,
      note,
      priority,
    });
  };

  for (const unit of units) {
    for (const pattern of [DATE_DAY_MONTH_YEAR_RE, DATE_MONTH_DAY_YEAR_RE, DATE_DAY_OF_MONTH_RE]) {
      for (const match of matchAll(pattern, unit.text)) {
        add(unit, ...(localRange(match) as [number, number]), null, 1);
      }
    }
    for (const match of matchAll(DATE_NUMERIC_FULL_RE, unit.text)) {
      const a = Number(match.groups?.a ?? 0);
      const b = Number(match.groups?.b ?? 0);
      const ambiguous = a <= 12 && b <= 12;
      add(
        unit,
        ...(localRange(match) as [number, number]),
        ambiguous ? "ambiguous-date" : null,
        1,
        ambiguous ? ambiguousNote(String(a), String(b)) : "",
      );
    }
    for (const match of matchAll(DATE_NUMERIC_SHORT_RE, unit.text)) {
      const a = Number(match.groups?.a ?? 0);
      const b = Number(match.groups?.b ?? 0);
      const [start, end] = localRange(match);
      add(unit, start + match[0].search(/\d/), end, "ambiguous-date", 2, ambiguousNote(String(a), String(b)));
    }
    for (const match of matchAll(DATE_MONTH_YEAR_RE, unit.text)) {
      add(unit, ...(localRange(match) as [number, number]), "month-only", 3);
    }
    for (const pattern of [DATE_DAY_MONTH_RE, DATE_MONTH_DAY_RE]) {
      for (const match of matchAll(pattern, unit.text)) {
        add(unit, ...(localRange(match) as [number, number]), "missing-year", 3);
      }
    }
    for (const match of matchAll(DATE_MONTH_ONLY_RE, unit.text)) {
      add(unit, ...(localRange(match) as [number, number]), "month-only", 4);
    }
    for (const match of matchAll(RELATIVE_TIMING_RE, unit.text)) {
      const wording = match[0];
      const vague = hasMatch(URGENCY_RE, wording) ? "vague" : "relative";
      add(unit, ...(localRange(match) as [number, number]), vague, 5);
    }
  }

  // Keep the most specific wording wherever candidates overlap, in document order.
  const kept: TimingCandidate[] = [];
  const ordered = [...candidates].sort(
    (a, b) => a.span[0] - b.span[0] || a.priority - b.priority || b.span[1] - a.span[1],
  );
  for (const candidate of ordered) {
    if (kept.some((other) => overlaps(other.span, candidate.span))) continue;
    kept.push(candidate);
  }
  return kept.sort((a, b) => a.span[0] - b.span[0]);
}

function timingFinding(
  raw: string,
  units: readonly Unit[],
  clauses: readonly Clause[],
): MachineFinding | null {
  const candidates = timingCandidates(units);
  const first = candidates[0];
  if (first === undefined) return null;
  const scope = classifyMention(raw, clauses, unitIndexAt(units, first.span[0]), {
    start: first.span[0],
    end: first.span[1],
  });
  if (scope.kind === "negated") return null;

  const last = candidates[candidates.length - 1] ?? first;
  const span: Span = [first.span[0], last.span[1]];
  const wordings = [...new Set(candidates.map((candidate) => candidate.wording))];
  const urgent = candidates.some((candidate) => hasMatch(URGENCY_RE, candidate.wording));
  const distinct = new Set(wordings.map((wording) => wording.toLowerCase())).size;
  const clear = candidates.find((candidate) => candidate.issue === null);
  const onlyUrgencyBeside = candidates
    .filter((candidate) => candidate.issue !== null)
    .every((candidate) => candidate.issue === "vague");

  // A clear date on its own, or with words that only say "hurry".
  if (clear !== undefined && (distinct === 1 || onlyUrgencyBeside)) {
    const beside = candidates.filter((candidate) => candidate.issue === "vague");
    return sourceFinding(
      "timing",
      raw,
      distinct === 1 ? span : clear.span,
      {
        category: "date",
        ruleId: "timing.explicit",
        summary: `Deadline: ${clear.wording} (requested date)`,
        reviewReason:
          beside.length > 0
            ? `The request names the date "${clear.wording}" and also asks for it quickly (${joinAnd(
                beside.map((candidate) => `"${candidate.wording}"`),
              )}). The date is what the client asked for, not a promise that it can be met.`
            : `The request names the date "${clear.wording}". This is the date the client asked for, not a promise that it can be met.`,
        decisionKey: "timing",
        details: { kind: "timing", issue: null, wordings, urgent },
      },
      "Confirmed",
    );
  }

  const issue: TimingIssue = distinct === 1 ? (first.issue ?? "relative") : "conflicting";
  const quoted = joinAnd(wordings.map((wording) => `"${wording}"`));
  const text: Record<TimingIssue, { summary: string; reason: string }> = {
    vague: {
      summary: `Timing: "${first.wording}" gives no exact date`,
      reason: `"${first.wording}" signals urgency but gives no specific delivery date. The rules do not turn it into a calendar date. Ask for an exact one.`,
    },
    relative: {
      summary: `Timing: "${first.wording}" gives no exact date`,
      reason: `"${first.wording}" depends on when it is read and gives no calendar date. The rules do not work a date out from it. Ask for an exact one.`,
    },
    "ambiguous-date": {
      summary: `Deadline: "${first.wording}" could be read two ways`,
      reason: `"${first.wording}" could mean ${first.note}. The rules do not guess which. Ask for the day and the month spelled out.`,
    },
    "missing-year": {
      summary: `Deadline: "${first.wording}" has no year`,
      reason: `"${first.wording}" names a day and a month but no year. Ask for the full date.`,
    },
    "month-only": {
      summary: `Deadline: "${first.wording}" has no exact day`,
      reason: `"${first.wording}" names a month but no day. Ask for an exact date.`,
    },
    conflicting: {
      summary: "Timing: more than one wording needs a decision",
      reason: `The request gives more than one timing: ${quoted}. The rules do not choose between them. Ask which date applies.`,
    },
  };
  return sourceFinding(
    "timing",
    raw,
    span,
    {
      category: "date",
      ruleId: issue === "conflicting" ? "timing.conflicting" : "timing.unclear",
      summary: text[issue].summary,
      reviewReason: text[issue].reason,
      decisionKey: "timing",
      details: { kind: "timing", issue, wordings, urgent },
    },
    "Unclear",
  );
}

/* ---------------------------------------------------------- acceptance */

function acceptanceFinding(
  raw: string,
  units: readonly Unit[],
  clauses: readonly Clause[],
): MachineFinding | null {
  const patterns = [
    ACCEPTANCE_DONE_WHEN_RE,
    ACCEPTANCE_IS_DONE_WHEN_RE,
    ACCEPTANCE_WHEN_FIRST_RE,
    ACCEPTANCE_EXPLICIT_RE,
  ];
  for (const unit of units) {
    const hits: Array<{ span: Span; condition: string }> = [];
    for (const pattern of patterns) {
      for (const match of matchAll(pattern, unit.text)) {
        const [start, end] = localRange(match);
        const span: Span = [unit.start + start, unit.start + end];
        const condition = (match.groups?.condition ?? "")
          .trim()
          .replace(/[,\s]+$/, "");
        if (condition.length === 0) continue;
        if (hits.some((taken) => overlaps(taken.span, span))) continue;
        hits.push({ span, condition });
      }
    }
    const first = hits[0];
    if (first === undefined) continue;
    // The condition itself ("done when …") is the finding, so "when" is not
    // read as a condition hanging over it.
    const scope = classifyMention(
      raw,
      clauses,
      unit.index,
      { start: first.span[0], end: first.span[1] },
      { conditionMatters: false },
    );
    if (scope.kind === "negated") continue;
    return sourceFinding(
      "acceptance",
      raw,
      first.span,
      {
        category: "acceptance",
        ruleId: "acceptance.stated",
        summary: `Stated finish condition: ${first.condition}`,
        reviewReason: `The request says the work counts as complete when ${first.condition}. This is a condition to meet later, not approval that has already been given.`,
        decisionKey: "acceptance",
        details: { kind: "acceptance", condition: first.condition },
      },
      scope.kind === "confirmed" ? "Confirmed" : "Unclear",
    );
  }
  return null;
}

/* ------------------------------------------------- hosting and budget */

/** These decisions are raised only when the request itself mentions them. */
function conditionalFindings(
  raw: string,
  units: readonly Unit[],
  clauses: readonly Clause[],
  consumed: readonly Span[],
): MachineFinding[] {
  const findings: MachineFinding[] = [];
  const spansOf = (unit: Unit, pattern: RegExp): Array<{ span: Span; text: string }> =>
    matchAll(pattern, unit.text)
      .map((match) => {
        const [start, end] = localRange(match);
        return { span: [unit.start + start, unit.start + end] as const, text: match[0] };
      })
      .filter((hit) => !isInside(hit.span, consumed));

  const hostingSettled = units.flatMap((unit) => [
    ...spansOf(unit, CLIENT_HAS_HOSTING_RE).map((hit) => ({ ...hit, builder: false })),
    ...spansOf(unit, BUILDER_HOSTS_RE).map((hit) => ({ ...hit, builder: true })),
  ]);
  const hostingFirst = hostingSettled[0];
  const hostingMentioned = units.flatMap((unit) => spansOf(unit, HOSTING_TOPIC_RE));
  if (hostingFirst !== undefined) {
    findings.push(
      sourceFinding(
        "hosting",
        raw,
        hostingFirst.span,
        {
          category: "responsibility",
          ruleId: hostingFirst.builder ? "hosting.builder" : "hosting.client",
          summary: hostingFirst.builder
            ? "Deployment by the builder is requested"
            : "The client already has hosting or the domain",
          reviewReason: hostingFirst.builder
            ? "The request asks the builder to deploy the site. Where it will be hosted still has to be arranged."
            : "The request says the client already has hosting or the domain. No hosting question is needed.",
          decisionKey: "hosting",
          details: { kind: "hosting", arrangement: hostingFirst.builder ? "builder" : "client" },
        },
        "Confirmed",
      ),
    );
  } else if (hostingMentioned[0] !== undefined) {
    const mention = hostingMentioned[0];
    const scope = classifyMention(raw, clauses, unitIndexAt(units, mention.span[0]), {
      start: mention.span[0],
      end: mention.span[1],
    });
    if (scope.kind !== "negated") {
      findings.push(
        sourceFinding(
          "hosting",
          raw,
          mention.span,
          {
            category: "responsibility",
            ruleId: "hosting.mentioned",
            summary: "Hosting and domain: who arranges them is not stated",
            reviewReason: `The request mentions "${mention.text}", but not who arranges or pays for it. Ask, at lower priority.`,
            decisionKey: "hosting",
            details: { kind: "hosting", arrangement: null },
          },
          "Unclear",
        ),
      );
    }
  }

  const amount = units.flatMap((unit) => spansOf(unit, BUDGET_AMOUNT_RE))[0];
  const topic = units.flatMap((unit) => spansOf(unit, BUDGET_TOPIC_RE))[0];
  if (amount !== undefined) {
    findings.push(
      sourceFinding(
        "budget",
        raw,
        amount.span,
        {
          category: "constraint",
          ruleId: "budget.amount",
          summary: `Budget: ${amount.text} (as stated)`,
          reviewReason: `The request states an amount, "${amount.text}". It is recorded as written and is not an estimate.`,
          decisionKey: "budget",
          details: { kind: "budget", amount: amount.text },
        },
        "Confirmed",
      ),
    );
  } else if (topic !== undefined) {
    const scope = classifyMention(raw, clauses, unitIndexAt(units, topic.span[0]), {
      start: topic.span[0],
      end: topic.span[1],
    });
    if (scope.kind !== "negated") {
      findings.push(
        sourceFinding(
          "budget",
          raw,
          topic.span,
          {
            category: "constraint",
            ruleId: "budget.mentioned",
            summary: "Budget: mentioned but no amount is given",
            reviewReason: `The request mentions "${topic.text}" but gives no amount. Ask, at lower priority.`,
            decisionKey: "budget",
            details: { kind: "budget", amount: null },
          },
          "Unclear",
        ),
      );
    }
  }

  return findings;
}

/* --------------------------------------------------------------- entry */

/** All source-backed findings. The open-decision checks are a separate stage. */
export function extractFindings(
  raw: string,
  units: readonly Unit[],
  clauses: readonly Clause[],
): MachineFinding[] {
  const exclusions: ExclusionCandidate[] = [];

  // Read the single-purpose statements first. Their spans are then kept out of
  // the page and feature rules, so "done when the home page loads" does not
  // also become a Home page.
  const objective = objectiveFinding(raw, units, clauses);
  const acceptance = acceptanceFinding(raw, units, clauses);
  const timing = timingFinding(raw, units, clauses);
  const clientAssets = clientAssetFindings(raw, units, clauses);
  const taken: Span[] = [objective, acceptance, timing, ...clientAssets].flatMap(
    (finding) => (finding !== null && finding.offsets !== null ? [finding.offsets] : []),
  );

  const labelled = labelledBulletPages(units);
  const coveredUnits = new Set(labelled?.covered ?? []);
  const pageCandidates: PageCandidate[] = [];
  for (const unit of units) {
    if (coveredUnits.has(unit.index)) continue;
    pageCandidates.push(
      ...pageCandidatesInUnit(unit).filter(
        (candidate) => !isInside(candidate.span, taken),
      ),
    );
  }
  if (labelled !== null) pageCandidates.push(labelled.candidate);

  // A phrase already read as a page list, an asset statement, the objective,
  // a date or a finish condition is not also read as a feature.
  const consumed: Span[] = [
    ...taken,
    ...pageCandidates.map((candidate) => candidate.span),
  ];

  const mentions = units.flatMap((unit) =>
    featureMentionsInUnit(unit, raw, clauses, consumed),
  );
  const visual = visualFinding(raw, units, clauses);

  return [
    ...(objective !== null ? [objective] : []),
    ...pagesToFindings(pageCandidates, raw, clauses, exclusions),
    ...clientAssets,
    ...featureFindings(mentions, raw, clauses, exclusions),
    ...exclusionFindings(exclusions, raw),
    ...(visual !== null ? [visual] : []),
    ...(timing !== null ? [timing] : []),
    ...(acceptance !== null ? [acceptance] : []),
    ...conditionalFindings(raw, units, clauses, consumed),
  ];
}
