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
