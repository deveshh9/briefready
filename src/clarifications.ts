/**
 * How the brief shows recorded replies apart from the field's own text.
 *
 * The engine appends each recorded reply to a brief field as one labelled
 * sentence. This module finds those sentences again by rebuilding them from the
 * same items, in the same order, and comparing from the start of the text that
 * follows the field's own words. The field text is never searched, so a reply
 * that happens to contain the label is still read as one reply.
 */
import type { BriefField, ClarificationNote, ReviewItem } from "./engine/types";
import { USER_CLARIFICATION } from "./engine/assemble";

const sentenceFor = (note: ClarificationNote): string =>
  ` ${USER_CLARIFICATION} (${note.source}): "${note.text}".`;

export type SplitField = {
  /** The field's own text, ending in a full stop when a reply follows it. */
  readonly text: string;
  /** The recorded replies shown under the text, in the order the brief uses. */
  readonly notes: readonly ClarificationNote[];
};

/** The recorded replies a field carries, and the field text without them. */
export function splitClarifications(
  field: BriefField,
  items: readonly ReviewItem[],
): SplitField {
  // Anything unexpected is shown whole rather than split wrongly.
  const whole: SplitField = { text: field.text, notes: [] };
  if (!field.text.startsWith(field.draft)) return whole;
  const additions = field.text.slice(field.draft.length);
  // A recorded reply is a separate sentence, so the field text ends first.
  const separator = additions.startsWith(".") && !/[.!?]$/.test(field.draft) ? "." : "";
  const sentences = additions.slice(separator.length);
  const notes: ClarificationNote[] = [];
  let rebuilt = "";
  for (const item of items) {
    const note = item.clarificationNote;
    if (note === undefined) continue;
    const sentence = sentenceFor(note);
    if (!sentences.startsWith(rebuilt + sentence)) continue;
    notes.push(note);
    rebuilt += sentence;
  }
  if (rebuilt !== sentences) return whole;
  return { text: field.draft + separator, notes };
}
