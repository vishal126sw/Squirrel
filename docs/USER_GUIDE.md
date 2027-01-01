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
3. **Drag & Drop**
   - Drag any Collection, Sub-stash, or Stash onto another Stash to move it.
   - Drag an item onto **`Drop here to move to root`** to un-nest it back to the top level.
4. **Collapsible Icon Rail**
   - Click the panel icon in the sidebar header to collapse it into a compact icon rail keeping the **Squirrel acorn mark**, **All Acorns**, **Notifications**, and **Settings** within reach.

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
- **Toggle Table & Card Views:** Use the **`Table | Cards`** switch in the filter bar:
  - **Table View:** Clean editorial database rows with dedicated inline-editable columns for every effective Trait.
  - **Card View:** Airy stationery cards showing the title, source badge, URL preview, and compact Trait fields.
- **Search & Filters:** Filter by **All**, **Instagram Reels**, or **Web URLs**, or search by keyword.

---

## Security & Gemini API Token (Settings)

Open **Settings** via the gear icon (`⚙`) at the bottom-right of the sidebar.

- **Strictly In-Memory:** Your optional **Gemini API Token** is kept **only in RAM** (React memory). It is **never** written to `localStorage`, `sessionStorage`, cookies, IndexedDB, SQLite, or Firebase. Refreshing or closing the tab clears it immediately.
- **Auto-Clear Timer:** Defaults to `30` minutes with a live countdown (`Expires in MM:SS`). When it hits `0`, the token is wiped automatically.
- **Safety Warnings:** Changing the timer triggers a confirmation notification in the bottom-left **Notifications** popup (and warns if set above `60` minutes).
- **Manual Clear:** Click the trash icon at any time to wipe the token immediately.

---

## Changelog / Last Updated

- **2027-01-01:** Added `RunningSquirrelToggle` — the sidebar collapse/expand button now features an animated line-art squirrel that runs left when closing and runs right when opening (respecting `prefers-reduced-motion`).
- **2027-01-01:** Initial living guide created covering Step 11 (Acorn & Paper editorial theme, Squirrel & Nuts terminology, Traits & one-way inheritance, Table/Card views, and ephemeral Gemini token settings).
