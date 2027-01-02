# Squirrel

Self-hosted, local-first **"Save-It-Later"** application for capturing and organizing **Instagram Reels** and **website URLs** across **Web (PWA)** and **Mobile**. Hosted locally on Windows via Docker, with **Firebase (Auth + Firestore)** for authenticated cloud sync.

> **Status:** Step 11 complete — Cozy Editorial / Stationery Web UI (`apps/web`), FastAPI + SQLite backend (`apps/api`), inheritable Traits, and strict repository hygiene.
>
> **Read Before You Use:** Start with the [**Squirrel User Guide (`docs/USER_GUIDE.md`)**](docs/USER_GUIDE.md) for the Squirrel & Nuts glossary, organizing tips, Traits inheritance rules, and ephemeral token security notes. Any PR changing UI, terminology, or workflows **must** update `docs/USER_GUIDE.md`.
>
> **Releases:** On every release, bump the root [`VERSION`](VERSION) file and add a corresponding entry to [`CHANGELOG.md`](CHANGELOG.md).

## Test Scenarios & Seeding

Reusable JSON scenarios live in `apps/api/seeds/scenarios/` (`small`, `deep_inheritance`, `stash_health`). Run them inside your running API container:

```powershell
# List available scenarios
docker exec squirrel-api python scripts/seed.py --list

# Seed a scenario (keeps existing data)
docker exec squirrel-api python scripts/seed.py small

# Wipe existing rows and seed fresh
docker exec squirrel-api python scripts/seed.py deep_inheritance --reset
```

To add a new scenario, drop a `<name>.json` file in `apps/api/seeds/scenarios/` following the structure of `small.json`.

## Monorepo Layout

```text
Squirrel/
├── apps/
│   ├── api/                  # Local-first backend API (Docker-hosted on Windows)
│   │   ├── src/
│   │   │   ├── auth/         # Authentication & token verification
│   │   │   ├── items/        # Saved Reels & URLs CRUD/metadata
│   │   │   ├── sync/         # Local ↔ Firestore sync orchestration
│   │   │   └── security/     # Rate limiting, input validation, hardening
│   │   └── tests/            # API unit & integration tests
│   ├── web/                  # Web PWA client
│   │   ├── src/
│   │   └── tests/            # Web unit & component tests
│   └── mobile/               # Mobile client
│       ├── src/
│       └── tests/            # Mobile unit & component tests
├── packages/
│   ├── core/                 # Headless domain layer shared across clients
│   │   ├── src/
│   │   │   ├── types/        # Shared TypeScript domain & DTO types
│   │   │   ├── api-client/   # Typed client for apps/api
│   │   │   ├── e2ee/         # Client-side end-to-end encryption helpers
│   │   │   ├── sync/         # Local-first sync engine & conflict resolution
│   │   │   └── feature-flags/# A/B testing & feature-flag stub
│   │   └── tests/            # Core unit tests (crypto, sync, flags, types)
│   └── ui/                   # Design system & UX handoff boundary
│       └── src/
│           ├── components/   # Placeholder presentational components
│           └── tokens/       # Design tokens (color, spacing, typography)
├── infra/
│   ├── docker/               # Future Dockerfiles & Compose configs (Windows host)
│   └── firebase/             # Future Firestore rules, indexes & emulator config
├── scripts/                  # Local dev, backup & Windows automation scripts
├── docs/
│   ├── SECURITY.md           # Security architecture & hygiene guidelines
│   └── pentests/             # Future penetration-test reports & remediation logs
├── .github/
│   └── workflows/            # Future CI/CD pipelines (lint, test, secret scan)
├── .gitignore                # Strict ignore rules for secrets, DBs, keys, artifacts
└── .gitleaks.toml            # Secret-scanning ruleset (Firebase, keys, tokens)
```

## Architecture Overview

### Local-First Data Flow
1. **Primary Source of Truth (Local):** Clients interact with the self-hosted API (`apps/api`) running locally on Windows via Docker, backed by a local database (excluded from Git via `.gitignore`). Captures work reliably even when offline or disconnected from the cloud.
2. **Optional / Authenticated Cloud Sync (Firebase):** **Firebase Auth** handles user identity and **Firestore** acts as an encrypted cloud sync layer so saved items stay synchronized between the Web PWA and Mobile devices.
3. **End-to-End Encryption (Planned):** Sensitive payloads are encrypted on the client via `packages/core/src/e2ee/` before leaving the device/local API for Firestore.

### Headless UI Separation (UX Handoff Ready)
To keep future UX design work decoupled from business logic:
- **`packages/core/`** owns **all** headless logic: domain types, API client, E2EE helpers, sync engine, and feature-flag evaluation. It must not import UI frameworks or styling libraries.
- **`packages/ui/`** contains only **presentational placeholder components** and **design tokens** (`tokens/`). A future UX designer can restyle or replace `packages/ui/` without touching sync, auth, or encryption code.
- **`apps/web/`** and **`apps/mobile/`** wire `packages/core/` state into `packages/ui/` components.

## Repository Conventions

| Concern | Location |
| --- | --- |
| Unit & integration tests | `apps/api/tests/`, `apps/web/tests/`, `apps/mobile/tests/`, `packages/core/tests/` |
| Feature flags & A/B testing | `packages/core/src/feature-flags/` |
| Security architecture | [docs/SECURITY.md](docs/SECURITY.md) |
| Pen-test reports & findings | `docs/pentests/` |
| Infrastructure & Firebase rules | `infra/docker/`, `infra/firebase/` |
| CI/CD & secret-scanning workflows | `.github/workflows/` |

## Security & Secret Hygiene
- Never commit `.env` files, private keys (`*.pem`, `*.key`), local databases (`*.db`, `*.sqlite*`), or Firebase service account JSONs. See `.gitignore`.
- Run Gitleaks against this repo using `.gitleaks.toml` once configured in local hooks and CI (`.github/workflows/`).
- See [docs/SECURITY.md](docs/SECURITY.md) for full details.

## Launching Locally (API + Notion-Style Web UI)

1. **Generate `.env` and secrets (first time only):**
   ```powershell
   .\scripts\setup.ps1
   ```
2. **Option A — Run both API and Web UI via Docker Compose (recommended on Windows if Node is not installed):**
   ```powershell
   docker compose --env-file .env `
     -f infra/docker/docker-compose.yml `
     -f infra/docker/docker-compose.dev.yml `
     up -d --build
   ```
   - Web UI: `http://127.0.0.1:5173` (Vite proxies `/v1` and `/health` to `api:3000`)
   - API Docs (Swagger): `http://127.0.0.1:3000/docs`

3. **Option B — Run Docker API + local Vite dev server (if Node 20+ is installed):**
   ```powershell
   docker compose --env-file .env -f infra/docker/docker-compose.yml up -d --build
   cd apps/web
   npm install
   npm run dev
   ```
   - Vite automatically proxies `/v1` and `/health` to `http://127.0.0.1:3000`.
