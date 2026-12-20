# BriefReady

**Clear briefs. Visible unknowns.**

BriefReady turns one pasted client message into a source-linked review, an editable
draft brief, a checklist of confirmed builder work and a short list of questions to
ask the client. It runs entirely in the browser tab. Nothing is sent anywhere.

> Design principle: do not turn assumptions into requirements. The original request
> stays visible, uncertain details stay unresolved, and a person reviews the output.

Built for Round 2 of CodeWarriors India 2026 by Devesh Paliwal (team `devesh_paliwal`).
See [EVIDENCE.md](EVIDENCE.md) for what was tested and how.

## What it does

1. **Paste.** Paste a message or choose **Try an example** to load the bakery request.
   Press **Review request** or Ctrl+Enter (Command+Enter on Mac).
   The limit is 5,000 characters. Exactly 5,000 is accepted; anything longer is
   rejected with a message that says how long it is, and the text is never cut off.
2. **Review.** Open a finding to see its evidence and editing controls, or use
   **Expand all**. Filter the findings by
   **Confirmed**, **Unclear** and **Missing**. Confirmed and Unclear items carry the
   exact words from the request. Missing items say "Not identified in request." and
   have no quotation. Selecting an item highlights its words in the original.
3. **Correct.** Change any label, edit any wording, and say why. A Missing item can
   only be relabelled if you copy the exact words from the original that support it.
   On an open item you can record a reply and where it came from.
4. **Use the outputs.** Switch between Findings, Draft brief, Checklist and Questions
   without losing in-progress edits. The outputs include an editable brief with "To be confirmed" for open
   values, a checklist built only from confirmed builder work, and up to five ranked
   questions you can edit and copy. **Copy brief**, **Copy checklist**,
   **Copy questions** and **Copy full review** copy what is on screen now. If the
   browser refuses the clipboard, the same text opens in a selectable panel.
5. **Reset.** Confirm **Reset workspace** to clear the input, snapshot, every result, edit, note,
   selection and panel, and returns focus to the input. Reloading does the same.
   Nothing you copied is affected.

## Run it locally

You need Node.js 22.12 or newer (24 works) and npm.

| Command | What it does |
|---|---|
| `npm ci` | Install exactly the versions in `package-lock.json` |
| `npm run dev` | Development server with live reload |
| `npm run typecheck` | Strict TypeScript check (`tsc -b`) |
| `npm test` | One non-watch Vitest run |
| `npm run build` | Type-check, then build static files into `dist/` |
| `npm run preview` | Serve the production build locally |

All six commands were run on Node 24.13.0 and npm 11.6.2. `npm ci` was checked in a
separate clean copy of the source. For later hosting, upload the contents of `dist/`
to any static host over HTTPS. There is no server code.

## How it works

```
src/
  App.tsx                 the one reducer, submit, copy, focus management
  components/             React views: paste panel, workspace, review, outputs, dialogs
  state/editor.ts         workspace state, the reducer, label and wording changes
  state/clipboard.ts      the only browser API used: clipboard writing
  selection.ts            which words a selection highlights, and the inline preview
  messages.ts             sentences shown after actions
  hooks.ts                focus returns to the button that opened a form
  engine/
    types.ts              Status, Evidence, findings, review state
    limits.ts             the 5,000-character limit, defined once
    segment.ts            sentences, bullets and clauses with offsets
    rules.ts              versioned rule tables (RULES_VERSION)
    extract.ts            candidate facts with exact quotes
    scope.ts              negation, conditions, alternatives around a mention
    decide.ts             open decisions, shown as Missing items
    questions.ts          ranked, merged questions; five shown first
    assemble.ts           one review state from findings plus the user's edits
    format.ts             plain text for the clipboard and the fallback panel
```

**The engine never touches React.** `analyzeRequest(raw)` takes the text exactly as
pasted and returns everything derived from it. The same text and the same rule
version always give the same result in the same order.

**One review state feeds everything.** The machine findings are immutable. User
changes (corrections, notes, field edits, ticked boxes, question edits) are stored
separately. `deriveReview(analysis, edits)` combines the two after every change, and
the review, brief, checklist, questions and all copied text are rendered from that one
object, so they cannot drift apart.

**Positions are exact.** Every source-backed finding stores `[start, end)` in UTF-16
code units into the untouched original, and `raw.slice(start, end)` must equal its
quote. A candidate that fails the check is dropped, never shown with a guess.

### How evidence and edits flow into the outputs

