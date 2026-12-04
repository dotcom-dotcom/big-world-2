@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Chua tim thay Node.js. Hay cai Node.js 18 tro len tai https://nodejs.org/
  pause
  exit /b 1
)
start "" http://localhost:3000
node server.js
pause
