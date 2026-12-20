/**
 * The original request with one range marked (I1, click-to-source).
 */
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { Span } from "../engine/types";

type Props = {
  readonly raw: string;
  /** The exact `[start, end)` to highlight, or null for none. */
  readonly span: Span | null;
};

/**
 * The text is sliced from stored offsets and rendered as React text nodes, so
 * it is escaped and can never be read as markup. The marked words are scrolled
 * into view inside this box only: the page itself never moves, so the reader
 * keeps their place in the review.
 */
export function SourceText({ raw, span }: Props): ReactNode {
  const boxRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const mark = markRef.current;
    if (box === null || mark === null) return;
    const centre = mark.offsetTop - box.clientHeight / 2 + mark.offsetHeight / 2;
    box.scrollTop = Math.max(0, centre);
  }, [span]);

  if (span === null) {
    return (
      <div ref={boxRef} className="source-text">
        {raw}
      </div>
    );
  }
  // The mark is keyed by its range, so the brief flash plays again for each new range.
  return (
    <div ref={boxRef} className="source-text">
      {raw.slice(0, span[0])}
      <mark ref={markRef} key={`${span[0]}:${span[1]}`} className="source-highlight">
        {raw.slice(span[0], span[1])}
      </mark>
      {raw.slice(span[1])}
    </div>
  );
}
