#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Native Windows Locale Pack Installer (by Edap Digital)
.DESCRIPTION
    Fetches requested Mozilla firefox-l10n locales via sparse checkout and stages
    them plus overlay-l10n/<locale>/ overrides into obj-loom/dist/bin/.
.EXAMPLE
    .\scripts\install-locales.ps1
    .\scripts\install-locales.ps1 -Locales "tr,de,fr"
#>
[CmdletBinding()]
param(
    [string]$Locales = $(if ($env:LOOM_LOCALES) { $env:LOOM_LOCALES } else { "tr" }),
    [string]$ObjDir = $(if ($env:LOOM_OBJ_DIR) { $env:LOOM_OBJ_DIR } else { "" })
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
if (-not $ObjDir) {
    $ObjDir = Join-Path $RootDir "obj-loom"
}
$L10nDir = Join-Path $RootDir ".l10n-upstream"
$OverlayL10nDir = Join-Path $RootDir "overlay-l10n"
$L10nRepo = "https://github.com/mozilla-l10n/firefox-l10n.git"
$DistBin = Join-Path $ObjDir "dist\bin"

if (-not (Test-Path -LiteralPath $DistBin)) {
    throw "Hata: $DistBin bulunamadi. Once tarayiciyi derleyin (.\scripts\build-windows.ps1 build)."
}

$LocaleList = @($Locales.Split(",") | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" })
if ($LocaleList.Count -eq 0) {
    throw "En az bir dil kodu belirtin (ornek: -Locales tr)."
}

$NeedFetch = $false
foreach ($loc in $LocaleList) {
    if (-not (Test-Path -LiteralPath (Join-Path $L10nDir $loc))) {
        $NeedFetch = $true
        break
    }
}

if ($NeedFetch) {
    Write-Host "[Loom i18n] Resmi Mozilla dil paketleri indiriliyor ($Locales)..." -ForegroundColor Cyan
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        if (-not (Test-Path -LiteralPath (Join-Path $L10nDir ".git"))) {
            & git -c core.autocrlf=false -c core.eol=lf -c core.longpaths=true clone --depth 1 --filter=blob:none --sparse $L10nRepo $L10nDir
            if ($LASTEXITCODE -ne 0) { throw "firefox-l10n klonlanamadi." }
        }
        & git -C $L10nDir config core.autocrlf false
        & git -C $L10nDir config core.longpaths true
        & git -C $L10nDir sparse-checkout add @LocaleList
        if ($LASTEXITCODE -ne 0) { throw "sparse-checkout basarisiz oldu." }
    } finally {
        $ErrorActionPreference = $prev
    }
}

function Find-Python3 {
    foreach ($cand in @("python", "python3", "py")) {
        $cmd = Get-Command $cand -ErrorAction SilentlyContinue
        if (-not $cmd) { continue }
        if ($cmd.Source -like "*\WindowsApps\*") { continue }
        if ($cand -eq "py") { return @{ Exe = $cmd.Source; Prefix = @("-3") } }
        return @{ Exe = $cmd.Source; Prefix = @() }
    }
    $mbPy = "C:\mozilla-build\python3\python3.exe"
    if (Test-Path -LiteralPath $mbPy) { return @{ Exe = $mbPy; Prefix = @() } }
    throw "Hata: Python 3 bulunamadi."
}

$PyInfo = Find-Python3
$Stager = Join-Path $PSScriptRoot "stage_locales.py"
$pyArgs = @($PyInfo.Prefix) + @(
    $Stager,
    "--repo-root", $RootDir,
    "--obj-dir", $ObjDir,
    "--l10n-root", $L10nDir,
    "--overlay-root", $OverlayL10nDir,
    "--locales", $Locales
)
$prev = $ErrorActionPreference
$ErrorActionPreference = "Continue"
try {
    & $PyInfo.Exe @pyArgs
    $pyRc = $LASTEXITCODE
} finally {
    $ErrorActionPreference = $prev
}
if ($pyRc -ne 0) {
    throw "stage_locales.py basarisiz oldu."
}

$BrowserSub = Join-Path $DistBin "browser"
if (Test-Path -LiteralPath $BrowserSub) {
    $PurgeFile = Join-Path $BrowserSub ".purgecaches"
    if (Test-Path -LiteralPath $PurgeFile) {
        (Get-Item -LiteralPath $PurgeFile).LastWriteTimeUtc = [DateTime]::UtcNow
    } else {
        New-Item -ItemType File -Force -Path $PurgeFile | Out-Null
    }
}

$SyncScript = Join-Path $PSScriptRoot "sync-installed.ps1"
if (Test-Path -LiteralPath $SyncScript) {
    try {
        & $SyncScript -Quiet
    } catch {
        Write-Host "[Loom Sync] Uyari: Dil paketleri kurulu kopyaya aktarilamadi: $_" -ForegroundColor Yellow
    }
}
