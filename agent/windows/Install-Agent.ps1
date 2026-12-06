[CmdletBinding()]
param([switch]$Uninstall)
$ErrorActionPreference='Stop'
$task='Deskinnova Inventory Agent'
$root=Join-Path $env:ProgramFiles 'Deskinnova\Agent'
$data=Join-Path $env:ProgramData 'Deskinnova'
if($Uninstall){ Unregister-ScheduledTask -TaskName $task -Confirm:$false -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue; Write-Output "Agente removido. Inventario preservado em $data."; exit 0 }
New-Item -ItemType Directory -Path $root,$data -Force | Out-Null
$collector=Join-Path $root 'Collect-Inventory.ps1'
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Collect-Inventory.ps1') -Destination $collector -Force
$action=New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$collector`""
$trigger=New-ScheduledTaskTrigger -AtStartup
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew
$principal=New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Inventario local Deskinnova' -Force | Out-Null
Start-ScheduledTask -TaskName $task
Write-Output "Agente instalado. Arquivo: $data\inventory.json"
Write-Warning 'Envio ao painel ainda depende da API segura de pareamento e inventario.'
