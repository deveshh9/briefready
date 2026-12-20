# Evidence record

A factual record of what was run, what happened and what was not checked. Nothing
here is a measured accuracy, a time saving or user feedback: none of those were
measured.

## Environment

- Windows, Node.js 24.13.0, npm 11.6.2.
- Dates are local dates: 20 and 21 December 2026.
- Browser checks used the ZCode in-app browser (Chromium based) against
  `npm run preview` of the production build, which carries the Content Security
  Policy. Viewports were 1280 × 900, 1280 × 800 and 360 × 740.
- The installed Chrome in headless mode was used only to print the page to PDF.

## Automated checks

| Command | Result |
|---|---|
| `npm ci` (in a separate clean copy of the source) | Installed 47 packages; no errors |
| `npm run typecheck` | Passed, no errors |
| `npm test` | 12 files, 224 tests, all passed (about 0.8 s) |
| `npm run build` | Passed. `dist/index.html` 1.02 kB, CSS 10.96 kB, JS 316.94 kB (98 kB gzip) |
| `npm run preview` | Served the build; used for every browser check below |
| `npm run dev` | Started and served the app source; the browser checks were not repeated on it |

The clean copy built byte-identical bundle file names to the main checkout, so the
build is reproducible from the lockfile.

Per file: limits 8, segment 17, source-guards 6, format 14, acceptance-example 19,
selection 9, decide 14, prove-real 15, workspace 25, safety 54, edits 27, release 16.

### How the test plan's six groups are covered

| Group from the plan | Where |
|---|---|
| Explicit and vague | `acceptance-example.test.ts` (bakery example, clinic fresh input), `safety.test.ts` ("Build a modern website quickly", vague design wording) |
| Missing critical fields | `decide.test.ts` (no page scope, no definition of done), `safety.test.ts` (form details, partial asset ownership) |
| Negation and conditions | `safety.test.ts` (optional ideas, conditions, exclusions, alternatives) |
| Counts and dates | `safety.test.ts` (counts, dates, including a clear control) |
| Formatting and input guards | `limits.test.ts`, `segment.test.ts`, `release.test.ts` (whitespace, punctuation, repeated text, an emoji before a quote) |
| Markup, editing and copy | `edits.test.ts` (corrections, reply attribution, copied text, clipboard outcomes, reset), `format.test.ts`; inert markup in `release.test.ts` and in the browser check below |

## Browser checks on the production build

All were performed on the built app, not by reading code.

