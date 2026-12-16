#Requires -Version 5.1
<#
.SYNOPSIS
    Loom Browser - Native Windows Setup & Uninstall Wizard (by Edap Digital)
.DESCRIPTION
    Zero-dependency Windows installer & uninstaller. Launches the bespoke Qt6
    Loom Studio GUI when PySide6/PyQt6 is installed, and falls back seamlessly
    to a clean bilingual (TR/EN) Windows console wizard. Supports silent/unattended
    deployment, UAC elevation for system-wide installs, Start Menu & Desktop .lnk
    shortcuts, Add/Remove Programs, and Windows Default Browser registration.
.EXAMPLE
    .\scripts\install-loom-windows.ps1
    .\scripts\install-loom-windows.ps1 -User -Shortcut -Yes
    .\scripts\install-loom-windows.ps1 -Uninstall -Yes
#>
[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$Uninstall,
    [switch]$User,
    [switch]$System,
    [string]$Prefix = "",
    [string]$Source = "",
    [switch]$Shortcut,
    [switch]$NoShortcut,
    [switch]$DefaultBrowser,
    [switch]$NoDefault,
    [switch]$Launch,
    [switch]$NoLaunch,
    [switch]$Cli,
    [ValidateSet("", "tr", "en")]
    [string]$Lang = "",
    [switch]$Yes
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$AppName = "Loom Browser"
$AppPublisher = "Edap Digital"
$ScriptDir = $PSScriptRoot

# Determine mode
$Mode = if ($Uninstall) { "uninstall" } else { "install" }
$Scope = if ($System) { "system" } else { "user" }

# Detect language (TR / EN)
if (-not $Lang) {
    $uiCulture = [System.Globalization.CultureInfo]::CurrentUICulture.TwoLetterISOLanguageName.ToLowerInvariant()
    $Lang = if ($uiCulture -eq "tr") { "tr" } else { "en" }
}

function T {
    param([string]$Key)
    $trMap = @{
        banner_sub    = "by Edap Digital  |  Windows Kurulum Sihirbazi"
        welcome       = "Sade, hizli ve dusuk RAM tuketimli Gecko tabanli Loom Browser kurulumuna hos geldiniz."
        choose_scope  = "Kurulum kapsamini secin:"
        scope_user    = "Mevcut Kullanici (%LOCALAPPDATA%\Loom Browser - Onerilen, yonetici izni gerekmez)"
        scope_sys     = "Tum Sistem (C:\Program Files\Loom Browser - Windows UAC yonetici onayi gerekir)"
        ask_shortcut  = "Masaustune Loom Browser kisayolu eklensin mi? [E/h]"
        ask_default   = "Kurulum sonunda Windows Varsayilan Uygulamalar ekrani acilsin mi? [e/H]"
        ask_launch    = "Loom Browser simdi baslatilsin mi? [E/h]"
        err_payload   = "Loom tarayici dosyalari bulunamadi. Lutfen arsivi tam olarak cikarip install.bat dosyasini klasorunden calistirin (veya -Source belirtin)."
        step_copy     = "[1/4] Tarayici dosyalari kopyalaniyor..."
        step_reg      = "[2/4] Aperture Loom simgeleri ve Windows kayit defteri ayarlaniyor..."
        step_links    = "[3/4] Baslat Menusu ve masaustu kisayollari olusturuluyor..."
        step_done     = "[4/4] Kurulum tamamlandi!"
        done_info     = "Loom Browser basariyla kuruldu."
        uninst_ask    = "Loom Browser kaldirilacak (yer imleriniz, parolalariniz ve calisma alanlariniz KORUNUR). Devam edilsin mi? [e/H]"
        uninst_done   = "Loom Browser kaldirildi. Kullanici profil verileriniz guvenle korundu."
        cancelled     = "Islem kullanici tarafindan iptal edildi."
        uac_wait      = "Windows yonetici onayi (UAC) isteniyor..."
    }
    $enMap = @{
        banner_sub    = "by Edap Digital  |  Windows Setup Wizard"
        welcome       = "Welcome to Loom Browser - a calm, fast, memory-conscious Gecko desktop browser."
        choose_scope  = "Choose installation scope:"
        scope_user    = "Current User (%LOCALAPPDATA%\Loom Browser - Recommended, no admin required)"
        scope_sys     = "All Users (C:\Program Files\Loom Browser - Requires Windows UAC elevation)"
        ask_shortcut  = "Create a Desktop shortcut for Loom Browser? [Y/n]"
        ask_default   = "Open Windows Default Apps after install to set Loom as default? [y/N]"
        ask_launch    = "Launch Loom Browser now? [Y/n]"
        err_payload   = "Loom browser payload not found. Extract the full archive and run install.bat from inside it (or pass -Source)."
        step_copy     = "[1/4] Copying Loom Browser files..."
        step_reg      = "[2/4] Installing Aperture Loom icons & Windows registry entries..."
        step_links    = "[3/4] Creating Start Menu & desktop shortcuts..."
        step_done     = "[4/4] Installation complete!"
        done_info     = "Loom Browser has been installed successfully."
        uninst_ask    = "This will remove Loom Browser (your bookmarks, passwords & workspaces are PRESERVED). Continue? [y/N]"
        uninst_done   = "Loom Browser has been removed. Your user profile data was preserved."
        cancelled     = "Operation cancelled by user."
        uac_wait      = "Requesting Windows Administrator elevation (UAC)..."
    }
    $map = if ($Lang -eq "tr") { $trMap } else { $enMap }
    if ($map.ContainsKey($Key)) { return $map[$Key] }
    return $Key
}

function Test-IsAdmin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($id)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Find-Python3 {
    foreach ($cand in @("python", "python3", "py")) {
        $cmd = Get-Command $cand -ErrorAction SilentlyContinue
        if (-not $cmd) { continue }
        if ($cmd.Source -like "*\WindowsApps\*") { continue }
        if ($cand -eq "py") { return @{ Exe = $cmd.Source; Prefix = @("-3") } }
        return @{ Exe = $cmd.Source; Prefix = @() }
    }
    return $null
}

# Launch bespoke Qt6 Loom Studio Installer GUI when available (unless -Yes or -Cli)
if (-not $Yes -and -not $Cli) {
    $GuiScript = Join-Path $ScriptDir "loom-installer-gui.py"
    $PyInfo = Find-Python3
    if ($PyInfo -and (Test-Path -LiteralPath $GuiScript)) {
        $guiArgs = @($PyInfo.Prefix) + @($GuiScript, "--lang", $Lang)
        if ($Mode -eq "uninstall") { $guiArgs += "--uninstall" } else { $guiArgs += "--install" }
        if ($Scope -eq "system") { $guiArgs += "--system" } else { $guiArgs += "--user" }
        if ($Prefix) { $guiArgs += @("--prefix", $Prefix) }
        if ($Source) { $guiArgs += @("--source", $Source) }
        if ($NoShortcut) { $guiArgs += "--no-shortcut" } elseif ($Shortcut) { $guiArgs += "--shortcut" }
        if ($DefaultBrowser) { $guiArgs += "--default-browser" }

        $prev = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            & $PyInfo.Exe @guiArgs
            $guiRc = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $prev
        }
        # Exit code 42 means PySide6/PyQt6 is not installed -> fall back gracefully to PowerShell wizard
        if ($guiRc -ne 42) {
            exit $guiRc
        }
    }
}

