# ==============================================================================
# Squirrel — Zero-Friction Local Setup Script (Windows PowerShell)
#
# - Verifies Docker CLI and daemon are installed and running
# - Copies .env.example -> .env ONLY if .env does not already exist
# - Generates cryptographically secure random JWT_SECRET and ENCRYPTION_KEY
# - Prints next steps to launch the local Docker stack
# ==============================================================================

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

function New-HexSecret {
    param([int]$Bytes = 32)
    $buffer = New-Object byte[] $Bytes
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($buffer)
    }
    finally {
        $rng.Dispose()
    }
    return ([System.BitConverter]::ToString($buffer) -replace '-', '').ToLowerInvariant()
}

# Resolve repository root relative to this script
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$EnvExamplePath = Join-Path $RepoRoot '.env.example'
$EnvPath = Join-Path $RepoRoot '.env'

Write-Host '==> Squirrel local setup (Windows)' -ForegroundColor Cyan

# 1. Verify Docker is installed and running
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error 'Docker is not installed or not on PATH. Install Docker Desktop for Windows and re-run this script.'
    exit 1
}

$prevErrorAction = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
    $null = docker info 2>&1
    $dockerInfoExit = $LASTEXITCODE
}
finally {
    $ErrorActionPreference = $prevErrorAction
}
if ($dockerInfoExit -ne 0) {
    Write-Error 'Docker daemon is not running. Start Docker Desktop and wait until it is ready, then re-run this script.'
    exit 1
}

$prevErrorAction = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
    $composeCheck = docker compose version 2>&1 | Where-Object { $_ -is [string] -or $_.GetType().Name -ne 'ErrorRecord' }
    $composeExit = $LASTEXITCODE
}
finally {
    $ErrorActionPreference = $prevErrorAction
}
if ($composeExit -ne 0) {
    Write-Error 'Docker Compose v2 plugin (`docker compose`) is not available. Update Docker Desktop and try again.'
    exit 1
}

Write-Host "  [ok] Docker is running ($composeCheck)" -ForegroundColor Green

# 2. Create .env from .env.example without overwriting an existing .env
if (Test-Path -LiteralPath $EnvPath) {
    Write-Host "  [skip] Existing .env found at $EnvPath — leaving it untouched." -ForegroundColor Yellow
}
else {
    if (-not (Test-Path -LiteralPath $EnvExamplePath)) {
        Write-Error "Missing template file: $EnvExamplePath"
        exit 1
    }

    $jwtSecret = New-HexSecret -Bytes 32
    $encryptionKey = New-HexSecret -Bytes 32

    $content = Get-Content -LiteralPath $EnvExamplePath -Raw
    $content = $content -replace '(?m)^JWT_SECRET=.*$', "JWT_SECRET=$jwtSecret"
    $content = $content -replace '(?m)^ENCRYPTION_KEY=.*$', "ENCRYPTION_KEY=$encryptionKey"

    # Write UTF-8 without BOM so Docker Compose parses the first line cleanly
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($EnvPath, $content, $utf8NoBom)

    Write-Host "  [ok] Created .env with freshly generated JWT_SECRET and ENCRYPTION_KEY." -ForegroundColor Green
    Write-Host "  [note] Populate your FIREBASE_* values in .env when ready for cloud sync." -ForegroundColor DarkGray
}

# 3. Print clear startup instructions
Write-Host ''
Write-Host 'Next steps:' -ForegroundColor Cyan
Write-Host '  Base (hardened) stack:'
Write-Host '    docker compose --env-file .env -f infra/docker/docker-compose.yml up -d'
Write-Host ''
Write-Host '  Development stack (hot-reload overrides):'
Write-Host '    docker compose --env-file .env -f infra/docker/docker-compose.yml -f infra/docker/docker-compose.dev.yml up -d'
Write-Host ''
Write-Host '  Check status / logs:'
Write-Host '    docker compose -f infra/docker/docker-compose.yml ps'
Write-Host '    docker compose -f infra/docker/docker-compose.yml logs -f'
