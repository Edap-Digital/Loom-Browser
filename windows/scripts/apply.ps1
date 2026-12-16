#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Native Windows Overlay, Patch & Branding Applier (by Edap Digital)
.DESCRIPTION
    Applies mozconfig (strict UTF-8 no-BOM LF), patches/loom.patch (idempotently),
    overlay/ files, and generates Aperture Loom PNG & Windows .ico branding assets.
#>
[CmdletBinding()]
param(
    [switch]$Artifact
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$FirefoxDir = Join-Path $RootDir "firefox"
$OverlayDir = Join-Path $RootDir "overlay"
$PatchFile = Join-Path $RootDir "patches\loom.patch"
$RootMozconfig = Join-Path $RootDir "mozconfig"
$TargetMozconfig = Join-Path $FirefoxDir "mozconfig"

if (-not (Test-Path -LiteralPath $FirefoxDir)) {
    throw "Hata: $FirefoxDir bulunamadi. Once .\scripts\setup.ps1 calistirin."
}

function Invoke-GitQuiet {
    param([string[]]$GitArgs)
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & git @GitArgs *>$null
        return $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prev
    }
}

function Invoke-Git {
    param([string[]]$GitArgs)
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & git @GitArgs
        return $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prev
    }
}

# Ensure Git inside firefox/ never converts LF <-> CRLF on Windows
[void](Invoke-GitQuiet @("-C", $FirefoxDir, "config", "core.autocrlf", "false"))
[void](Invoke-GitQuiet @("-C", $FirefoxDir, "config", "core.eol", "lf"))
[void](Invoke-GitQuiet @("-C", $FirefoxDir, "config", "core.longpaths", "true"))

# Preserve local artifact-build opt-in if already enabled or requested via -Artifact
$KeepArtifact = [bool]$Artifact
if (-not $KeepArtifact -and (Test-Path -LiteralPath $TargetMozconfig)) {
    $existingMoz = Get-Content -LiteralPath $TargetMozconfig -Raw -Encoding UTF8
    if ($existingMoz -match "--enable-artifact-builds") {
        $KeepArtifact = $true
    }
}

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

if (Test-Path -LiteralPath $RootMozconfig) {
    $lines = Get-Content -LiteralPath $RootMozconfig -Encoding UTF8
    if ($KeepArtifact) {
        # Artifact builds download prebuilt firefox.exe and disallow C++ flags / custom MOZ_APP_NAME
        $filtered = @($lines | Where-Object { $_ -notmatch "--enable-optimize|MOZ_APP_NAME=" })
        $filtered += "ac_add_options --enable-artifact-builds"
        $content = ($filtered -join "`n") + "`n"
        [System.IO.File]::WriteAllText($TargetMozconfig, $content, $Utf8NoBom)
        Write-Host "Not: Artifact build modu (hizli arayuz derlemesi) korundu." -ForegroundColor Yellow
    } else {
        $content = ($lines -join "`n") + "`n"
        [System.IO.File]::WriteAllText($TargetMozconfig, $content, $Utf8NoBom)
    }
}

# 1. Apply clean unified patch onto upstream Gecko files (idempotent & update-safe)
if ((Test-Path -LiteralPath $PatchFile) -and ((Get-Item -LiteralPath $PatchFile).Length -gt 0)) {
    $revRc = Invoke-GitQuiet @("-C", $FirefoxDir, "apply", "--reverse", "--check", $PatchFile)
    if ($revRc -eq 0) {
        Write-Host "Loom yamasi (patches/loom.patch) zaten guncel." -ForegroundColor Green
    } else {
        $diffRc = Invoke-GitQuiet @("-C", $FirefoxDir, "diff", "HEAD", "--quiet")
        if ($diffRc -ne 0) {
            Write-Host "Eski Loom yamasi temizlenip guncel yama uygulaniyor..." -ForegroundColor Yellow
            $coRc = Invoke-Git @("-C", $FirefoxDir, "checkout", "HEAD", "--", ".")
            if ($coRc -ne 0) { throw "git checkout HEAD basarisiz oldu." }
        }
        $applyRc = Invoke-Git @("-C", $FirefoxDir, "apply", "--3way", $PatchFile)
        if ($applyRc -ne 0) {
            throw "patches/loom.patch uygulanamadi! git durumunu kontrol edin."
        }
        Write-Host "Loom yamasi (patches/loom.patch) uygulandi." -ForegroundColor Green
    }
}

# 2. Copy all Loom-specific files from overlay/ into firefox/
if (Test-Path -LiteralPath $OverlayDir) {
    Get-ChildItem -LiteralPath $OverlayDir -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($OverlayDir.Length).TrimStart('\', '/')
        $dst = Join-Path $FirefoxDir $rel
        $dstParent = Split-Path -Parent $dst
        if (-not (Test-Path -LiteralPath $dstParent)) {
            New-Item -ItemType Directory -Force -Path $dstParent | Out-Null
        }
        Copy-Item -LiteralPath $_.FullName -Destination $dst -Force
    }
}

# 3. Generate Aperture Loom PNG & Windows ICO branding icons (zero external dependencies)
$BrandDir = Join-Path $FirefoxDir "browser\branding\unofficial"
$SvgPath = Join-Path $BrandDir "content\about-logo.svg"
$IconGen = Join-Path $PSScriptRoot "generate_icons.py"

function Find-Python3 {
    foreach ($cand in @("python", "python3", "py")) {
        $cmd = Get-Command $cand -ErrorAction SilentlyContinue
        if (-not $cmd) { continue }
        # Skip Microsoft Store alias stub if present
        if ($cmd.Source -like "*\WindowsApps\*") { continue }
        if ($cand -eq "py") {
            return @{ Exe = $cmd.Source; Prefix = @("-3") }
        }
        return @{ Exe = $cmd.Source; Prefix = @() }
    }
    $mbPy = "C:\mozilla-build\python3\python3.exe"
    if (Test-Path -LiteralPath $mbPy) {
        return @{ Exe = $mbPy; Prefix = @() }
    }
    return $null
}

$PyInfo = Find-Python3
if ($PyInfo -and (Test-Path -LiteralPath $IconGen) -and (Test-Path -LiteralPath $SvgPath)) {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $pyArgs = @($PyInfo.Prefix) + @($IconGen, $BrandDir, "--svg", $SvgPath)
        & $PyInfo.Exe @pyArgs
        if ($LASTEXITCODE -ne 0) {
            Write-Host "Uyari: Ikon uretimi hata dondurdu ($LASTEXITCODE)." -ForegroundColor Yellow
        }
    } finally {
        $ErrorActionPreference = $prev
    }
} else {
    Write-Host "Not: Python 3 bulunamadi; PNG/ICO ikon uretimi atlandi." -ForegroundColor Yellow
}

Write-Host "Loom dosyalari firefox/ uzerine uygulandi." -ForegroundColor Green
Write-Host "Hizli derleme + dil paketi icin:" -ForegroundColor Cyan
Write-Host "  .\scripts\build-windows.ps1 faster"
Write-Host "  .\scripts\install-locales.ps1"
Write-Host "  .\scripts\build-windows.ps1 run"
