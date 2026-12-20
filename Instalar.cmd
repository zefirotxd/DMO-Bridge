@echo off
setlocal
cd /d "%~dp0"
set "NODE=node.exe"
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
"%NODE%" scripts\local.mjs install
if errorlevel 1 (
 echo No se pudo completar la operacion.
 pause
 exit /b 1
)
pause
