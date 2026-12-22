@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0"
call "%ProgramFiles%\Microsoft Visual Studio\2022\Community\Common7\Tools\VsDevCmd.bat" -arch=x86 -host_arch=x64
if errorlevel 1 exit /b 1
set "GB=%~dp0..\..\client-v487-source\Gamebryo2.3"
if defined BRIDGE_ROOT set "GB=%BRIDGE_ROOT%\client-v487-source\Gamebryo2.3"
cl /nologo /EHsc /O2 /MD /DNIRELEASE /I"%GB%\GB_Include" reader.cpp /link /LIBPATH:"%GB%\GB_Lib\ReleaseLib" NiCollision.lib NiParticle.lib NiAnimation.lib NiMain.lib NiSystem.lib winmm.lib user32.lib /OUT:reader.exe
if errorlevel 1 exit /b 1
cl /nologo /EHsc /O2 /MD /DNIRELEASE /I"%GB%\GB_Include" truck.cpp /link /LIBPATH:"%GB%\GB_Lib\ReleaseLib" NiCollision.lib NiParticle.lib NiAnimation.lib NiMain.lib NiSystem.lib winmm.lib user32.lib /OUT:truck.exe
if errorlevel 1 exit /b 1
cl /nologo /EHsc /O2 /MD /DNIRELEASE /I"%GB%\GB_Include" kf.cpp /link /LIBPATH:"%GB%\GB_Lib\ReleaseLib" NiCollision.lib NiParticle.lib NiAnimation.lib NiMain.lib NiSystem.lib winmm.lib user32.lib /OUT:kf.exe
if errorlevel 1 exit /b 1
cl /nologo /EHsc /O2 /MD /DNIRELEASE /I"%GB%\GB_Include" kfm.cpp /link /LIBPATH:"%GB%\GB_Lib\ReleaseLib" NiCollision.lib NiParticle.lib NiAnimation.lib NiMain.lib NiSystem.lib winmm.lib user32.lib /OUT:kfm.exe
if errorlevel 1 exit /b 1
cl /nologo /EHsc /O2 /MD /DNIRELEASE /I"%GB%\GB_Include" terrain-stream.cpp /link /LIBPATH:"%GB%\GB_Lib\ReleaseLib" NiCollision.lib NiParticle.lib NiAnimation.lib NiMain.lib NiSystem.lib winmm.lib user32.lib /OUT:terrain-stream.exe
exit /b %errorlevel%
