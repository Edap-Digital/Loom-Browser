<#
.SYNOPSIS
  Loom Browser (Edap Digital) — Windows 10/11 Otomatik Kurulum, Derleme ve Paketleme Betiği.
.DESCRIPTION
  MozillaBuild ortamını doğrular, gecko.env içindeki doğru Mozilla Gecko sürümünü indirir,
  Loom overlay/yama/mozconfig dosyalarını uygular, tarayıcıyı derler, Türkçe dil paketini
  kurar, Windows paketini (.exe / .zip) üretir ve SHA-256 doğrulama özetini oluşturur.
.PARAMETER FullBuild
  Tam C++ derlemesi yapar (varsayılan: hızlı Artifact Build — 3-5 dk).
.PARAMETER SkipPackage
  Sadece derler, .exe/.zip paketleme adımını atlar.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1 -FullBuild
#>
[CmdletBinding()]
param(
    [switch]$FullBuild,
    [switch]$SkipPackage
)

$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Write-Host "=== Loom Browser (Edap Digital) — Windows Kurulum & Derleme ===" -ForegroundColor Cyan
Write-Host "Proje dizini: $RootDir"

# 1. MozillaBuild kontrolü
$MozBuildDir = if ($env:MOZILLABUILD) { $env:MOZILLABUILD } else { "C:\mozilla-build" }
$BashExe = Join-Path $MozBuildDir "msys2\usr\bin\bash.exe"
if (-not (Test-Path $BashExe)) {
    Write-Error @"
MozillaBuild bulunamadı: $MozBuildDir
Lütfen önce MozillaBuild kurun: https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-Latest.exe
Varsayılan kurulum yolu: C:\mozilla-build
"@
    exit 1
}

# Windows yolunu MSYS2/MozillaBuild UNIX yoluna çevir (C:\loom -> /c/loom)
$DriveLetter = $RootDir.Substring(0, 1).ToLower()
$UnixRoot = "/" + $DriveLetter + ($RootDir.Substring(2) -replace "\\", "/")

$SetupFlag = if ($FullBuild) { "" } else { "--artifact" }
$BootstrapChoice = if ($FullBuild) { "browser" } else { "browser_artifact_mode" }

$BuildScript = @"
set -euo pipefail
export PATH="/c/mozilla-build/bin:/c/mozilla-build/python3:/c/mozilla-build/python3/Scripts:/c/mozilla-build/msys2/usr/bin:\$PATH"
cd "$UnixRoot"

echo "[1/5] Gecko kaynak kodu indiriliyor ve Loom yamaları uygulanıyor..."
./scripts/setup.sh $SetupFlag

echo "[2/5] Mach bootstrap ($BootstrapChoice)..."
cd firefox
./mach --no-interactive bootstrap --application-choice=$BootstrapChoice || true

echo "[3/5] Loom derleniyor (./mach build)..."
./mach build

echo "[4/5] Türkçe dil paketi kuruluyor..."
cd "$UnixRoot"
./scripts/install-locales.sh
"@

if (-not $SkipPackage) {
    $BuildScript += @"

echo "[5/5] Windows kurulum paketi üretiliyor (./mach package)..."
cd "$UnixRoot/firefox"
./mach package
"@
}

Write-Host "MozillaBuild kabuğu başlatılıyor..." -ForegroundColor Yellow
& $BashExe --login -c $BuildScript
if ($LASTEXITCODE -ne 0) {
    Write-Error "Derleme sırasında hata oluştu (exit code: $LASTEXITCODE)."
    exit $LASTEXITCODE
}

# Paket çıktısını dist\windows\ altına topla ve SHA-256 üret
if (-not $SkipPackage) {
    $ObjDist = Join-Path $RootDir "obj-loom\dist"
    $OutDir = Join-Path $RootDir "dist\windows"
    New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

    $Artifacts = @()
    if (Test-Path $ObjDist) {
        $Artifacts += Get-ChildItem -Path $ObjDist -Recurse -Include "*.exe", "*.zip" -File |
            Where-Object { $_.FullName -notmatch "\\bin\\" }
    }

    if ($Artifacts.Count -gt 0) {
        $HashLines = @()
        foreach ($File in $Artifacts) {
            $Dest = Join-Path $OutDir $File.Name
            Copy-Item -Path $File.FullName -Destination $Dest -Force
            $Hash = (Get-FileHash -Path $Dest -Algorithm SHA256).Hash.ToLower()
            $HashLines += "$Hash  $($File.Name)"
        }
        $HashFile = Join-Path $OutDir "SHA256SUMS.txt"
        $HashLines | Set-Content -Path $HashFile -Encoding ASCII
        Write-Host ""
        Write-Host "=== PAKETLEME TAMAMLANDI ===" -ForegroundColor Green
        Write-Host "Çıktı klasörü: $OutDir"
        $HashLines | ForEach-Object { Write-Host "  $_" }
    } else {
        Write-Warning "Derleme başarılı ancak obj-loom\dist altında .exe/.zip paketi bulunamadı; doğrudan çalıştırmak için: cd firefox && ./mach run"
    }
}

Write-Host ""
Write-Host "Tarayıcıyı başlatmak için MozillaBuild içinde: cd $UnixRoot/firefox && ./mach run" -ForegroundColor Cyan
