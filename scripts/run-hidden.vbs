Option Explicit

Dim shell, fso, scriptDir, repoDir, userProfile, nodeExe, daemonPath

Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
repoDir = fso.GetParentFolderName(scriptDir)
daemonPath = fso.BuildPath(repoDir, "src\cdp-daemon.mjs")
userProfile = shell.ExpandEnvironmentStrings("%USERPROFILE%")

Function CheckNodeMajorHidden(exePath)
    CheckNodeMajorHidden = False
    If Len(exePath) = 0 Then Exit Function
    If Not fso.FileExists(exePath) Then Exit Function
    On Error Resume Next
    Dim tmpFile, cmd, rc, ts, txt
    tmpFile = fso.BuildPath(shell.ExpandEnvironmentStrings("%TEMP%"), "wb_cdp_node_ver_" & fso.GetTempName() & ".txt")
    cmd = "cmd.exe /d /c """"" & exePath & """ -p ""parseInt(process.versions.node,10)"" > """ & tmpFile & """ 2>nul"""
    rc = shell.Run(cmd, 0, True)
    If rc = 0 And fso.FileExists(tmpFile) Then
        Set ts = fso.OpenTextFile(tmpFile, 1)
        txt = Trim(ts.ReadAll())
        ts.Close
        If IsNumeric(txt) Then
            If CInt(txt) >= 22 Then CheckNodeMajorHidden = True
        End If
    End If
    If fso.FileExists(tmpFile) Then fso.DeleteFile tmpFile, True
    On Error GoTo 0
End Function

Function FindBundledWorkBuddyNode()
    FindBundledWorkBuddyNode = ""
    Dim versionsRoot, folder, subFolder, parts, majorStr, bestName, candidate
    versionsRoot = fso.BuildPath(userProfile, ".workbuddy\binaries\node\versions")
    If Not fso.FolderExists(versionsRoot) Then Exit Function
    Set folder = fso.GetFolder(versionsRoot)
    bestName = ""
    For Each subFolder In folder.SubFolders
        candidate = fso.BuildPath(subFolder.Path, "node.exe")
        If fso.FileExists(candidate) Then
            parts = Split(subFolder.Name, ".")
            If UBound(parts) >= 0 Then
                majorStr = parts(0)
                If IsNumeric(majorStr) And CInt(majorStr) >= 22 Then
                    If subFolder.Name > bestName Then
                        bestName = subFolder.Name
                        FindBundledWorkBuddyNode = candidate
                    End If
                End If
            End If
        End If
    Next
End Function

Function FindSystemNodeFromPath()
    FindSystemNodeFromPath = ""
    Dim pathEnv, dirs, dirItem, candidate
    pathEnv = shell.ExpandEnvironmentStrings("%PATH%")
    dirs = Split(pathEnv, ";")
    For Each dirItem In dirs
        dirItem = Trim(dirItem)
        If Len(dirItem) > 0 Then
            If Right(dirItem, 1) = "\" Then dirItem = Left(dirItem, Len(dirItem) - 1)
            candidate = fso.BuildPath(dirItem, "node.exe")
            If fso.FileExists(candidate) Then
                If CheckNodeMajorHidden(candidate) Then
                    FindSystemNodeFromPath = candidate
                    Exit Function
                End If
            End If
        End If
    Next
End Function

nodeExe = FindSystemNodeFromPath()
If Len(nodeExe) = 0 Then
    nodeExe = FindBundledWorkBuddyNode()
End If

If Len(nodeExe) = 0 Then
    WScript.Quit 1
End If

shell.Run """" & nodeExe & """ """ & daemonPath & """ --watch", 0, False
