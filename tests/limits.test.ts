/**
 * Test plan group: formatting and input guards (part 1).
 * Expected results are written by hand from the plan: a 5,000-character
 * limit, accept exactly the limit, reject one over, never truncate.
 */
import { describe, expect, it } from "vitest";
import {
  MAX_REQUEST_CHARS,
  countCharacters,
  countLabel,
  validateRequest,
} from "../src/engine/limits";

describe("input guards", () => {
  it("defines the disclosed limit once, as 5,000 characters", () => {
    expect(MAX_REQUEST_CHARS).toBe(5000);
  });

  it("rejects an empty request", () => {
    const result = validateRequest("");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/empty/i);
  });

  it("rejects a whitespace-only request", () => {
    for (const blank of ["   ", "\n", " \n\t ", "\r\n\r\n", String.raw`	 `]) {
      const result = validateRequest(blank);
      expect(result.ok).toBe(false);
    }
  });

  it("accepts exactly the limit", () => {
    const text = "a".repeat(5000);
    const result = validateRequest(text);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.length).toBe(5000);
      expect(result.raw).toBe(text);
    }
  });

  it("rejects one character over the limit with an actionable error", () => {
    const result = validateRequest("a".repeat(5001));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("5,001");
      expect(result.error).toContain("5,000");
      expect(result.error).toContain("1 over");
      expect(result.error).toMatch(/shorten|split/i);
    }
  });

  it("never truncates: a valid request is returned exactly as received", () => {
    const text = "  Build a website.\n\nSecond line with trailing spaces.   ";
    const result = validateRequest(text);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.raw).toBe(text);
  });

  it("counts in UTF-16 code units, the same measure the offsets use", () => {
    expect(countCharacters("😀")).toBe(2);
    expect(countCharacters("")).toBe(0);
    // 2,500 emoji are exactly 5,000 code units; one more is over.
    expect(validateRequest("😀".repeat(2500)).ok).toBe(true);
    expect(validateRequest("😀".repeat(2501)).ok).toBe(false);
  });

  it("keeps the live count consistent with validation", () => {
    expect(countLabel(0)).toBe("0 / 5,000 characters");
    expect(countLabel(1)).toBe("1 / 5,000 characters");
    expect(countLabel(4999)).toBe("4,999 / 5,000 characters");
    expect(countLabel(5000)).toBe("5,000 / 5,000 characters");
    expect(countLabel(5001)).toBe("5,001 / 5,000 characters. Over the limit by 1.");
    expect(countLabel(12345)).toContain("Over the limit by 7,345");
  });
});
