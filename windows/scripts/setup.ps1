#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Native Windows Setup Script (by Edap Digital)
.DESCRIPTION
    Prepares the Windows development environment, clones/checks out the pinned
    Mozilla Gecko commit with LF & longpaths enabled, and applies Loom overlay,
    patches, mozconfig, and Windows .ico/.png branding assets.
.EXAMPLE
    .\scripts\setup.ps1 -Artifact
    .\scripts\setup.ps1
#>
[CmdletBinding()]
param(
    [switch]$Artifact,
    [string]$MozillaBuildDir = "C:\mozilla-build"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$GeckoEnvPath = Join-Path $RootDir "gecko.env"
$FirefoxDir = Join-Path $RootDir "firefox"

function Parse-EnvFile {
    param([string]$Path)
    $map = @{}
    if (-not (Test-Path -LiteralPath $Path)) {
        throw "gecko.env bulunamadi: $Path"
    }
    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8) {
        $trimmed = $line.Trim()
        if (-not $trimmed -or $trimmed.StartsWith("#")) { continue }
        $idx = $trimmed.IndexOf("=")
        if ($idx -gt 0) {
            $k = $trimmed.Substring(0, $idx).Trim()
            $v = $trimmed.Substring($idx + 1).Trim().Trim('"').Trim("'")
            $map[$k] = $v
        }
    }
    return $map
}

function Require-Command {
    param([string]$Name, [string]$Hint)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "$Name bulunamadi. $Hint"
    }
}

Write-Host ""
Write-Host "[1/4] Windows gelistirme ortami kontrol ediliyor..." -ForegroundColor Cyan

Require-Command -Name "git" -Hint "Git for Windows kurun: https://git-scm.com/download/win"

$HasMozillaBuild = Test-Path -LiteralPath (Join-Path $MozillaBuildDir "start-shell.bat")
if ($HasMozillaBuild) {
    Write-Host "  OK  MozillaBuild bulundu: $MozillaBuildDir" -ForegroundColor Green
} else {
    Write-Host "  UYARI: MozillaBuild ($MozillaBuildDir) bulunamadi." -ForegroundColor Yellow
    Write-Host "         Gecko derlemesi icin kurun: https://ftp.mozilla.org/pub/mozilla/libraries/win32/MozillaBuildSetup-Latest.exe" -ForegroundColor Yellow
}

$envMap = Parse-EnvFile -Path $GeckoEnvPath
$GeckoRepo = $envMap["GECKO_REPO"]
$GeckoCommit = $envMap["GECKO_COMMIT"]
if (-not $GeckoRepo) {
    throw "gecko.env icinde GECKO_REPO tanimli degil."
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

$FirefoxGit = Join-Path $FirefoxDir ".git"
if (-not (Test-Path -LiteralPath $FirefoxGit)) {
    Write-Host "[2/4] Gecko kaynak kodu indiriliyor (commit: $GeckoCommit)..." -ForegroundColor Cyan
    if ($GeckoCommit) {
        New-Item -ItemType Directory -Force -Path $FirefoxDir | Out-Null
        if ((Invoke-Git @("-C", $FirefoxDir, "init")) -ne 0) { throw "git init basarisiz oldu." }
        [void](Invoke-Git @("-C", $FirefoxDir, "config", "core.autocrlf", "false"))
        [void](Invoke-Git @("-C", $FirefoxDir, "config", "core.eol", "lf"))
        [void](Invoke-Git @("-C", $FirefoxDir, "config", "core.longpaths", "true"))
        [void](Invoke-Git @("-C", $FirefoxDir, "remote", "add", "origin", $GeckoRepo))
        if ((Invoke-Git @("-C", $FirefoxDir, "fetch", "--depth", "1", "origin", $GeckoCommit)) -eq 0) {
            if ((Invoke-Git @("-C", $FirefoxDir, "checkout", "FETCH_HEAD")) -ne 0) { throw "git checkout FETCH_HEAD basarisiz oldu." }
        } else {
            Write-Host "Exact commit fetch basarisiz oldu; varsayilan dal klonlaniyor..." -ForegroundColor Yellow
            Remove-Item -Recurse -Force -LiteralPath $FirefoxDir
            if ((Invoke-Git @("-c", "core.autocrlf=false", "-c", "core.eol=lf", "-c", "core.longpaths=true", "clone", "--depth", "1", $GeckoRepo, $FirefoxDir)) -ne 0) { throw "git clone basarisiz oldu." }
        }
    } else {
        if ((Invoke-Git @("-c", "core.autocrlf=false", "-c", "core.eol=lf", "-c", "core.longpaths=true", "clone", "--depth", "1", $GeckoRepo, $FirefoxDir)) -ne 0) { throw "git clone basarisiz oldu." }
    }
} else {
    [void](Invoke-Git @("-C", $FirefoxDir, "config", "core.autocrlf", "false"))
    [void](Invoke-Git @("-C", $FirefoxDir, "config", "core.eol", "lf"))
    [void](Invoke-Git @("-C", $FirefoxDir, "config", "core.longpaths", "true"))
    $prev = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    $CurrentHead = (& git -C $FirefoxDir rev-parse HEAD 2>$null)
    $ErrorActionPreference = $prev
    if ($GeckoCommit -and ($CurrentHead -ne $GeckoCommit)) {
        Write-Host "[2/4] firefox/ farkli commit'te ($CurrentHead); beklenen Gecko surumu ($GeckoCommit) cekiliyor..." -ForegroundColor Cyan
        [void](Invoke-Git @("-C", $FirefoxDir, "reset", "--hard", "HEAD"))
        if ((Invoke-Git @("-C", $FirefoxDir, "fetch", "--depth", "1", "origin", $GeckoCommit)) -ne 0) { throw "git fetch basarisiz oldu." }
        if ((Invoke-Git @("-C", $FirefoxDir, "checkout", "--force", "FETCH_HEAD")) -ne 0) { throw "git checkout basarisiz oldu." }
    } else {
        Write-Host "[2/4] firefox/ dizini zaten dogru Gecko surumunde, klonlama atlandi." -ForegroundColor Green
    }
}

Write-Host "[3/4] Loom overlay dosyalari, yama, mozconfig ve Windows ikonlari uygulaniyor..." -ForegroundColor Cyan
$ApplyScript = Join-Path $PSScriptRoot "apply.ps1"
if ($Artifact) {
    & $ApplyScript -Artifact
} else {
    & $ApplyScript
}
if ($LASTEXITCODE -ne 0) {
    throw "apply.ps1 basarisiz oldu."
}

Write-Host "[4/4] Hazir!" -ForegroundColor Green
Write-Host ""
if ($Artifact) {
    Write-Host "Windows Hizli Kurulum (Artifact Build - 3-5 dk):" -ForegroundColor Cyan
    Write-Host "  .\scripts\build-windows.ps1 bootstrap -Artifact"
    Write-Host "  .\scripts\build-windows.ps1 build"
    Write-Host "  .\scripts\install-locales.ps1"
    Write-Host "  .\scripts\build-windows.ps1 run"
} else {
    Write-Host "Windows Tam Derleme (Release / .exe paketleme icin):" -ForegroundColor Cyan
    Write-Host "  (Hizli UI gelistirme icin: .\scripts\setup.ps1 -Artifact)"
    Write-Host "  .\scripts\build-windows.ps1 bootstrap"
    Write-Host "  .\scripts\build-windows.ps1 build"
    Write-Host "  .\scripts\install-locales.ps1"
    Write-Host "  .\scripts\build-windows.ps1 run"
    Write-Host "  .\scripts\package-windows.ps1"
}
Write-Host ""
