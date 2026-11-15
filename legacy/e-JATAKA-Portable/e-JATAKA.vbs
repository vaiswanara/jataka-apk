' e-JATAKA Silent Desktop Launcher
' Runs without any black terminal window and opens the app in standalone native Edge window.

Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = scriptDir

' Locate Microsoft Edge
edgePath = "msedge.exe"
If fso.FileExists("C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe") Then
    edgePath = """C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"""
ElseIf fso.FileExists("C:\Program Files\Microsoft\Edge\Application\msedge.exe") Then
    edgePath = """C:\Program Files\Microsoft\Edge\Application\msedge.exe"""
End If

' Check if deno is available
hasDeno = False
On Error Resume Next
denoTest = WshShell.Run("cmd /c where deno", 0, True)
If denoTest = 0 Then
    hasDeno = True
End If
On Error GoTo 0

If hasDeno Then
    ' Start local offline server hidden
    WshShell.Run "cmd /c deno run --allow-net --allow-read server.js", 0, False
    WScript.Sleep 1000
    ' Open standalone desktop window
    WshShell.Run edgePath & " --app=""http://localhost:8000/jataka.html"" --window-size=1366,850", 1, False
Else
    ' Direct launch with file access (Zero-install mode)
    WshShell.Run edgePath & " --app=""file:///" & Replace(scriptDir, "\", "/") & "/jataka.html"" --allow-file-access-from-files --user-data-dir=""" & scriptDir & "\.profile"" --window-size=1366,850", 1, False
End If

