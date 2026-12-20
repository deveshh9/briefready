/**
 * A short inline view of the highlighted words, shown inside the active
 * review item on narrow screens where the full original is not beside it.
 */
import type { ReactNode } from "react";
import type { Span, Unit } from "../engine/types";
import { contextAround } from "../selection";

type Props = {
  readonly raw: string;
  readonly units: readonly Unit[];
  readonly span: Span;
};

export function SourcePeek({ raw, units, span }: Props): ReactNode {
  const context = contextAround(raw, units, span);
  return (
    <div className="source-peek narrow-only">
      <p className="peek-label">In the original:</p>
      <p className="peek-text">
        {context[0] > 0 ? "…" : ""}
        {raw.slice(context[0], span[0])}
        <mark className="source-highlight">{raw.slice(span[0], span[1])}</mark>
        {raw.slice(span[1], context[1])}
        {context[1] < raw.length ? "…" : ""}
      </p>
    </div>
  );
}
