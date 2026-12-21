[CmdletBinding()]
param(
  [switch]$Uninstall
)

$ErrorActionPreference = "Stop"
$taskName = "Deskinnova Inventory Agent"
$installRoot = Join-Path $env:ProgramFiles "Deskinnova\Agent"
$dataRoot = Join-Path $env:ProgramData "Deskinnova"
$collectorPath = Join-Path $installRoot "Collect-Inventory.ps1"
$collectorUrl = "https://raw.githubusercontent.com/Teccelso/tela-dos-sonhos/main/agent/windows/Collect-Inventory.ps1"

if ($Uninstall) {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $installRoot -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host "Agente removido. O ultimo inventario foi preservado em $dataRoot."
  exit 0
}

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host "Solicitando permissao de administrador..."
  $arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`""
  Start-Process -FilePath "powershell.exe" -Verb RunAs -ArgumentList $arguments
  exit 0
}

try {
  New-Item -ItemType Directory -Path $installRoot, $dataRoot -Force | Out-Null
  Write-Host "Baixando coletor oficial do repositorio TecOS..."
  Invoke-WebRequest -Uri $collectorUrl -OutFile $collectorPath -UseBasicParsing

  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$collectorPath`""
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew
  $taskPrincipal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest

  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $taskPrincipal -Description "Coleta local de inventario de hardware Deskinnova" -Force | Out-Null
  Start-ScheduledTask -TaskName $taskName
  Start-Sleep -Seconds 3

  $inventoryPath = Join-Path $dataRoot "inventory.json"
  if (Test-Path -LiteralPath $inventoryPath) {
    Write-Host "Instalacao concluida. Inventario coletado em: $inventoryPath" -ForegroundColor Green
  } else {
    Write-Warning "Agente instalado. O primeiro inventario sera gerado na proxima inicializacao ou execucao da tarefa."
  }
  Write-Warning "Esta versao coleta e salva os dados localmente. A sincronizacao automatica com o painel ainda depende da API segura de pareamento."
} catch {
  Write-Error ("Falha na instalacao do agente: " + $_.Exception.Message)
  exit 1
}
