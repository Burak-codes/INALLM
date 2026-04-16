@echo off
setlocal enabledelayedexpansion

REM === CONFIG: set your INALLM folder path ===
set "INALLM_DIR=%~dp0"

REM Go to project folder
cd /d "%INALLM_DIR%"

REM Optional: ensure node_modules exists
if not exist "node_modules" (
  echo [INALLM] Installing dependencies...
  npm install
)

REM If you want production mode, uncomment these:
REM echo [INALLM] Building...
REM npm run build

REM Start server (dev)
echo [INALLM] Starting...
start "INALLM Server" cmd /k "npm run dev"

REM Wait a bit then open browser
timeout /t 2 /nobreak >nul
start "" "http://localhost:3000"

echo [INALLM] Opened in browser.
exit /b 0
