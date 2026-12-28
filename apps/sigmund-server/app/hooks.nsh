;;; Added to the installer that Tauri makes (its installer.nsi puts each macro in its place).

; One go (owner, 28 Dec 2026: "make it an all in one installer", "with the icon"): a double-click installs him with no page to click through, closes an older
; Sigmund, puts his icon on the desktop, sets him to start with Windows and opens him. An older one is updated where he is and stays linked: the installer's
; own first choice, "uninstall before installing", would take the key with it and send a Stop. Not used by /S (quiet) and /P, which open nothing.
!macro NSIS_HOOK_PREFINISHPAGE
  Var OneGo
  !define MUI_CUSTOMFUNCTION_GUIINIT InOneGo
  Function InOneGo
    ${If} $PassiveMode <> 1
      StrCpy $OneGo 1
      StrCpy $PassiveMode 1
    ${EndIf}
    ReadRegStr $0 HKCU "${UNINSTKEY}" "UninstallString"
    ${If} $0 != ""
      StrCpy $UpdateMode 1
    ${EndIf}
  FunctionEnd
  LangString startsHimself 1033 "Sigmund is installed. He starts by himself every time you sign in to Windows."
  LangString startsHimself 1040 "Sigmund è installato. Parte da solo ogni volta che accedi a Windows."
  LangString startsHimself 1036 "Sigmund est installé. Il démarre tout seul à chaque ouverture de votre session Windows."
  LangString startsHimself 1034 "Sigmund está instalado. Se inicia solo cada vez que inicias sesión en Windows."
!macroend

; Installing him sets him to start with Windows, for this person only. The same line as start_with_windows in laptop.rs.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Sigmund Server" '"$INSTDIR\sigmund-server.exe" --with-windows'
  DetailPrint "$(startsHimself)"
  ${If} $OneGo = 1
    ${IfNot} ${FileExists} "$DESKTOP\${PRODUCTNAME}.lnk"
      CreateShortcut "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
      !insertmacro SetLnkAppUserModelId "$DESKTOP\${PRODUCTNAME}.lnk"
    ${EndIf}
    !insertmacro MUI_HEADER_TEXT "${PRODUCTNAME}" "$(startsHimself)"
    Sleep 3000
    nsis_tauri_utils::RunAsUser "$INSTDIR\${MAINBINARYNAME}.exe" ""
  ${EndIf}
!macroend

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
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "Sigmund Server"
    RMDir /r "$LOCALAPPDATA\com.danzstak.sigmund-server"
  ${EndIf}
!macroend
