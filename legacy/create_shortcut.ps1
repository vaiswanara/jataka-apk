$WshShell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath("Desktop")
if ([string]::IsNullOrEmpty($desktop) -or -not (Test-Path $desktop)) {
    $desktop = "$env:USERPROFILE\Desktop"
}

$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\"))
$shortcutPath = Join-Path $desktop "e-JATAKA.lnk"
$targetScript = Join-Path $projectRoot "launch_ejataka_app.vbs"
$iconPath = Join-Path $projectRoot "src-tauri\icons\icon.ico"

$shortcut = $WshShell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = "wscript.exe"
$shortcut.Arguments = "`"$targetScript`""
$shortcut.WorkingDirectory = $projectRoot
$shortcut.IconLocation = "$iconPath,0"
$shortcut.Description = "e-JATAKA Vedic Astrology Suite"
$shortcut.Save()

Write-Host "==========================================================" -ForegroundColor Green
Write-Host " SUCCESS: Desktop Shortcut created successfully!" -ForegroundColor Yellow
Write-Host " Shortcut: $shortcutPath" -ForegroundColor Cyan
Write-Host " Logo Icon: $iconPath" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Green

