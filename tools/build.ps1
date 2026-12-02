param([ValidateSet('Release','Debug')][string]$Configuration='Release')
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'toolchain.ps1')
$projectRoot=Split-Path $PSScriptRoot -Parent
$workspaceRoot=Split-Path $projectRoot -Parent
$buildPath=Join-Path $projectRoot 'build\native'
& node (Join-Path $PSScriptRoot 'patch-engine.mjs')
if ($LASTEXITCODE -ne 0) {throw 'Engine patch validation failed.'}
& node (Join-Path $PSScriptRoot 'prepare-object-assets.mjs')
if ($LASTEXITCODE -ne 0) {throw 'Object atlas preparation failed.'}
& node (Join-Path $PSScriptRoot 'prepare-onigiri-assets.mjs')
if ($LASTEXITCODE -ne 0) {throw 'Onigiri atlas preparation failed.'}
& (Join-Path $PSScriptRoot 'prepare-story-assets.ps1')
& node (Join-Path $PSScriptRoot 'prepare-janken-reactions.mjs')
if ($LASTEXITCODE -ne 0) {throw 'Janken reaction atlas preparation failed.'}
& node (Join-Path $PSScriptRoot 'prepare-assets.mjs') $workspaceRoot (Join-Path $projectRoot 'build\asset-index.json')
if ($LASTEXITCODE -ne 0) {throw 'Asset validation failed.'}
& node (Join-Path $PSScriptRoot 'compile-assets.mjs')
if ($LASTEXITCODE -ne 0) {throw 'Asset binding generation failed.'}
& cmake -S $projectRoot -B $buildPath -G Ninja "-DCMAKE_BUILD_TYPE=$Configuration"
if ($LASTEXITCODE -ne 0) {throw 'CMake configuration failed.'}
& cmake --build $buildPath --parallel 8
if ($LASTEXITCODE -ne 0) {throw 'Native build failed.'}
$receipt = @{
  configuration = $Configuration
  executableSha256 = (Get-FileHash -LiteralPath (Join-Path $buildPath 'AlexKiddRecomp.exe') -Algorithm SHA256).Hash.ToLowerInvariant()
  assetIndexSha256 = (Get-FileHash -LiteralPath (Join-Path $projectRoot 'build\asset-index.json') -Algorithm SHA256).Hash.ToLowerInvariant()
}
$receipt | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $buildPath 'build-receipt.json') -Encoding utf8
