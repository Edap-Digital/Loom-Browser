#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Windows Release Packager (.zip + Setup Wizard + Inno Setup .exe)
    by Edap Digital
.DESCRIPTION
    Stages obj-loom\dist\bin (excluding test binaries & .pdb symbols), refreshes
    TR/EN locales, bundles Aperture Loom .ico/.png icons, adds install.bat /
    uninstall.bat / PowerShell & Qt6 Studio installers, builds a portable+installable
    .zip archive + .sha256, and compiles a native Windows Setup .exe if Inno Setup 6
    (ISCC.exe) is available.
.EXAMPLE
    .\scripts\package-windows.ps1
    .\scripts\package-windows.ps1 -ZipOnly
    .\scripts\package-windows.ps1 -Version 1.0.0
#>
[CmdletBinding()]
param(
    [switch]$ZipOnly,
    [switch]$ExeOnly,
    [switch]$KeepSymbols,
    [switch]$SkipLocales,
    [string]$Version = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ObjBin = Join-Path $RootDir "obj-loom\dist\bin"
$DistDir = Join-Path $RootDir "dist"
$WizardSrc = Join-Path $PSScriptRoot "install-loom-windows.ps1"
$GuiSrc = Join-Path $PSScriptRoot "loom-installer-gui.py"
$IssSrc = Join-Path $PSScriptRoot "loom-setup.iss"
$IconGen = Join-Path $PSScriptRoot "generate_icons.py"
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$RealExeName = $null
foreach ($cand in @("loom.exe", "firefox.exe")) {
    if (Test-Path -LiteralPath (Join-Path $ObjBin $cand)) {
        $RealExeName = $cand
        break
    }
}
if (-not $RealExeName) {
    throw "Hata: Derlenmis ikili dosya $ObjBin altinda bulunamadi (loom.exe veya firefox.exe). Once .\scripts\build-windows.ps1 build calistirin."
}

# 1. Refresh TR/EN locale packs & .purgecaches
if (-not $SkipLocales) {
    Write-Host "[1/5] Dil paketleri (tr / en-US) ve .purgecaches hazirlaniyor..." -ForegroundColor Cyan
    & (Join-Path $PSScriptRoot "install-locales.ps1")
    if ($LASTEXITCODE -ne 0) { throw "install-locales.ps1 basarisiz oldu." }
} else {
    Write-Host "[1/5] Dil paketi adimi atlandi (-SkipLocales)." -ForegroundColor Yellow
}

# Resolve version
if (-not $Version) {
    $AppIni = Join-Path $ObjBin "application.ini"
    if (Test-Path -LiteralPath $AppIni) {
        foreach ($line in Get-Content -LiteralPath $AppIni -Encoding UTF8) {
            if ($line -match "^Version=(.+)$") {
                $Version = $Matches[1].Trim()
                break
            }
        }
    }
}
if (-not $Version) { $Version = "1.0.0" }

$BundleName = "Loom-Browser-$Version-win64"
$StageRoot = Join-Path $DistDir $BundleName
$StageLoom = Join-Path $StageRoot "loom"
$StageIcons = Join-Path $StageLoom "icons"
$ZipPath = Join-Path $DistDir "$BundleName.zip"
$SetupExe = Join-Path $DistDir "$BundleName-setup.exe"

New-Item -ItemType Directory -Force -Path $DistDir | Out-Null
if (Test-Path -LiteralPath $StageRoot) { Remove-Item -LiteralPath $StageRoot -Recurse -Force }
New-Item -ItemType Directory -Force -Path $StageLoom, $StageIcons | Out-Null

# 2. Stage fast packed omni.ja runtime files (obj-loom\dist\loom, ~60 files instead of 8,600+ loose files)
$ObjLoom = Join-Path $RootDir "obj-loom\dist\loom"
$PackOmni = Join-Path $PSScriptRoot "pack_omni.py"
$OverlayDir = Join-Path $RootDir "overlay"

if (-not ((Test-Path -LiteralPath (Join-Path $ObjLoom "omni.ja")) -and (Test-Path -LiteralPath (Join-Path $ObjLoom "browser\omni.ja")))) {
    Write-Host "[2/5] Hizli omni.ja paketi olusturuluyor (./mach package)..." -ForegroundColor Cyan
    & (Join-Path $PSScriptRoot "build-windows.ps1") package
    if ($LASTEXITCODE -ne 0) { throw "mach package basarisiz oldu." }
}

Write-Host "[2/5] Hizli omni.ja Windows dosyalari kopyalaniyor (~50 dosya, sifir .purgecaches)..." -ForegroundColor Cyan
$SkipPackFiles = @(
    ".purgecaches", "crashinject.exe", "crashinjectdll.dll", "minidumpwriter.exe",
    "pingsender.exe", "default-browser-agent.exe", "TestXREMakeCommandLineWin.ini",
    "precomplete", "removed-files", "kit.gif", "helper.exe"
)
$CopiedCount = 0
Get-ChildItem -LiteralPath $ObjLoom -Recurse -File | ForEach-Object {
    if ($SkipPackFiles -contains $_.Name) { return }
    if (-not $KeepSymbols -and ($_.Extension -in @(".pdb", ".ilk", ".exp", ".lib"))) { return }
    $rel = $_.FullName.Substring($ObjLoom.Length).TrimStart('\', '/')
    $dst = Join-Path $StageLoom $rel
    $dstParent = Split-Path -Parent $dst
    if (-not (Test-Path -LiteralPath $dstParent)) {
        New-Item -ItemType Directory -Force -Path $dstParent | Out-Null
    }
    Copy-Item -LiteralPath $_.FullName -Destination $dst -Force
    $CopiedCount++
}
Write-Host "  [Bilgi] $CopiedCount paketlenmis calisma zamani dosyasi kopyalandi."

$PyCmdPre = Get-Command python -ErrorAction SilentlyContinue
if ($PyCmdPre -and (Test-Path -LiteralPath $PackOmni)) {
    $prevP = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $PyCmdPre.Source $PackOmni --target $StageLoom --bin-dir $ObjBin --overlay-dir $OverlayDir --inject-locales --patch-core --patch-overlay
        $pRc = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevP
    }
    if ($pRc -ne 0) { throw "pack_omni.py basarisiz oldu (kod: $pRc)." }
}

# 3. Bundle Aperture Loom .ico & PNG icons
Write-Host "[3/5] Aperture Loom Windows .ico ve PNG simgeleri paketleniyor..." -ForegroundColor Cyan
$SvgPath = Join-Path $RootDir "overlay\browser\branding\unofficial\content\about-logo.svg"
$PyCmd = Get-Command python -ErrorAction SilentlyContinue
if ($PyCmd -and (Test-Path -LiteralPath $IconGen) -and (Test-Path -LiteralPath $SvgPath)) {
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $PyCmd.Source $IconGen $StageIcons --svg $SvgPath
    } finally {
        $ErrorActionPreference = $prev
    }
} else {
    $BrandDir = Join-Path $RootDir "firefox\browser\branding\unofficial"
    if (Test-Path -LiteralPath $BrandDir) {
        foreach ($fn in @("loom.ico", "firefox.ico", "firefox64.ico", "default16.png", "default32.png", "default48.png", "default64.png", "default128.png", "default256.png")) {
            $p = Join-Path $BrandDir $fn
            if (Test-Path -LiteralPath $p) { Copy-Item -LiteralPath $p -Destination (Join-Path $StageIcons $fn) -Force }
        }
    }
}
if ((Test-Path -LiteralPath (Join-Path $StageIcons "firefox.ico")) -and -not (Test-Path -LiteralPath (Join-Path $StageIcons "loom.ico"))) {
    Copy-Item -LiteralPath (Join-Path $StageIcons "firefox.ico") -Destination (Join-Path $StageIcons "loom.ico") -Force
}
if (Test-Path -LiteralPath $SvgPath) {
    Copy-Item -LiteralPath $SvgPath -Destination (Join-Path $StageIcons "loom.svg") -Force
}

