@echo off
setlocal
if defined VSCMD_VER goto build
call "%ProgramFiles(x86)%\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if errorlevel 1 exit /b 1
:build
cl.exe /nologo /TC /std:c11 /O2 /fp:precise /LD /MT /Fo:tmp\ incoming14.c /link /OUT:tmp\prep14.dll /IMPLIB:tmp\prep14.lib

