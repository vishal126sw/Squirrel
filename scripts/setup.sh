#!/usr/bin/env bash
# ==============================================================================
# Squirrel — Zero-Friction Local Setup Script (macOS / Linux / WSL / Git Bash)
#
# - Verifies Docker CLI and daemon are installed and running
# - Copies .env.example -> .env ONLY if .env does not already exist
# - Generates cryptographically secure random JWT_SECRET and ENCRYPTION_KEY
# - Prints next steps to launch the local Docker stack
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_EXAMPLE="${REPO_ROOT}/.env.example"
ENV_FILE="${REPO_ROOT}/.env"

generate_hex_secret() {
  local bytes="${1:-32}"
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex "${bytes}"
  elif [ -r /dev/urandom ]; then
    od -An -N "${bytes}" -tx1 /dev/urandom | tr -d ' \n'
  else
    echo "Error: Neither openssl nor /dev/urandom is available to generate secrets." >&2
    exit 1
  fi
}

echo "==> Squirrel local setup"

# 1. Verify Docker is installed and running
if ! command -v docker >/dev/null 2>&1; then
  echo "Error: Docker is not installed or not on PATH. Install Docker and re-run this script." >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Error: Docker daemon is not running. Start Docker and try again." >&2
  exit 1
fi

COMPOSE_VERSION="$(docker compose version 2>/dev/null || true)"
if [ -z "${COMPOSE_VERSION}" ]; then
  echo "Error: Docker Compose v2 plugin ('docker compose') is not available." >&2
  exit 1
fi

echo "  [ok] Docker is running (${COMPOSE_VERSION})"

# 2. Create .env from .env.example without overwriting an existing .env
if [ -f "${ENV_FILE}" ]; then
  echo "  [skip] Existing .env found at ${ENV_FILE} — leaving it untouched."
else
  if [ ! -f "${ENV_EXAMPLE}" ]; then
    echo "Error: Missing template file: ${ENV_EXAMPLE}" >&2
    exit 1
  fi

  JWT_SECRET="$(generate_hex_secret 32)"
  ENCRYPTION_KEY="$(generate_hex_secret 32)"

  # Build .env safely without relying on platform-specific sed -i flags
  awk -v jwt="${JWT_SECRET}" -v enc="${ENCRYPTION_KEY}" '
    /^JWT_SECRET=/ { print "JWT_SECRET=" jwt; next }
    /^ENCRYPTION_KEY=/ { print "ENCRYPTION_KEY=" enc; next }
    { print }
  ' "${ENV_EXAMPLE}" > "${ENV_FILE}"

  chmod 600 "${ENV_FILE}" 2>/dev/null || true

  echo "  [ok] Created .env with freshly generated JWT_SECRET and ENCRYPTION_KEY."
  echo "  [note] Populate your FIREBASE_* values in .env when ready for cloud sync."
fi

# 3. Print clear startup instructions
cat <<'EOF'

Next steps:
  Base (hardened) stack:
    docker compose --env-file .env -f infra/docker/docker-compose.yml up -d

  Development stack (hot-reload overrides):
    docker compose --env-file .env -f infra/docker/docker-compose.yml -f infra/docker/docker-compose.dev.yml up -d

  Check status / logs:
    docker compose -f infra/docker/docker-compose.yml ps
    docker compose -f infra/docker/docker-compose.yml logs -f
EOF
