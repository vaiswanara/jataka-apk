@echo off
title e-JATAKA Vedic Astrology Suite
echo ========================================================
echo         Starting e-JATAKA (Windows Offline Suite)
echo ========================================================
echo.
echo Launching local server and opening your browser...
echo.

start "" "http://localhost:8000/ejataka.html"
deno run --allow-net --allow-read jsr:@std/http/file-server -p 8000
pause
