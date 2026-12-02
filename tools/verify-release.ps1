param([string]$PackagePath=(Join-Path $PSScriptRoot '..\dist\AlexKiddRecomp'))
$ErrorActionPreference='Stop'
$packageRoot=(Resolve-Path -LiteralPath $PackagePath).Path
$manifest=Get-Content -LiteralPath (Join-Path $packageRoot 'package-manifest.json') -Raw | ConvertFrom-Json
foreach ($entry in $manifest.files) {
  $filePath=Join-Path $packageRoot $entry.file
  if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {throw "Missing file: $($entry.file)"}
  if ((Get-FileHash -LiteralPath $filePath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $entry.sha256) {throw "SHA-256 mismatch: $($entry.file)"}
}
$projectRoot=Split-Path $PSScriptRoot -Parent
$otherDirectory=Join-Path $projectRoot 'build\release test cwd'
New-Item -ItemType Directory -Path $otherDirectory -Force | Out-Null
$priorHidden=$env:LNG_TEST_HIDDEN
try {
  $env:LNG_TEST_HIDDEN='1'
  Push-Location -LiteralPath $otherDirectory
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $packageRoot 'Launch.ps1') -ValidateOnly
  if ($LASTEXITCODE -ne 0) {throw 'Package validation failed.'}
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $packageRoot 'Launch.ps1') -MaxFrames 600
  if ($LASTEXITCODE -ne 0) {throw 'Packaged launch failed.'}
} finally {Pop-Location;$env:LNG_TEST_HIDDEN=$priorHidden}
Write-Output "Verified $($manifest.files.Count) hashes and launch from a different working directory."
