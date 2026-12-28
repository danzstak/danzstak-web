;;; Added to the installer that Tauri makes (its installer.nsi puts each macro in its place).

; An older Sigmund is on the laptop: he is updated where he is and stays linked. The installer's own first choice, "uninstall before installing", would take the
; key and the Stop with it, so it isn't followed, and the other one is marked. GUI only; a quiet install never asks.
!macro NSIS_HOOK_PREFINISHPAGE
  !define MUI_CUSTOMFUNCTION_GUIINIT KeepHimLinked
  Function KeepHimLinked
    ReadRegStr $0 HKCU "${UNINSTKEY}" "DisplayVersion"
    ${If} $0 != ""
      nsis_tauri_utils::SemverCompare "${VERSION}" $0
      Pop $0
      ${If} $0 = 1
        StrCpy $UpdateMode 1
        StrCpy $ReinstallPageCheck 2
      ${EndIf}
    ${EndIf}
  FunctionEnd
  !define MUI_FINISHPAGE_TEXT "$(startsHimself)"
  LangString startsHimself 1033 "Sigmund is installed. He starts by himself every time somebody signs in to Windows on this laptop."
  LangString startsHimself 1040 "Sigmund è installato. Parte da solo ogni volta che qualcuno accede a Windows su questo portatile."
  LangString startsHimself 1036 "Sigmund est installé. Il démarre tout seul chaque fois que quelqu'un ouvre une session Windows sur cet ordinateur."
  LangString startsHimself 1034 "Sigmund está instalado. Se inicia solo cada vez que alguien inicia sesión en Windows en este portátil."
!macroend

; Installing him sets him to start with Windows, for this person only. The same line as start_with_windows in laptop.rs.
!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Sigmund Server" '"$INSTDIR\sigmund-server.exe" --with-windows'
  DetailPrint "$(startsHimself)"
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
