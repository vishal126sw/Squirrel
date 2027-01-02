# Squirrel — User Guide (Read Before You Use)

> **Maintenance Rule:** Any PR or feature change affecting the UI, terminology, or user workflows **must** update this guide so it stays accurate as Squirrel evolves.

Welcome to your **Squirrel app**—a cozy, local-first home for stashing Instagram Reels, articles, videos, and web links without handing your reading list over to someone else's cloud.

---

## Quick Glossary

| Squirrel Term | Everyday Meaning | What It Does |
| --- | --- | --- |
| **App** | Workspace | Your entire local Squirrel app and hierarchy |
| **Stash** / **Sub-stash** | Folder / Subfolder | Organizes related Collections into a nested tree |
| **Collection** | List | Holds your saved Acorns with a shared set of Traits |
| **Acorn** | Saved Item | An Instagram Reel or website URL you want to keep |
| **Traits** | Custom Properties | Custom fields (`text`, `number`, `url`, `select`, `multi_select`, `checkbox`, `date`) |
| **Stash it** | Save URL | Adds a new Acorn into the active Collection or app root |

---

## How to Organize Your App

1. **Create Stashes, Sub-stashes, and Collections**
   - Use **`+ New Stash`** or **`+ New Collection`** in the left parchment sidebar to create top-level entries.
   - Hover over any Stash and click **`+📁`** (New Sub-stash) or **`+📑`** (New Collection) to nest inside it.
   - Collections are always listed **before** Sub-stashes inside a Stash for faster access.
2. **Rename, Upload Icon, Delete, or Set Default (`•••` menu)**
   - Hover over any Stash, Sub-stash, or Collection and click the **`•••`** meatball menu.
   - **Set Default (`☆` / `★`):** Opening `/` lands directly on your chosen default page.
   - **Rename:** Edits the name inline and updates the URL path automatically (spaces become hyphens, e.g., `/folders/Design-Inspiration/UI-Reels`).
   - **Upload Icon / Remove Icon:** Upload a custom image icon (PNG, JPEG, WebP, or GIF) for an existing Stash or Collection directly from the `•••` menu (not available during initial creation).
   - **Delete:** Asks for a quick confirmation click before soft-deleting (preserving tombstones for future cloud sync).
3. **Drag, Drop & Safe Move Popup**
   - Drag any Collection, Sub-stash, or Stash onto another Stash to move it, or onto **`Drop here to move to root`** to un-nest it.
   - **Safe Move Trait Inheritance:** If the target Stash defines inherited Traits, Squirrel pauses the move and shows a confirmation popup listing incoming Traits, nested descendant impact, and any Trait name/type collisions. Choose **Keep & Merge**, **Drop / Delete Old Traits**, or **Keep Existing Only (Do Not Inherit)**. Moving into a Stash with no Traits happens immediately with no popup.
   - **Quick Select Mode:** Click the checkbox icon in the sidebar toolbar to select multiple Stashes and Collections at once for **bulk delete** (into the Recycle Bin) or **bulk drag-and-drop** moving.
4. **Collapsible Icon Rail & Running Squirrel Toggle**
   - Click the **running squirrel toggle** in the sidebar header to collapse or expand the sidebar (the squirrel runs left when closing and runs right when opening).
   - When collapsed into the compact icon rail, **double-click anywhere** inside the sidebar (any icon or empty space) to expand it again.
   - Keeps the **Squirrel acorn mark**, **All Acorns**, **Notifications**, **Recycle Bin**, and **Settings** within reach.
5. **Recycle Bin (Undo / Restore & Clear All)**
   - Located in the bottom-left sidebar **to the right of Notifications** (with a terracotta badge when deleted items exist).
   - Click the bin icon to review soft-deleted **Stashes** and **Collections**, use **Undo** or **Delete** on a single row, or check multiple rows and click **Undo Selected** / **Delete**.
   - When restoring a parent **Stash** that has deleted Sub-stashes or Collections, Squirrel prompts whether to restore **with children** or **parent only**. If an item's original parent Stash is still in the Recycle Bin, Squirrel safely restores it to root and notifies you.
   - Use **Clear All** (with a permanent-deletion warning) to empty the Recycle Bin completely.

---

