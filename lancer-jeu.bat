@echo off
setlocal
cd /d "%~dp0"

start "Serveur Kineo Games" cmd /k "python serveur-local.py 8000"
timeout /t 2 /nobreak >nul
set "KINEO_URL=http://localhost:8000/index.html"
set "KINEO_PROFILE=%LOCALAPPDATA%\Kineo Games\Navigateur"

for %%B in (
    "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
    "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
    "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
    "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
) do (
    if exist "%%~B" (
        start "" "%%~B" --user-data-dir="%KINEO_PROFILE%" --no-first-run --start-fullscreen "%KINEO_URL%"
        exit /b
    )
)

start "" "%KINEO_URL%"
