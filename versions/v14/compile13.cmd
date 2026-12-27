@echo off
setlocal
if defined VSCMD_VER goto build
call "%ProgramFiles(x86)%\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if errorlevel 1 exit /b 1
:build
cl.exe /nologo /TC /std:c11 /O2 /fp:precise /LD /MT /Fo:tmp\contact13.obj contact13.c /link /OUT:tmp\active13.dll
