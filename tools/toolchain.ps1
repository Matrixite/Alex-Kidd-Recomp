$ErrorActionPreference = 'Stop'
$vsRoot = $env:AK_VS_ROOT
if (-not $vsRoot) {
  $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
  if (Test-Path -LiteralPath $vswhere) {
    $vsRoot = & $vswhere -latest -version '[17.0,18.0)' -products '*' -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
  }
}
if (-not $vsRoot) {throw 'Visual Studio C++ tools not found. Set AK_VS_ROOT to the installation directory.'}
$msvcRoot = Get-ChildItem (Join-Path $vsRoot 'VC\Tools\MSVC') -Directory | Sort-Object Name -Descending | Select-Object -First 1
$kitsRoot = 'C:\Program Files (x86)\Windows Kits\10'
$sdkRoot = Get-ChildItem (Join-Path $kitsRoot 'Include') -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'um\Windows.h') } | Sort-Object Name -Descending | Select-Object -First 1
if (!$msvcRoot -or !$sdkRoot) { throw 'Installed MSVC x64 compiler and Windows SDK are required.' }
$compilerBin = Join-Path $msvcRoot.FullName 'bin\Hostx64\x64'
$ninjaBin = Join-Path $vsRoot 'Common7\IDE\CommonExtensions\Microsoft\CMake\Ninja'
$sdkBin = Join-Path $kitsRoot ('bin\' + $sdkRoot.Name + '\x64')
$env:PATH = "$compilerBin;$ninjaBin;$sdkBin;$env:PATH"
$env:INCLUDE = (@((Join-Path $msvcRoot.FullName 'include')) + @('ucrt','shared','um','winrt').ForEach({Join-Path $sdkRoot.FullName $_})) -join ';'
$env:LIB = (@((Join-Path $msvcRoot.FullName 'lib\x64')) + @('ucrt','um').ForEach({Join-Path $kitsRoot ('Lib\' + $sdkRoot.Name + '\' + $_ + '\x64')})) -join ';'
$env:CC = Join-Path $compilerBin 'cl.exe'
$env:CXX = $env:CC
$redistRoot = Get-ChildItem (Join-Path $vsRoot 'VC\Redist\MSVC') -Directory |
  Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' -and (Test-Path (Join-Path $_.FullName 'x64\Microsoft.VC143.CRT\vcruntime140.dll')) } |
  Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
if (-not $redistRoot) {throw 'Visual C++ x64 app-local redistributable files are required.'}
$env:AK_VC_REDIST = Join-Path $redistRoot.FullName 'x64\Microsoft.VC143.CRT'
