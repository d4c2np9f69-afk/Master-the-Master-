<#
  Studio-Obs.ps1  --  the lab's OBS control channel (#300 step 4)

  SCOPE, STATED FIRST: the only devices named here are the two USB webcams physically
  plugged into the Acer at the garage bench (Razer Kiyo Pro, the Acer lid cam) and the
  USB microscope arriving the week of 11-16. Nothing in the frozen house security stack
  is read or written - different machine, different protocol, separate namespace.

  Searched before writing (Search-HCC.ps1 "obs-websocket|obswebsocket|Studio-Obs|
  SetCurrentProgramScene", 2026-11-14 13:0x): NOTHING in the record, the archive or the
  repo does OBS control. The only hits are the plan doc, row #300 saying it is owed, and
  Enable-ObsWebsocket.ps1 written minutes earlier. Studio-Finish.ps1 mentions OBS zero
  times; Test-StudioAcer / Test-Microscope only mention the device-name collision.

  WHAT THIS IS
  ------------
  An obs-websocket v5 client in plain PowerShell - no modules to install, nothing to
  pip, works on the Acer's stock PS 5.1. It is the hand the studio driver uses to
  drive OBS: switch scene, start/stop recording, throw the microscope onto the Dell,
  and grab a still.

  WHY THE SCENES ARE BUILT THROUGH THE API AND NOT BY WRITING OBS JSON
  --------------------------------------------------------------------
  A hand-authored scene-collection file is a silent-failure machine: OBS answers a
  malformed collection by loading an empty one, and it REWRITES that file from memory
  when it exits, so the next shutdown erases the edit. Built through the websocket,
  OBS validates every object itself and persists it the normal way.

  TWO DESIGN DECISIONS THAT ARE LOAD-BEARING
  ------------------------------------------
  1. DEVICES ARE BOUND BY PnP PATH, NEVER BY FRIENDLY NAME. Measured on the Acer
     2026-11-14: the Kiyo enumerates as the generic DirectShow name "USB Video Device",
     and a no-name UVC microscope will very likely claim the SAME name - OBS would then
     bind whichever it found first, silently. The vendor id in the device path is
     permanent; the friendly name is not.
  2. THE DEFAULT SCENE HOLDS NO VIDEO DEVICE, and every one is created with
     deactivate_when_not_showing = true. That is what lets OBS sit running all day
     without holding the Kiyo - and the Kiyo IS the bench light meter (#300). An OBS
     that grabs it blinds the meter, which the driver then reports as "no reading".

  COMMANDS
    status                       version, collection, current scene, record state, scenes
    build                        create/repair the HCC Lab collection (idempotent)
    devices                      list the video devices OBS can see, with device paths
    scene   <name>               switch program scene
    record  start|stop|status
    projector <sourceName> [-Monitor n]   fullscreen SOURCE projector (not Preview -
                                          Preview follows scene switches; the Dell is
                                          microscope-only, per Jeff 11-14)
    shot    <sourceName> <path>  save a PNG of one source (how Claude gets to SEE the board)

  Run:  powershell -NoProfile -ExecutionPolicy Bypass -File Studio-Obs.ps1 status
#>
[CmdletBinding()]
param(
    [Parameter(Position = 0)][string] $Command = 'status',
    [Parameter(Position = 1)][string] $Arg1,
    [Parameter(Position = 2)][string] $Arg2,
    [int]    $Port       = 4455,
    [int]    $Monitor    = -1,
    [string] $SecretPath = (Join-Path $env:USERPROFILE 'HCC-secrets\obs_ws_password.txt')
)

$ErrorActionPreference = 'Stop'
# Say writes straight to the console, NOT to the pipeline. Measured 2026-11-14: with
# Write-Output here, every Say inside a function was captured by the caller's assignment
# ($okKiyo = Ensure-Cam ...) instead of printed - the build log silently lost the lines
# that prove the cameras got bound, and printed System.Object[] for the result.
#   NOTE THE DOUBLE PARENS. PowerShell splits a .NET method's arguments on the comma
#   BEFORE -f runs, so WriteLine("[{0}] {1}" -f $k, $m) is parsed as two arguments -
#   ("[{0}] {1}" -f $k) and $m - and dies with "Index (zero based) must be ... less than
#   the size of the argument list". Measured here 2026-11-14. The outer parens fix it.
function Say($m, $k = 'INFO') { [Console]::Out.WriteLine(("[{0}] {1}" -f $k, $m)) }

# ======================================================================================
#  the websocket plumbing
# ======================================================================================
$script:WS  = $null
$script:CTS = $null
$script:RID = 0

function Send-Raw([string] $json) {
    $b   = [Text.Encoding]::UTF8.GetBytes($json)
    $seg = New-Object 'System.ArraySegment[byte]' -ArgumentList @($b, 0, $b.Length)
    $script:WS.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, $script:CTS.Token).Wait(10000) | Out-Null
}

function Receive-Raw {
    $buf  = New-Object 'byte[]' 131072
    $text = ''
    do {
        $seg = New-Object 'System.ArraySegment[byte]' -ArgumentList @($buf, 0, $buf.Length)
        $t   = $script:WS.ReceiveAsync($seg, $script:CTS.Token)
        if (-not $t.Wait(15000)) { throw 'obs-websocket read timed out after 15 s' }
        $r     = $t.Result
        $text += [Text.Encoding]::UTF8.GetString($buf, 0, $r.Count)
    } while (-not $r.EndOfMessage)
    $text | ConvertFrom-Json
}

function Connect-Obs {
    if (-not (Get-Process obs64 -ErrorAction SilentlyContinue)) {
        throw 'OBS (obs64) is not running - the control channel only exists while OBS is up.'
    }
    if (-not (Test-Path $SecretPath)) {
        throw "no obs-websocket password at $SecretPath - run Enable-ObsWebsocket.ps1 first."
    }
    $pw = [System.IO.File]::ReadAllText($SecretPath).Trim()

    $script:CTS = New-Object System.Threading.CancellationTokenSource
    $script:WS  = New-Object System.Net.WebSockets.ClientWebSocket
    if (-not $script:WS.ConnectAsync([Uri]"ws://127.0.0.1:$Port", $script:CTS.Token).Wait(8000)) {
        throw "could not connect to ws://127.0.0.1:$Port"
    }

    $hello = Receive-Raw                               # op 0 Hello
    if ($hello.op -ne 0) { throw "expected Hello (op 0), got op $($hello.op)" }
    $rpc = $hello.d.rpcVersion

    $ident = @{ rpcVersion = $rpc; eventSubscriptions = 0 }
    if ($hello.d.authentication) {
        $sha   = [System.Security.Cryptography.SHA256]::Create()
        $salt  = $hello.d.authentication.salt
        $chal  = $hello.d.authentication.challenge
        $step1 = [Convert]::ToBase64String($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($pw + $salt)))
        $ident.authentication = [Convert]::ToBase64String($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($step1 + $chal)))
    }
    Send-Raw (@{ op = 1; d = $ident } | ConvertTo-Json -Depth 6 -Compress)

    $id = Receive-Raw                                  # op 2 Identified
    if ($id.op -ne 2) { throw "obs-websocket refused Identify (op $($id.op)) - wrong password?" }
    return $rpc
}

