/**
 * Domain types for the BriefReady engine.
 *
 * Everything the engine produces is built from these shapes. The important
 * guarantee lives in `Evidence`: a Missing finding carries `null` for both the
 * quote and the offsets, so TypeScript itself stops a Missing finding from
 * being given fabricated source evidence.
 */

export type Status = "Confirmed" | "Unclear" | "Missing";

export type Provenance =
  | "original_request"
  | "user_edit"
  | "user_recorded_clarification";

export type Category =
  | "objective"
  | "deliverable"
  | "feature"
  | "constraint"
  | "exclusion"
  | "date"
  | "responsibility"
  | "acceptance";

/**
 * Half-open range `[start, end)` in UTF-16 code units, exactly the units that
 * `String.prototype.slice` and `.length` use. `raw.slice(start, end)` must
 * equal the quoted text for every source-backed finding.
 */
export type Span = readonly [number, number];

export type SourceEvidence = {
  readonly status: "Confirmed" | "Unclear";
  readonly sourceQuote: string;
  readonly offsets: Span;
};

export type MissingEvidence = {
  readonly status: "Missing";
  readonly sourceQuote: null;
  readonly offsets: null;
};

export type Evidence = SourceEvidence | MissingEvidence;

/** One further place in the original where the same wording occurs. */
export type Occurrence = {
  readonly sourceQuote: string;
  readonly offsets: Span;
};

/** A named page inside a grouped pages finding, with its own exact range. */
export type PageRef = {
  readonly name: string;
  readonly offsets: Span;
};

export type FeatureOpenReason = "optional" | "conditional" | "alternative";

export type TimingIssue =
  | "vague"
  | "relative"
  | "ambiguous-date"
  | "missing-year"
  | "month-only"
  | "conflicting";

/**
 * What kind of thing a finding is about. `kind` narrows which other fields
 * exist. Values that only make sense for one status (for example the subject
 * of a confirmed website) are read only after checking `status`.
 */
export type FindingDetails =
  | {
      readonly kind: "objective";
      /** What the website is for, without "my" or "the"; null when not stated. */
      readonly subject: string | null;
      /** The noun the request used: "website", "blog", "landing page". */
      readonly noun: string;
    }
  | {
      readonly kind: "pages";
      readonly pages: readonly PageRef[];
      /** The number of pages the request states in words or digits, if any. */
      readonly statedCount: number | null;
      readonly countWord: string | null;
    }
  | {
      readonly kind: "feature";
      readonly featureKey: string;
      readonly name: string;
      /** "form" when the request needs to say what the form collects and where it sends data. */
      readonly needsDetails: "form" | null;
      readonly openReason: FeatureOpenReason | null;
      /** The options when the request offers a choice instead of committing to one. */
      readonly alternatives: readonly string[];
      /** The condition attached to the feature, in the request's words. */
      readonly condition: string | null;
    }
  | { readonly kind: "exclusion"; readonly items: readonly string[] }
  | { readonly kind: "client_assets"; readonly assets: readonly string[] }
  | {
      readonly kind: "visual";
      readonly terms: readonly string[];
      readonly occurrences: readonly Occurrence[];
    }
  | {
      readonly kind: "timing";
      readonly issue: TimingIssue | null;
      /** Every timing wording found, in document order. */
      readonly wordings: readonly string[];
      readonly urgent: boolean;
    }
  | { readonly kind: "acceptance"; readonly condition: string | null }
  | {
      readonly kind: "content";
      /** Content nobody has been named as providing, shortest useful names. */
      readonly needed: readonly string[];
      /** Assets the client did say they will provide. */
      readonly provided: readonly string[];
    }
  | {
      readonly kind: "form_details";
      readonly formName: string;
      /** Start of the confirmed form feature these details belong to. */
      readonly formStart: number;
    }
  | { readonly kind: "features" }
  | { readonly kind: "budget"; readonly amount: string | null }
  | {
      readonly kind: "hosting";
      /** "client" or "builder" when the request says who handles it. */
      readonly arrangement: "client" | "builder" | null;
    };

