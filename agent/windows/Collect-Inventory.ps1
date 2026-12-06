[CmdletBinding()]
param([string]$OutputPath = "$env:ProgramData\Deskinnova\inventory.json")
$ErrorActionPreference = 'Stop'
$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$computer = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1
$disks = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object { [ordered]@{ drive=$_.DeviceID; volumeName=$_.VolumeName; sizeBytes=[int64]$_.Size; freeBytes=[int64]$_.FreeSpace } })
$data = [ordered]@{ schemaVersion=1; collectedAtUtc=[DateTime]::UtcNow.ToString('o'); device=[ordered]@{ computerName=$env:COMPUTERNAME; manufacturer=$computer.Manufacturer; model=$computer.Model; biosVersion=$bios.SMBIOSBIOSVersion }; operatingSystem=[ordered]@{ caption=$os.Caption; version=$os.Version; build=$os.BuildNumber; architecture=$os.OSArchitecture }; hardware=[ordered]@{ processor=$cpu.Name; logicalProcessors=$cpu.NumberOfLogicalProcessors; physicalMemoryBytes=[int64]$computer.TotalPhysicalMemory; disks=$disks }; agent=[ordered]@{ name='Deskinnova Agent'; version='0.1.0' } }
$dir=Split-Path -Parent $OutputPath
New-Item -ItemType Directory -Path $dir -Force | Out-Null
[IO.File]::WriteAllText($OutputPath, ($data | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
Write-Output "Inventario local atualizado: $OutputPath"
