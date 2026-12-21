@echo off
setlocal
title Instalador do Agente de Inventario TecOS
echo.
echo ==============================================
echo   Agente de Inventario TecOS - Windows
echo ==============================================
echo.
echo Este instalador solicita permissao de administrador.
echo Ele coleta somente dados basicos de hardware e Windows.
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:TEMP 'Install-Deskinnova-Agent.ps1'; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/Teccelso/tela-dos-sonhos/main/agent/windows/Install-Deskinnova-Agent.ps1' -OutFile $p; if ($?) { $scriptText="& { & '" + $p.Replace("'", "''") + "' }"; $encoded=[Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($scriptText)); Start-Process -FilePath powershell.exe -Verb RunAs -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -EncodedCommand '+$encoded) }"
if errorlevel 1 (
  echo.
  echo Nao foi possivel iniciar o instalador. Verifique sua conexao e tente novamente.
  pause
)
endlocal