# Stage interactive installers, double-click .bat launchers & README
Copy-Item -LiteralPath $WizardSrc -Destination (Join-Path $StageRoot "install-loom-windows.ps1") -Force
if (Test-Path -LiteralPath $GuiSrc) {
    Copy-Item -LiteralPath $GuiSrc -Destination (Join-Path $StageRoot "loom-installer-gui.py") -Force
}
[System.IO.File]::WriteAllText((Join-Path $StageRoot "VERSION"), "$Version`n", $Utf8NoBom)
[System.IO.File]::WriteAllText(
    (Join-Path $StageRoot "install.bat"),
    "@echo off`r`npowershell -NoProfile -ExecutionPolicy Bypass -File `"%~dp0install-loom-windows.ps1`" -Install %*`r`n",
    $Utf8NoBom
)
[System.IO.File]::WriteAllText(
    (Join-Path $StageRoot "uninstall.bat"),
    "@echo off`r`npowershell -NoProfile -ExecutionPolicy Bypass -File `"%~dp0install-loom-windows.ps1`" -Uninstall %*`r`n",
    $Utf8NoBom
)

$ReadmeTxt = @"
================================================================
  Loom Browser $Version (Windows x64) - by Edap Digital
================================================================

[TURKCE - Hizli Kurulum]
1. Bu ZIP arsivini bir klasore cikarin.
2. Kurulum sihirbazini baslatmak icin "install.bat" dosyasina cift tiklayin.
   (Sistemde PySide6/PyQt6 varsa ozel Loom Studio GUI acilir, yoksa yerlesik
    Windows PowerShell kurulum sihirbazi calisir.)
3. Kurulumsuz (portable) dogrudan calistirmak icin:
     loom\$RealExeName
4. Kaldirmak icin (yer imleriniz ve parolalariniz korunur):
     "uninstall.bat" dosyasina cift tiklayin veya Windows Ayarlar > Uygulamalar'dan kaldirin.

Sessiz / Otomatik kurulum ornegi:
  powershell -ExecutionPolicy Bypass -File .\install-loom-windows.ps1 -User -Shortcut -Yes

----------------------------------------------------------------

