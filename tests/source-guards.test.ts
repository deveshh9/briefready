/**
 * Guards on the source itself.
 *
 * BriefReady promises that request text stays in the tab, that nothing is
 * saved between reloads, and that user content is rendered as text. Those are
 * properties of the whole code base, so they are checked by scanning it.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));

function sourceFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(?:ts|tsx|css|html)$/.test(name) ? [path] : [];
  });
}

const files = [...sourceFiles(join(root, "src")), join(root, "index.html")].map((path) => ({
  path: path.slice(root.length + 1),
  text: readFileSync(path, "utf8"),
}));

describe("privacy by construction", () => {
  it("covers the whole app source", () => {
    expect(files.map((f) => f.path)).toContain("index.html");
    expect(files.length).toBeGreaterThan(10);
  });

  it("never saves or reads request state from the browser", () => {
    const forbidden = ["localStorage", "sessionStorage", "indexedDB", "document.cookie"];
    for (const { path, text } of files) {
      for (const word of forbidden) expect(text, `${path} contains ${word}`).not.toContain(word);
    }
  });

  it("never makes a network request or loads anything remote", () => {
    const forbidden = ["fetch(", "XMLHttpRequest", "WebSocket", "sendBeacon", "EventSource", "http://", "https://", "//cdn.", "@import", "url(http"];
    for (const { path, text } of files) {
      for (const word of forbidden) expect(text, `${path} contains ${word}`).not.toContain(word);
    }
  });

  it("never injects raw HTML or evaluates text", () => {
    const forbidden = ["dangerouslySetInnerHTML", "innerHTML", "outerHTML", "eval(", "new Function(", "document.write", "insertAdjacentHTML"];
    for (const { path, text } of files) {
      for (const word of forbidden) expect(text, `${path} contains ${word}`).not.toContain(word);
    }
  });

  it("does not log request text", () => {
    for (const { path, text } of files) {
      if (path.endsWith("index.html")) continue;
      expect(text, `${path} calls console`).not.toMatch(/\bconsole\./);
    }
  });

  it("ships only React as a runtime dependency", () => {
    const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    expect(Object.keys(packageJson.dependencies ?? {}).sort()).toEqual(["react", "react-dom"]);
  });
});
