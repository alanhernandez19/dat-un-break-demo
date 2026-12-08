@echo off
setlocal
if exist "%USERPROFILE%\anaconda3\python.exe" (
    "%USERPROFILE%\anaconda3\python.exe" "%~dp0servidor.py"
    goto fin
)
where py.exe >nul 2>&1
if not errorlevel 1 (
    py.exe -3 "%~dp0servidor.py"
    goto fin
)
echo No se encontro Anaconda en tu carpeta de usuario ni el iniciador py.
pause
exit /b 1
:fin
if errorlevel 1 pause
