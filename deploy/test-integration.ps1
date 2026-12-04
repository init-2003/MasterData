$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$public = Join-Path $root 'public'
if (!(Test-Path -LiteralPath (Join-Path $public 'admin/index.html')) -or !(Test-Path -LiteralPath (Join-Path $public 'customer/index.html'))) {
    throw 'Build the frontend before running integration tests (pnpm --dir frontend build).'
}
$taskName = 'sptc-test-' + [guid]::NewGuid().ToString('N')
try {
    docker compose run --rm -d --no-deps --name $taskName app sh backend/tests/integration-server.sh | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Unable to start the isolated demo server.' }
    docker compose run --rm --no-deps -e "TEST_BASE_URL=http://${taskName}:8094" frontend node tests/integration.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Integration checks failed.' }
} finally {
    docker stop $taskName 2>$null | Out-Null
}
