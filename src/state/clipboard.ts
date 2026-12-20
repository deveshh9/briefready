/**
 * Clipboard access. The only browser API BriefReady uses for its output.
 *
 * Success is reported only when the browser confirms the write. Anything
 * else (API absent, permission denied, document not focused, any error) is
 * reported as unavailable so the caller can open the selectable fallback.
 */

export type ClipboardWriter = {
  writeText(text: string): Promise<void>;
};

export type CopyOutcome = "copied" | "unavailable";

export async function copyText(
  text: string,
  writer: ClipboardWriter | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator.clipboard,
): Promise<CopyOutcome> {
  if (writer === undefined || typeof writer.writeText !== "function") {
    return "unavailable";
  }
  try {
    await writer.writeText(text);
    return "copied";
  } catch {
    return "unavailable";
  }
}
