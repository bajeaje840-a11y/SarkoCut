; SarkoCut 6.0.0 installer — Developed by WOALID
Unicode True
!include "MUI2.nsh"
Name "SarkoCut"
OutFile "SarkoCut-Setup-6.0.0.exe"
InstallDir "$LOCALAPPDATA\Programs\SarkoCut"
InstallDirRegKey HKCU "Software\SarkoCut" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "6.0.0.0"
VIAddVersionKey "ProductName" "SarkoCut"
VIAddVersionKey "CompanyName" "WOALID"
VIAddVersionKey "FileDescription" "SarkoCut Setup"
VIAddVersionKey "FileVersion" "6.0.0"
VIAddVersionKey "LegalCopyright" "WOALID"
!define MUI_ICON "resources\icon.ico"
!define MUI_UNICON "resources\icon.ico"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\SarkoCut.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "SarkoCut" SecMain
  SetOutPath "$INSTDIR"
  File /r "dist\SarkoCut-win32-x64\*.*"
  WriteRegStr HKCU "Software\SarkoCut" "InstallDir" "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\SarkoCut.lnk" "$INSTDIR\SarkoCut.exe" "" "$INSTDIR\SarkoCut.exe" 0
  CreateDirectory "$SMPROGRAMS\SarkoCut"
  CreateShortcut "$SMPROGRAMS\SarkoCut\SarkoCut.lnk" "$INSTDIR\SarkoCut.exe" "" "$INSTDIR\SarkoCut.exe" 0
  CreateShortcut "$SMPROGRAMS\SarkoCut\Uninstall SarkoCut.lnk" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SarkoCut" "DisplayName" "SarkoCut"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SarkoCut" "DisplayVersion" "6.0.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SarkoCut" "Publisher" "WOALID"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SarkoCut" "UninstallString" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SarkoCut" "DisplayIcon" "$INSTDIR\SarkoCut.exe"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\SarkoCut.lnk"
  RMDir /r "$SMPROGRAMS\SarkoCut"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\SarkoCut"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\SarkoCut"
SectionEnd
