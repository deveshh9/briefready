/**
 * Small shared pieces: status icon and badge, a tag, and the live region.
 */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Status } from "../engine/types";
import type { Notice } from "../state/editor";

/**
 * The icon is decorative: the word "Confirmed", "Unclear" or "Missing" is
 * always next to it, so no state depends on shape or colour alone.
 */
export function StatusIcon({ status }: { readonly status: Status }): ReactNode {
  if (status === "Unclear") {
    return (
      <span className="status-icon" aria-hidden="true">
        ?
      </span>
    );
  }
  return (
    <svg
      className="status-icon"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
    >
      {status === "Confirmed" ? (
        <path
          d="M3 8.5l3.2 3.2L13 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
      )}
    </svg>
  );
}

export function StatusBadge({ status }: { readonly status: Status }): ReactNode {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <StatusIcon status={status} />
      {status}
    </span>
  );
}

/** A small label for text the user added, so it is never mistaken for evidence. */
export function Tag({ children }: { readonly children: ReactNode }): ReactNode {
  return <span className="tag">{children}</span>;
}

/**
 * The polite live region. The text is cleared first and set a moment later,
 * so the same message is announced again when the same action is repeated.
 */
export function LiveRegion({ notice }: { readonly notice: Notice | null }): ReactNode {
  const [spoken, setSpoken] = useState<string | null>(null);

  useEffect(() => {
    setSpoken(null);
    if (notice === null) return;
    const timer = window.setTimeout(() => setSpoken(notice.text), 80);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <div className="visually-hidden" role="status" aria-live="polite">
      {spoken}
    </div>
  );
}
