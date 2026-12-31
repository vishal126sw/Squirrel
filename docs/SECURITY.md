# Security Architecture & Repository Hygiene

This document defines the security baseline for **Squirrel**—a self-hosted, local-first "Save-It-Later" monorepo (Web PWA + Mobile + Windows Docker API + Firebase Auth/Firestore cloud sync).

## 1. Threat Model & Local-First Trust Boundaries

- **Local Device & Windows Docker Host:** Treated as the primary storage boundary for the local database and self-hosted `apps/api` service.
- **Cloud Sync Layer (Firebase Auth + Firestore):** Treated as an untrusted-storage sync relay for sensitive user data.
  - Authentication relies on Firebase Auth.
  - Authorization is enforced via least-privilege Firestore Security Rules (`infra/firebase/firestore.rules`) with a default deny-all fallback and strict per-user isolation (`request.auth.uid == userId`).
  - **Pairing Auth + Rules with Client-Side AES-256-GCM E2EE:** Firebase Auth and Firestore rules protect *who* can read or write a user's sync path, while client-side **AES-256-GCM** encryption (`packages/core/src/e2ee/`) protects *what* is stored. Even before data leaves the device, item payloads (Instagram Reel links, URLs, titles, notes) are encrypted into `{ ciphertext, iv, authTag, updatedAt, isDeleted }` (plus optional `keyVersion`). Firestore rules strictly reject any document containing unexpected/plaintext fields, oversize blobs, or future-dated timestamps—giving defense in depth even if cloud storage is inspected or rules are ever misconfigured.
- **Headless Separation (`packages/core` vs. `packages/ui`):** Security-critical logic (auth, E2EE, validation, sync state) lives strictly inside `packages/core/` and `apps/api/src/security/`. Presentational code in `packages/ui/` must never handle raw private keys, service credentials, or direct database calls.

## 2. Secret Management & Prevention

### `.gitignore` Enforcement
The repository root [`.gitignore`](../.gitignore) strictly blocks:
- Environment files (`.env`, `.env.*`), while allowing committed templates (`.env.example`).
- Cryptographic key material (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `*.keystore`, SSH keys).
- Firebase & Google Cloud credentials (`*firebase-adminsdk*.json`, `service-account*.json`, `google-services.json`, `GoogleService-Info.plist`, `.firebase/`).
- Local database files and dumps (`*.db`, `*.sqlite*`, `*.dump`, `*.bak`, `volumes/`).
- Build, dependency, and raw scanner outputs (`node_modules/`, `dist/`, `gitleaks-report*.json`).

### Secret Scanning (`.gitleaks.toml`)
The root [`.gitleaks.toml`](../.gitleaks.toml) extends Gitleaks' default ruleset with targeted detectors for:
- Firebase / Google API keys (`AIza...`)
- Firebase Admin SDK service account JSONs
- Hardcoded Firebase secrets and URLs with embedded auth tokens
- Hardcoded E2EE/JWT/session keys and Bearer tokens
- PEM private key headers
- Accidental secret values inside dotenv-style files

Once CI is added under `.github/workflows/`, Gitleaks should run on every pull request and push. Locally, you can run:

```powershell
gitleaks detect --config .gitleaks.toml --source . --redact
```

## 3. Planned Security Verification Locations

| Artifact | Directory | Notes |
| --- | --- | --- |
| API security controls | `apps/api/src/security/` | Rate limiting, URL sanitization (SSRF protection for link previews), headers, validation |
| E2EE cryptographic helpers | `packages/core/src/e2ee/` | Client-side encryption/decryption primitives; must have thorough unit tests |
| Feature-flag / A/B testing stub | `packages/core/src/feature-flags/` | Ensure flags never bypass authentication, authorization, or encryption |
| Unit & integration tests | `apps/*/tests/`, `packages/core/tests/` | Security regressions, auth checks, crypto round-trips, sync conflict tests |
| Penetration-test reports | `docs/pentests/` | Store sanitized markdown/PDF reports, findings, severity ratings, and remediation status. **Never commit raw exploit payloads or live secrets.** |

## 4. Incident Response (If a Secret Is Committed)

1. **Assume compromise immediately.** Rotate/revoke the affected key, token, or Firebase service account in the Firebase/GCP Console.
2. **Purge from Git history** (e.g., `git filter-repo` or BFG Repo-Cleaner) and force-push only after coordinating with all contributors.
3. **Add or tighten a rule** in `.gitleaks.toml` so the pattern cannot recur.
4. **Record the incident summary** (without secret values) in `docs/pentests/` or an internal postmortem.

## 5. Planned Next Steps (Not Yet Implemented)
- Docker Compose & container hardening (`infra/docker/`): non-root users, read-only filesystems where possible, pinned image digests, loopback-only port bindings on Windows.
- Firestore Security Rules & Emulator tests (`infra/firebase/`).
- Automated CI checks in `.github/workflows/` (Gitleaks, dependency audit, unit tests, lint/typecheck).
