#define AppName "TecOS Inventory Agent"
#define AppVersion "0.2.0"
#define SourceRoot "..\\..\\agent\\windows"
[Setup]
AppId={{A1C3C15B-6E19-4C4D-9D2E-1C7F4A1D9D20}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=TecOS
DefaultDirName={autopf}\\TecOS\\InventoryAgent
DefaultGroupName=TecOS Inventory Agent
OutputDir=output
OutputBaseFilename=TecOS-Inventario-Windows-x64
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=admin
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
UninstallDisplayName=Agente de Inventario TecOS
[Files]
Source: "{#SourceRoot}\\Collect-Inventory.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SourceRoot}\\Install-Deskinnova-Agent.ps1"; DestDir: "{app}"; Flags: ignoreversion
[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\\Install-Deskinnova-Agent.ps1"""; Flags: runhidden waituntilterminated
[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\\Install-Deskinnova-Agent.ps1"" -Uninstall"; Flags: runhidden waituntilterminated
