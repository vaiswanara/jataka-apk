@echo off
title Install e-JATAKA Trusted Certificate
cd /d "%~dp0"
echo ========================================================
echo       e-JATAKA Code Signing Certificate Installer
echo ========================================================
echo.
echo 1. Adding to Trusted Publishers...
certutil -user -addstore TrustedPublisher "%~dp0e-JATAKA-Certificate.cer"

echo.
echo 2. Adding to Trusted Root Certification Authorities...
echo [NOTE] Windows will show a Security Warning popup asking:
echo        "Do you want to install this certificate?"
echo        Please click "YES" to confirm.
echo.
certutil -user -addstore Root "%~dp0e-JATAKA-Certificate.cer"

echo.
echo ========================================================
echo SUCCESS: Certificate installation complete!
echo e-JATAKA.exe is now trusted by Windows on this PC.
echo ========================================================
pause

