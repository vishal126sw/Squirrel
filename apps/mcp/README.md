# Squirrel MCP Server Adapter (`apps/mcp`)

Reserved for a future **thin Model Context Protocol (MCP) server adapter** optimized for **Google Gemini** via the **`@google/genai` SDK** and **Gemini Interactions API**.

## Architectural Role
- Wraps the canonical `apps/api` HTTP contract defined in [`packages/core/openapi.yaml`](../../packages/core/openapi.yaml) as typed MCP tools and resources.
- Maps **1:1** to API `operationId`s (e.g., `list_items`, `save_item`, `update_item`, `delete_item`, `sync_items`).
- Contains **zero duplicated business logic** and **no direct database or Firestore access**.
- Authenticates against the local Windows Docker `apps/api` instance using a **scoped Personal Access Token** (`read:items`, `write:items`) rather than a user JWT or Firebase service account.

> **Status:** Reserved directory only (Step 6). Implementation will follow once `apps/api` is live.
