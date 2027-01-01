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
