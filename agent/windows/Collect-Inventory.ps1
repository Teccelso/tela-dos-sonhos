[CmdletBinding()]
param([string]$OutputPath = "$env:ProgramData\Deskinnova\inventory.json")
$ErrorActionPreference = 'Stop'
$apiUrl = 'https://uwpubdzruggjwkddsdxp.supabase.co/functions/v1/tecos-device-agent'
$tokenPath = Join-Path $env:ProgramData 'Deskinnova\device-token.dpapi'
$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$computer = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1
$disks = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
  [ordered]@{ drive=$_.DeviceID; volumeName=$_.VolumeName; sizeBytes=[int64]$_.Size; freeBytes=[int64]$_.FreeSpace }
})
$data = [ordered]@{
  schemaVersion=1
  collectedAtUtc=[DateTime]::UtcNow.ToString('o')
  device=[ordered]@{ computerName=$env:COMPUTERNAME; manufacturer=$computer.Manufacturer; model=$computer.Model; biosVersion=$bios.SMBIOSBIOSVersion }
  operatingSystem=[ordered]@{ caption=$os.Caption; version=$os.Version; build=$os.BuildNumber; architecture=$os.OSArchitecture }
  hardware=[ordered]@{ processor=$cpu.Name; logicalProcessors=$cpu.NumberOfLogicalProcessors; physicalMemoryBytes=[int64]$computer.TotalPhysicalMemory; disks=$disks }
  agent=[ordered]@{ name='TecOS Inventory Agent'; version='1.0.0' }
}
$dir=Split-Path -Parent $OutputPath
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$json = $data | ConvertTo-Json -Depth 8
[IO.File]::WriteAllText($OutputPath, $json, [Text.UTF8Encoding]::new($false))
if (Test-Path -LiteralPath $tokenPath) {
  try {
    Add-Type -AssemblyName System.Security
    $protected = [IO.File]::ReadAllBytes($tokenPath)
    $plain = [Security.Cryptography.ProtectedData]::Unprotect($protected, $null, [Security.Cryptography.DataProtectionScope]::LocalMachine)
    $token = [Text.Encoding]::UTF8.GetString($plain)
    $headers = @{ Authorization = "Bearer $token"; apikey = 'sb_publishable_K6Qdj4AVOAUoZ6W5uhiweg_u9b8bNXP' }
    $payload = @{ action='inventory'; inventory=$data } | ConvertTo-Json -Depth 10 -Compress
    Invoke-RestMethod -Method Post -Uri $apiUrl -Headers $headers -ContentType 'application/json' -Body $payload -TimeoutSec 25 | Out-Null
    Write-Output "Inventário sincronizado com TecOS em $([DateTime]::Now.ToString('s'))."
  } catch {
    $log = Join-Path $dir 'agent.log'
    Add-Content -LiteralPath $log -Value "$([DateTime]::Now.ToString('s')) - Falha na sincronização: $($_.Exception.Message)"
    throw
  }
} else {
  Write-Warning 'Agente ainda não pareado. O inventário foi salvo localmente.'
}
