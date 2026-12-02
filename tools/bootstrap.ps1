$ErrorActionPreference = 'Stop'
& node --use-system-ca (Join-Path $PSScriptRoot 'bootstrap.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Dependency bootstrap failed.' }
