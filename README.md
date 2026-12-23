<div align="center">

# BriefReady

**Clear briefs. Visible unknowns.**

*Turn an informal client website message into traceable findings, an editable draft brief, a builder-only checklist, and ranked clarification questions — 100% locally in your browser.*

<p>
  <a href="https://briefready-pied-chi.vercel.app/">
    <img src="https://img.shields.io/badge/Live_Demo-briefready--pied--chi.vercel.app-5b4bc4?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
  <img src="https://img.shields.io/badge/React-TypeScript-142b47?style=for-the-badge&logo=typescript&logoColor=white" alt="React and TypeScript" />
  <img src="https://img.shields.io/badge/Local_Only-Zero_Backend-0f766e?style=for-the-badge" alt="Local Only, Zero Backend" />
  <img src="https://img.shields.io/badge/No_External_AI-Deterministic_Rules-334155?style=for-the-badge" alt="No External AI" />
</p>

<p>
  <a href="#how-it-works">Flowcharts</a> ·
  <a href="#try-these-inputs">Try Inputs</a> ·
  <a href="#safety-rules-i2">Safety Rules</a> ·
  <a href="#run-locally">Run Locally</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#5-minute-demo-script">Demo Script</a>
</p>

</div>



<p align="center">
  <img src="./docs/screenshots/live_01_intake.png" alt="BriefReady initial intake screen" width="49%" />
  <img src="./docs/screenshots/live_02_bakery_menu.png" alt="BriefReady Findings view with Menu highlighted" width="49%" />
</p>
<p align="center">
  <img src="./docs/screenshots/live_03_brief_i3_note.png" alt="BriefReady Draft Brief with User-recorded clarification" width="66%" />
  <img src="./docs/screenshots/live_06_mobile_360.png" alt="BriefReady narrow mobile layout at 360px" width="22%" />
</p>

---

## ✨ Why BriefReady?

Before saying yes to a freelance website job, developers and small teams (2–5 people) usually receive a short chat or email full of vague words, hidden gaps, and mixed priorities. Turning those guesses into polished promises causes scope disputes later.

**BriefReady refuses to turn assumptions into requirements.** One pasted English website request feeds **four connected views** inside a single workspace — with no account, login, database, or external AI API:

| View | What you get | Guardrail |
| :--- | :--- | :--- |
| **Findings** | Grouped into **Confirmed**, **Unclear**, and **Missing** | Confirmed/Unclear show exact quoted text; Missing says *"Not identified in request."* (no invented quotes) |
| **Draft brief** | 9 editable structured fields | Unresolved details stay explicitly marked **To be confirmed** |
| **Checklist** | Builder deliverables & features only | Client-supplied assets, exclusions, and doubtful items stay **off** the list |
| **Questions** | Up to 5 ranked, editable client questions | Ready to copy into your own email or chat — BriefReady never contacts the client |

---

<a id="how-it-works"></a>
## 🧭 How It Works

### 1. End-to-End Workspace Pipeline

```mermaid
flowchart LR
    A["Client Message<br/>(Paste or Try Example)"] --> B["Input Guard<br/>(1 to 5,000 chars)"]
    B -->|"Empty / Over Limit"| E["Actionable Error<br/>(Input Preserved)"]
    B -->|"Valid"| C["Immutable Original<br/>Snapshot"]
    C --> D["Local Rule Engine<br/>(Deterministic JS/TS)"]
    D --> F["Safety Checks<br/>(Negation, Dates, Conflicts)"]
    F --> G["Canonical Review State<br/>(In-Tab React Memory)"]
    U["User Edits &<br/>Recorded Replies"] -.->|"Separate Attribution"| G
    G --> V1["Findings<br/>(Confirmed / Unclear / Missing)"]
    G --> V2["Draft Brief<br/>(To be confirmed)"]
    G --> V3["Checklist<br/>(Builder Work Only)"]
    G --> V4["Ranked Questions<br/>(Top 5 + Expand)"]
    V2 --> X["Copy / Plain Text<br/>Fallback"]
    V3 --> X
    V4 --> X
    V1 --> X
```

