@echo off
setlocal EnableExtensions
title Instalador do Inventario TecOS
echo.
echo ==============================================
echo       INSTALADOR DO INVENTARIO TecOS
echo ==============================================
echo.
echo O instalador precisa de permissao de administrador.
echo.
where powershell.exe >nul 2>&1
if errorlevel 1 (
  echo ERRO: PowerShell nao encontrado.
  pause
  exit /b 1
)
set "INSTALLER=%TEMP%\Install-TecOS-Inventory.ps1"
echo Baixando instalador oficial...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/Teccelso/tela-dos-sonhos/main/agent/windows/Install-Deskinnova-Agent.ps1' -OutFile '%INSTALLER%'; if ((Get-Item '%INSTALLER%').Length -lt 100) { throw 'Arquivo de instalacao invalido.' }"
if errorlevel 1 (
  echo.
  echo ERRO: Nao foi possivel baixar o instalador. Verifique a internet.
  pause
  exit /b 1
)
echo Solicitando permissao de administrador...
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p=Start-Process -FilePath 'powershell.exe' -Verb RunAs -Wait -PassThru -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-File','%INSTALLER%'); exit $p.ExitCode"
if errorlevel 1 (
  echo.
  echo A instalacao nao foi concluida. Confira a mensagem de erro.
  pause
  exit /b 1
)
echo.
echo Instalacao finalizada.
pause
endlocal
