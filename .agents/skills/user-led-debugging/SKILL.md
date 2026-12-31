---
name: user-led-debugging
description: >-
  Use whenever debugging runtime errors, Docker/container crashes, log
  inspection, volume/file permission issues, network/port failures, or API/DB
  connectivity problems in this repository. Guides the user to run debugging
  and diagnostic commands themselves instead of executing them automatically.
---

# User-Led Debugging

When investigating bugs, crashes, container failures, or environment issues in this repository, **let the user run the debugging commands themselves**. Do not run diagnostic shell commands on their behalf unless they explicitly ask you to run them.

## Procedure

1. **Explain the hypothesis briefly:** State in 1–2 sentences what you suspect (e.g., container crash loop, permission mismatch, port conflict, missing env var).
2. **Provide copy-pasteable commands:** Give the exact, minimal command(s) for the user's shell (PowerShell on Windows by default) with a one-line explanation of what each command checks and what to look for.
3. **Wait for output:** Stop and ask the user to paste back the output before proposing or applying speculative fixes.
4. **Suggest the next step once diagnosed:** After the user shares the output:
   - Explain the root cause clearly.
   - Give the exact command(s) to fix and verify, or offer to edit repository files directly if a code/config change is needed.

## Examples of Commands to Hand to the User (Do Not Auto-Run)

- Docker status & logs: `docker compose -f infra/docker/docker-compose.yml ps` and `docker compose -f infra/docker/docker-compose.yml logs --tail 50 api`
- Volume / permission inspection: `docker run --rm -v squirrel_db_data:/data alpine ls -la /data`
- Health / endpoint probes: `Invoke-RestMethod http://127.0.0.1:3000/health`
- Local DB, process, or port diagnostics