[ENGLISH - Quick Setup]
1. Extract this ZIP archive to any folder.
2. Double-click "install.bat" to launch the setup wizard.
3. To run portable without installing:
     loom\$RealExeName
4. To uninstall (your bookmarks, passwords & workspaces are preserved):
     Double-click "uninstall.bat" or uninstall from Windows Settings > Apps.

Unattended install example:
  powershell -ExecutionPolicy Bypass -File .\install-loom-windows.ps1 -User -Shortcut -Yes
"@
[System.IO.File]::WriteAllText((Join-Path $StageRoot "README-KURULUM.txt"), $ReadmeTxt, $Utf8NoBom)

# 4. Build .zip archive + .sha256 (use fast tar.exe or Python zipfile; PS 5.1 Compress-Archive is O(N^2) on 3000+ files)
if (-not $ExeOnly) {
    Write-Host "[4/5] Sikistirilmis Windows .zip arsivi olusturuluyor: $ZipPath..." -ForegroundColor Cyan
    if (Test-Path -LiteralPath $ZipPath) { Remove-Item -LiteralPath $ZipPath -Force }
    $TarExe = Get-Command tar.exe -ErrorAction SilentlyContinue
    if ($TarExe) {
        $prev = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            & $TarExe.Source -C $DistDir -a -cf $ZipPath $BundleName
            $tarRc = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $prev
        }
        if ($tarRc -ne 0) {
            throw "tar.exe .zip arsivi olusturamadi (exit code: $tarRc)."
        }
    } else {
        Compress-Archive -Path $StageRoot -DestinationPath $ZipPath -CompressionLevel Optimal
    }
    $hash = (Get-FileHash -LiteralPath $ZipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    [System.IO.File]::WriteAllText("$ZipPath.sha256", "$hash  $(Split-Path -Leaf $ZipPath)`n", $Utf8NoBom)
} else {
    Write-Host "[4/5] .zip uretimi atlandi (-ExeOnly)." -ForegroundColor Yellow
}

# 5. Build native Windows Setup .exe via Inno Setup 6 (ISCC.exe) if available
$PackedExe = $false
if (-not $ZipOnly) {
    $Iscc = $null
    $isccCmd = Get-Command iscc -ErrorAction SilentlyContinue
    if ($isccCmd) {
        $Iscc = $isccCmd.Source
    } else {
        foreach ($cand in @(
            "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
            "$env:ProgramFiles\Inno Setup 6\ISCC.exe",
            "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
        )) {
            if ($cand -and (Test-Path -LiteralPath $cand)) {
                $Iscc = $cand
                break
            }
        }
    }

    if ($Iscc -and (Test-Path -LiteralPath $IssSrc)) {
        Write-Host "[5/5] Inno Setup bulundu ($Iscc) - tek dosya Windows Setup .exe derleniyor..." -ForegroundColor Cyan
        $prev = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            & $Iscc "/DAppVersion=$Version" "/DStageDir=$StageRoot" "/DOutputDir=$DistDir" "/DExeName=$RealExeName" $IssSrc
            $isccRc = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $prev
        }
        if ($isccRc -eq 0 -and (Test-Path -LiteralPath $SetupExe)) {
            $exeHash = (Get-FileHash -LiteralPath $SetupExe -Algorithm SHA256).Hash.ToLowerInvariant()
            [System.IO.File]::WriteAllText("$SetupExe.sha256", "$exeHash  $(Split-Path -Leaf $SetupExe)`n", $Utf8NoBom)
            $PackedExe = $true
        }
    } else {
        Write-Host "[5/5] Inno Setup 6 (ISCC.exe) kurulu degil; .exe kurulum paketi atlandi." -ForegroundColor Yellow
    }
} else {
    Write-Host "[5/5] Setup .exe uretimi atlandi (-ZipOnly)." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "================================================================" -ForegroundColor Green
Write-Host "  Loom Browser $Version Windows dagitim ciktilari hazir!" -ForegroundColor Green
Write-Host "================================================================" -ForegroundColor Green
Write-Host "  Kurulum klasoru : $StageRoot"
if (-not $ExeOnly -and (Test-Path -LiteralPath $ZipPath)) {
    $zipMB = [Math]::Round((Get-Item -LiteralPath $ZipPath).Length / 1MB, 1)
    Write-Host "  ZIP arsivi      : $ZipPath ($zipMB MB)"
    Write-Host "  SHA-256         : $ZipPath.sha256"
}
if ($PackedExe) {
    $exeMB = [Math]::Round((Get-Item -LiteralPath $SetupExe).Length / 1MB, 1)
    Write-Host "  Setup EXE       : $SetupExe ($exeMB MB)"
    Write-Host "  SHA-256         : $SetupExe.sha256"
} elseif (-not $ZipOnly) {
    Write-Host "  Setup EXE notu  : Tek dosya Windows kurulum .exe uretmek icin Inno Setup 6 kurun:" -ForegroundColor Yellow
    Write-Host "    winget install JRSoftware.InnoSetup"
    Write-Host "    .\scripts\package-windows.ps1 -ExeOnly"
}
Write-Host ""
