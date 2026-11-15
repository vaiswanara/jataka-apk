' e-JATAKA Silent Desktop Launcher
' Runs local file-server in background without any black terminal window,
' and opens the application in standalone Edge App mode.

Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Get project directory
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = scriptDir

' 1. Check if server is already responding or start deno hidden
WshShell.Run "cmd /c deno run --allow-net --allow-read jsr:@std/http/file-server -p 8000", 0, False

' 2. Wait 1.2 seconds for server readiness
WScript.Sleep 1200

' 3. Find msedge.exe path
edgePath = "msedge.exe"
If fso.FileExists("C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe") Then
    edgePath = """C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"""
ElseIf fso.FileExists("C:\Program Files\Microsoft\Edge\Application\msedge.exe") Then
    edgePath = """C:\Program Files\Microsoft\Edge\Application\msedge.exe"""
End If

' 4. Launch standalone Desktop Window (no address bar, no tabs, native feel)
WshShell.Run edgePath & " --app=""http://localhost:8000/jataka.html"" --window-size=1366,850", 1, False

