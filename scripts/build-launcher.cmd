@echo off
setlocal
pushd "%~dp0.."
set "CSC=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
 echo No se encontro el compilador de .NET Framework 4.
 exit /b 1
)
"%CSC%" /nologo /target:winexe /optimize+ /reference:System.Windows.Forms.dll /out:DMO-Bridge.exe native\Launcher.cs
exit /b %errorlevel%
