#Requires AutoHotkey v2.0
; INALLM - AntiGravity UI Bridge
; Supports both hotkey mode and command-line mode
; Command modes: --check, --open, --send <file>, --import

; ==============================================================================
; Configuration
; ==============================================================================
global AG_INPUT_X := 0
global AG_INPUT_Y := 0
global AG_OUTPUT_X := 0
global AG_OUTPUT_Y := 0
global INALLM_IMPORT_X := 0
global INALLM_IMPORT_Y := 0
global LOG_FILE := A_Temp . "\inallm_bridge.log"
global EXIT_CODE := 0

; ==============================================================================
; Logging utility
; ==============================================================================
WriteLog(msg) {
    global LOG_FILE
    timestamp := FormatTime(, "yyyy-MM-dd HH:mm:ss")
    try {
        FileAppend(timestamp . " | " . msg . "`n", LOG_FILE)
    }
}

ClearLog() {
    global LOG_FILE
    try {
        if FileExist(LOG_FILE)
            FileDelete(LOG_FILE)
    }
}

; ==============================================================================
; Command-line mode detection
; ==============================================================================
if A_Args.Length > 0 {
    ClearLog()
    WriteLog("INALLM Bridge started in command mode")
    WriteLog("Arguments: " . GetArgsString())

    cmdMode := A_Args[1]

    if cmdMode = "--check" {
        ExitApp(RunCheck())
    }
    else if cmdMode = "--open" {
        ExitApp(RunOpen())
    }
    else if cmdMode = "--send" {
        if A_Args.Length < 2 {
            WriteLog("ERROR: --send requires a file path argument")
            ExitApp(1)
        }
        ExitApp(RunSend(A_Args[2]))
    }
    else if cmdMode = "--import" {
        ExitApp(RunImport())
    }
    else {
        WriteLog("ERROR: Unknown command: " . cmdMode)
        ExitApp(1)
    }
}

GetArgsString() {
    result := ""
    for i, arg in A_Args {
        result .= (i > 1 ? " " : "") . arg
    }
    return result
}

; ==============================================================================
; --check: Verify VS Code / AntiGravity is running and accessible
; Returns: 0 = OK, 1 = Failed
; ==============================================================================
RunCheck() {
    WriteLog("Running CHECK mode...")

    if !WinExist("ahk_exe Code.exe") {
        WriteLog("CHECK FAILED: VS Code is not running")
        return 1
    }

    WriteLog("CHECK OK: VS Code is running")

    ; Check if AntiGravity panel might be visible (best effort)
    title := WinGetTitle("ahk_exe Code.exe")
    WriteLog("VS Code window title: " . title)

    WriteLog("CHECK PASSED")
    return 0
}

; ==============================================================================
; --open: Open/focus VS Code
; Returns: 0 = OK, 1 = Failed
; ==============================================================================
RunOpen() {
    WriteLog("Running OPEN mode...")

    if WinExist("ahk_exe Code.exe") {
        WriteLog("VS Code is already running, activating...")
        WinActivate("ahk_exe Code.exe")
        if WinWaitActive("ahk_exe Code.exe", , 3) {
            WriteLog("OPEN OK: VS Code activated")
            return 0
        }
        WriteLog("OPEN WARNING: Could not activate VS Code window")
        return 1
    }

    ; Try to launch VS Code
    WriteLog("VS Code not running, attempting to launch...")
    try {
        Run("code")
        Sleep(3000)
        if WinExist("ahk_exe Code.exe") {
            WinActivate("ahk_exe Code.exe")
            WinWaitActive("ahk_exe Code.exe", , 5)
            WriteLog("OPEN OK: VS Code launched and activated")
            return 0
        }
        WriteLog("OPEN FAILED: VS Code launched but window not found")
        return 1
    } catch as e {
        WriteLog("OPEN FAILED: Could not launch VS Code - " . e.Message)
        return 1
    }
}

