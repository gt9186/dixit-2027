@echo off
title Dixit 2027 - Living Room Party Server
cd /d "%~dp0"

echo.
echo ============================================
echo    Dixit 2027 - Living Room Party Game
echo ============================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed on this PC.
    echo Please install Node.js LTS from https://nodejs.org/ and run this file again.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo First-time setup: installing dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] npm install failed. Check internet connection and try again.
        pause
        exit /b 1
    )
)

if not exist "server\dist\index.js" (
    echo Building Dixit 2027...
    call npm run build
)

echo.
echo Starting Dixit 2027 server...
echo If Windows Firewall asks for permission, click "Allow access" on Private networks!
echo Waiting for server to boot before opening browser...
echo.

:: Wait in background until http://localhost:3001/api/info responds 200 OK, then open TV Host screen
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 30; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3001/api/info' -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:3001/host'; break } } catch { Start-Sleep -Milliseconds 500 } }"

call npm start
pause
