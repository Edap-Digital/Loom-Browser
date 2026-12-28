; =============================================================================
; Loom Browser — Production Windows Installer Script (Inno Setup 6)
; by Edap Digital
;
; Compiled automatically by scripts\package-windows.ps1 when ISCC.exe is found:
;   iscc /DAppVersion=1.0.0 /DStageDir=..\dist\Loom-Browser-1.0.0-win64 /DOutputDir=..\dist scripts\loom-setup.iss
; =============================================================================

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif
#ifndef StageDir
  #define StageDir "..\dist\Loom-Browser-1.0.0-win64"
#endif
#ifndef OutputDir
  #define OutputDir "..\dist"
#endif
#ifndef ExeName
  #define ExeName "loom.exe"
#endif

#define AppName "Loom Browser"
#define AppPublisher "Edap Digital"
#define AppURL "https://github.com/Edap-Digital/loom-browser"

[Setup]
AppId={{8D7A5E14-9C4B-4F3A-B2E1-6E9D3B4C1A7F}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL={#AppURL}
AppSupportURL={#AppURL}
AppUpdatesURL={#AppURL}
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
AllowNoIcons=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog commandline
OutputDir={#OutputDir}
OutputBaseFilename=Loom-Browser-{#AppVersion}-win64-setup
SetupIconFile={#StageDir}\loom\icons\loom.ico
UninstallDisplayIcon={app}\icons\loom.ico
UninstallDisplayName={#AppName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
DisableProgramGroupPage=yes
ChangesAssociations=yes
CloseApplications=yes
RestartApplications=yes

[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
turkish.DesktopIcon=Masaüstüne Loom Browser kısayolu oluştur
english.DesktopIcon=Create a Desktop shortcut for Loom Browser
turkish.LaunchAfter=Loom Browser'ı şimdi başlat
english.LaunchAfter=Launch Loom Browser now
turkish.ProfilePreserved=Not: Yer imleriniz, parolalarınız ve çalışma alanlarınız (kullanıcı profili) kaldırılmaz ve güvenle korunur.
english.ProfilePreserved=Note: Your bookmarks, passwords, and workspaces (user profile) are safely preserved.

[Tasks]
Name: "desktopicon"; Description: "{cm:DesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#StageDir}\loom\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#ExeName}"; IconFilename: "{app}\icons\loom.ico"; Comment: "Loom Browser — by Edap Digital"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#ExeName}"; IconFilename: "{app}\icons\loom.ico"; Comment: "Loom Browser — by Edap Digital"; Tasks: desktopicon

[Registry]
; App Paths
Root: HKA; Subkey: "Software\Microsoft\Windows\CurrentVersion\App Paths\{#ExeName}"; ValueType: string; ValueName: ""; ValueData: "{app}\{#ExeName}"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Microsoft\Windows\CurrentVersion\App Paths\{#ExeName}"; ValueType: string; ValueName: "Path"; ValueData: "{app}"; Flags: uninsdeletekey

; Windows Default Browser Registration (StartMenuInternet + RegisteredApplications)
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser"; ValueType: string; ValueName: ""; ValueData: "{#AppName}"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\icons\loom.ico,0"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#ExeName}"""
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "{#AppName}"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "Minimalist, memory-conscious Gecko web browser by Edap Digital"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities"; ValueType: string; ValueName: "ApplicationIcon"; ValueData: "{app}\icons\loom.ico,0"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\URLAssociations"; ValueType: string; ValueName: "http"; ValueData: "LoomURL"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\URLAssociations"; ValueType: string; ValueName: "https"; ValueData: "LoomURL"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\FileAssociations"; ValueType: string; ValueName: ".htm"; ValueData: "LoomHTML"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\FileAssociations"; ValueType: string; ValueName: ".html"; ValueData: "LoomHTML"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\FileAssociations"; ValueType: string; ValueName: ".shtml"; ValueData: "LoomHTML"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xhtml"; ValueData: "LoomHTML"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\FileAssociations"; ValueType: string; ValueName: ".xht"; ValueData: "LoomHTML"
Root: HKA; Subkey: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pdf"; ValueData: "LoomHTML"
Root: HKA; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "LoomBrowser"; ValueData: "Software\Clients\StartMenuInternet\LoomBrowser\Capabilities"; Flags: uninsdeletevalue

; URL & HTML ProgIDs
Root: HKA; Subkey: "Software\Classes\LoomURL"; ValueType: string; ValueName: ""; ValueData: "Loom Browser URL"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\LoomURL\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\icons\loom.ico,0"
Root: HKA; Subkey: "Software\Classes\LoomURL\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#ExeName}"" -url ""%1"""

Root: HKA; Subkey: "Software\Classes\LoomHTML"; ValueType: string; ValueName: ""; ValueData: "Loom Browser HTML Document"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\LoomHTML\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\icons\loom.ico,0"
Root: HKA; Subkey: "Software\Classes\LoomHTML\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#ExeName}"" -url ""%1"""

[Run]
Filename: "{app}\{#ExeName}"; Description: "{cm:LaunchAfter}"; Flags: nowait postinstall skipifsilent
