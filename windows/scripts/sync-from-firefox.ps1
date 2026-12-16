#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Native Windows Reverse Sync (firefox/ -> overlay/ & patches/loom.patch)
.DESCRIPTION
    Exports tracked Gecko edits into LF-clean patches/loom.patch and newly added
    Loom source files into overlay/, matching scripts/sync-from-firefox.sh behavior.
#>
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$FirefoxDir = Join-Path $RootDir "firefox"
$OverlayDir = Join-Path $RootDir "overlay"
$PatchDir = Join-Path $RootDir "patches"
$PatchFile = Join-Path $PatchDir "loom.patch"
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

if (-not (Test-Path -LiteralPath (Join-Path $FirefoxDir ".git"))) {
    throw "Hata: $FirefoxDir bulunamadi."
}

if (Test-Path -LiteralPath $OverlayDir) {
    Remove-Item -Recurse -Force -LiteralPath $OverlayDir
}
New-Item -ItemType Directory -Force -Path $OverlayDir, $PatchDir | Out-Null

# Export mozconfig only from full builds (don't overwrite root mozconfig from artifact builds)
$FfMoz = Join-Path $FirefoxDir "mozconfig"
if (Test-Path -LiteralPath $FfMoz) {
    $mozLines = Get-Content -LiteralPath $FfMoz -Encoding UTF8
    if (-not (($mozLines -join "`n") -match "--enable-artifact-builds")) {
        $content = ($mozLines -join "`n") + "`n"
        [System.IO.File]::WriteAllText((Join-Path $RootDir "mozconfig"), $content, $Utf8NoBom)
    }
}

# Record exact upstream base commit
$BaseCommit = (& git -C $FirefoxDir rev-parse HEAD).Trim()
$GeckoEnvContent = "GECKO_REPO=`"https://github.com/mozilla-firefox/firefox.git`"`nGECKO_COMMIT=`"$BaseCommit`"`n"
[System.IO.File]::WriteAllText((Join-Path $RootDir "gecko.env"), $GeckoEnvContent, $Utf8NoBom)

# Export clean text-only unified patch with LF line endings
$prevEnc = [Console]::OutputEncoding
try {
    [Console]::OutputEncoding = $Utf8NoBom
    $diffLines = & git -C $FirefoxDir diff HEAD --diff-filter=a -- . ':(exclude)*.png' ':(exclude)*.ico' ':(exclude)browser/branding/unofficial/content/about-logo.svg'
    if ($LASTEXITCODE -ne 0) { throw "git diff basarisiz oldu." }
    $patchText = if ($diffLines) { ($diffLines -join "`n") + "`n" } else { "" }
    [System.IO.File]::WriteAllText($PatchFile, $patchText, $Utf8NoBom)
} finally {
    [Console]::OutputEncoding = $prevEnc
}

# Copy all newly created Loom source files (untracked + staged-added) into overlay/
$untracked = @(& git -C $FirefoxDir ls-files --others --exclude-standard)
$stagedAdded = @(& git -C $FirefoxDir diff --name-only --diff-filter=A HEAD)
$allNew = @($untracked + $stagedAdded | Where-Object { $_ -and ($_ -ne "mozconfig") } | Sort-Object -Unique)

foreach ($rel in $allNew) {
    $src = Join-Path $FirefoxDir ($rel -replace "/", "\")
    if (Test-Path -LiteralPath $src -PathType Leaf) {
        $dst = Join-Path $OverlayDir ($rel -replace "/", "\")
        $dstParent = Split-Path -Parent $dst
        if (-not (Test-Path -LiteralPath $dstParent)) {
            New-Item -ItemType Directory -Force -Path $dstParent | Out-Null
        }
        Copy-Item -LiteralPath $src -Destination $dst -Force
    }
}

# Always keep canonical Loom branding SVG directly in overlay/
$SvgSrc = Join-Path $FirefoxDir "browser\branding\unofficial\content\about-logo.svg"
$SvgDstDir = Join-Path $OverlayDir "browser\branding\unofficial\content"
if (Test-Path -LiteralPath $SvgSrc) {
    New-Item -ItemType Directory -Force -Path $SvgDstDir | Out-Null
    Copy-Item -LiteralPath $SvgSrc -Destination (Join-Path $SvgDstDir "about-logo.svg") -Force
}

Write-Host "Senkronizasyon tamamlandi: overlay/ ve patches/loom.patch guncellendi (Gecko: $BaseCommit)." -ForegroundColor Green