## Using Traits (Custom Properties)

- **Collection Consistency:** Every Acorn inside a Collection shares the exact same set of Traits. When you add a new Trait, it appears immediately on every existing Acorn in that Collection (empty until you fill it in).
- **One-Way Inheritance:**
  - When creating a new **Stash**, **Sub-stash**, or **Collection** inside a parent that already has Traits, Squirrel asks: *"Inherit traits from '[Parent Name]'?"*
  - **Yes, inherit traits:** Adding or editing a Trait on the parent propagates live to all inheriting children.
  - **No, start fresh:** The child starts with its own independent Traits and stops inheritance from that parent.
  - Editing or adding a Trait on a **child** never modifies its parent or siblings.
- Click **`Traits (N)`** inside any Stash or Collection header to view inherited vs. own Traits, add new Traits, or delete own Traits.

---

## Views & Stashing Acorns

- **Auto-Detected Sources:** Paste any URL into the Quick Add bar and click **`Stash it`**. Squirrel automatically recognizes top websites (Instagram Reels, YouTube, GitHub, X/Twitter, Reddit, TikTok, Notion, Figma, Medium, Substack, and more) with no manual dropdown needed.
- **Stash Health / Cleanup View:** Directly above the bottom-left Settings / Recycle Bin / Notifications bar, open **Stash Health / Cleanup** to review **Duplicates** (grouped by normalized URL, clearly showing whether copies repeat in the **Same Stash/Collection** or **Across Different Stashes** with breadcrumbs, dismiss, and soft-delete) or run an on-demand **Dead / Unreachable Links** scan (rate-limited to 25 links per scan).
- **Toggle Table & Card Views:** Use the **`Table | Cards`** switch in the filter bar:
  - **Table View:** Clean editorial database rows with dedicated inline-editable columns for every effective Trait.
  - **Card View:** Airy stationery cards showing the title, source badge, URL preview, and compact Trait fields.
  - **Per-Scope Visible Traits:** Click **`Traits (visible/total)`** next to the view toggle to show or hide specific Traits for the current Collection or Stash only.
- **Global Search:** Click the search bar in the top-right header (or press `Ctrl+K` / `Cmd+K`) to search across **Stashes**, **Collections**, **Acorns**, and **Traits** (both trait names and saved values). Toggle any combination of the **Stashes**, **Collections**, **Acorns**, and **Traits** filter chips, then click a result to jump straight to it.
- **Local Filters:** Inside any view, filter Acorns by **All**, **Instagram Reels**, or **Web URLs**, or narrow down by keyword.

---

## Security & Gemini API Token (Settings)

Open **Settings** via the gear icon (`⚙`) at the bottom-right of the sidebar.

- **Strictly In-Memory:** Your optional **Gemini API Token** is validated directly against the Gemini API and kept **only in RAM** (React memory). It is **never** written to `localStorage`, `sessionStorage`, cookies, IndexedDB, SQLite, or Firebase. Refreshing or closing the tab clears it immediately.
- **Ask Assistant (Read-Only + Confirmed Actions):** The **Ask** button stays visible to the left of the Search bar. If no valid token is set, clicking **Ask** shows a warm notification linking straight to **Settings**. With a valid token, ask read-only questions or request supported changes (**Move Acorns**, **Create Stash / Collection**, **Create Acorns (bulk URL add)**, **Add / Edit Trait**, or **Soft-Delete to Recycle Bin**). Ask always shows a read-only preview card first—nothing changes until you click **Confirm**, and completed actions include an inline **Undo** button. Short-term chat history stays in memory across closing the popup or clicking citations, and clears only when you click **New chat** or when your Gemini token expires/is cleared. Referencing *"this stash"* when not viewing a Stash warns you directly without guessing.
- **Safety Warnings:** Changing the timer triggers a confirmation notification in the bottom-left **Notifications** popup (and warns if set above `60` minutes).
- **Manual Clear:** Click the trash icon in Settings or **Clear Token** inside **Ask** to wipe the token immediately.

## Keyboard Shortcuts (Settings)

