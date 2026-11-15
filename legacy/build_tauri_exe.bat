@echo off
title Build e-JATAKA Standalone EXE (Tauri)
cd /d "%~dp0"
echo ==========================================================
echo        Building e-JATAKA Standalone Windows .EXE
echo ==========================================================
echo.
echo Syncing latest frontend files to dist/...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Copy-Item 'jataka.html', 'panchanga.html', 'muhurtha.html', 'match.html', 'match_bulk.html', 'ejataka.css', 'logo.png', 'favicon.png' -Destination 'dist' -Force; Copy-Item 'js' -Destination 'dist' -Recurse -Force; Copy-Item 'lib' -Destination 'dist' -Recurse -Force"

echo.
echo Compiling Tauri Desktop Application (Release)...
cargo build --release -p ejataka-app

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ==========================================================
    echo SUCCESS: Standalone EXE built successfully!
    echo Location: %~dp0target\release\ejataka-app.exe
    echo ==========================================================
) else (
    echo.
    echo ==========================================================
    echo NOTE ON WINDOWS 11 SMART APP CONTROL (SAC):
    echo If you see 'An Application Control policy has blocked this file',
    echo Windows 11 Smart App Control is blocking newly compiled code.
    echo To allow compiling:
    echo 1. Open Windows Settings
    echo 2. Privacy & Security -> Windows Security -> App & browser control
    echo 3. Click 'Smart App Control settings' -> Turn to 'Off'
    echo ==========================================================
)
pause

