@echo off
REM CardioSentinel Page Testing MCP - Quick Start

setlocal enabledelayedexpansion

cd /d e:\cardio-sentinel-main\mcp

echo.
echo ================================================
echo  CardioSentinel Page Testing MCP Setup
echo ================================================
echo.
echo Choose an option:
echo.
echo 1 - Start MCP Server
echo 2 - Run Tests
echo 3 - Start Both (in new windows)
echo 4 - Check Server Health
echo 0 - Exit
echo.

set /p choice="Enter your choice (0-4): "

if "%choice%"=="1" (
    echo.
    echo Starting MCP Server...
    npm start
) else if "%choice%"=="2" (
    echo.
    echo Running Tests...
    npm test
) else if "%choice%"=="3" (
    echo.
    echo Starting MCP Server in new window...
    start cmd /k "cd /d e:\cardio-sentinel-main\mcp && npm start"
    timeout /t 3
    echo.
    echo Running Tests...
    npm test
) else if "%choice%"=="4" (
    echo.
    echo Checking MCP Server Health...
    curl http://localhost:3001/health
) else if "%choice%"=="0" (
    echo Goodbye!
    exit /b 0
) else (
    echo Invalid choice
)

echo.
pause
