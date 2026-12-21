@echo off
setlocal DisableDelayedExpansion
set "PE=%~dp0..\..\client-v487-source\LibProj\PathEngine"
if defined BRIDGE_ROOT set "PE=%BRIDGE_ROOT%\client-v487-source\LibProj\PathEngine"
if not exist "%PE%\i_pathengine.h" exit /b 2
if not exist "%~1" exit /b 3
set "OUT=%~dp0..\dist\ground-%RANDOM%-%RANDOM%"
mkdir "%OUT%" || exit /b 4
copy /b "%~f1" "%OUT%\PathEngine.dll" >nul || exit /b 5
call "%ProgramFiles%\Microsoft Visual Studio\2022\Community\Common7\Tools\VsDevCmd.bat" -arch=x86 -host_arch=x64
if errorlevel 1 exit /b 6
pushd "%OUT%" || exit /b 7
cl /nologo /EHsc /O2 /I"%PE%" "%~dp0ground.cpp"
if errorlevel 1 exit /b 8
ground.exe 32000 24000 Bridge.xml Bridge.emr
if errorlevel 1 exit /b 9
ground.exe 32000 24000 Bridge.xml
if not "%ERRORLEVEL%"=="7" exit /b 10
ground.exe 401 400 Invalid.xml
if not "%ERRORLEVEL%"=="1" exit /b 11
if exist Invalid.xml exit /b 12
echo Verificado en "%OUT%"
popd
exit /b 0
