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
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; try { $p=Join-Path $env:TEMP 'Install-Deskinnova-Agent.ps1'; Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/Teccelso/tela-dos-sonhos/main/agent/windows/Install-Deskinnova-Agent.ps1' -OutFile $p; $a='-NoProfile -ExecutionPolicy Bypass -File '+[char]34+$p+[char]34; Start-Process -FilePath powershell.exe -Verb RunAs -ArgumentList $a } catch { Write-Error $_; exit 1 }"
if errorlevel 1 (
  echo.
  echo Nao foi possivel iniciar o instalador. Verifique sua conexao e tente novamente.
  pause
)
endlocal
