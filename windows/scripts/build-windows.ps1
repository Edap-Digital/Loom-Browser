#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - One-Command Windows MozillaBuild Wrapper (by Edap Digital)
.DESCRIPTION
    Executes MozillaBuild `./mach` commands directly from Windows PowerShell
    without requiring the user to manually launch start-shell.bat.
.EXAMPLE
    .\scripts\build-windows.ps1 bootstrap -Artifact
    .\scripts\build-windows.ps1 build
    .\scripts\build-windows.ps1 faster
    .\scripts\build-windows.ps1 run
    .\scripts\build-windows.ps1 package
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [ValidateSet("bootstrap", "build", "faster", "run", "package", "clobber", "shell")]
    [string]$Action = "build",
    [switch]$Artifact,
    [switch]$NoSync,
    [string]$MozillaBuildDir = "C:\mozilla-build",
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$ExtraArgs
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$FirefoxDir = Join-Path $RootDir "firefox"

if (-not (Test-Path -LiteralPath $FirefoxDir)) {
    throw "firefox/ dizini bulunamadi. Once .\scripts\setup.ps1 calistirin."
}

$MsysBash = Join-Path $MozillaBuildDir "msys2\usr\bin\bash.exe"
if (-not (Test-Path -LiteralPath $MsysBash)) {
    throw "MozillaBuild bash bulunamadi: $MsysBash`nKurulum: https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-Latest.exe"
}

function Convert-ToMsysPath {
    param([string]$WinPath)
    $p = $WinPath -replace "\\", "/"
    if ($p -match "^([A-Za-z]):/(.*)$") {
        return "/" + $Matches[1].ToLower() + "/" + $Matches[2]
    }
    return $p
}

$MsysFirefox = Convert-ToMsysPath -WinPath $FirefoxDir
$MsysMb = Convert-ToMsysPath -WinPath $MozillaBuildDir

$env:MOZILLABUILD = $MozillaBuildDir
$env:MSYSTEM = "MINGW64"
$env:MSYS2_PATH_TYPE = "inherit"

$ExtraStr = ""
if ($ExtraArgs -and $ExtraArgs.Count -gt 0) {
    $quoted = $ExtraArgs | ForEach-Object { "'" + ($_ -replace "'", "'\''") + "'" }
    $ExtraStr = " " + ($quoted -join " ")
}

$MachCmd = switch ($Action) {
    "bootstrap" {
        $choice = if ($Artifact) { "browser_artifact_mode" } else { "browser" }
        "./mach --no-interactive bootstrap --application-choice=$choice$ExtraStr"
    }
    "build"   { "./mach build$ExtraStr" }
    "faster"  { "./mach build faster$ExtraStr" }
    "run"     { "./mach run$ExtraStr" }
    "package" { "./mach package$ExtraStr" }
    "clobber" { "./mach clobber$ExtraStr" }
    "shell"   { "exec bash --login" }
}

$BashScript = @"
export PATH="${MsysMb}/bin:${MsysMb}/python3:${MsysMb}/python3/Scripts:${MsysMb}/msys2/usr/bin:`$PATH"
cd "$MsysFirefox" || exit 1
$MachCmd
"@

Write-Host "[Loom Windows Build] MozillaBuild -> $MachCmd" -ForegroundColor Cyan
$prev = $ErrorActionPreference
$ErrorActionPreference = "Continue"
try {
    & $MsysBash --login -c $BashScript
    $rc = $LASTEXITCODE
} finally {
    $ErrorActionPreference = $prev
}
if ($rc -eq 0 -and -not $NoSync -and ($Action -eq "build" -or $Action -eq "faster")) {
    $SyncScript = Join-Path $PSScriptRoot "sync-installed.ps1"
    if (Test-Path -LiteralPath $SyncScript) {
        try {
            & $SyncScript
        } catch {
            Write-Host "[Loom Sync] Uyari: Kurulu Loom kopyasi guncellenemedi (tarayici aciksa .\scripts\sync-installed.ps1 -Restart kullanin): $_" -ForegroundColor Yellow
        }
    }
}
exit $rc
