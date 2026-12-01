@echo off
echo ===================================================
echo Starting e-Jataka Web Application...
echo ===================================================
cd apps\web

where npm >nul 2>&1
if %ERRORLEVEL% equ 0 (
    call npm run dev
) else (
    echo npm not found in PATH, launching with Deno...
    call deno run -A npm:vite dev --host
)

pause
