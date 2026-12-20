/**
 * Small shared pieces: status icon and badge, a tag, and the live region.
 */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Status } from "../engine/types";
import type { Notice } from "../state/editor";

const paths = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  chevron: "m6 9 6 6 6-6",
  copy: "M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2",
  shield: "M12 2 3.5 5v6c0 5.6 4.8 9 8.5 11 3.7-2 8.5-5.4 8.5-11V5L12 2Zm-4 10 2.7 2.7 5.5-6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 2.83q-1 .42-1 2M12 17h.01",
  request: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM7 9h10M7 13h6",
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  brief: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Zm0 0v6h6M8 12h8m-8 4h6",
  findings: "M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h6v6h-6z",
  checklist: "m3 6 2 2 3-4m-5 9 2 2 3-4m-5 9 2 2 3-4M12 6h9m-9 7h9m-9 7h9",
  sample: "M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M8 9h3m-3 4h8m-8 4h6M18 2v6m-3-3h6",
  close: "m6 6 12 12M6 18 18 6",
  expand: "M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5",
  edit: "M4 16 16 4a2.83 2.83 0 0 1 4 4L8 20l-5 1 1-5ZM14 6l4 4",
  lock: "M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm1 0V7a5 5 0 1 1 10 0v3m-5 4v3",
  link: "M9 15l6-6m-5-2 3-3a5 5 0 1 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3",
  reply: "M9 17 4 12 9 7M20 18v-2a4 4 0 0 0-4-4H4",
  alert: "M12 3 2.5 20h19L12 3Zm0 7v5m0 3h.01",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

export function StatusIcon({ status }: { status: Status }) {
  return (
    <svg className="status-icon" aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"
      fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2">
      <circle cx="12" cy="12" r="9.5" strokeDasharray={status === "Missing" ? "3.2 4.26" : undefined} />
      {status === "Confirmed" && <path d="m7.7 12 3 3 5.8-6" />}
      {status === "Unclear" && <path d="M9.3 9.5a2.75 2.75 0 1 1 3.7 2.6q-1 .4-1 1.6m0 3h.01" />}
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
export function Tag({
  children,
  className = "",
}: {
  readonly children: ReactNode;
  readonly className?: string;
}): ReactNode {
  return <span className={`tag${className === "" ? "" : ` ${className}`}`}>{children}</span>;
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
