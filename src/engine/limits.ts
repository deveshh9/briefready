/**
 * Input validation. The request size limit is defined once, here, and every
 * count shown to the user or checked by the engine comes from these helpers.
 */

/** Disclosed first limit, in UTF-16 code units (what JavaScript strings count). */
export const MAX_REQUEST_CHARS = 5000;

export type Validation =
  | { readonly ok: true; readonly raw: string; readonly length: number }
  | { readonly ok: false; readonly error: string };

/** Length in UTF-16 code units: the same measure the engine uses for offsets. */
export function countCharacters(text: string): number {
  return text.length;
}

/** 5000 becomes "5,000". Fixed formatting so messages do not depend on locale. */
export function formatLength(length: number): string {
  return String(length).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Rejects blank input and anything over the limit. A valid request is returned
 * exactly as received: nothing is trimmed, truncated or normalised, so the
 * snapshot equals what the user pasted.
 */
export function validateRequest(text: string): Validation {
  if (text.trim().length === 0) {
    return {
      ok: false,
      error: "The box is empty or has only spaces. Paste a request to review it.",
    };
  }
  const length = countCharacters(text);
  if (length > MAX_REQUEST_CHARS) {
    const over = length - MAX_REQUEST_CHARS;
    return {
      ok: false,
      error: `This request is ${formatLength(length)} characters, ${formatLength(
        over,
      )} over the ${formatLength(MAX_REQUEST_CHARS)} limit. Nothing has been cut off. Shorten it, or review one part at a time.`,
    };
  }
  return { ok: true, raw: text, length };
}

/** Text for the live character count under the input. */
export function countLabel(length: number): string {
  const shown = formatLength(length);
  const limit = formatLength(MAX_REQUEST_CHARS);
  if (length > MAX_REQUEST_CHARS) {
    return `${shown} / ${limit} characters. Over the limit by ${formatLength(
      length - MAX_REQUEST_CHARS,
    )}.`;
  }
  return `${shown} / ${limit} characters`;
}
