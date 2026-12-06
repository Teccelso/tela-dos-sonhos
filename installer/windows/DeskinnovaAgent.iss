#define AppName "Deskinnova Agent"
#define AppVersion "0.1.0"
#define SourceRoot "..\..\agent\windows"
[Setup]
AppId={{A1C3C15B-6E19-4C4D-9D2E-1C7F4A1D9D20}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Deskinnova
DefaultDirName={autopf}\Deskinnova\Agent
DefaultGroupName=Deskinnova Agent
OutputDir=output
OutputBaseFilename=Deskinnova-Agent-Setup-x64
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=admin
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
[Files]
Source: "{#SourceRoot}\Collect-Inventory.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SourceRoot}\Install-Agent.ps1"; DestDir: "{app}"; Flags: ignoreversion
[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\Install-Agent.ps1"""; Flags: runhidden waituntilterminated
[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\Install-Agent.ps1"" -Uninstall"; Flags: runhidden waituntilterminated
