#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Live UI Hot-Sync & Watch Workflow for Windows (by Edap Digital)
.DESCRIPTION
    Syncs UI files from overlay/ directly into firefox/, obj-loom\dist\bin, and
    the installed Windows Loom Browser (%LOCALAPPDATA%\Programs\Loom Browser) —
    patching browser/omni.ja in place in ~0.3s when packed — eliminating Inno Setup
    reinstalls during active development while keeping startup blazing fast.
.EXAMPLE
    .\scripts\dev-windows.ps1                 # Aninda UI senkronizasyonu (< 1 sn)
    .\scripts\dev-windows.ps1 -Restart        # Senkronize et + Loom'u -purgecaches ile ac
    .\scripts\dev-windows.ps1 -Watch          # overlay/ kayitlarini canli izle ve aninda aktar
    .\scripts\dev-windows.ps1 -Full -Restart  # mach build faster + kurulu Loom guncelle + yeniden baslat
#>
[CmdletBinding()]
param(
    [switch]$Watch,
    [switch]$Full,
    [switch]$Restart,
    [string]$InstallDir = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$OverlayDir = Join-Path $RootDir "overlay"
$FirefoxDir = Join-Path $RootDir "firefox"
$ObjBinDir = Join-Path $RootDir "obj-loom\dist\bin"
$SyncInstalledScript = Join-Path $PSScriptRoot "sync-installed.ps1"
$BuildScript = Join-Path $PSScriptRoot "build-windows.ps1"
$PackOmniScript = Join-Path $PSScriptRoot "pack_omni.py"

if (-not $InstallDir) {
    foreach ($cand in @(
        (Join-Path $env:LOCALAPPDATA "Programs\Loom Browser"),
        (Join-Path $env:LOCALAPPDATA "Loom Browser")
    )) {
        if (Test-Path -LiteralPath (Join-Path $cand "loom.exe")) {
            $InstallDir = $cand
            break
        }
    }
}

$OverlayToBinMap = @{
    "browser\base\content\loom-experience.js"            = "browser\chrome\browser\content\browser\loom-experience.js"
    "browser\base\content\loom-i18n.mjs"                 = "browser\chrome\browser\content\browser\loom-i18n.mjs"
    "browser\base\content\loom-newtab.js"                = "browser\chrome\browser\content\browser\loom-newtab.js"
    "browser\branding\unofficial\content\about-logo.svg" = "browser\chrome\browser\content\branding\about-logo.svg"
    "browser\components\preferences\loom-studio.mjs"     = "browser\chrome\browser\content\browser\preferences\loom-studio.mjs"
    "browser\themes\shared\loom-newtab.css"              = "browser\chrome\browser\skin\classic\browser\loom-newtab.css"
    "browser\themes\shared\loom-preferences.css"         = "browser\chrome\browser\skin\classic\browser\loom-preferences.css"
    "browser\themes\shared\loom-ui.css"                  = "browser\chrome\browser\skin\classic\browser\loom-ui.css"
}

function Copy-IfChanged {
    param([string]$Src, [string]$Dst)
    $parent = Split-Path -Parent $Dst
    if (-not (Test-Path -LiteralPath $parent)) {
        New-Item -ItemType Directory -Force -Path $parent | Out-Null
    }
    if (Test-Path -LiteralPath $Dst) {
        $sInfo = Get-Item -LiteralPath $Src
        $dInfo = Get-Item -LiteralPath $Dst
        if ($sInfo.Length -eq $dInfo.Length -and [Math]::Abs(($sInfo.LastWriteTimeUtc - $dInfo.LastWriteTimeUtc).TotalSeconds) -lt 1) {
            return $false
        }
    }
    Copy-Item -LiteralPath $Src -Destination $Dst -Force
    return $true
}

function Sync-OverlayFast {
    $updated = New-Object System.Collections.Generic.List[string]
    $installHasOmni = $InstallDir -and (Test-Path -LiteralPath (Join-Path $InstallDir "browser\omni.ja"))

    foreach ($rel in $OverlayToBinMap.Keys) {
        $src = Join-Path $OverlayDir $rel
        if (-not (Test-Path -LiteralPath $src)) { continue }

        $changedAny = $false
        if (Test-Path -LiteralPath $FirefoxDir) {
            if (Copy-IfChanged -Src $src -Dst (Join-Path $FirefoxDir $rel)) { $changedAny = $true }
        }
        $binRel = $OverlayToBinMap[$rel]
        if (Test-Path -LiteralPath $ObjBinDir) {
            if (Copy-IfChanged -Src $src -Dst (Join-Path $ObjBinDir $binRel)) { $changedAny = $true }
        }
        if ($InstallDir -and (Test-Path -LiteralPath $InstallDir) -and -not $installHasOmni) {
            if (Copy-IfChanged -Src $src -Dst (Join-Path $InstallDir $binRel)) { $changedAny = $true }
        }
        if ($changedAny) {
            $updated.Add($rel)
        }
    }

    $objLoomDir = Join-Path $RootDir "obj-loom\dist\loom"
    $pyCmd = Get-Command python -ErrorAction SilentlyContinue
    if ($pyCmd -and (Test-Path -LiteralPath $PackOmniScript)) {
        if ((Test-Path -LiteralPath (Join-Path $objLoomDir "browser\omni.ja")) -and ($updated.Count -gt 0 -or $true)) {
            $prev0 = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            try {
                & $pyCmd.Source $PackOmniScript --target $objLoomDir --bin-dir $ObjBinDir --overlay-dir $OverlayDir --inject-locales --patch-overlay --patch-core | Out-Null
            } finally {
                $ErrorActionPreference = $prev0
            }
        }
        if ($installHasOmni) {
            $prev = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            try {
                $out = & $pyCmd.Source $PackOmniScript --target $InstallDir --bin-dir $ObjBinDir --overlay-dir $OverlayDir --patch-overlay --patch-core 2>&1
                $pRc = $LASTEXITCODE
            } finally {
                $ErrorActionPreference = $prev
            }
            if ($pRc -ne 0) {
                Write-Host "[Loom Dev] Uyari: Kurulu browser/omni.ja acik Loom penceresi tarafindan kilitli. Degisiklikleri uygulamak icin '.\scripts\dev-windows.ps1 -Restart' calistirin." -ForegroundColor Yellow
            }
        }
    }

    return $updated.ToArray()
}

if ($Full) {
    [void](Sync-OverlayFast)
    & $BuildScript faster -NoSync
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $syncParams = @{}
    if ($InstallDir) { $syncParams["InstallDir"] = $InstallDir }
    if ($Restart) { $syncParams["Restart"] = $true }
    & $SyncInstalledScript @syncParams
    exit $LASTEXITCODE
}

$changed = @(Sync-OverlayFast)
$ts = (Get-Date).ToString("HH:mm:ss")
if ($changed.Count -gt 0) {
    Write-Host "[$ts] [Loom Dev] $($changed.Count) UI dosyasi aninda senkronize edildi: $($changed -join ', ')" -ForegroundColor Green
} else {
    Write-Host "[$ts] [Loom Dev] Tum overlay UI dosyalari zaten guncel." -ForegroundColor Cyan
}

if ($InstallDir) {
    Write-Host "  Hedef kurulum: $InstallDir" -ForegroundColor DarkGray
}

if ($Restart) {
    $syncParams = @{ Restart = $true }
    if ($InstallDir) { $syncParams["InstallDir"] = $InstallDir }
    & $SyncInstalledScript @syncParams
}

if ($Watch) {
    Write-Host "[Loom Dev] Canli izleme aktif (overlay\). Durdurmak icin Ctrl+C." -ForegroundColor Yellow
    $watcher = New-Object System.IO.FileSystemWatcher
    $watcher.Path = $OverlayDir
    $watcher.IncludeSubdirectories = $true
    $watcher.NotifyFilter = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::FileName -bor [System.IO.NotifyFilters]::Size
    $watcher.EnableRaisingEvents = $true

    try {
        while ($true) {
            $evt = $watcher.WaitForChanged([System.IO.WatcherChangeTypes]::All, 500)
            if (-not $evt.TimedOut) {
                Start-Sleep -Milliseconds 250
                $u = @(Sync-OverlayFast)
                if ($u.Count -gt 0) {
                    $now = (Get-Date).ToString("HH:mm:ss")
                    Write-Host "[$now] [Loom Dev] Guncellendi: $($u -join ', ')" -ForegroundColor Green
                    if ($Restart) {
                        $syncParams = @{ Restart = $true; Quiet = $true }
                        if ($InstallDir) { $syncParams["InstallDir"] = $InstallDir }
                        & $SyncInstalledScript @syncParams
                        Write-Host "[$now] [Loom Dev] Loom Browser yeniden baslatildi." -ForegroundColor Cyan
                    }
                }
            }
        }
    } finally {
        $watcher.EnableRaisingEvents = $false
        $watcher.Dispose()
    }
}
exit 0