### 2. Conservative Safety Decision Tree (I2)

Every candidate phrase passes conservative checks **before** entering confirmed builder work:

```mermaid
flowchart TD
    S["Candidate Phrase<br/>in Original Message"] --> Q1{"Negated or<br/>Excluded?"}
    Q1 -->|"Yes — e.g. No online payments"| R1["Confirmed Exclusion<br/>(Off Checklist, No Question)"]
    Q1 -->|"No"| Q2{"Optional, Conditional,<br/>or Alternative?"}
    Q2 -->|"Yes — e.g. Maybe / If time permits / A or B"| R2["Unclear<br/>(Off Checklist, Linked Question)"]
    Q2 -->|"No"| Q3{"Conflict or<br/>Ambiguous Date?"}
    Q3 -->|"Yes — e.g. 2 pages vs 3, 04/05/2027"| R3["Unclear<br/>(Flagged, Never Guessed)"]
    Q3 -->|"No"| Q4{"Vague Wording or<br/>Relative Timing?"}
    Q4 -->|"Yes — e.g. modern, simple, ASAP"| R4["Unclear<br/>(Quote Kept Open)"]
    Q4 -->|"No"| Q5{"Client-Supplied<br/>Asset?"}
    Q5 -->|"Yes — e.g. I will provide the logo"| R5["Confirmed Responsibility<br/>(Kept Off Builder Checklist)"]
    Q5 -->|"No"| R6["Confirmed Scope<br/>(Brief + Checklist if Builder Work)"]
```

### 3. Click-to-Source (I1), User Edits & Reply Notes (I3)

```mermaid
sequenceDiagram
    actor User
    participant Orig as Original Message (Immutable)
    participant Find as Findings
    participant Brief as Draft Brief
    participant Chk as Deliverables Checklist
    participant Q as Questions

    User->>Find: Click "Menu" chip (I1)
    Find->>Orig: Highlight exact "Menu" span

    User->>Find: Click "Check source" on Missing item
    Find->>Orig: Clear active highlight & explain none found

    User->>Find: Change label Confirmed -> Unclear
    Find->>Brief: Mark "To be confirmed" + User edit badge
    Find->>Chk: Remove downgraded deliverable
    Find->>Q: Add clarification question

    User->>Find: Record a reply ("Client email: launch 20 May") (I3)
    Find->>Brief: Show separate "User-recorded clarification"
    Note over Orig,Q: Original "ASAP" stays untouched.<br/>Round 2 keeps question open until Round 3.
```

---

<a id="try-these-inputs"></a>
## 🧪 Try These Inputs

Expand any box and use GitHub's built-in copy button to test BriefReady live at **[briefready-pied-chi.vercel.app](https://briefready-pied-chi.vercel.app/)**:

<details>
<summary><b>1. Bakery acceptance example</b> — tests 4 Confirmed / 2 Unclear / 3 Missing, page chips & I3</summary>

```text
Build a modern website for my bakery. Include Home, Menu and Contact pages and a contact form. I will provide the logo. Please finish ASAP.
```

**What to look for:**
- ✅ `Website for a bakery`, `Home, Menu and Contact pages` (click **Menu** chip!), `A contact form`, `The client supplies the logo`
- ❓ `"modern"`, `"ASAP"`
- ○ Missing: contact form fields/destination, remaining content ownership, definition of done
- Checklist has 4 items (`Logo` stays off; form dependency attached) and 5 ranked questions in priority order.

</details>

<details>
<summary><b>2. Clinic fresh-input check</b> — tests exclusions, conditionals, explicit date & zero leakage</summary>

```text
Build a simple website for my clinic. Include Home and Services pages. No online payments. If time permits, add a blog. I will provide all text and photos. Please finish by 20 May 2027. The site is done when I approve the mobile layout.
```

