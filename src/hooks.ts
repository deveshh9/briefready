import { useEffect, useRef } from "react";

/**
 * Returns a ref for the button that opens an inline form. When `open` goes
 * from true back to false (save, cancel or remove), focus returns to that
 * button so a keyboard user does not lose their place.
 */
export function useRefocusOnClose<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) ref.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return ref;
}