| Input | Where it goes |
|---|---|
| Exact quote and offsets | Shown under the item, underlined. Selecting the item slices the original at those offsets and marks the slice. Nothing is searched for in the text, so an identical word elsewhere can never be highlighted. The full review copies the quote. |
| Exclusion ("No online payments") | A Confirmed finding with the negation kept in its quote. In the brief: `Constraints and exclusions: Excluded: online payments (request says "No online payments")`. It never becomes a checklist row and raises no question. |
| Label correction | The item moves group; counts, brief and checklist update. Downgrading a confirmed deliverable removes its rows; restoring it brings them back once. The machine's own label and quote stay visible, and the change is marked **User edit**. |
| Words you identify for a Missing item | Shown as `Words you identified: "…"` and in the brief as `"…" (User edit)`. They never create a checklist row and never become a quotation from the request. |
| Recorded reply (I3) | Appended to the matching brief field as `User-recorded clarification (Client email): "…"`. The full review lists it under "Attributed changes". The client questions never contain it. The item's status and the question list do not change. |
| Edited field, row or question | Your text is shown and copied, marked **User edit**, with **Undo edit**. |
| Ticked checkbox | Your own progress. It is not proof of delivery or client approval. |

### Why a deterministic rule engine

A generative model can write a polished sentence that quietly adds a promise. For a
brief, that is a failure. A small set of inspectable TypeScript rules cannot invent a
date, a page or a feature: if the rules do not recognise wording, the item is Missing
or Unclear and a person decides. The rules are versioned (`RULES_VERSION`), tested
against hand-written expectations, and independent of any service, so the tool works
the same way offline once loaded and sends no client text anywhere.

## What the rules handle safely

| The request says | BriefReady |
|---|---|
| "No online payments" | Confirms the exclusion, keeps the negation in the quote, adds no task and no payments question |
| "Maybe add payments later", "If time permits, add a gallery" | Unclear: optional or conditional. Never on the checklist; one question asks |
| "A booking form or a phone link" | Asks which option. Promises neither |
| "Two pages: Home, About, Contact" | Flags the disagreement. Chooses no count; nothing added to the checklist |
| "ASAP", "quickly", "Next Friday" | Keeps the wording and asks for an exact date. Never calculates one |
| "04/05/2027" | Asks which is the day and which is the month |
| "Finish by 20 May 2027" | Records the requested date, without a promise that it can be met |
| "Add a contact form" | Confirms the form; its fields and destination are a separate Missing item |
| "I will provide the logo" | Client responsibility. No logo task; text and photographs stay open |
| "Done when I approve the mobile layout" | Records the condition. Does not claim approval happened |
| Unfamiliar wording | Fails safe: Missing or Unclear, with the original kept for you to read |

"Confirmed" means the request says it. It does not mean agreed, feasible or approved.

## Privacy

- Your text lives in React memory only. No local storage, session storage, cookies,
  IndexedDB, URL parameters, hidden saves or automatic recovery. A test suite scans
  every source file to keep it that way.
- After the page has loaded, the app makes no network request. The production page
  carries a Content Security Policy with `connect-src 'none'`, so the browser itself
  blocks any connection. Everything is bundled locally: no analytics, no remote
  scripts, no web fonts.
- All user content is rendered as text. Pasted markup stays inert and pasted links
  are not clickable.
- Tradeoffs you should know: a static host can still log ordinary requests for the
  page and its files. Copying puts text on the system clipboard, which other
  applications can read. Local processing reduces what leaves the device; it does not
  remove device, browser, hosting or clipboard risks. Full offline availability is
  not promised.

## Accessibility

- Native labels, buttons, headings, select boxes and checkboxes. The whole flow works
  with Tab, Enter, Space, arrow keys and ordinary typing.
- A visible 3px focus ring. Inline forms take focus when they open and return it to
  the button that opened them. When a label change moves an item to another group,
  focus follows the item.
- Status is never shown by colour alone: a check with **Confirmed**, a question mark
  with **Unclear**, an outlined circle with **Missing**, and a legend.
- Text and background colours are checked for WCAG AA contrast by a test that reads
  the stylesheet.
- A polite live region announces each result. Panels are native dialogs: focus is
  trapped inside, Escape closes, and focus returns to the button that opened them.
- On narrow screens **Original message** opens the source in a dialog.
  Selected words are also previewed inside the finding.

## Known limitations

- **Small vocabulary.** The rules know about thirty common features, common page
  names and a limited set of date and timing phrasings, in English only. Unusual
  wording, idioms, sarcasm, implied context, long-range contradictions and
  non-website documents are not understood. They fall back to Missing or Unclear.
- **One selection, one range.** A selection highlights one contiguous range. A
  finding quoted in two separate places highlights one occurrence at a time.