| Check | Result |
|---|---|
| Empty submit; whitespace-only submit | Rejected with "The box is empty or has only spaces. Paste a request to review it."; focus returns to the input; text kept |
| 5,001 characters | Count shows "Over the limit by 1."; rejected with "This request is 5,001 characters, 1 over the 5,000 limit. Nothing has been cut off…"; all 5,001 characters kept |
| Exactly 5,000 characters | Accepted; source pane holds all 5,000 characters |
| Bakery example | 4 confirmed, 2 unclear, 3 missing; the brief, checklist and five questions match the plan |
| I1: Menu, then ASAP, then the Missing form details | "Menu" alone, then "ASAP" alone, then no highlight with "No source phrase was found for this item. It was not identified in the request." Pressing again deselects |
| Long request | Selecting an item scrolls the highlighted words into view inside the original's box; the page itself does not move |
| Label change Confirmed → Unclear on the pages item | Counts 3 / 3 / 3; the three page rows leave the checklist; brief shows "To be confirmed (request states "Home, Menu and Contact pages")"; the machine's label stays visible; focus follows the item into its new group. Undo restores 4 / 2 / 3 and the rows |
| Missing → Confirmed | A form asks for the exact words; words not in the request are refused; "finish ASAP" is accepted; the brief shows `"finish ASAP" (User edit)`; no checklist row is created; Undo restores |
| I3: reply "launch 20 May" from "Client email" on the Deadline item | Blank reply refused. Deadline shows `To be confirmed (request states "ASAP"). User-recorded clarification (Client email): "launch 20 May".`; the original still says "ASAP"; no year added; the deadline question remains |
| Edit brief field, checklist row, question | Blank refused; saved text shown with "User edit" and an Undo; a ticked box stays ticked |
| Copy brief; Copy full review | The system clipboard (read back with PowerShell `Get-Clipboard`) contained the current text, including the recorded reply and the attributed edits |
| Clipboard refused (simulated by replacing `writeText` with a rejecting function in the page) | The panel opens with the same text selected, focus in the text, and a message that copying was not allowed; Escape closes it and focus returns to the copy button |
| Plain text on request | Panel opens with the text; Close returns focus to the button |
| More than five questions (a request with nine) | Five shown; copy says "Copied 5 of 9 questions…"; "Show 4 more questions" reveals all nine and moves focus to question 6 |
| Pasted script and image markup, and a URL | Shown as text; no element created, no script run, no link to click; no page errors |
| Reload | Starts clean: empty input, no workspace, nothing stored |
| Reset | Input, snapshot, results, edits, notes, highlight and panels gone; focus on the input; notice says the clipboard is untouched |
| Second, unrelated request after reset (clinic example) | 6 / 2 / 1 with no trace of the bakery example; three questions, none about the deadline or payments |
| I2 judge check | "No online payments" is an exclusion with no task and no question; "Maybe add payments later" is Unclear and not on the checklist; only "Add online payments" is confirmed work |
| Count conflict and dates | "Two pages: Home, About, Contact" is flagged and nothing is added to the checklist; "04/05/2027" is Unclear and the brief keeps the wording; "Next Friday" is not turned into a date |
| Keyboard only | Tab from the input to **Review request**, Enter to review, focus lands on the workspace heading; every control reachable with Tab and operated with Enter, Space and arrow keys; a reply typed and saved; a copy made; a panel opened and closed with Escape; reset by keyboard |
| Network and storage after a full session | Two requests in total after the page loaded (the script and the stylesheet). No request during reviewing, editing, recording a reply or copying. Empty local storage, session storage, cookies and IndexedDB. No request text in the URL |
| Page errors | No script errors, unhandled rejections or Content Security Policy violations during a full flow |
| 360 px width | No horizontal scrolling and no element wider than the page; panels stack; page buttons and focus ring visible; the selected words are previewed inside the item |
| Narrow "Original message" | Collapsible under the review, and a "Show original" panel from each output; both clear for a Missing item; closing returns focus |
| Print | Headless Chrome printed the paste screen with buttons hidden and content kept |

## Issues found while verifying, and fixed

1. A confirmed plural feature read "A online payments". Summaries now use the right
   article or none. A test covers it.
2. The copy-fallback panel was titled "Copy this questions yourself". Titles are now
   written per section and tested.
3. The label help sentence repeated on every review item and made the list long. It
   is now shown once, and each label control refers to it.
4. Opening an inline form by keyboard left focus on the page. The form's first field
   now takes focus, and focus returns to the opening button when it closes.

## Not verified

These were not executed. They are not claimed.

- **Screen readers.** No test with NVDA, JAWS or VoiceOver. The live region, labels
  and focus order were checked in the DOM only.
- **Other browsers and devices.** Checks were in one Chromium-based browser, plus
  headless Chrome for printing the first screen. Firefox, Safari, iOS and Android,
  and a physical phone were not used. The 360 px layout was emulated.
- **Printing a reviewed workspace.** Only the paste screen was printed. The print
  rules for the workspace exist but were not looked at on paper.
- **The live site.** Nothing is deployed. Clipboard behaviour depends on a secure
  (HTTPS) context, which only a real deployment can confirm.
- **Clipboard refusal by a real browser policy.** The refusal path was exercised by
   simulating a rejected write, not by an actual permission prompt.
- **People.** No user testing, interviews or feedback. No participant was recruited.

Suggested procedure for the items above: open the deployed HTTPS site in a signed-out
browser window with a screen reader running and complete the five-minute
demonstration in the README; repeat in Firefox and Safari and on a phone; deny
clipboard permission when prompted and use the panel; print a reviewed workspace and
read it.

## Reproducible limitations

- Wording outside the rule vocabulary is reported as Missing or Unclear, not
  understood. Example: a feature described in unfamiliar words stays an open
  question.
- A selection highlights one range. A phrase that appears in two places is shown one
  occurrence at a time.
- A recorded reply is added to the brief but does not change the item's label or
  remove its question.
- Budget and hosting appear only if the request mentions them.
- On narrow screens the inline preview omits the final full stop of the sentence.
