param([switch]$SkipBuild)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'toolchain.ps1')
if (-not $SkipBuild) {& (Join-Path $PSScriptRoot 'build.ps1')}
& node (Join-Path $PSScriptRoot 'package.mjs')
if ($LASTEXITCODE -ne 0) {throw 'Packaging failed.'}
