param(
  [ValidateSet('natural','retro','original')][string]$Soundtrack='natural',
  [ValidateSet('hd','original')][string]$Video='hd',
  [string]$Rom,
  [switch]$ValidateOnly,
  [int]$MaxFrames=0
)
$ErrorActionPreference='Stop'
try {
  $packageRoot=$PSScriptRoot
  $manifest=Get-Content -LiteralPath (Join-Path $packageRoot 'package-manifest.json') -Raw | ConvertFrom-Json
  if (-not $Rom) {$Rom=Join-Path $packageRoot $manifest.rom.file}
  if (-not (Test-Path -LiteralPath $Rom -PathType Leaf)) {throw "Missing ROM: $Rom"}
  $hashAlgorithm=[System.Security.Cryptography.SHA256]::Create()
  $romStream=[System.IO.File]::OpenRead($Rom)
  try {$romHash=[BitConverter]::ToString($hashAlgorithm.ComputeHash($romStream)).Replace('-','').ToLowerInvariant()}
  finally {$romStream.Dispose();$hashAlgorithm.Dispose()}
  if ($romHash -ne $manifest.rom.sha256) {
    throw "ROM SHA-256 mismatch: $Rom. This build requires Europe Rev A."
  }
  foreach ($asset in $manifest.files) {
    $filePath=Join-Path $packageRoot $asset.file
    if (-not (Test-Path -LiteralPath $filePath -PathType Leaf)) {throw "Missing required file: $($asset.file)"}
    if ((Get-Item -LiteralPath $filePath).Length -ne $asset.size) {throw "File size mismatch: $($asset.file)"}
  }
  if ($ValidateOnly) {Write-Output 'ROM and required files validated.';exit 0}
  $env:AK_ASSETS=Join-Path $packageRoot 'assets'
  $env:AK_SOUNDTRACK=$Soundtrack
  $env:AK_VIDEO=$Video
  $gameArguments=@($Rom,'--no-launcher')
  if ($MaxFrames -gt 0) {$gameArguments+=@('--max-frames',"$MaxFrames",'--turbo')}
  & (Join-Path $packageRoot 'AlexKiddRecomp.exe') @gameArguments
  exit $LASTEXITCODE
} catch {Write-Error $_;exit 1}
