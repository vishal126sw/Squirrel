# Test Ideas

A running backlog of unit, integration, and security test ideas to implement across `apps/api/tests/`, `apps/web/tests/`, and `packages/core/tests/`.

## 1. Gemini API Token Format Validation
- **Target:** `packages/core/` / `apps/web/src/components/SettingsView.tsx`
- **Ideas:**
  - Accepts standard Google Gemini API keys starting with `AIza` (e.g., 39-character `AIzaSy...` keys and valid length variations with letters, digits, `-`, `_`).
  - Trims accidental leading/trailing whitespace or pasted surrounding quotes.
  - Rejects empty or whitespace-only input when clicking **Apply** and surfaces an error notification in the notification panel.
  - Rejects keys containing invalid characters (spaces inside the token, punctuation other than `-`/`_`), or tokens that are far too short.
  - Rejects accidentally pasted `GEMINI_API_KEY=...` prefixes with a clear error message.
  - Confirms valid tokens are stored strictly in memory and never persisted to `localStorage`, `sessionStorage`, cookies, or IndexedDB.

## 2. Dynamic Custom Property Inheritance
- **Target:** `apps/api/tests/` (`properties/service.py`, `items/service.py`) & `apps/web/tests/` (`PropertiesPanel.tsx`, `InheritPromptModal.tsx`)
- **Ideas:**
  - **Yes, inherit:** Creating a subfolder or list with `inherit_parent_properties = true` returns the parent folder's active properties marked `inherited: true` with the correct `source_id` / `source_name`.
  - **No, start fresh:** Creating a child with `inherit_parent_properties = false` returns an empty effective schema and stops inheritance chains (a grandchild inheriting from that child only gets the child's own properties, not the grandparent's).
  - **One-way live propagation:** Adding or updating a property on a parent immediately appears in all inheriting descendants without duplicating rows in `property_definitions`.
  - **Child isolation:** Adding, overriding (same `key`), or deleting a property on a child never mutates its parent or sibling folders/lists.
  - **List-level item consistency:** Fetching `GET /v1/items?list_id=...` after adding a new property returns that property ID on every existing item in the list with `null` until edited.
  - **Soft-delete propagation:** Soft-deleting a parent property (`is_deleted = true`) removes it from the effective schema of inheriting descendants.
  - **UI inheritance prompt:** Creating a folder/list inside a parent with properties displays the *"Inherit properties from '[Parent Name]'?"* prompt; creating inside an empty-schema parent skips the prompt.

## 3. Recycle Bin & Selective Restore
- **Target:** `apps/api/tests/` (`trash/service.py`) & `apps/web/tests/` (`RecycleBinPopover.tsx`)
- **Ideas:**
  - `GET /v1/trash` returns only `is_deleted = true` Stashes (`entity_type: "stash"`) and Collections (`entity_type: "collection"`), ordered newest-deleted first.
  - `POST /v1/trash/restore` restores only the selected `{ entity_type, id }` items while leaving unselected deleted items in the bin.
  - Restoring a child whose original `parent_id` is still deleted safely resets `parent_id = null` and returns `restored_to_root: true`.
  - Restoring a parent Stash and its child Collection in the same batch preserves the child's `parent_id`.
  - Restoring updates the sidebar tree and Recycle Bin badge immediately.

## 4. Global Search
- **Target:** `apps/api/tests/` (`search/service.py`) & `apps/web/tests/` (`GlobalSearchModal.tsx`)
- **Ideas:**
  - `GET /v1/search?q=...` performs case-insensitive matching across Stashes (name/description), Collections (name/description), Acorns (title/URL/source/tags), and Traits (property label/key and saved `item_property_values`).
  - `types` CSV parameter filters returned groups (e.g., `types=acorns,traits` leaves `stashes` and `collections` empty).
  - Soft-deleted Stashes, Collections, Acorns, and Traits are excluded from search results.
  - Clicking a hit in `GlobalSearchModal` navigates directly to the target Stash, Collection, Acorn's Collection, or Trait owner.