function Invoke-Obs([string] $Type, $Data = $null) {
    $script:RID++
    $d = @{ requestType = $Type; requestId = "hcc-$script:RID" }
    if ($Data) { $d.requestData = $Data }
    Send-Raw (@{ op = 6; d = $d } | ConvertTo-Json -Depth 12 -Compress)
    while ($true) {
        $m = Receive-Raw
        if ($m.op -eq 7 -and $m.d.requestId -eq "hcc-$script:RID") {
            if (-not $m.d.requestStatus.result) {
                throw ("{0} failed: code {1} {2}" -f $Type, $m.d.requestStatus.code, $m.d.requestStatus.comment)
            }
            return $m.d.responseData
        }
        # anything else (an event) is ignored
    }
}

function Try-Obs([string] $Type, $Data = $null) {
    try { return @{ ok = $true; data = (Invoke-Obs $Type $Data) } }
    catch { return @{ ok = $false; err = "$_" } }
}

function Close-Obs {
    if ($script:WS -and $script:WS.State -eq 'Open') {
        $script:WS.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, 'bye', $script:CTS.Token).Wait(3000) | Out-Null
    }
}

# ======================================================================================
#  device identity - by PnP path, never by friendly name
# ======================================================================================
function Get-VideoDevices {
    # OBS's own enumeration is authoritative for what OBS will accept as video_device_id
    $r = Invoke-Obs 'GetInputPropertiesListPropertyItems' @{ inputName = $script:ProbeInput; propertyName = 'video_device_id' }
    return $r.propertyItems
}

$script:CAMS = @{
    # role      = regex matching the PERMANENT part of the device path
    kiyo    = 'vid_1532'          # Razer Kiyo Pro - overhead bench view (the 11-14 poster)
    builtin = 'vid_04f2'          # the Acer lid cam - talking head
}

function Resolve-Cam([object[]] $items, [string] $pattern, [string[]] $exclude = @()) {
    foreach ($i in $items) {
        $v = "$($i.itemValue)"
        if ($v -match $pattern) {
            $skip = $false
            foreach ($e in $exclude) { if ($v -match $e) { $skip = $true } }
            if (-not $skip) { return $i }
        }
    }
    return $null
}

