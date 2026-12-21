[CmdletBinding()]
param([switch]$Uninstall)
$ErrorActionPreference = 'Stop'
$taskName = 'TecOS Inventory Agent'
$installRoot = Join-Path $env:ProgramFiles 'TecOS\InventoryAgent'
$dataRoot = Join-Path $env:ProgramData 'TecOS\Inventory'
$collectorPath = Join-Path $installRoot 'Collect-Inventory.ps1'
$collectorUrl = 'https://raw.githubusercontent.com/Teccelso/tela-dos-sonhos/main/agent/windows/Collect-Inventory.ps1'
function Test-Administrator {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = [Security.Principal.WindowsPrincipal]::new($identity)
  return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}
if (-not (Test-Administrator)) {
  try {
    $argsList = @('-NoProfile','-ExecutionPolicy','Bypass','-File',('"{0}"' -f $PSCommandPath))
    if ($Uninstall) { $argsList += '-Uninstall' }
    $process = Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -PassThru -ArgumentList $argsList
    exit $process.ExitCode
  } catch { Write-Error 'A permissao de administrador foi cancelada ou nao pode ser solicitada.'; exit 1 }
}
if ($Uninstall) {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath $installRoot -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host "Agente removido. O inventario foi preservado em $dataRoot."
  exit 0
}
try {
  $ProgressPreference = 'SilentlyContinue'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  New-Item -ItemType Directory -Path $installRoot,$dataRoot -Force | Out-Null
  $bundledCollector = Join-Path $PSScriptRoot 'Collect-Inventory.ps1'
  if (Test-Path -LiteralPath $bundledCollector) {
    Copy-Item -LiteralPath $bundledCollector -Destination $collectorPath -Force
  } else {
    Write-Host 'Baixando o coletor oficial TecOS...'
    Invoke-WebRequest -Uri $collectorUrl -OutFile $collectorPath -UseBasicParsing
  }
  if (-not (Test-Path -LiteralPath $collectorPath) -or (Get-Item $collectorPath).Length -lt 100) { throw 'O coletor nao foi baixado corretamente.' }
  Write-Host 'Realizando a primeira coleta...'
  & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $collectorPath
  if ($LASTEXITCODE -ne 0) { throw "A primeira coleta falhou (codigo $LASTEXITCODE)." }
  $inventoryPath = Join-Path $dataRoot 'inventory.json'
  if (-not (Test-Path -LiteralPath $inventoryPath)) { throw 'O arquivo inventory.json nao foi criado.' }
  $inventory = Get-Content -LiteralPath $inventoryPath -Raw | ConvertFrom-Json
  foreach ($field in @('deviceName','platform','osVersion','manufacturer','model')) {
    if (-not ($inventory.PSObject.Properties.Name -contains $field)) { throw "Campo obrigatorio ausente no inventario: $field" }
  }
  $actionArgs = '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{0}"' -f $collectorPath
  $action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument $actionArgs
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew
  $taskPrincipal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Principal $taskPrincipal -Description 'Coleta local de inventario TecOS' -Force | Out-Null
  Write-Host ''
  Write-Host 'INSTALACAO CONCLUIDA!' -ForegroundColor Green
  Write-Host "Computador: $($inventory.deviceName)"
  Write-Host "Sistema: $($inventory.osVersion)"
  Write-Host "Fabricante/modelo: $($inventory.manufacturer) / $($inventory.model)"
  Write-Host "Arquivo: $inventoryPath"
  Write-Host 'A coleta sera repetida automaticamente ao iniciar o Windows.'
  Write-Warning 'Os dados ficam locais. A sincronizacao com o painel depende da API segura de pareamento.'
  exit 0
} catch { Write-Error ("Falha na instalacao: " + $_.Exception.Message); exit 1 }
