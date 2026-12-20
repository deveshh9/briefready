import { defineConfig } from "vitest/config";

// Engine and state tests are plain TypeScript and need no browser.
// Rendering, keyboard, clipboard and network behaviour are checked by hand in a
// real browser against the production build (see EVIDENCE.md).
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