function Read-YesNo {
    param([string]$Prompt, [bool]$DefaultYes)
    if ($Yes) { return $DefaultYes }
    $ans = (Read-Host $Prompt).Trim().ToLowerInvariant()
    if (-not $ans) { return $DefaultYes }
    return ($ans -in @("e", "evet", "y", "yes"))
}

function Get-ScopePaths {
    param([string]$TargetScope, [string]$CustomDir)
    if ($TargetScope -eq "system") {
        $inst = if ($CustomDir) { $CustomDir } else { Join-Path $env:ProgramFiles $AppName }
        $startMenu = Join-Path $env:ProgramData "Microsoft\Windows\Start Menu\Programs"
        $regRoot = "HKLM:"
    } else {
        $inst = if ($CustomDir) { $CustomDir } else { Join-Path $env:LOCALAPPDATA $AppName }
        $startMenu = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
        $regRoot = "HKCU:"
    }
    return @{
        InstallDir = $inst
        StartMenu  = $startMenu
        RegRoot    = $regRoot
    }
}

function Find-BrowserExe {
    param([string]$Dir)
    foreach ($fn in @("loom.exe", "firefox.exe")) {
        $p = Join-Path $Dir $fn
        if (Test-Path -LiteralPath $p -PathType Leaf) { return $p }
    }
    return $null
}

