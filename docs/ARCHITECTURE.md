# Squirrel — System Architecture

Squirrel is an **API-first, local-first** "Save-It-Later" platform for Instagram Reels and website URLs. It is designed for **Google Gemini** integration (via `@google/genai` and the Gemini Interactions API) through a future thin **Model Context Protocol (MCP)** adapter in `apps/mcp/`.

## Architectural Rules

### Rule 1: Single Write/Mutation Path via `apps/api`
**All client mutations — Web PWA (`apps/web`), Mobile (`apps/mobile`), and any future Gemini/MCP agent (`apps/mcp`) — MUST go through the `apps/api` contract defined in [`packages/core/openapi.yaml`](../packages/core/openapi.yaml).**

- Clients MUST NOT perform direct writes to the local SQLite database or Firestore for core business logic.
- `apps/api` is the single authority for validation, soft-delete tombstones, revision increments, rate limiting, and triggering encrypted cloud sync.
- `packages/core/src/apiClient.ts` exposes the typed interface aligned **1:1** with the OpenAPI `operationId`s (`list_items`, `save_item`, `update_item`, `delete_item`, `sync_items`), which also map 1:1 to future MCP tool names.

```text
  Web PWA (apps/web)       Mobile (apps/mobile)       Gemini MCP (apps/mcp)
          │                         │                           │
          └─────────────────────────┴───────────────────────────┘
                                    │  HTTPS / Loopback HTTP
                                    │  Contract: packages/core/openapi.yaml
                                    ▼
                        apps/api (Windows Docker Host)
                        ├── Auth (JWT + Scoped PATs)
                        ├── Validation & Business Logic
                        ├── Local SQLite (Primary Source of Truth)
                        └── Sync Engine (AES-256-GCM → Firestore)
```

### Rule 2: Dual Authentication Model (JWT + Scoped PATs)
**`apps/api` authentication MUST support both:**

1. **Short-lived user JWTs** — Issued for interactive human sessions in **Web (PWA)** and **Mobile** clients.
2. **Scoped Personal Access Tokens (PATs)** — Long-lived, revocable, least-privilege bearer tokens scoped explicitly to:
   - `read:items` — Required for read/search operations (`list_items`).
   - `write:items` — Required for mutating and sync operations (`save_item`, `update_item`, `delete_item`, `sync_items`).

This ensures a future MCP server (`apps/mcp`) connected to Google Gemini can authenticate securely against the user's local Windows Docker instance with minimal blast radius—and can be revoked independently without affecting Web/Mobile sessions or exposing Firebase credentials.

## Gemini & MCP Integration Principles
- **Target Ecosystem:** Google Gemini (`@google/genai` SDK / Gemini Interactions API) — strict JSON Schemas in `packages/core/openapi.yaml` are designed for direct compatibility with Gemini function calling and structured outputs.
- **Local Key Hygiene:** `GEMINI_API_KEY` stays strictly local per user in `.env`, is never committed to Git, and is never baked into Docker images.
- **Zero Duplication:** `apps/mcp` will remain a thin protocol adapter translating MCP tool calls directly to `apps/api` endpoints via `SquirrelApiClient`.

## Headless UI Boundary
- **`packages/core/`**: Domain types, OpenAPI contract, API client interface, E2EE contracts, and feature-flag stubs.
- **`packages/ui/`**: Design tokens (`tokens.css`, `theme.ts`) and unstyled component contracts (`SavedItemCardProps`) so a future UX designer can build or swap views without touching API, sync, or encryption logic.
