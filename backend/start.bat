@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1"
if errorlevel 1 (
    echo.
    echo Startup failed. Check the error message above.
    pause
    exit /b 1
)
echo.
echo Press any key to close this window (services keep running in the background).
pause >nul
