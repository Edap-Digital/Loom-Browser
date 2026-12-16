#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Fast omni.ja Sync to Installed Windows Copy (by Edap Digital)
.DESCRIPTION
    Syncs the fast memory-mapped omni.ja layout (obj-loom\dist\loom, ~60 files)
    with TR/EN locales and latest overlay UI directly into the local installed
    Loom Browser directory (%LOCALAPPDATA%\Programs\Loom Browser or
    %LOCALAPPDATA%\Loom Browser). Removes legacy unpacked loose directories and
    never leaves a permanent .purgecaches file on disk so Gecko's startupCache
    keeps every launch fast.
.EXAMPLE
    .\scripts\sync-installed.ps1
    .\scripts\sync-installed.ps1 -Restart
#>
[CmdletBinding()]
param(
    [string]$InstallDir = "",
    [switch]$Restart,
    [switch]$Quiet
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ObjBinDir = Join-Path $RootDir "obj-loom\dist\bin"
$ObjLoomDir = Join-Path $RootDir "obj-loom\dist\loom"
$OverlayDir = Join-Path $RootDir "overlay"
$PackOmniScript = Join-Path $PSScriptRoot "pack_omni.py"

$UseOmni = (Test-Path -LiteralPath (Join-Path $ObjLoomDir "omni.ja")) -and
           (Test-Path -LiteralPath (Join-Path $ObjLoomDir "browser\omni.ja"))
$SourceDir = if ($UseOmni) { $ObjLoomDir } else { $ObjBinDir }

if (-not (Test-Path -LiteralPath $SourceDir)) {
    throw "Hata: Derlenmis cikti dizini bulunamadi ($SourceDir). Once .\scripts\build-windows.ps1 faster calistirin."
}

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

if (-not $InstallDir -or -not (Test-Path -LiteralPath $InstallDir)) {
    if (-not $Quiet) {
        Write-Host "[Loom Sync] Yerel kurulu Loom Browser dizini bulunamadi; senkronizasyon atlandi." -ForegroundColor Yellow
    }
    exit 0
}

$ResolvedInstall = (Resolve-Path -LiteralPath $InstallDir).Path
$LoomExe = Join-Path $ResolvedInstall "loom.exe"

if ($Restart) {
    $running = @(Get-Process -Name "loom" -ErrorAction SilentlyContinue | Where-Object {
        try {
            $_.Path -and $_.Path.StartsWith($ResolvedInstall, [System.StringComparison]::OrdinalIgnoreCase)
        } catch {
            $false
        }
    })
    if ($running.Count -gt 0) {
        if (-not $Quiet) {
            Write-Host "[Loom Sync] Acik Loom penceresi kapatiliyor..." -ForegroundColor Cyan
        }
        foreach ($p in $running) {
            try { [void]$p.CloseMainWindow() } catch {}
        }
        $deadline = [DateTime]::UtcNow.AddMilliseconds(2500)
        while ([DateTime]::UtcNow -lt $deadline) {
            $still = @($running | Where-Object { -not $_.HasExited })
            if ($still.Count -eq 0) { break }
            Start-Sleep -Milliseconds 150
        }
        foreach ($p in $running) {
            if (-not $p.HasExited) {
                try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
            }
        }
        Start-Sleep -Milliseconds 350
    }
}

# If upgrading an old 8,642-file unpacked install to the 60-file omni.ja layout,
# remove the legacy loose chrome/localization/modules folders so Gecko only maps omni.ja.
if ($UseOmni) {
    $legacyDirs = @(
        "actors", "chrome", "components", "contentaccessible", "defaults",
        "localization", "modules", "moz-src", "res",
        "browser\actors", "browser\chrome", "browser\components",
        "browser\defaults", "browser\localization", "browser\modules"
    )
    foreach ($ld in $legacyDirs) {
        $full = Join-Path $ResolvedInstall $ld
        if (Test-Path -LiteralPath $full) {
            Remove-Item -LiteralPath $full -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
    foreach ($lf in @("chrome.manifest", "greprefs.js", "browser\chrome.manifest")) {
        $fullF = Join-Path $ResolvedInstall $lf
        if (Test-Path -LiteralPath $fullF) {
            Remove-Item -LiteralPath $fullF -Force -ErrorAction SilentlyContinue
        }
    }
}

$roboArgs = @(
    $SourceDir,
    $ResolvedInstall,
    "/E",
    "/XO",
    "/FFT",
    "/R:1",
    "/W:1",
    "/NFL",
    "/NDL",
    "/NJH",
    "/NJS",
    "/NP",
    "/XF", "unins000.exe", "unins000.dat", ".purgecaches", "*.pdb", "*.ilk", "*.exp", "*.lib",
           "xpcshell.exe", "certutil.exe", "pk12util.exe", "ssltunnel.exe",
           "Test*.exe", "*test*.dll", "crashinject.exe", "crashinjectdll.dll",
           "minidumpwriter.exe", "pingsender.exe", "default-browser-agent.exe",
           "TestXREMakeCommandLineWin.ini", "precomplete", "removed-files", "kit.gif",
    "/XD", "icons", "uninstall"
)

$prev = $ErrorActionPreference
$ErrorActionPreference = "Continue"
try {
    & robocopy @roboArgs | Out-Null
    $rc = $LASTEXITCODE
} finally {
    $ErrorActionPreference = $prev
}

if ($rc -ge 8) {
    throw "Robocopy senkronizasyonu basarisiz oldu (kod: $rc). Loom aciksa -Restart ile tekrar deneyin."
}
$global:LASTEXITCODE = 0

# Inject TR locales + latest overlay UI + firefox.js directly into omni.ja / browser/omni.ja
if ($UseOmni -and (Test-Path -LiteralPath $PackOmniScript)) {
    $pyCmd = Get-Command python -ErrorAction SilentlyContinue
    if ($pyCmd) {
        $prev2 = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            $out = & $pyCmd.Source $PackOmniScript --target $ResolvedInstall --bin-dir $ObjBinDir --overlay-dir $OverlayDir --inject-locales --patch-core --patch-overlay
            $pyRc = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $prev2
        }
        if ($pyRc -ne 0) {
            throw "pack_omni.py basarisiz oldu (kod: $pyRc)."
        }
        if (-not $Quiet -and $out) {
            Write-Host $out -ForegroundColor Cyan
        }
    }
}

# NEVER leave .purgecaches permanently on disk (nsAppRunner.cpp invalidates startupCache on EVERY launch if it exists)
foreach ($rel in @(".purgecaches", "browser\.purgecaches")) {
    $marker = Join-Path $ResolvedInstall $rel
    if (Test-Path -LiteralPath $marker) {
        Remove-Item -LiteralPath $marker -Force -ErrorAction SilentlyContinue
    }
}

if (-not $Quiet) {
    $modeLabel = if ($UseOmni) { "hizli omni.ja (~60 dosya)" } else { "unpacked" }
    Write-Host "[Loom Sync] Kurulu Loom guncellendi ($modeLabel): $ResolvedInstall" -ForegroundColor Green
}

if ($Restart -and (Test-Path -LiteralPath $LoomExe)) {
    # Pass -purgecaches ONCE on this restart so Gecko rebuilds a fresh startupCache immediately
    Start-Process -FilePath $LoomExe -ArgumentList "-purgecaches" -WorkingDirectory $ResolvedInstall | Out-Null
    if (-not $Quiet) {
        Write-Host "[Loom Sync] Loom Browser -purgecaches ile yeniden baslatildi." -ForegroundColor Green
    }
}
exit 0
