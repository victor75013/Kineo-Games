@echo off
cd /d "%~dp0"

start "Serveur Endless Runner" cmd /k "python -m http.server 8000"
timeout /t 2 /nobreak >nul
start "" "http://localhost:8000/index.html"