function Read-AppVersion {
    param([string]$Dir, [string]$Fallback = "1.0.0")
    $verFile = Join-Path $ScriptDir "VERSION"
    if (Test-Path -LiteralPath $verFile) {
        $v = (Get-Content -LiteralPath $verFile -Raw -Encoding UTF8).Trim()
        if ($v) { return $v }
    }
    $ini = Join-Path $Dir "application.ini"
    if (Test-Path -LiteralPath $ini) {
        foreach ($line in Get-Content -LiteralPath $ini -Encoding UTF8) {
            if ($line -match "^Version=(.+)$") {
                return $Matches[1].Trim()
            }
        }
    }
    return $Fallback
}

function New-LoomShortcut {
    param([string]$LnkPath, [string]$TargetExe, [string]$IconPath, [string]$WorkDir)
    $parent = Split-Path -Parent $LnkPath
    if (-not (Test-Path -LiteralPath $parent)) {
        New-Item -ItemType Directory -Force -Path $parent | Out-Null
    }
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut($LnkPath)
    $sc.TargetPath = $TargetExe
    $sc.WorkingDirectory = $WorkDir
    $sc.IconLocation = if ($IconPath -and (Test-Path -LiteralPath $IconPath)) { "$IconPath,0" } else { "$TargetExe,0" }
    $sc.Description = "$AppName - by $AppPublisher"
    $sc.Save()
}

