#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Windows Start Menu & Desktop Shortcut Installer (by Edap Digital)
.DESCRIPTION
    Installs Start Menu and optional Desktop .lnk shortcuts pointing to the local
    compiled Loom Browser binary (obj-loom\dist\bin\loom.exe or firefox.exe) with
    the Aperture Loom .ico emblem.
#>
[CmdletBinding()]
param(
    [switch]$DesktopShortcut
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$BinDir = Join-Path $RootDir "obj-loom\dist\bin"
$ExePath = Join-Path $BinDir "loom.exe"
if (-not (Test-Path -LiteralPath $ExePath)) {
    $ExePath = Join-Path $BinDir "firefox.exe"
}
if (-not (Test-Path -LiteralPath $ExePath)) {
    throw "Hata: Derlenmis Loom ikili dosyasi bulunamadi ($BinDir\loom.exe veya firefox.exe)."
}

$BrandCandidates = @(
    (Join-Path $RootDir "firefox\browser\branding\unofficial"),
    (Join-Path $RootDir "overlay\browser\branding\unofficial")
)
$IconPath = $null
foreach ($cand in $BrandCandidates) {
    foreach ($fn in @("loom.ico", "firefox.ico", "firefox64.ico")) {
        $p = Join-Path $cand $fn
        if (Test-Path -LiteralPath $p) {
            $IconPath = $p
            break
        }
    }
    if ($IconPath) { break }
}

if (-not $IconPath) {
    $IconGen = Join-Path $PSScriptRoot "generate_icons.py"
    $SvgPath = Join-Path $RootDir "overlay\browser\branding\unofficial\content\about-logo.svg"
    $PyCmd = Get-Command python -ErrorAction SilentlyContinue
    if ($PyCmd -and (Test-Path -LiteralPath $IconGen) -and (Test-Path -LiteralPath $SvgPath)) {
        $OutIconDir = Join-Path $BinDir "icons"
        & $PyCmd.Source $IconGen $OutIconDir --svg $SvgPath | Out-Null
        $GenIco = Join-Path $OutIconDir "loom.ico"
        if (Test-Path -LiteralPath $GenIco) {
            $IconPath = $GenIco
        }
    }
}

$IconLoc = if ($IconPath) { "$IconPath,0" } else { "$ExePath,0" }
$WshShell = New-Object -ComObject WScript.Shell

$StartMenuDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
$StartMenuLnk = Join-Path $StartMenuDir "Loom Browser.lnk"
$sc = $WshShell.CreateShortcut($StartMenuLnk)
$sc.TargetPath = $ExePath
$sc.WorkingDirectory = $BinDir
$sc.IconLocation = $IconLoc
$sc.Description = "Loom Browser - by Edap Digital"
$sc.Save()

Write-Host "[Loom Windows] Baslat Menusu kisayolu kuruldu: $StartMenuLnk" -ForegroundColor Green

if ($DesktopShortcut) {
    $DesktopDir = [Environment]::GetFolderPath("Desktop")
    if ($DesktopDir -and (Test-Path -LiteralPath $DesktopDir)) {
        $DeskLnk = Join-Path $DesktopDir "Loom Browser.lnk"
        $dsc = $WshShell.CreateShortcut($DeskLnk)
        $dsc.TargetPath = $ExePath
        $dsc.WorkingDirectory = $BinDir
        $dsc.IconLocation = $IconLoc
        $dsc.Description = "Loom Browser - by Edap Digital"
        $dsc.Save()
        Write-Host "[Loom Windows] Masaustu kisayolu kuruldu: $DeskLnk" -ForegroundColor Green
    }
}
