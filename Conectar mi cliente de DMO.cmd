@echo off
cd /d "%~dp0"
if not exist "DMO-Bridge.exe" (
 echo Primero ejecuta npm run build:launcher desde el codigo fuente.
 pause
 exit /b 1
)
start "" "DMO-Bridge.exe" --configure