; ==============================================================================
; --send <filepath>: Read prompt from file, paste to AntiGravity, send
; Returns: 0 = OK, 1 = Failed
; ==============================================================================
RunSend(promptFilePath) {
    WriteLog("Running SEND mode...")
    WriteLog("Prompt file: " . promptFilePath)

    ; Validate file exists
    if !FileExist(promptFilePath) {
        WriteLog("SEND FAILED: Prompt file not found: " . promptFilePath)
        return 1
    }

    ; Read prompt from file
    try {
        promptText := FileRead(promptFilePath, "UTF-8")
    } catch as e {
        WriteLog("SEND FAILED: Could not read prompt file - " . e.Message)
        return 1
    }

    if StrLen(promptText) = 0 {
        WriteLog("SEND FAILED: Prompt file is empty")
        return 1
    }
    WriteLog("Prompt loaded: " . StrLen(promptText) . " characters")

    ; Pre-check: Is VS Code running?
    if !WinExist("ahk_exe Code.exe") {
        WriteLog("VS Code not running, attempting to open...")
        openResult := RunOpen()
        if openResult != 0 {
            WriteLog("SEND FAILED: Could not open VS Code")
            return 1
        }
        Sleep(2000)
    }

    ; Activate VS Code
    WinActivate("ahk_exe Code.exe")
    if !WinWaitActive("ahk_exe Code.exe", , 5) {
        WriteLog("SEND FAILED: Could not activate VS Code")
        return 1
    }
    WriteLog("VS Code activated")
    Sleep(500)

    ; Save original clipboard
    SavedClip := ClipboardAll()

    ; Set clipboard to prompt text
    A_Clipboard := promptText
    Sleep(200)

    ; If calibrated, click the input area
    if AG_INPUT_X > 0 && AG_INPUT_Y > 0 {
        WriteLog("Using calibrated coordinates: " . AG_INPUT_X . ", " . AG_INPUT_Y)
        Click(AG_INPUT_X, AG_INPUT_Y)
        Sleep(200)
    } else {
        WriteLog("No calibrated coordinates, proceeding with paste only")
    }

    ; Paste
    WriteLog("Pasting prompt...")
    Send("^v")
    Sleep(500)

    ; Send (Enter)
    WriteLog("Sending (Enter)...")
    Send("{Enter}")
    Sleep(300)

    ; Restore clipboard
    A_Clipboard := SavedClip
    Sleep(100)

    WriteLog("SEND OK: Prompt sent successfully")
    return 0
}

; ==============================================================================
; --import: Capture AntiGravity response
; Returns: 0 = OK, 1 = Failed
; ==============================================================================
RunImport() {
    WriteLog("Running IMPORT mode...")

    if !WinExist("ahk_exe Code.exe") {
        WriteLog("IMPORT FAILED: VS Code not running")
        return 1
    }

    WinActivate("ahk_exe Code.exe")
    if !WinWaitActive("ahk_exe Code.exe", , 3) {
        WriteLog("IMPORT FAILED: Could not activate VS Code")
        return 1
    }
    Sleep(300)

    ; If calibrated, click the output area
    if AG_OUTPUT_X > 0 && AG_OUTPUT_Y > 0 {
        Click(AG_OUTPUT_X, AG_OUTPUT_Y)
        Sleep(200)
    }

    ; Save original clipboard
    SavedClip := ClipboardAll()
    A_Clipboard := ""

    ; Select and copy
    Send("^a")
    Sleep(300)
    Send("^c")

    if !ClipWait(3) {
        WriteLog("IMPORT FAILED: Could not copy response from VS Code")
        A_Clipboard := SavedClip
        return 1
    }

    responseText := A_Clipboard

    ; Write to temp file for API to read
    tempFile := A_Temp . "\inallm_bridge_response.txt"
    try {
        FileDelete(tempFile)
    }
    try {
        FileAppend(responseText, tempFile, "UTF-8")
        WriteLog("IMPORT OK: Response saved to " . tempFile . " (" . StrLen(responseText) . " chars)")
    } catch as e {
        WriteLog("IMPORT FAILED: Could not write response file - " . e.Message)
        A_Clipboard := SavedClip
        return 1
    }

    ; Try to activate browser and paste to INALLM
    if WinExist("ahk_exe chrome.exe") {
        WinActivate("ahk_exe chrome.exe")
    } else if WinExist("ahk_exe msedge.exe") {
        WinActivate("ahk_exe msedge.exe")
    } else if WinExist("ahk_exe firefox.exe") {
        WinActivate("ahk_exe firefox.exe")
    } else {
        WriteLog("IMPORT NOTE: No browser found, response saved to file only")
        A_Clipboard := SavedClip
        return 0
    }

    Sleep(500)

    ; Focus import field
    Send("^+i")
    Sleep(300)

    if INALLM_IMPORT_X > 0 && INALLM_IMPORT_Y > 0 {
        Click(INALLM_IMPORT_X, INALLM_IMPORT_Y)
        Sleep(200)
    }

    Send("^v")
    Sleep(500)

    A_Clipboard := SavedClip
    WriteLog("IMPORT OK: Response pasted to INALLM")
    return 0
}

