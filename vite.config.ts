import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

// The production page carries a Content Security Policy. BriefReady makes no
// network request after the page has loaded, so `connect-src 'none'` lets the
// browser itself enforce that promise instead of relying on the code alone.
// The development server needs WebSockets and injected styles for live reload,
// so the policy is added to the built page only.
const productionContentSecurityPolicy = (): Plugin => ({
  name: "briefready-production-csp",
  apply: "build",
  transformIndexHtml(html) {
    const policy = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join("; ");
    // First element in <head>, so the policy is in force before any resource loads.
    return html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
  },
});

export default defineConfig({
  plugins: [react(), productionContentSecurityPolicy()],
});