**What to look for:**
- Only `Home page` and `Services page` enter the checklist (no Menu, Logo, form, or payments task).
- `No online payments` → Confirmed Exclusion (raises no question).
- `If time permits, add a blog` → Unclear (not promised).
- `20 May 2027` → Confirmed requested date (no deadline question).

</details>

<details>
<summary><b>3. Conflict, ambiguous date & markup safety test</b> — tests I2 + XSS escaping</summary>

```text
Two pages: Home, About, Contact. Deadline is 04/05/2027. <script>window.__xss=1</script>
```

**What to look for:**
- `Two pages: Home, About, Contact` → Unclear (count vs names disagree; `0` checklist items).
- `04/05/2027` → Unclear (could be 4 May or 5 April; never parsed with machine locale).
- `<script>window.__xss=1</script>` renders harmlessly as plain text.

</details>

<details>
<summary><b>4. Payments triad (I2 quick check)</b> — compare one sentence at a time</summary>

```text
No online payments
```
```text
Maybe add payments later
```
```text
Add online payments
```

**Expected:** Exclusion (off checklist) → Unclear optional idea (off checklist) → Confirmed feature (on checklist).

</details>

---

<a id="safety-rules-i2"></a>
## 🛡️ Safety Rules (I2)

| Client Wording | How BriefReady Handles It | Status |
| :--- | :--- | :--- |
| `"No online payments"` | Kept as an exclusion boundary; no task or payments question added | ✅ Exclusion |
| `"Maybe add payments later"` / `"If time permits, add a gallery"` | Kept out of confirmed work; asks whether it belongs in initial scope | ❓ Unclear |
| `"A booking form or a phone link"` | Flags the unresolved choice; never promises both | ❓ Unclear |
| `"Two pages: Home, About, Contact"` | Flags count vs names disagreement; blocks disputed pages from checklist | ❓ Conflict |
| `"ASAP"` / `"quickly"` / `"Next Friday"` | Preserves exact wording; never calculates a calendar date | ❓ Unclear |
| `"04/05/2027"` | Flags day/month vs month/day ambiguity; never uses machine locale | ❓ Unclear |
| `"Finish by 20 May 2027"` | Records explicit requested date without guaranteeing feasibility | ✅ Date |
| `"Add a contact form"` | Confirms the form, leaves fields & destination open, assumes no server/DB | ✅ Feature |
| `"I will provide the logo"` | Client responsibility — kept off builder checklist; other content stays open | ✅ Asset |
| `"Done when I approve the mobile layout"` | Records completion condition; never claims approval already happened | ✅ Acceptance |

---

<a id="run-locally"></a>
## 🚀 Run Locally

Requires **Node.js** and **npm**. All commands run from the repo root:

| Command | Purpose |
| :--- | :--- |
| `npm ci` | Clean install from `package-lock.json` |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Run strict TypeScript type checking |
| `npm test` | Run the automated Vitest test suite once |
| `npm run build` | Build the static production bundle into `dist/` |
| `npm run preview` | Preview the built static `dist/` bundle locally |

> [!TIP]
> **Keyboard shortcut:** Press `Ctrl + Enter` in the intake textarea to run **Review request**, and `Escape` to close the plain-text fallback dialog.

---

<a id="roadmap"></a>
## 🗺️ Round 2 → Round 3 Roadmap

```mermaid
flowchart LR
    R1["Round 1<br/>Proposal & 20-Step Design"] --> R2["Round 2 — Live Now<br/>Core Flow + I1/I2/I3 Baselines"]
    R2 --> R3["Round 3 — Next"]
    R3 --> I1["I1: Multi-line, bullets &<br/>repeated-phrase keyboard sync"]
    R3 --> I2["I2: Broader conflict, list,<br/>condition & date regression checks"]
    R3 --> I3["I3: Mark reply decisions to<br/>update brief & auto-close/reopen Qs"]
```