- **Off by Default & Local-Only:** Enable **Keyboard shortcuts** with the sliding toggle in **Settings** (`localStorage` key `burrow_keyboard_shortcuts_v1`, strictly separate from the in-memory Gemini token). All shortcuts start blank, rows only appear when toggled on, and turning it off keeps your bindings saved while pausing the global listener.
- **Supported Actions:** **Search**, **Ask** (triggers the same Settings notification if no valid token is set), **Go to Settings**, **Go to Home**, **New Stash**, **New Collection**, and **Toggle Sidebar** (runs the animated Running Squirrel transition).
- **Safe Recording:** Click any binding to record a new combo (`Esc` cancels), use **Clear All** to unbind every shortcut at once (or the row **×** to clear one), warns on internal conflicts (with one-click **Swap**) and browser-reserved combos, and ignores shortcuts while typing in inputs.

## Export (Settings)

- **Lossless JSON & Human-Readable Markdown:** Choose **Whole App** or any specific **Stash / Collection** and click **Export JSON** or **Export Markdown** (`GET /v1/export`) to download a dated file (`squirrel-export-YYYY-MM-DD.json` / `.md`).
- **Secrets Excluded:** The ephemeral Gemini API token and local secrets are never included in exported files.

---

## Changelog / Last Updated

- **2027-01-02 (`0.3.0`):** Upgraded **Ask** from read-only to confirmed actions (`move_acorns`, `create_node`, `create_acorns`, `rename`, `add_trait`, `set_trait_values`, `soft_delete`) with two-phase Proposal → Confirm preview cards, short-term in-memory history, strict `"this stash"` scope guard, live stale-preview checks, and inline **Undo**.
- **2027-01-02 (`0.2.1`):** Added **Export** section in **Settings** (`GET /v1/export?format=json|md&scope=...`) supporting Whole App or single Stash/Collection downloads with secrets excluded.
- **2027-01-02 (`0.1.19`):** Added **Stash Health / Cleanup** dropdown & modal (**Duplicates** + on-demand **Dead / Unreachable Links** scan) and **Auto-Enrich on "Stash it"** (`POST /v1/enrich` + optional in-memory Gemini **Suggest Tags** button).
- **2027-01-01:** Updated **Keyboard shortcuts** in **Settings** with an Acorn & Paper sliding toggle switch, blank initial bindings, rows revealed only when enabled, and **Clear All** replacing **Reset to Defaults**.
- **2027-01-01:** Added opt-in **Keyboard shortcuts** section in **Settings** (`useKeyboardShortcuts.ts`, off by default, local-only) with click-to-record, conflict swap, browser-reserved warnings, and the Running Squirrel sidebar toggle shortcut.
- **2027-01-01:** Replaced the top-left `"All Acorns"` breadcrumb button with a minimal **Home** icon button and updated the default Stash/Collection menu toggle to show **Remove default** when active.
- **2027-01-01:** Removed the model selector from **Settings** (defaulting internally to `gemini-helium`), kept the **Ask** button permanently visible in the top bar, and added a warm dismissible notification with a clickable **Settings** link when no valid Gemini token is set.
- **2027-01-01:** Added the read-only **Ask** assistant (`useAskBurrow.ts` & `AskModal.tsx`) with live Gemini token validation, model selector (`gemini-helium`, `gemini-3.5-flash-lite`, `gemini-4-neon`, `gemini-4-carbon`), hideable countdown timer, scope pills, and clickable citations.
- **2027-01-01:** Added **Safe Move confirmation popup** (`/v1/moves/preview` & `/v1/moves/commit`) for Trait inheritance/collisions, **Sidebar Quick Select** mode for bulk delete and bulk drag-and-drop, and cleaned up the **Global Search** bar with multi-select scope chips.
- **2027-01-01:** Moved **Recycle Bin** into the bottom-left sidebar to the right of **Notifications**, added double-click anywhere on the collapsed sidebar to expand, and updated documentation.
- **2027-01-01:** Added `RunningSquirrelToggle` — the sidebar collapse/expand button now features an animated line-art squirrel that runs left when closing and runs right when opening (respecting `prefers-reduced-motion`).
- **2027-01-01:** Initial living guide created covering Step 11 (Acorn & Paper editorial theme, Squirrel & Nuts terminology, Traits & one-way inheritance, Table/Card views, and ephemeral Gemini token settings).