- **Conditions are simple.** "If time permits" is understood; nested or chained
  conditions are not. Count conflicts are detected within one page list.
- **Budget and hosting** are raised only when the request mentions them.
- **A recorded reply does not settle a question.** It is shown in the brief and in
  copies, and the question stays in the list until you change the label yourself.
  Letting a reply resolve questions is planned for Round 3.
- **Not tested with assistive technology.** Keyboard operation was checked in a real
  browser, but not with a screen reader or by blind users.
- The inline preview on narrow screens shows the sentence without its final full
  stop.

## Testing

`npm test` runs 224 tests in 12 files. Expected results were written by hand from the
plan, never generated by running the code under test. The synthetic requests in
`tests/fixtures.ts` are illustrative; they evaluate rules and are not training data,
and no fixture receives special treatment in the code.

| File | Tests | Covers |
|---|---:|---|
| `limits.test.ts` | 8 | Empty, whitespace, exactly the limit, one over |
| `segment.test.ts` | 17 | Sentences, bullets, lists and conditions keep exact offsets |
| `acceptance-example.test.ts` | 19 | The bakery example end to end |
| `safety.test.ts` | 54 | Vague wording, optional, conditional, exclusions, alternatives, counts, dates, assets |
| `decide.test.ts` | 14 | How many questions, their ranking and deduplication |
| `prove-real.test.ts` | 15 | A different business, page, order and deadline; client-supplied content; other phrasings |
| `edits.test.ts` | 27 | Corrections, edits, recorded replies, copy, clipboard, reset |
| `selection.test.ts` | 9 | Click-to-source: Menu, ASAP, a Missing item, repeated words |
| `format.test.ts` | 14 | Copied text matches the view and keeps attribution |
| `workspace.test.ts` | 25 | Label changes, five-question limit, messages, colour contrast |
| `release.test.ts` | 16 | Invariants over a corpus: exact quotes, stable ids, determinism |
| `source-guards.test.ts` | 6 | The source never stores, sends, injects or logs |

Vitest covers logic, state and formatting. Rendering, keyboard behaviour, clipboard
and network were checked in a real browser against the production build; the
procedure and its results are in [EVIDENCE.md](EVIDENCE.md).

## Round 1 promise compared with this build

| Area | Round 1 promise | Round 2 behaviour | How to verify | Change and reason | Remaining work |
|---|---|---|---|---|---|
| Paste and validate | Reject empty input; a proposed 10,000-character limit | Same, with a 5,000-character limit, a live count and an exact message for excess | `limits.test.ts`; paste 5,001 characters | Limit lowered to 5,000 as specified for Round 2; it keeps the whole request readable beside the review | None |
| Review | Original beside Confirmed, Unclear and Missing; exact quotes; "Not identified in request." | Same, plus counts, a legend, a plain-language reason and the linked question on each item | Bakery example: 4 / 2 / 3 | Open brief fields now show the request's own wording, for example `To be confirmed (request states "ASAP")` | None |
| Correct | Correct classifications and the draft; record a later clarification separately | Labels and wording with undo; brief fields, rows and questions editable; a reply with its source on any open item | Change a label; watch the checklist; record a reply | A Missing item needs real supporting words before it can be relabelled, so user text can never pose as a quotation | Replies resolving questions (Round 3) |
| Copy | Brief, confirmed checklist, questions or complete review | Four copy actions with the current edited content; a selectable plain-text panel | Copy, then paste somewhere | The panel is also available on request, not only when copying fails | None |
| Reset | Clears the workspace; reload clears memory | Same, and focus returns to the input | **Reset workspace** | The notice says the clipboard is not touched | None |
| I1 Click-to-source | Demo: select an item and highlight its phrase. Finish: accurate occurrences; no source for Missing | Item, a page inside a group, a repeated word's occurrence and user-identified words highlight from stored offsets; Missing clears and reports | Menu, then ASAP, then the Missing form details | Pulled forward: repeated words and the Missing case work now | Multi-line and bulleted evidence; keyboard and screen-reader sync across layouts |
| I2 Safer scope interpretation | Demo: negation and optional wording. Finish: conflicting counts and ambiguous deadlines | Negation, optional, conditional, alternatives, count conflicts, vague, relative and ambiguous dates | "No online payments", "Maybe add payments later", "Add online payments"; "Two pages: Home, About, Contact"; "04/05/2027" | Pulled forward: count conflicts and ambiguous dates are handled in this baseline | More phrasings across sentences and bullets; say which wording needs a decision; more regression tests |
| I3 Clarification-to-brief loop | Demo: attach a clarification and its source. Finish: update the draft and refresh linked questions | Reply and source recorded on an open item; shown in the brief and in copies; the original, the machine finding and the question are untouched | Attach "Client email: launch 20 May" to Deadline | Refreshing questions is left for Round 3, as specified for this round | Mark which decisions a reply settles; update the brief and re-rank, clear and restore questions |
| Stack | React, TypeScript, Vite, CSS, Vitest, Git, static hosting | Same, strict TypeScript, plus a production Content Security Policy | `npm run build` | The policy lets the browser enforce "no network after load" | GitHub publication and hosting are separate steps |
| Privacy and accessibility | Text only; no storage; keyboard, focus, contrast, status messages | Implemented and checked | Source scans; keyboard-only run; contrast test | None | Screen-reader testing |
| User validation | Only if willing participants were available | Not conducted: no participants were recruited and no feedback is claimed | — | None | Optional, with permission |