; ==============================================================================
; HOTKEY MODE (preserved for backward compatibility)
; Only active when no command-line arguments are provided
; ==============================================================================

; F10 - Calibration Mode
F10::
{
    MouseGetPos(&xpos, &ypos)
    coords := xpos . ", " . ypos
    A_Clipboard := coords
    ToolTip("Coordinates copied: " . coords)
    SetTimer () => ToolTip(), -2000
    return
}

; F8 - Send Prompt to AntiGravity (legacy hotkey)
F8::
{
    if (AG_INPUT_X = 0 || AG_INPUT_Y = 0) {
        MsgBox("Calibration required. Use F10 to capture AG_INPUT coordinates.", "INALLM Bridge", 48)
        return
    }

    SavedClip := ClipboardAll()

    if !WinExist("ahk_exe Code.exe") {
        MsgBox("VS Code is not running. Please open VS Code.", "Error", 16)
        return
    }

    WinActivate("ahk_exe Code.exe")
    if !WinWaitActive("ahk_exe Code.exe", , 2) {
        MsgBox("Failed to activate VS Code.", "Error", 16)
        return
    }

    Sleep(200)
    Click(AG_INPUT_X, AG_INPUT_Y)
    Sleep(100)
    Send("^v")
    Sleep(100)
    Send("{Enter}")

    A_Clipboard := SavedClip
    Sleep(50)
    return
}

; F9 - Capture AntiGravity Response (legacy hotkey)
F9::
{
    if (AG_OUTPUT_X = 0 || AG_OUTPUT_Y = 0) {
        MsgBox("Calibration required. Use F10 to capture AG_OUTPUT coordinates.", "INALLM Bridge", 48)
        return
    }

    SavedClip := ClipboardAll()
    A_Clipboard := ""

    if !WinExist("ahk_exe Code.exe") {
        MsgBox("VS Code is not running.", "Error", 16)
        return
    }

    WinActivate("ahk_exe Code.exe")
    if !WinWaitActive("ahk_exe Code.exe", , 2) {
        return
    }

    Sleep(200)
    Click(AG_OUTPUT_X, AG_OUTPUT_Y)
    Sleep(100)
    Send("^a")
    Sleep(200)
    Send("^c")

    if !ClipWait(2) {
        MsgBox("Failed to copy response.", "Error", 16)
        A_Clipboard := SavedClip
        Sleep(50)
        return
    }

    if WinExist("ahk_exe chrome.exe") {
        WinActivate("ahk_exe chrome.exe")
    } else if WinExist("ahk_exe msedge.exe") {
        WinActivate("ahk_exe msedge.exe")
    } else if WinExist("ahk_exe firefox.exe") {
        WinActivate("ahk_exe firefox.exe")
    } else {
        MsgBox("Browser not found.", "Error", 16)
        A_Clipboard := SavedClip
        Sleep(50)
        return
    }

    Sleep(500)
    Send("^+i")
    Sleep(200)

    if (INALLM_IMPORT_X > 0 && INALLM_IMPORT_Y > 0) {
        Click(INALLM_IMPORT_X, INALLM_IMPORT_Y)
        Sleep(100)
    }

    Send("^v")
    Sleep(500)
    A_Clipboard := SavedClip
    Sleep(50)
    return
}