function Ensure-Cam([string] $name, [string] $scene, $dev) {
    if (-not $dev) { Say "skipped (no device present): $name" 'NOTE'; return $false }
    $ins = (Invoke-Obs 'GetInputList').inputs | ForEach-Object { $_.inputName }
    $settings = @{ video_device_id             = $dev.itemValue
                   active                      = $true
                   deactivate_when_not_showing = $true }   # frees the Kiyo for the light meter
    if ($ins -contains $name) {
        Invoke-Obs 'SetInputSettings' @{ inputName = $name; inputSettings = $settings; overlay = $true } | Out-Null
        Say "input repaired (device path re-asserted): $name"
    } else {
        Invoke-Obs 'CreateInput' @{ sceneName = $scene; inputName = $name
                                    inputKind = 'dshow_input'; inputSettings = $settings } | Out-Null
        Say "input created: $name -> $scene"
    }
    return $true
}

# ======================================================================================
#  commands
# ======================================================================================
switch ($Command.ToLower()) {

'windowcap' {
    # Capture an already-open window (e.g. the vendor's V-SCOPE viewer) into scene '20 MICROSCOPE'.
    # Arg1 = text to match in the window list (default 'V-SCOPE'). Added 2026-11-19: the microscope
    # will not stream through OBS's own camera source, but the vendor viewer shows it fine.
    $match = if ($Arg1) { $Arg1 } else { 'V-SCOPE' }
    $name  = 'WIN Microscope (viewer)'
    Connect-Obs | Out-Null
    $ins = (Invoke-Obs 'GetInputList').inputs | ForEach-Object { $_.inputName }
    if ($ins -notcontains $name) {
        Invoke-Obs 'CreateInput' @{ sceneName = '20 MICROSCOPE'; inputName = $name; inputKind = 'window_capture' } | Out-Null
        Say "input created: $name -> 20 MICROSCOPE"
    } else { Say "input present: $name" }
    $opts = (Invoke-Obs 'GetInputPropertiesListPropertyItems' @{ inputName = $name; propertyName = 'window' }).propertyItems
    $hit  = $opts | Where-Object { "$($_.itemName)$($_.itemValue)" -match [regex]::Escape($match) } | Select-Object -First 1
    if (-not $hit) { Say ("no open window matches '{0}'. Windows OBS can see: {1}" -f $match, (($opts | ForEach-Object { $_.itemName }) -join ' | ')) 'FAIL'; Close-Obs; break }
    Invoke-Obs 'SetInputSettings' @{ inputName = $name; inputSettings = @{ window = $hit.itemValue; method = 2; cursor = $false }; overlay = $true } | Out-Null
    Say ("bound to window: {0}" -f $hit.itemName) 'PASS'
    Close-Obs
}

'devices' {
    Connect-Obs | Out-Null
    $script:ProbeInput = 'hcc-probe-' + (Get-Random)
    $scene = (Invoke-Obs 'GetCurrentProgramScene').currentProgramSceneName
    Invoke-Obs 'CreateInput' @{ sceneName = $scene; inputName = $script:ProbeInput
                                inputKind = 'dshow_input'
                                inputSettings    = @{ active = $false; deactivate_when_not_showing = $true }
                                sceneItemEnabled = $false } | Out-Null
    try {
        foreach ($i in (Get-VideoDevices)) { Write-Output ("  {0}`n      {1}" -f $i.itemName, $i.itemValue) }
    } finally {
        Invoke-Obs 'RemoveInput' @{ inputName = $script:ProbeInput } | Out-Null
    }
    Close-Obs
}

'status' {
    $rpc = Connect-Obs
    $v   = Invoke-Obs 'GetVersion'
    $sc  = Invoke-Obs 'GetSceneList'
    $rec = Invoke-Obs 'GetRecordStatus'
    $col = Invoke-Obs 'GetSceneCollectionList'
    Say ("OBS {0} / obs-websocket {1} / rpc {2}" -f $v.obsVersion, $v.obsWebSocketVersion, $rpc) 'PASS'
    Say ("collection : {0}   (all: {1})" -f $col.currentSceneCollectionName, ($col.sceneCollections -join ', '))
    Say ("program    : {0}" -f $sc.currentProgramSceneName)
    Say ("recording  : {0}" -f $rec.outputActive)
    # scenes AND their contents: a scene list alone proves nothing about whether a camera
    # is actually bound, and for a dshow source the device path is the only thing that
    # distinguishes the Kiyo from any other "USB Video Device". So print it.
    Say  'scenes     :'
    foreach ($s in ($sc.scenes | Sort-Object sceneIndex)) {
        Write-Output ("    [{0}] {1}" -f $s.sceneIndex, $s.sceneName)
        foreach ($it in (Invoke-Obs 'GetSceneItemList' @{ sceneName = $s.sceneName }).sceneItems) {
            $extra = ''
            if ($it.inputKind -eq 'dshow_input') {
                $st    = (Invoke-Obs 'GetInputSettings' @{ inputName = $it.sourceName }).inputSettings
                $extra = "`n             device: {0}`n             deactivate_when_not_showing: {1}" -f $st.video_device_id, $st.deactivate_when_not_showing
            }
            Write-Output ("          - {0}  [{1}]{2}" -f $it.sourceName, $it.inputKind, $extra)
        }
    }
    Close-Obs
}

'build' {
    Connect-Obs | Out-Null
    $COLLECTION = 'HCC Lab'

    $cols = Invoke-Obs 'GetSceneCollectionList'
    if ($cols.sceneCollections -notcontains $COLLECTION) {
        Say "creating scene collection '$COLLECTION' (the existing Untitled collection is left untouched)"
        Invoke-Obs 'CreateSceneCollection' @{ sceneCollectionName = $COLLECTION } | Out-Null
        Start-Sleep -Seconds 4                     # OBS reloads its frontend on a collection switch
    } elseif ($cols.currentSceneCollectionName -ne $COLLECTION) {
        Say "switching to '$COLLECTION'"
        Invoke-Obs 'SetCurrentSceneCollection' @{ sceneCollectionName = $COLLECTION } | Out-Null
        Start-Sleep -Seconds 4
    } else { Say "'$COLLECTION' is already current" }

    # a collection switch can tear the socket down - reconnect rather than assume
    try { Invoke-Obs 'GetVersion' | Out-Null }
    catch { Close-Obs; Connect-Obs | Out-Null; Say 'reconnected after the collection switch' }

    # --- the scenes --------------------------------------------------------------------
    $SCENES = @('00 IDLE', '10 BENCH', '20 MICROSCOPE', '30 TALKING HEAD', '40 MICRO + FACE')
    $have   = (Invoke-Obs 'GetSceneList').scenes | ForEach-Object { $_.sceneName }
    foreach ($s in $SCENES) {
        if ($have -notcontains $s) { Invoke-Obs 'CreateScene' @{ sceneName = $s } | Out-Null; Say "scene created: $s" }
        else { Say "scene present: $s" }
    }

    # CreateSceneCollection hands back a collection that ALREADY contains one default
    # scene called "Scene" (measured 2026-11-14 - the first build reported 6 scenes, not
    # 5). Remove it only now that ours exist, so OBS is never momentarily left with zero
    # scenes, and ONLY if it is literally named "Scene" - anything else in here is Jeff's.
    foreach ($junk in ((Invoke-Obs 'GetSceneList').scenes | ForEach-Object { $_.sceneName } | Where-Object { $_ -eq 'Scene' })) {
        $r = Try-Obs 'RemoveScene' @{ sceneName = $junk }
        if ($r.ok) { Say "removed OBS's default empty scene: $junk" } else { Say "could not remove '$junk' - $($r.err)" 'WARN' }
    }

    # --- ask OBS what devices exist, by PnP path --------------------------------------
    $script:ProbeInput = 'hcc-probe'
    $inputs = (Invoke-Obs 'GetInputList').inputs | ForEach-Object { $_.inputName }
    if ($inputs -notcontains $script:ProbeInput) {
        Invoke-Obs 'CreateInput' @{ sceneName = '00 IDLE'; inputName = $script:ProbeInput
                                    inputKind = 'dshow_input'
                                    inputSettings    = @{ active = $false; deactivate_when_not_showing = $true }
                                    sceneItemEnabled = $false } | Out-Null
    }
    $devs = Get-VideoDevices
    Say ("OBS sees {0} video device entries" -f $devs.Count)

    $kiyo  = Resolve-Cam $devs $script:CAMS.kiyo
    $lid   = Resolve-Cam $devs $script:CAMS.builtin
    # the microscope: any USB video device that is NOT the Kiyo, NOT the lid cam, NOT a virtual one
    $scope = Resolve-Cam $devs 'usb#(22)?vid_' @($script:CAMS.kiyo, $script:CAMS.builtin, 'device_sw_')

    Say ("kiyo       : {0}" -f $(if ($kiyo)  { $kiyo.itemName }  else { 'NOT FOUND' }))
    Say ("lid cam    : {0}" -f $(if ($lid)   { $lid.itemName }   else { 'NOT FOUND' }))
    Say ("microscope : {0}" -f $(if ($scope) { $scope.itemName } else { 'not connected yet (lands week of 2026-11-16)' }))

    Invoke-Obs 'RemoveInput' @{ inputName = $script:ProbeInput } | Out-Null

    $okKiyo  = Ensure-Cam 'CAM Bench (Kiyo)'   '10 BENCH'        $kiyo
    $okLid   = Ensure-Cam 'CAM Face (lid)'     '30 TALKING HEAD' $lid
    $okScope = Ensure-Cam 'CAM Microscope'     '20 MICROSCOPE'   $scope

    # --- 00 IDLE gets a plain colour source: no device, nothing held ------------------
    $ins = (Invoke-Obs 'GetInputList').inputs | ForEach-Object { $_.inputName }
    if ($ins -notcontains 'IDLE (no video device)') {
        Invoke-Obs 'CreateInput' @{ sceneName = '00 IDLE'; inputName = 'IDLE (no video device)'
                                    inputKind = 'color_source_v3'
                                    inputSettings = @{ color = 4278190080; width = 1920; height = 1080 } } | Out-Null
        Say 'input created: IDLE (no video device) -> 00 IDLE'
    }

    # --- the 40 scene layers the other two scenes, so it needs no new devices ---------
    $items40 = (Invoke-Obs 'GetSceneItemList' @{ sceneName = '40 MICRO + FACE' }).sceneItems | ForEach-Object { $_.sourceName }
    foreach ($src in @('20 MICROSCOPE', '30 TALKING HEAD')) {
        if ($items40 -notcontains $src) {
            $r = Try-Obs 'CreateSceneItem' @{ sceneName = '40 MICRO + FACE'; sourceName = $src; sceneItemEnabled = $true }
            if ($r.ok) { Say "40 MICRO + FACE now layers: $src" } else { Say "could not layer $src - $($r.err)" 'WARN' }
        }
    }

    # --- park on IDLE so nothing holds the Kiyo ----------------------------------------
    Invoke-Obs 'SetCurrentProgramScene' @{ sceneName = '00 IDLE' } | Out-Null
    Say 'parked on 00 IDLE - the Kiyo is free, so the bench light meter keeps reading.' 'PASS'

    $sc = Invoke-Obs 'GetSceneList'
    Say ("built: {0} scenes, devices bound kiyo={1} lid={2} scope={3}" -f $sc.scenes.Count, $okKiyo, $okLid, $okScope) 'PASS'
    Close-Obs
}

'scene' {
    if (-not $Arg1) { throw 'usage: Studio-Obs.ps1 scene "<scene name>"' }
    Connect-Obs | Out-Null
    Invoke-Obs 'SetCurrentProgramScene' @{ sceneName = $Arg1 } | Out-Null
    $now = (Invoke-Obs 'GetCurrentProgramScene').currentProgramSceneName
    if ($now -eq $Arg1) { Say "program scene is now '$now'" 'PASS' } else { Say "asked for '$Arg1', OBS reports '$now'" 'FAIL' }
    Close-Obs
}

'record' {
    Connect-Obs | Out-Null
    $before = (Invoke-Obs 'GetRecordStatus').outputActive
    switch ("$Arg1".ToLower()) {
        'start'  { if ($before) { Say 'already recording' } else { Invoke-Obs 'StartRecord' | Out-Null; Start-Sleep 2 } }
        'stop'   {
            if (-not $before) { Say 'not recording' }
            else {
                $f = Invoke-Obs 'StopRecord'
                Say ("file: {0}" -f $f.outputPath)
                # StopRecord RETURNS BEFORE THE OUTPUT IS DOWN. Measured 2026-11-14: reading
                # GetRecordStatus straight after a successful stop still reported
                # recording=True, because OBS is still finalising the container. Poll, or the
                # script reports the opposite of what happened.
                $waited = 0
                while ((Invoke-Obs 'GetRecordStatus').outputActive -and $waited -lt 15) {
                    Start-Sleep -Milliseconds 500; $waited++
                }
                if ($waited -ge 15) { Say 'OBS still reports the recording output active after 7.5 s' 'WARN' }
                if (Test-Path $f.outputPath) { Say ("on disk: {0} B" -f (Get-Item $f.outputPath).Length) 'PASS' }
                else { Say ("OBS named {0} but it is not on disk" -f $f.outputPath) 'WARN' }
            }
        }
        default  { }
    }
    $r = Invoke-Obs 'GetRecordStatus'
    Say ("recording={0} timecode={1} bytes={2}" -f $r.outputActive, $r.outputTimecode, $r.outputBytes) 'PASS'
    Close-Obs
}

'projector' {
    if (-not $Arg1) { throw 'usage: Studio-Obs.ps1 projector "<source or scene name>" -Monitor <n>' }
    Connect-Obs | Out-Null
    # SOURCE projector, deliberately: a Preview projector follows every scene switch, and the
    # Dell is microscope-only (Jeff 11-14). Monitor -1 = windowed, 0.. = that physical monitor.
    Invoke-Obs 'OpenSourceProjector' @{ sourceName = $Arg1; monitorIndex = $Monitor } | Out-Null
    Say ("source projector opened for '{0}' on monitorIndex {1}" -f $Arg1, $Monitor) 'PASS'
    Say 'OBS exposes no way to read projectors back - this is OBSERVED on the screen, not proven here.' 'NOTE'
    Close-Obs
}

'shot' {
    if (-not $Arg1 -or -not $Arg2) { throw 'usage: Studio-Obs.ps1 shot "<source>" "<C:\path\out.png>"' }
    Connect-Obs | Out-Null
    Invoke-Obs 'SaveSourceScreenshot' @{ sourceName = $Arg1; imageFormat = 'png'; imageFilePath = $Arg2 } | Out-Null
    if (Test-Path $Arg2) { Say ("still saved: {0} ({1} B)" -f $Arg2, (Get-Item $Arg2).Length) 'PASS' }
    else { Say "OBS reported success but $Arg2 does not exist" 'FAIL' }
    Close-Obs
}

'json' {
    # ==================================================================================
    #  MACHINE-READABLE OBS STATE - ONE LINE OF JSON, NOTHING ELSE ON STDOUT.
    #
    #  Added 2026-11-14 for the #300 mode machine. hcc-studio.ps1 needs to know one thing
    #  - IS OBS ROLLING - and there were three ways to get it. Two are traps:
    #
    #   (a) re-implement the obs-websocket v5 auth chain inside hcc-studio.ps1. That is the
    #       double-sha256 handshake this file already got right; a second copy is a second
    #       thing to break, and Rule 4 says a correction would then have to find both.
    #   (b) shell out to 'status' and scrape its human text. Scraping prose for a boolean is
    #       how "recording  : False" becomes a parse that silently yields $false when the
    #       format changes by one space - i.e. it reports NOT RECORDING when it actually
    #       knows NOTHING. In this project that exact shape (a confident wrong answer that
    #       looks identical to a right one) is the whole failure family.
    #
    #  So: an explicit contract. ok=true means these values were READ FROM OBS. ok=false
    #  means they were NOT, and 'reason' says why - and the caller MUST NOT read a false
    #  'recording' out of a payload whose ok is false. There is no third state hiding here.
    # ==================================================================================
    $out = [ordered]@{
        ok         = $false
        reason     = ''
        recording  = $false
        paused      = $false
        scene      = ''
        collection = ''
        obsVersion = ''
        kiyoKnown  = $false      # 2026-12-10 (#300): is OBS HOLDING the Kiyo right now?
        kiyoActive = $false      #   = 'CAM Bench (Kiyo)' active (program) OR showing (preview/projector)
        kiyoWhy    = ''
        at         = (Get-Date -Format 'yyyy-MM-ddTHH:mm:sszzz')
    }
    try {
        Connect-Obs | Out-Null
        $v   = Invoke-Obs 'GetVersion'
        $rec = Invoke-Obs 'GetRecordStatus'
        $sc  = Invoke-Obs 'GetCurrentProgramScene'
        $col = Invoke-Obs 'GetSceneCollectionList'
        $out.recording  = [bool]$rec.outputActive
        $out.paused     = [bool]$rec.outputPaused
        $out.scene      = [string]$sc.currentProgramSceneName
        $out.collection = [string]$col.currentSceneCollectionName
        $out.obsVersion = [string]$v.obsVersion
        $out.ok         = $true
        # Own try: a missing/renamed Kiyo source must NOT turn a good recording read into ok=false.
        # deactivate_when_not_showing = true, so OBS opens the device only while the source is
        # active or showing; kiyoActive=false therefore means OBS has RELEASED the camera.
        try {
            $ka = Invoke-Obs 'GetSourceActive' @{ sourceName = 'CAM Bench (Kiyo)' }
            $out.kiyoActive = [bool]($ka.videoActive -or $ka.videoShowing)
            $out.kiyoKnown  = $true
        } catch { $out.kiyoWhy = (($_.Exception.Message -split "`n")[0]).Trim() }
    } catch {
        # The first line only: a .NET socket exception's full text runs to many lines and
        # this payload has to stay ONE line to be parseable.
        $out.reason = (($_.Exception.Message -split "`n")[0]).Trim()
        if ($out.reason.Length -gt 200) { $out.reason = $out.reason.Substring(0, 200) }
    } finally {
        try { Close-Obs } catch { }
    }
    # Write-Output, NOT Say: Say prefixes '[INFO] ' and would make this unparseable.
    Write-Output ($out | ConvertTo-Json -Compress)
}

'setinput' {
    # merge settings into an input:  Studio-Obs.ps1 setinput "CAM Bench (Kiyo)" '{"res_type":0}'
    Connect-Obs | Out-Null
    $h = @{}; (ConvertFrom-Json $Arg2).PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value }
    Invoke-Obs 'SetInputSettings' @{ inputName = $Arg1; overlay = $true; inputSettings = $h } | Out-Null
    Say (('{0} -> {1}') -f $Arg1, ((Invoke-Obs 'GetInputSettings' @{ inputName = $Arg1 }).inputSettings | ConvertTo-Json -Compress))
    Close-Obs
}
'mute' {
    # mute|unmute an OBS input:  Studio-Obs.ps1 mute "DESKTOP AUDIO" on|off
    Connect-Obs | Out-Null
    Invoke-Obs 'SetInputMute' @{ inputName = $Arg1; inputMuted = ($Arg2 -eq 'on') } | Out-Null
    Say (('{0} muted={1}') -f $Arg1, (Invoke-Obs 'GetInputMute' @{ inputName = $Arg1 }).inputMuted)
    Close-Obs
}
'video' {
    # YouTube-grade video: 1920x1080 @30, QuickSync H.264 at 10 Mbps, every camera fitted to the canvas.
    # WHY (measured 2026-11-18): OBS was recording 1092x612 at 6 Mbps x264 on a 2-core i3 - below 720p.
    # Layout: one full-frame item per scene; in "40 MICRO + FACE" the face cam is a 480x270 corner inset.
    Connect-Obs | Out-Null
    if ((Invoke-Obs 'GetRecordStatus').outputActive) { throw 'OBS is recording - stop it first' }
    Invoke-Obs 'SetVideoSettings' @{ baseWidth = 1920; baseHeight = 1080; outputWidth = 1920; outputHeight = 1080; fpsNumerator = 30; fpsDenominator = 1 } | Out-Null
    foreach ($kv in @(@('StreamEncoder', 'qsv'), @('VBitrate', '10000'), @('ABitrate', '192'), @('RecQuality', 'Stream'))) {
        Invoke-Obs 'SetProfileParameter' @{ parameterCategory = 'SimpleOutput'; parameterName = $kv[0]; parameterValue = $kv[1] } | Out-Null
    }
    foreach ($sc in @((Invoke-Obs 'GetSceneList').scenes | ForEach-Object { $_.sceneName })) {
        foreach ($it in @((Invoke-Obs 'GetSceneItemList' @{ sceneName = $sc }).sceneItems)) {
            if ("$($it.inputKind)" -match '^wasapi') { continue }
            $pip = ($sc -eq '40 MICRO + FACE' -and $it.sourceName -eq '30 TALKING HEAD')
            $t = if ($pip) { @{ positionX = 1410.0; positionY = 780.0; boundsType = 'OBS_BOUNDS_SCALE_INNER'; boundsWidth = 480.0; boundsHeight = 270.0; boundsAlignment = 0; alignment = 5 } }
                 else      { @{ positionX = 0.0;    positionY = 0.0;   boundsType = 'OBS_BOUNDS_SCALE_INNER'; boundsWidth = 1920.0; boundsHeight = 1080.0; boundsAlignment = 0; alignment = 5 } }
            Invoke-Obs 'SetSceneItemTransform' @{ sceneName = $sc; sceneItemId = $it.sceneItemId; sceneItemTransform = $t } | Out-Null
            Say ("fitted {0} / {1}{2}" -f $sc, $it.sourceName, $(if ($pip) { '  (inset)' } else { '' }))
        }
    }
    # Kiyo: OBS's default (uncompressed YUY2) fails with DShow 0x800705AA "Insufficient system resources" (USB bandwidth, seen 11-18 23:37).
    # Pin it to compressed MJPEG 1080p30 (video_format 400 = MJPEG); the lid webcam only does 1280x720 MJPEG, so pin that too.
    Invoke-Obs 'SetInputSettings' @{ inputName = 'CAM Bench (Kiyo)'; overlay = $true; inputSettings = @{ res_type = 1; resolution = '1920x1080'; frame_interval = 333333; video_format = 400 } } | Out-Null
    Invoke-Obs 'SetInputSettings' @{ inputName = 'CAM Face (lid)';   overlay = $true; inputSettings = @{ res_type = 1; resolution = '1280x720';  frame_interval = 333333; video_format = 400 } } | Out-Null
    Say 'Kiyo pinned MJPEG 1920x1080@30; lid cam pinned MJPEG 1280x720@30' 'PASS'
    $v = Invoke-Obs 'GetVideoSettings'
    Say ("canvas {0}x{1}  output {2}x{3}  {4}/{5} fps" -f $v.baseWidth, $v.baseHeight, $v.outputWidth, $v.outputHeight, $v.fpsNumerator, $v.fpsDenominator) 'PASS'
    foreach ($n in 'StreamEncoder', 'VBitrate', 'ABitrate') { Say ("SimpleOutput.{0} = {1}" -f $n, (Invoke-Obs 'GetProfileParameter' @{ parameterCategory = 'SimpleOutput'; parameterName = $n }).parameterValue) }
    Close-Obs
}
'audio' {
    # Studio audio chain, built through the websocket and IDEMPOTENT (safe to rerun; filters are rebuilt).
    #   MIC Boom (LCS)  = the Delam BM-800 on its kit USB card, ~14 dB under the headset mic (measured 2026-11-18)
    #   chain: RNNoise -> gain -> noise gate -> compressor -> limiter   (levels: see $G below)
    #   DESKTOP AUDIO   = whatever Windows plays (default output = the W200 on the Acer headphone jack), -6 dB
    #   MIC Kiyo (backup) = the Razer Kiyo Pro mic, MUTED, one click if the boom dies
    # Gain is a STARTING point set without a voice on the mic: run `audio-check` (or record) while talking and trim $G.gain.
    $G = @{ gain = 12.0; gateOpen = -50.0; gateClose = -56.0; compThresh = -20.0; compRatio = 3.0; compOut = 3.0; limit = -3.0 }
    Connect-Obs | Out-Null
    $scenes = @((Invoke-Obs 'GetSceneList').scenes | ForEach-Object { $_.sceneName })
    $have   = @((Invoke-Obs 'GetInputList').inputs | ForEach-Object { $_.inputName })
    function Ensure-Audio([string] $name, [string] $kind, [string] $match) {
        if ($have -notcontains $name) {
            Invoke-Obs 'CreateInput' @{ sceneName = $scenes[0]; inputName = $name; inputKind = $kind; inputSettings = @{ device_id = 'default' }; sceneItemEnabled = $true } | Out-Null
            Say "created input '$name'" 'PASS'
        }
        if ($match) {
            $items = (Invoke-Obs 'GetInputPropertiesListPropertyItems' @{ inputName = $name; propertyName = 'device_id' }).propertyItems
            $hit = @($items | Where-Object { $_.itemName -match $match }) | Select-Object -First 1
            if (-not $hit) { throw ("no audio device matching '{0}' for {1}; OBS sees: {2}" -f $match, $name, (($items | ForEach-Object { $_.itemName }) -join ' | ')) }
            Invoke-Obs 'SetInputSettings' @{ inputName = $name; inputSettings = @{ device_id = $hit.itemValue }; overlay = $true } | Out-Null
            Say ("'{0}' -> {1}" -f $name, $hit.itemName)
        }
        foreach ($sc in $scenes) {
            $in = @((Invoke-Obs 'GetSceneItemList' @{ sceneName = $sc }).sceneItems | Where-Object { $_.sourceName -eq $name })
            if ($in.Count -eq 0) { Invoke-Obs 'CreateSceneItem' @{ sceneName = $sc; sourceName = $name; sceneItemEnabled = $true } | Out-Null }
        }
        Invoke-Obs 'SetInputAudioMonitorType' @{ inputName = $name; monitorType = 'OBS_MONITORING_TYPE_NONE' } | Out-Null
    }
    function Reset-Filters([string] $name, $chain) {
        foreach ($f in @((Invoke-Obs 'GetSourceFilterList' @{ sourceName = $name }).filters)) { Invoke-Obs 'RemoveSourceFilter' @{ sourceName = $name; filterName = $f.filterName } | Out-Null }
        foreach ($f in $chain) { Invoke-Obs 'CreateSourceFilter' @{ sourceName = $name; filterName = $f[0]; filterKind = $f[1]; filterSettings = $f[2] } | Out-Null }
        Say ("'{0}' filters: {1}" -f $name, (($chain | ForEach-Object { $_[0] }) -join ' > ')) 'PASS'
    }
    Ensure-Audio 'MIC Boom (LCS)'      'wasapi_input_capture'  'LCS USB Audio'
    Ensure-Audio 'DESKTOP AUDIO'       'wasapi_output_capture' ''
    Ensure-Audio 'MIC Kiyo (backup)'   'wasapi_input_capture'  'Kiyo'
    Reset-Filters 'MIC Boom (LCS)' @(
        ,@('Noise Suppression', 'noise_suppress_filter_v2', @{ method = 'rnnoise' })
        ,@('Gain',              'gain_filter',              @{ db = $G.gain })
        ,@('Noise Gate',        'noise_gate_filter',        @{ open_threshold = $G.gateOpen; close_threshold = $G.gateClose; attack_time = 25; hold_time = 200; release_time = 150 })
        ,@('Compressor',        'compressor_filter',        @{ ratio = $G.compRatio; threshold = $G.compThresh; attack_time = 6; release_time = 60; output_gain = $G.compOut })
        ,@('Limiter',           'limiter_filter',           @{ threshold = $G.limit; release_time = 60 }) )
    Reset-Filters 'DESKTOP AUDIO' @( ,@('Limiter', 'limiter_filter', @{ threshold = -3.0; release_time = 60 }) )
    Invoke-Obs 'SetInputVolume' @{ inputName = 'MIC Boom (LCS)'; inputVolumeDb = 0.0 } | Out-Null
    Invoke-Obs 'SetInputVolume' @{ inputName = 'DESKTOP AUDIO'; inputVolumeDb = -6.0 } | Out-Null
    Invoke-Obs 'SetInputMute'   @{ inputName = 'MIC Boom (LCS)'; inputMuted = $false } | Out-Null
    Invoke-Obs 'SetInputMute'   @{ inputName = 'DESKTOP AUDIO'; inputMuted = $false } | Out-Null
    Invoke-Obs 'SetInputMute'   @{ inputName = 'MIC Kiyo (backup)'; inputMuted = $true } | Out-Null
    foreach ($n in 'MIC Boom (LCS)', 'DESKTOP AUDIO', 'MIC Kiyo (backup)') {
        $m = Invoke-Obs 'GetInputMute' @{ inputName = $n }; $v = Invoke-Obs 'GetInputVolume' @{ inputName = $n }
        Say ("{0,-20} muted={1}  vol={2} dB" -f $n, $m.inputMuted, $v.inputVolumeDb)
    }
    Close-Obs
}
default { throw "unknown command '$Command' - try: status | json | build | audio | video | mute | setinput | devices | scene | record | projector | shot" }
}