function Register-LoomWindows {
    param(
        [string]$RegRoot,
        [string]$InstallDir,
        [string]$ExePath,
        [string]$IconPath,
        [string]$Version,
        [int]$SizeKB
    )
    $icoRef = if ($IconPath -and (Test-Path -LiteralPath $IconPath)) { $IconPath } else { $ExePath }
    $uninstBat = Join-Path $InstallDir "uninstall.bat"

    # 1. Add/Remove Programs
    $uninstKey = "$RegRoot\Software\Microsoft\Windows\CurrentVersion\Uninstall\LoomBrowser"
    New-Item -Path $uninstKey -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "DisplayName" -Value $AppName -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "DisplayVersion" -Value $Version -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "Publisher" -Value $AppPublisher -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "InstallLocation" -Value $InstallDir -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "DisplayIcon" -Value "$icoRef,0" -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "UninstallString" -Value "`"$uninstBat`"" -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "NoModify" -Value 1 -PropertyType DWord -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "NoRepair" -Value 1 -PropertyType DWord -Force | Out-Null
    New-ItemProperty -Path $uninstKey -Name "EstimatedSize" -Value ([Math]::Max(1, $SizeKB)) -PropertyType DWord -Force | Out-Null

    # 2. App Paths
    $appPathKey = "$RegRoot\Software\Microsoft\Windows\CurrentVersion\App Paths\loom.exe"
    New-Item -Path $appPathKey -Force | Out-Null
    Set-ItemProperty -Path $appPathKey -Name "(Default)" -Value $ExePath
    New-ItemProperty -Path $appPathKey -Name "Path" -Value $InstallDir -PropertyType String -Force | Out-Null

    # 3. Windows Default Browser Registration (StartMenuInternet + Capabilities + RegisteredApplications)
    $smiKey = "$RegRoot\Software\Clients\StartMenuInternet\LoomBrowser"
    $capSub = "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities"
    $capKey = "$RegRoot\$capSub"
    New-Item -Path "$smiKey\DefaultIcon" -Force | Out-Null
    New-Item -Path "$smiKey\shell\open\command" -Force | Out-Null
    New-Item -Path "$capKey\URLAssociations" -Force | Out-Null
    New-Item -Path "$capKey\FileAssociations" -Force | Out-Null
    Set-ItemProperty -Path $smiKey -Name "(Default)" -Value $AppName
    Set-ItemProperty -Path "$smiKey\DefaultIcon" -Name "(Default)" -Value "$icoRef,0"
    Set-ItemProperty -Path "$smiKey\shell\open\command" -Name "(Default)" -Value "`"$ExePath`""
    New-ItemProperty -Path $capKey -Name "ApplicationName" -Value $AppName -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $capKey -Name "ApplicationDescription" -Value "Minimalist, memory-conscious Gecko web browser by Edap Digital" -PropertyType String -Force | Out-Null
    New-ItemProperty -Path $capKey -Name "ApplicationIcon" -Value "$icoRef,0" -PropertyType String -Force | Out-Null
    New-ItemProperty -Path "$capKey\URLAssociations" -Name "http" -Value "LoomURL" -PropertyType String -Force | Out-Null
    New-ItemProperty -Path "$capKey\URLAssociations" -Name "https" -Value "LoomURL" -PropertyType String -Force | Out-Null
    foreach ($ext in @(".htm", ".html", ".shtml", ".xhtml", ".xht", ".pdf")) {
        New-ItemProperty -Path "$capKey\FileAssociations" -Name $ext -Value "LoomHTML" -PropertyType String -Force | Out-Null
    }
    $regAppsKey = "$RegRoot\Software\RegisteredApplications"
    New-Item -Path $regAppsKey -Force | Out-Null
    New-ItemProperty -Path $regAppsKey -Name "LoomBrowser" -Value $capSub -PropertyType String -Force | Out-Null

    foreach ($pair in @(
        @{ Id = "LoomURL";  Desc = "Loom Browser URL" },
        @{ Id = "LoomHTML"; Desc = "Loom Browser HTML Document" }
    )) {
        $clsKey = "$RegRoot\Software\Classes\$($pair.Id)"
        New-Item -Path "$clsKey\DefaultIcon" -Force | Out-Null
        New-Item -Path "$clsKey\shell\open\command" -Force | Out-Null
        Set-ItemProperty -Path $clsKey -Name "(Default)" -Value $pair.Desc
        Set-ItemProperty -Path "$clsKey\DefaultIcon" -Name "(Default)" -Value "$icoRef,0"
        Set-ItemProperty -Path "$clsKey\shell\open\command" -Name "(Default)" -Value "`"$ExePath`" -url `"%1`""
    }
}

