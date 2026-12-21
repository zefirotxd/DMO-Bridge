@echo off
setlocal DisableDelayedExpansion
set "GB=%~dp0..\..\client-v487-source\Gamebryo2.3"
if defined BRIDGE_ROOT set "GB=%BRIDGE_ROOT%\client-v487-source\Gamebryo2.3"
set "OUT=%~dp0..\dist\gizmos-%RANDOM%-%RANDOM%"
mkdir "%OUT%" || exit /b 3
call "%ProgramFiles%\Microsoft Visual Studio\2022\Community\Common7\Tools\VsDevCmd.bat" -arch=x86 -host_arch=x64
if errorlevel 1 exit /b 1
pushd "%OUT%" || exit /b 5
cl /nologo /EHsc /O2 /MD /DNIRELEASE /I"%GB%\GB_Include" "%~dp0gizmos.cpp" /link /LIBPATH:"%GB%\GB_Lib\ReleaseLib" NiCollision.lib NiParticle.lib NiAnimation.lib NiMain.lib NiSystem.lib winmm.lib user32.lib /OUT:gizmos.exe
if errorlevel 1 exit /b 6
gizmos.exe
if errorlevel 1 exit /b 7
gizmos.exe
if not "%ERRORLEVEL%"=="1" exit /b 8
echo Verificado en "%OUT%\ToolData"
popd
exit /b 0
