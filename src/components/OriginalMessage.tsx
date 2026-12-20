/**
 * The original message with the selected words highlighted, plus one line
 * saying what is highlighted or why nothing is.
 */
import type { ReactNode } from "react";
import type { ResolvedSelection } from "../selection";
import { SourceText } from "./SourceText";

const IDLE = "Select a review item to see its words here.";

type Props = {
  readonly raw: string;
  readonly resolved: ResolvedSelection | null;
};

export function OriginalMessage({ raw, resolved }: Props): ReactNode {
  return (
    <div className="original">
      <p className="original-status">{resolved === null ? IDLE : resolved.message}</p>
      <SourceText raw={raw} span={resolved?.span ?? null} />
    </div>
  );
}
