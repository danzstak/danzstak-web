; Taking the app off leaves nothing behind: DanzStak hears a Stop, the key leaves Windows' credential store, and the start-up entry and the app's own
; folder go. An update runs the old uninstaller too, and keeps all of it.
!macro NSIS_HOOK_PREUNINSTALL
  ${If} $UpdateMode <> 1
    ExecWait '"$INSTDIR\sigmund-server.exe" --forget'
  ${EndIf}
!macroend
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Sigmund Server"
    RMDir /r "$LOCALAPPDATA\com.danzstak.sigmund-server"
  ${EndIf}
!macroend
