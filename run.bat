@echo off
title CareerOrbit AI - Job & Internship Portal
echo ====================================================================
echo    CareerOrbit AI - Career Intelligence ^& Recruitment Platform
echo ====================================================================
echo.

where npm >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js / npm is not found in your system PATH.
    echo Please install Node.js 20 LTS or newer from https://nodejs.org/
    pause
    exit /b 1
)

echo [1/3] Checking Node.js and npm versions...
node -v
npm -v
echo.

if not exist "node_modules" (
    echo [2/3] Installing dependencies with npm install...
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
) else (
    echo [2/3] Dependencies already installed.
)
echo.

if not exist ".env" (
    echo [NOTE] No .env file found. Copy .env.example to .env and set GEMINI_API_KEY for live Gemini AI features.
    echo.
)

echo [3/3] Starting CareerOrbit AI at http://localhost:3000 ...
start "" http://localhost:3000
call npm run dev
pause