## Round 2 baseline and Round 3 next steps

- **I1 Click-to-source review.** Now: one stored range is highlighted per selection,
  switching replaces it, and a Missing item clears it and says why. Next: reliable
  multi-line and bulleted evidence, repeated phrases and grouped spans; keyboard
  focus, the active entry and the visible source kept in sync across layouts.
- **I2 Safer scope interpretation.** Now: general conservative classification with
  clause-level guards for negation, optional and conditional work, alternatives,
  count conflicts and vague or ambiguous dates; unknown wording fails safe. Next:
  reconcile counts and names across related clauses, tell the user which wording
  conflicts, and grow the regression suite.
- **I3 Clarification-to-brief loop.** Now: a manual reply with its stated source
  appears as a labelled addition in the brief and in copied content; it does not
  settle the question. Next: let the user mark which decisions a reply settles, then
  update the brief and re-rank, clear and restore questions accordingly.

## Dependencies, versions and licences

Runtime: `react` 19.3.1 and `react-dom` 19.3.1 (both MIT). Nothing else ships to the
browser.

Development only: `typescript` 7.1.2 (Apache-2.0), `vite` 8.4.4, `vitest` 5.1.2,
`@vitejs/plugin-react` 6.3.1, `@types/react` 19.3.4, `@types/react-dom` 19.3.0 and
`@types/node` 26.6.12 (all MIT).

- **Assets.** One favicon, drawn as a small SVG. No fonts, images or icon packs are
  loaded; the status icons are drawn inline.
- **Reused boilerplate.** The project was scaffolded with the React and TypeScript
  template of `create-vite` (MIT): the HTML entry, the Vite and TypeScript
  configuration files and the ignore files. The CSP plugin, the engine, the state,
  the interface, the styles and the tests were written for this project. No UI
  library, CSS framework or copied snippets are used.
- **APIs, models, data and services.** The only runtime API is the browser Clipboard
  API, called from a click. There is no AI model, training, inference service, API
  key, dataset, analytics or external service. Node.js and npm are used to install,
  test and build only. The synthetic fixtures in `tests/` evaluate the rules and are
  not training data.

## AI assistance and contribution

Devesh Paliwal is the sole participant and is responsible for product scope, design,
rules, frontend, testing, Git, deployment, documentation, submissions and demo.

The initial Round 2 implementation used the **ZCode coding agent** (model GLM-5.4,
by Z.ai). OpenAI Codex assisted with the build specification, the dark interface,
review navigation, reply editor fix, contrast tests and browser checks.
The submitted Round 1 proposal separately disclosed ChatGPT and Antigravity.

## A five-minute demonstration

1. Paste: *Build a modern website for my bakery. Include Home, Menu and Contact pages
   and a contact form. I will provide the logo. Please finish ASAP.* Choose
   **Review request**. Show 4 confirmed, 2 unclear and 3 missing findings.
2. Open the pages finding and choose **Menu**. Open *Timing*, then the Missing
   *Contact form fields* item. The first two actions highlight the matching text.
   The last clears the highlight and explains the gap.
3. Select **Checklist** to see the three pages and the contact form with its dependency.
   The logo is in the brief as a client input, not on the checklist.
4. In **Findings**, change the pages item to **Unclear**. The checklist loses the pages. Choose
   **Undo changes**. On *Timing*, record the reply `launch 20 May` from `Client email`.
   The brief's Deadline shows the note; the original still says "ASAP".
5. **Copy brief** and paste it somewhere. **Plain text** shows the same text if the
   clipboard is blocked. Choose **Reset workspace**.
6. Paste an unfamiliar request with an exclusion, an optional feature, a conflicting
   page list or an ambiguous date, and show the decisions and one limitation.
