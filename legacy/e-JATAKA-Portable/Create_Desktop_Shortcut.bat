@echo off
title Create e-JATAKA Desktop Shortcut
cd /d "%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$WshShell = New-Object -ComObject WScript.Shell;" ^
  "$desktop = [Environment]::GetFolderPath('Desktop');" ^
  "if ([string]::IsNullOrEmpty($desktop) -or -not (Test-Path $desktop)) { $desktop = \"$env:USERPROFILE\Desktop\" };" ^
  "$target = [System.IO.Path]::GetFullPath('%~dp0e-JATAKA.vbs');" ^
  "$icon = [System.IO.Path]::GetFullPath('%~dp0icon.ico');" ^
  "$dir = [System.IO.Path]::GetFullPath('%~dp0');" ^
  "$s = $WshShell.CreateShortcut(\"$desktop\e-JATAKA.lnk\");" ^
  "$s.TargetPath = 'wscript.exe';" ^
  "$s.Arguments = \"`\"$target`\"\";" ^
  "$s.WorkingDirectory = $dir;" ^
  "$s.IconLocation = \"$icon,0\";" ^
  "$s.Description = 'e-JATAKA Vedic Astrology Suite';" ^
  "$s.Save();" ^
  "Write-Host '===========================================================' -ForegroundColor Green;" ^
  "Write-Host ' SUCCESS: Desktop Shortcut created with e-JATAKA Logo!' -ForegroundColor Yellow;" ^
  "Write-Host ' Location: ' $desktop '\e-JATAKA.lnk' -ForegroundColor Cyan;" ^
  "Write-Host '===========================================================' -ForegroundColor Green;"

pause