function Unregister-LoomWindows {
    param([string]$RegRoot)
    foreach ($sub in @(
        "Software\Microsoft\Windows\CurrentVersion\Uninstall\LoomBrowser",
        "Software\Microsoft\Windows\CurrentVersion\App Paths\loom.exe",
        "Software\Clients\StartMenuInternet\LoomBrowser",
        "Software\Classes\LoomURL",
        "Software\Classes\LoomHTML"
    )) {
        $full = "$RegRoot\$sub"
        if (Test-Path -LiteralPath $full) {
            Remove-Item -LiteralPath $full -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
    $regAppsKey = "$RegRoot\Software\RegisteredApplications"
    if (Test-Path -LiteralPath $regAppsKey) {
        Remove-ItemProperty -Path $regAppsKey -Name "LoomBrowser" -ErrorAction SilentlyContinue
    }
}

Write-Host ""
Write-Host "  +-----------------------------------------------------+" -ForegroundColor DarkGray
Write-Host "  |  Loom Browser  --  $(T 'banner_sub')  |" -ForegroundColor Cyan
Write-Host "  +-----------------------------------------------------+" -ForegroundColor DarkGray
Write-Host ""

# -----------------------------------------------------------------------------
# UNINSTALL FLOW
# -----------------------------------------------------------------------------
if ($Mode -eq "uninstall") {
    # Auto-detect installed scope if not explicitly specified
    if (-not $System -and -not $User -and -not $Prefix) {
        $uPaths = Get-ScopePaths -TargetScope "user" -CustomDir ""
        $sPaths = Get-ScopePaths -TargetScope "system" -CustomDir ""
        if (-not (Test-Path -LiteralPath $uPaths.InstallDir) -and (Test-Path -LiteralPath $sPaths.InstallDir)) {
            $Scope = "system"
        }
    }
    $paths = Get-ScopePaths -TargetScope $Scope -CustomDir $Prefix

    if (-not $Yes) {
        if (-not (Read-YesNo -Prompt (T "uninst_ask") -DefaultYes $false)) {
            Write-Host (T "cancelled") -ForegroundColor Yellow
            exit 0
        }
    }

    if ($Scope -eq "system" -and -not (Test-IsAdmin)) {
        Write-Host (T "uac_wait") -ForegroundColor Yellow
        $argStr = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Uninstall -System -Yes -Lang $Lang"
        if ($Prefix) { $argStr += " -Prefix `"$Prefix`"" }
        $p = Start-Process -FilePath "powershell.exe" -ArgumentList $argStr -Verb RunAs -PassThru -Wait
        exit $p.ExitCode
    }

    $smLnk = Join-Path $paths.StartMenu "$AppName.lnk"
    if (Test-Path -LiteralPath $smLnk) { Remove-Item -LiteralPath $smLnk -Force -ErrorAction SilentlyContinue }
    $deskDir = [Environment]::GetFolderPath("Desktop")
    if ($deskDir) {
        $dLnk = Join-Path $deskDir "$AppName.lnk"
        if (Test-Path -LiteralPath $dLnk) { Remove-Item -LiteralPath $dLnk -Force -ErrorAction SilentlyContinue }
    }
    Unregister-LoomWindows -RegRoot $paths.RegRoot

    if (Test-Path -LiteralPath $paths.InstallDir) {
        # If running from inside InstallDir, schedule deferred self-delete after PowerShell exits
        $selfInside = $PSCommandPath.StartsWith($paths.InstallDir, [StringComparison]::OrdinalIgnoreCase)
        if ($selfInside) {
            Start-Process -FilePath "cmd.exe" -ArgumentList "/c ping 127.0.0.1 -n 2 >nul & rmdir /s /q `"$($paths.InstallDir)`"" -WindowStyle Hidden
        } else {
            Remove-Item -LiteralPath $paths.InstallDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    Write-Host (T "uninst_done") -ForegroundColor Green
    exit 0
}

# -----------------------------------------------------------------------------
# INSTALL FLOW - Locate Payload
# -----------------------------------------------------------------------------
$PayloadCandidates = @()
if ($Source) { $PayloadCandidates += $Source }
$PayloadCandidates += @(
    (Join-Path $ScriptDir "loom"),
    (Join-Path (Split-Path -Parent $ScriptDir) "obj-loom\dist\bin")
)

$PayloadDir = $null
foreach ($cand in $PayloadCandidates) {
    if ((Test-Path -LiteralPath $cand -PathType Container) -and (Find-BrowserExe -Dir $cand)) {
        $PayloadDir = (Resolve-Path -LiteralPath $cand).Path
        break
    }
}
if (-not $PayloadDir) {
    Write-Host (T "err_payload") -ForegroundColor Red
    exit 1
}

$AppVersion = Read-AppVersion -Dir $PayloadDir

if (-not $Yes -and -not $User -and -not $System -and -not $Prefix) {
    Write-Host (T "welcome")
    Write-Host ""
    Write-Host (T "choose_scope") -ForegroundColor Cyan
    Write-Host "  1) $(T 'scope_user')"
    Write-Host "  2) $(T 'scope_sys')"
    $choice = (Read-Host "Secim / Choice [1]").Trim()
    if ($choice -eq "2") { $Scope = "system" } else { $Scope = "user" }
}

$DoShortcut = if ($Shortcut) { $true } elseif ($NoShortcut) { $false } elseif ($Yes) { $true } else { Read-YesNo -Prompt (T "ask_shortcut") -DefaultYes $true }
$DoDefault  = if ($DefaultBrowser) { $true } elseif ($NoDefault) { $false } elseif ($Yes) { $false } else { Read-YesNo -Prompt (T "ask_default") -DefaultYes $false }

# Elevate via UAC if system-wide install without Administrator privileges
if ($Scope -eq "system" -and -not (Test-IsAdmin)) {
    Write-Host (T "uac_wait") -ForegroundColor Yellow
    $argStr = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Install -System -Source `"$PayloadDir`" -Lang $Lang -Yes -NoLaunch"
    if ($Prefix) { $argStr += " -Prefix `"$Prefix`"" }
    $argStr += if ($DoShortcut) { " -Shortcut" } else { " -NoShortcut" }
    $argStr += if ($DoDefault) { " -DefaultBrowser" } else { " -NoDefault" }
    $p = Start-Process -FilePath "powershell.exe" -ArgumentList $argStr -Verb RunAs -PassThru -Wait
    if ($p.ExitCode -ne 0) { exit $p.ExitCode }

    $paths = Get-ScopePaths -TargetScope "system" -CustomDir $Prefix
    $realExe = Find-BrowserExe -Dir $paths.InstallDir
    $DoLaunchNow = if ($Launch) { $true } elseif ($NoLaunch) { $false } elseif ($Yes) { $false } else { Read-YesNo -Prompt (T "ask_launch") -DefaultYes $true }
    if ($DoLaunchNow -and $realExe) {
        Start-Process -FilePath $realExe
    }
    exit 0
}

$paths = Get-ScopePaths -TargetScope $Scope -CustomDir $Prefix
$InstallDir = $paths.InstallDir
$IsFreshInstall = -not (Test-Path -LiteralPath $InstallDir)

Write-Host (T "step_copy") -ForegroundColor Cyan
$TmpDir = "$InstallDir.tmp.$PID"
$OldDir = "$InstallDir.old.$PID"
if (Test-Path -LiteralPath $TmpDir) { Remove-Item -LiteralPath $TmpDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $TmpDir | Out-Null

# Copy payload cleanly
$Robocopy = Get-Command robocopy.exe -ErrorAction SilentlyContinue
if ($Robocopy) {
    & robocopy.exe $PayloadDir $TmpDir /E /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "robocopy dosya kopyalama hatasi (exit code: $LASTEXITCODE)."
    }
} else {
    Copy-Item -Path (Join-Path $PayloadDir "*") -Destination $TmpDir -Recurse -Force
}

# Copy self & GUI for future uninstalls
Copy-Item -LiteralPath $PSCommandPath -Destination (Join-Path $TmpDir "install-loom-windows.ps1") -Force
$GuiSrc = Join-Path $ScriptDir "loom-installer-gui.py"
if (Test-Path -LiteralPath $GuiSrc) {
    Copy-Item -LiteralPath $GuiSrc -Destination (Join-Path $TmpDir "loom-installer-gui.py") -Force
}
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText(
    (Join-Path $TmpDir "uninstall.bat"),
    "@echo off`r`npowershell -NoProfile -ExecutionPolicy Bypass -File `"%~dp0install-loom-windows.ps1`" -Uninstall %*`r`n",
    $Utf8NoBom
)

# Refresh caches & fresh-install onboarding sentinel
$BrowserSub = Join-Path $TmpDir "browser"
if (Test-Path -LiteralPath $BrowserSub) {
    New-Item -ItemType File -Force -Path (Join-Path $BrowserSub ".purgecaches") | Out-Null
}
if ($Scope -eq "user" -and $IsFreshInstall) {
    [System.IO.File]::WriteAllText((Join-Path $TmpDir ".loom-show-onboarding"), "1`n", $Utf8NoBom)
}

# Atomic swap
$ParentDir = Split-Path -Parent $InstallDir
if (-not (Test-Path -LiteralPath $ParentDir)) {
    New-Item -ItemType Directory -Force -Path $ParentDir | Out-Null
}
if (Test-Path -LiteralPath $OldDir) { Remove-Item -LiteralPath $OldDir -Recurse -Force }
if (Test-Path -LiteralPath $InstallDir) {
    Move-Item -LiteralPath $InstallDir -Destination $OldDir -Force
}
Move-Item -LiteralPath $TmpDir -Destination $InstallDir -Force
if (Test-Path -LiteralPath $OldDir) {
    Remove-Item -LiteralPath $OldDir -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host (T "step_reg") -ForegroundColor Cyan
$RealExe = Find-BrowserExe -Dir $InstallDir
if (-not $RealExe) { throw "Kurulum dizininde loom.exe / firefox.exe bulunamadi." }

$IconDst = Join-Path $InstallDir "icons\loom.ico"
if (-not (Test-Path -LiteralPath $IconDst)) {
    foreach ($cand in @(
        (Join-Path $ScriptDir "icons"),
        (Join-Path (Split-Path -Parent $ScriptDir) "firefox\browser\branding\unofficial"),
        (Join-Path (Split-Path -Parent $ScriptDir) "overlay\browser\branding\unofficial")
    )) {
        foreach ($fn in @("loom.ico", "firefox.ico", "firefox64.ico")) {
            $srcIco = Join-Path $cand $fn
            if (Test-Path -LiteralPath $srcIco) {
                New-Item -ItemType Directory -Force -Path (Split-Path -Parent $IconDst) | Out-Null
                Copy-Item -LiteralPath $srcIco -Destination $IconDst -Force
                break
            }
        }
        if (Test-Path -LiteralPath $IconDst) { break }
    }
}

$TotalBytes = (Get-ChildItem -LiteralPath $InstallDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
$SizeKB = [int]([Math]::Max(1, [Math]::Round($TotalBytes / 1024)))
Register-LoomWindows -RegRoot $paths.RegRoot -InstallDir $InstallDir -ExePath $RealExe -IconPath $IconDst -Version $AppVersion -SizeKB $SizeKB

Write-Host (T "step_links") -ForegroundColor Cyan
New-LoomShortcut -LnkPath (Join-Path $paths.StartMenu "$AppName.lnk") -TargetExe $RealExe -IconPath $IconDst -WorkDir $InstallDir
if ($DoShortcut) {
    $DeskDir = [Environment]::GetFolderPath("Desktop")
    if ($DeskDir -and (Test-Path -LiteralPath $DeskDir)) {
        New-LoomShortcut -LnkPath (Join-Path $DeskDir "$AppName.lnk") -TargetExe $RealExe -IconPath $IconDst -WorkDir $InstallDir
    }
}

if ($DoDefault) {
    Start-Process "ms-settings:defaultapps" -ErrorAction SilentlyContinue
}

Write-Host (T "step_done") -ForegroundColor Green
Write-Host "  $(T 'done_info')" -ForegroundColor Green
Write-Host "  Konum / Location: $InstallDir"
Write-Host ""

$DoLaunchNow = if ($Launch) { $true } elseif ($NoLaunch) { $false } elseif ($Yes) { $false } else { Read-YesNo -Prompt (T "ask_launch") -DefaultYes $true }
if ($DoLaunchNow) {
    if ($IsFreshInstall) {
        $env:LOOM_SHOW_ONBOARDING = "1"
    }
    Start-Process -FilePath $RealExe
}
