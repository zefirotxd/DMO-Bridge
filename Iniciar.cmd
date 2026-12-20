@echo off
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
 echo Se necesita Node.js para iniciar DMO Bridge.
 pause
 exit /b 1
)
if not exist "node_modules\three\build\three.module.js" (
 echo Faltan dependencias. Ejecuta npm ci en esta carpeta.
 pause
 exit /b 1
)
start "DMO Bridge" /min node.exe server.mjs --app