| Improvement | Round 2 (Shipped Now) | Round 3 (Planned Next) |
| :--- | :--- | :--- |
| **I1 — Click-to-source review** | Highlights exact quotes and individual page chips (`Home`, `Menu`, `Contact`); Missing clears active highlight with explanation | Extend to multi-line, bulleted, and repeated-phrase spans with full keyboard & screen-reader sync across layouts |
| **I2 — Safer scope interpretation** | Clause-level guards for negation, conditionals, optionality, alternatives, page-count conflicts, and ambiguous/relative dates | Reconcile counts/names across mixed sentences and bullets, catch more phrasing variants, and expand regression tests |
| **I3 — Clarification-to-brief loop** | Manual reply + stated source saved on Findings & Draft Brief while keeping original quote and open question intact | Let users mark which decisions a reply resolves so brief fields update and questions clear, keep partial gaps, or reopen when removed |

---

## 📂 More Details (Click to Expand)

<details>
<summary><b>📊 How edits & replies flow into outputs</b></summary>

| User Action | Effect Across Workspace |
| :--- | :--- |
| **Label change (`Your label`)** | Updates counts, Draft Brief, Checklist, and Questions; tagged *User edit* with *Undo changes* while preserving the original machine finding. |
| **Edit wording / field / question** | Updates the visible view and copied plain text; labelled separately from original evidence. |
| **Record a reply (I3)** | Stored with its stated source as a *User-recorded clarification* on Findings & Draft Brief; never alters the original message or auto-closes the question in Round 2. |
| **Checkboxes on Checklist** | Track local review progress only — never delivery or client approval. |
| **Reset workspace / Reload** | Clears input, findings, edits, notes, and UI state from tab memory (never clears text already copied to the system clipboard). |

</details>

<details>
<summary><b>🔐 Privacy, Security & Accessibility</b></summary>

- **React memory only:** No login, database, backend, `localStorage`, `sessionStorage`, `IndexedDB`, cookies, or URL draft state.
- **No external runtime requests:** No analytics, remote fonts, remote scripts, or external AI APIs. Reviewing, editing, and recording replies produce zero network requests. *(Note: static hosting can still log ordinary page/asset requests.)*
- **Inert rendering:** Pasted HTML/script text and URLs render as escaped plain text.
- **Accessibility:** Semantic headings/landmarks, native controls, icon + colour + text status badges (never colour alone), keyboard navigation, polite live announcements, focus restoration, narrow-screen responsive layout (verified at `360×740`), and print CSS.

</details>

<details>
<summary><b>⚠️ Known Limitations</b></summary>

- Covers **short English website requests** only — idioms, sarcasm, implied context, subtle contradictions, procurement specs, and other languages need manual review.
- Relative timing (`ASAP`, `Next Friday`), partial dates without a year (`20 May`), and ambiguous numeric dates (`04/05/2027`) stay unresolved rather than guessed.
- Recording a clarification note (I3) does **not** automatically settle or badge the linked question on the Questions tab in Round 2.
- Full offline availability is not claimed.

</details>

<details>
  
<summary><b>🧪 Testing (242 tests / 13 files) &amp; Round 1 Comparison Matrix</b></summary>


`npm test` runs **242 tests in 13 files**. Expected results were written by hand from the plan, never generated by running the code under test. The synthetic requests in `tests/fixtures.ts` are illustrative; they evaluate rules and are not training data, and no fixture receives special treatment in the code.