type FindingBase = {
  readonly id: string;
  readonly category: Category;
  readonly summary: string;
  readonly ruleId: string;
  readonly reviewReason: string;
  /** Identifies the decision this finding is about; used to merge questions. */
  readonly decisionKey: string;
  readonly linkedQuestionId: string;
  readonly provenance: Provenance;
};

/** A machine finding. Immutable once produced by the engine. */
export type MachineFinding = FindingBase & Evidence & FindingDetails;

/** A correction the user made. Stored separately from the machine finding. */
export type UserCorrection = {
  correctedStatus?: Status;
  editedSummary?: string;
  provenance: "user_edit";
  /**
   * When the user turns a Missing finding into a source-backed one, the exact
   * words they identified in the original and where those words occur.
   */
  supporting?: Occurrence;
};

/** A reply the user recorded by hand against an open item. */
export type ClarificationNote = {
  text: string;
  /** Where the reply came from, in the user's own words (for example "Client email"). */
  source: string;
  provenance: "user_recorded_clarification";
};

/** The current view of one finding: the machine result plus any user changes. */
export type ReviewItem = MachineFinding & {
  userCorrection?: UserCorrection;
  clarificationNote?: ClarificationNote;
  /** Recomputed whenever a correction changes: the status the review shows now. */
  currentStatus: Status;
};

export type UnitKind = "sentence" | "bullet";

/** A sentence or bullet of the original, with its exact range. */
export type Unit = {
  readonly index: number;
  readonly kind: UnitKind;
  readonly start: number;
  readonly end: number;
  readonly text: string;
};

export type ClauseRole = "statement" | "condition";

/** A clause of a unit, with its exact range and any governing condition. */
export type Clause = {
  readonly unitIndex: number;
  readonly index: number;
  readonly role: ClauseRole;
  /** True when the clause before it is a condition that governs this clause. */
  readonly governed: boolean;
  readonly start: number;
  readonly end: number;
  readonly text: string;
};

export type QuestionCategory =
  | "objective"
  | "scope"
  | "alternatives"
  | "timing"
  | "feature"
  | "responsibility"
  | "acceptance"
  | "visual"
  | "optional"
  | "hosting"
  | "budget";

/** A clarification question, generated from open findings. */
export type Question = {
  readonly id: string;
  readonly decisionKey: string;
  readonly text: string;
  readonly category: QuestionCategory;
  /** Lower comes first. */
  readonly rank: number;
  /** Ids of the findings this question addresses. */
  readonly findingIds: readonly string[];
};

/** Everything the engine derives from one request. Deterministic. */
export type Analysis = {
  readonly raw: string;
  readonly units: readonly Unit[];
  readonly clauses: readonly Clause[];
  readonly findings: readonly MachineFinding[];
  readonly questions: readonly Question[];
  readonly rulesVersion: string;
};

export type BriefField = {
  readonly id: string;
  readonly label: string;
  /** The text shown for this field right now, including any user edit. */
  readonly text: string;
  /** The same text without recorded replies appended: what an edit starts from. */
  readonly draft: string;
  /** True when the value is still open; the text then contains "To be confirmed". */
  readonly open: boolean;
  readonly edited: boolean;
  /** Findings this field was assembled from. */
  readonly sourceIds: readonly string[];
};

export type ChecklistRow = {
  readonly id: string;
  readonly text: string;
  readonly checked: boolean;
  readonly edited: boolean;
  /** Work this row depends on that is still open. */
  readonly dependencies: readonly string[];
  /** True when the row exists only because the user changed a label. */
  readonly userMarked: boolean;
  readonly sourceId: string;
};

/** One object from which every view and every copy is rendered. */
export type ReviewState = {
  readonly items: ReviewItem[];
  readonly brief: BriefField[];
  readonly checklist: ChecklistRow[];
  readonly questions: Question[];
  readonly counts: Record<Status, number>;
};