| File | Tests | Covers |
|---|---|---|
| `limits.test.ts` | 8 | Empty, whitespace, exactly the limit, one over |
| `segment.test.ts` | 17 | Sentences, bullets, lists and conditions keep exact offsets |
| `acceptance-example.test.ts` | 19 | The bakery example end to end |
| `safety.test.ts` | 54 | Vague wording, optional, conditional, exclusions, alternatives, counts, dates, assets |
| `decide.test.ts` | 14 | How many questions, their ranking and deduplication |
| `prove-real.test.ts` | 15 | A different business, page, order and deadline; client-supplied content; other phrasings |
| `edits.test.ts` | 27 | Corrections, edits, recorded replies, copy, clipboard, reset |
| `clarifications.test.ts` | 7 | Recorded client replies and their source, kept separate from the original request |
| `selection.test.ts` | 9 | Click-to-source: Menu, ASAP, a Missing item, repeated words |
| `format.test.ts` | 14 | Copied text matches the view and keeps attribution |
| `workspace.test.ts` | 36 | Label changes, five-question limit, messages, colour contrast |
| `release.test.ts` | 16 | Invariants over a corpus: exact quotes, stable ids, determinism |
| `source-guards.test.ts` | 6 | The source never stores, sends, injects or logs |

Vitest covers logic, state and formatting. Rendering, keyboard behaviour, clipboard and network were checked in a real browser against the production build; see [EVIDENCE.md](https://github.com/deveshh9/briefready/blob/d2dde2d5b8c5dfab67cfa12041013c423602d95a/EVIDENCE.md).

#### Round 1 promise compared with this build

| Area | Round 1 promise → Round 2 behaviour | How to verify & what changed | Remaining work |
| :--- | :--- | :--- | :--- |
| **Paste & validate** |Reject empty input; a disclosed limit (example: 5,000 characters) → **Same, with 5,000-char limit**, live count, and exact excess message | `limits.test.ts`; paste 5,001 chars. Fixed at 5,000 so the whole request stays readable beside the review. | None |
| **Review** | Original beside Confirmed, Unclear & Missing; exact quotes; *"Not identified in request."* → **Same**, plus counts, legend, plain-language reason & linked question | Bakery example: `4 / 2 / 3`. Open brief fields now quote the request (e.g. `To be confirmed (request states "ASAP")`). | None |
| **Correct** | Correct classifications & draft; record later clarification separately → **Labels/wording with undo**; brief fields, rows & questions editable; reply + source on any open item | Change a label; watch checklist; record a reply. Missing items require real supporting words so user text cannot pose as a quote. | Replies resolving questions (Round 3) |
| **Copy** | Brief, confirmed checklist, questions or complete review → **Four copy actions** with current edited content + selectable plain-text panel | Copy, then paste somewhere. Panel is also available on request, not only when copying fails. | None |
| **Reset** | Clears workspace; reload clears memory → **Same**, plus focus returns to input | `Reset workspace`. Notice clarifies the system clipboard is not touched. | None |
| **I1 Click-to-source** | Demo: highlight item phrase. Finish: accurate occurrences; no source for Missing → **Item, page inside group, repeated-word occurrence & user-identified words highlight from stored offsets**; Missing clears & reports | Select `Menu`, then `ASAP`, then Missing form details. *Pulled forward:* repeated words & Missing clearing work now. | Multi-line & bulleted evidence; keyboard & screen-reader sync across layouts |
| **I2 Safer scope** | Demo: negation & optional wording. Finish: count conflicts & ambiguous dates → **Negation, optional, conditional, alternatives, count conflicts, vague, relative & ambiguous dates** | Test `"No online payments"`, `"Maybe add payments later"`, `"Add online payments"`, `"Two pages: Home, About, Contact"`, `"04/05/2027"`. *Pulled forward:* count conflicts & ambiguous dates work now. | More phrasings across sentences/bullets; explain which wording conflicts; more regression tests |
| **I3 Clarification loop** | Demo: attach clarification & source. Finish: update draft & refresh linked questions → **Reply & source recorded** on open item, shown in brief & copies; original, machine finding & question untouched | Attach `"Client email: launch 20 May"` to Deadline. Question refresh left for Round 3 as planned. | Mark which decisions a reply settles; update brief & re-rank, clear and restore questions |
| **Stack** | React, TypeScript, Vite, CSS, Vitest, Git, static hosting → **Same + strict TypeScript + production CSP** | npm run build. CSP lets the browser block script-initiated network requests after load. | None (published on GitHub and Vercel) |
| **Privacy & accessibility** | Text only; no storage; keyboard, focus, contrast, status messages → **Implemented and checked** | Source scans; keyboard-only run; contrast test. | Screen-reader testing |
| **User validation** | Only if willing participants were available → **Not conducted** (no participants recruited, no feedback claimed) | — | Optional, with permission |

</details>

<details>
  
<summary><b>📦 Dependencies, Licences & AI Disclosure</b></summary>

Runtime: react 19.3.1 and react-dom 19.3.1 (both MIT). Nothing else ships to the browser.

Development only: typescript 7.1.2 (Apache-2.0), vite 8.4.4, vitest 5.1.2, @vitejs/plugin-react 6.3.1, @types/react 19.3.4, @types/react-dom 19.3.0 and @types/node 26.6.12 (all MIT).

Assets. One favicon, drawn as a small SVG. No fonts, images or icon packs are loaded; the status icons are drawn inline.
Reused boilerplate. The project was scaffolded with the React and TypeScript template of create-vite (MIT): the HTML entry, the Vite and TypeScript configuration files and the ignore files. The CSP plugin, the engine, the state, the interface, the styles and the tests were written for this project. No UI library, CSS framework or copied snippets are used.
APIs, models, data and services. The only runtime API is the browser Clipboard API, called from a click. There is no AI model, training, inference service, API key, dataset, analytics or external service. Node.js and npm are used to install, test and build only. The synthetic fixtures in tests/ evaluate the rules and are not training data.

#### Authorship & AI Assistance

**BriefReady** is a solo project by **Devesh Paliwal** (team `devesh_paliwal`, SRM University AP, third year, B.Tech CSE), who owns the product vision, requirements specification, scope decisions, testing verification, GitHub repository, live deployment, documentation, and final demo.

BriefReady uses **zero** runtime AI APIs or models. During development, AI tools were used as disclosed below:

- **Round 1 (Proposal):** ChatGPT assisted with planning and writing the proposal, and
Antigravity assisted with drafting, formatting, diagram creation, and PDF export.
- **Round 2 (Build):** ZCode coding agent for implementing the codebase from the written build specification, and Antigravity for README restructuring, and Round 2 report PDF formatting.

All AI tools are development aids only, not team members.

</details>

<a id="5-minute-demo-script"></a>
<details>
<summary><b>🎬 5-Minute Live Judge Demo Script</b></summary>

- [ ] **1. Bakery review:** Paste the bakery request (or click *Try an example*) → inspect **4 Confirmed, 2 Unclear, 3 Missing** beside the verbatim source.
- [ ] **2. Click-to-source (I1):** Click **Menu**, then **ASAP**, then **Check source** on a Missing item → show highlight moves and clears cleanly.
- [ ] **3. Outputs:** Open **Draft brief**, **Checklist** (`Logo` excluded, form dependency attached), and **Questions** (5 ranked copyable questions).
- [ ] **4. Edit, undo & reply (I3):** Change `A contact form` to **Unclear** → verify Checklist drops from `4` to `3` → undo back to **Confirmed** → record `Client email` / `launch 20 May` on `ASAP` → confirm original stays `ASAP`.
- [ ] **5. Copy & Reset:** Copy a section or inspect **Plain text**, then click **Reset workspace** and confirm clean reset.
- [ ] **6. Unfamiliar input (I2):** Paste the clinic request or conflict/ambiguous-date snippet → show conservative handling and one honest limitation.

</details>

---

<div align="center">

<sub>Built by <strong>Devesh Paliwal</strong> (<code>devesh_paliwal</code>)— Clear briefs. Visible unknowns.</sub>

</div>
