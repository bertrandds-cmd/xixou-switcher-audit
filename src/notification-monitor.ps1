param(
    [string]$HideNotifs = "1",
    [int]$PollRate = 15
)
$ErrorActionPreference = 'SilentlyContinue'
$shouldHide = ($HideNotifs -eq "1")

# === WinRT Setup ===
try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    })[0]
    Function Await($WinRtTask, $ResultType) {
        $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
        $netTask = $asTask.Invoke($null, @($WinRtTask))
        $netTask.Wait(-1) | Out-Null
        $netTask.Result
    }
    [void][Windows.UI.Notifications.Management.UserNotificationListener,Windows.UI.Notifications,ContentType=WindowsRuntime]
} catch {
    Write-Output "ERROR:WinRT non disponible"
    [Console]::Out.Flush()
    exit 1
}

$listener = $null
try {
    $listener = [Windows.UI.Notifications.Management.UserNotificationListener]::Current
    $access = Await ($listener.RequestAccessAsync()) ([Windows.UI.Notifications.Management.UserNotificationListenerAccessStatus])
    if ($access -ne 'Allowed') {
        Write-Output "ERROR:Acces notifications non autorise ($access)"
        [Console]::Out.Flush()
        exit 1
    }
} catch {
    Write-Output "ERROR:$($_.Exception.Message)"
    [Console]::Out.Flush()
    exit 1
}

Write-Output "READY"
[Console]::Out.Flush()

# === Aggressive cleanup: fix notification pipeline broken by ShowBanner=0 ===
try {
    $regBase = "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Notifications\Settings"
    $subKeys = Get-ChildItem -Path $regBase -ErrorAction SilentlyContinue
    foreach ($key in $subKeys) {
        $name = $key.PSChildName
        if ($name -match 'dofus|ankama' -and $name -notmatch 'javascript') {
            $regPath = "$regBase\$name"
            try {
                # Remove ShowBanner if set to 0
                $sb = (Get-ItemProperty -Path $regPath -Name "ShowBanner" -ErrorAction SilentlyContinue).ShowBanner
                if ($sb -eq 0) {
                    Remove-ItemProperty -Path $regPath -Name "ShowBanner" -ErrorAction SilentlyContinue
                    Write-Output "FIX:removed ShowBanner=0 from $name"
                    [Console]::Out.Flush()
                }
            } catch {}
            try {
                # Ensure Enabled=1 (notifications enabled for this app)
                Set-ItemProperty -Path $regPath -Name "Enabled" -Value 1 -Type DWord -Force
                Write-Output "FIX:ensured Enabled=1 for $name"
                [Console]::Out.Flush()
            } catch {}
        }
    }
    $suppressedFile = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "xixou-suppressed-apps.txt")
    if (Test-Path $suppressedFile) { Remove-Item $suppressedFile -Force -ErrorAction SilentlyContinue }
} catch {}

# === DND (Ne Pas Déranger) — multiple approaches for Win10/Win11 ===
$dndPrevFile = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "xixou-dnd-prev.json")
$dndWasEnabled = $false

function Enable-DND {
    if (-not $shouldHide) { return }
    try {
        $prev = @{}
        
        # Method 1: NOC_GLOBAL_SETTING_TOASTS_ENABLED (Win10+)
        $regPath1 = "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Notifications\Settings"
        try {
            $val = (Get-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_TOASTS_ENABLED" -ErrorAction SilentlyContinue).NOC_GLOBAL_SETTING_TOASTS_ENABLED
            $prev["toasts_enabled"] = $val
            Set-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_TOASTS_ENABLED" -Value 0 -Type DWord -Force
        } catch {}
        
        # Method 1b: Suppress notification SOUNDS globally
        try {
            $val1b = (Get-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_ALLOW_NOTIFICATION_SOUND" -ErrorAction SilentlyContinue).NOC_GLOBAL_SETTING_ALLOW_NOTIFICATION_SOUND
            $prev["allow_sound"] = $val1b
            Set-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_ALLOW_NOTIFICATION_SOUND" -Value 0 -Type DWord -Force
        } catch {}
        
        # Method 2: DÉSACTIVÉ — ToastEnabled=0 dans PushNotifications empêche
        # Windows 11 de CRÉER les notifications, pas juste de les afficher.
        # UserNotificationListener ne peut alors plus rien capturer.
        # Method 1 (NOC_GLOBAL_SETTING_TOASTS_ENABLED=0) suffit à masquer les toasts.
        
        Set-Content -Path $dndPrevFile -Value (ConvertTo-Json $prev -Compress) -Force -ErrorAction SilentlyContinue
        $script:dndWasEnabled = $true
        Write-Output "DND:ON (methods=2)"
        [Console]::Out.Flush()
    } catch {}
}

function Restore-DND {
    if (-not $script:dndWasEnabled) { return }
    try {
        $prev = @{}
        if (Test-Path $dndPrevFile) {
            $prev = ConvertFrom-Json (Get-Content $dndPrevFile -Raw -ErrorAction SilentlyContinue) -ErrorAction SilentlyContinue
            Remove-Item $dndPrevFile -Force -ErrorAction SilentlyContinue
        }
        
        $regPath1 = "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Notifications\Settings"
        if ($null -ne $prev.toasts_enabled) {
            Set-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_TOASTS_ENABLED" -Value ([int]$prev.toasts_enabled) -Type DWord -Force
        } else {
            Remove-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_TOASTS_ENABLED" -ErrorAction SilentlyContinue
        }
        if ($null -ne $prev.allow_sound) {
            Set-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_ALLOW_NOTIFICATION_SOUND" -Value ([int]$prev.allow_sound) -Type DWord -Force
        } else {
            Remove-ItemProperty -Path $regPath1 -Name "NOC_GLOBAL_SETTING_ALLOW_NOTIFICATION_SOUND" -ErrorAction SilentlyContinue
        }
        
        $regPath2 = "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\PushNotifications"
        if ($null -ne $prev.push_toast) {
            # Restaurer l'ancienne valeur (compat avec versions précédentes qui touchaient ce registre)
            Set-ItemProperty -Path $regPath2 -Name "ToastEnabled" -Value ([int]$prev.push_toast) -Type DWord -Force
        }
        # Cleanup: si ToastEnabled=0 (possiblement laissé par un crash d'une version précédente), remettre à 1
        try {
            $currentVal = (Get-ItemProperty -Path $regPath2 -Name "ToastEnabled" -ErrorAction SilentlyContinue).ToastEnabled
            if ($currentVal -eq 0) {
                Set-ItemProperty -Path $regPath2 -Name "ToastEnabled" -Value 1 -Type DWord -Force
                Write-Output "FIX:restored ToastEnabled=1 (was stuck at 0)"
                [Console]::Out.Flush()
            }
        } catch {}
        
        Write-Output "DND:RESTORED"
        [Console]::Out.Flush()
    } catch {}
}

# Activer DND immédiatement
# Mais d'abord, nettoyer un éventuel ToastEnabled=0 laissé par un crash d'une version précédente
try {
    $regPath2Fix = "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\PushNotifications"
    $currentTE = (Get-ItemProperty -Path $regPath2Fix -Name "ToastEnabled" -ErrorAction SilentlyContinue).ToastEnabled
    if ($currentTE -eq 0) {
        Set-ItemProperty -Path $regPath2Fix -Name "ToastEnabled" -Value 1 -Type DWord -Force
        Write-Output "FIX:startup restored ToastEnabled=1 (was stuck at 0 from previous crash)"
        [Console]::Out.Flush()
    }
} catch {}
Enable-DND

# Pre-scan: mark existing notifications as seen + remove Dofus ones
$seen = @{}
$seenContent = @{}
$loopCount = 0

try {
    $existingNotifs = Await ($listener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)) ([System.Collections.Generic.IReadOnlyList[Windows.UI.Notifications.UserNotification]])
    foreach ($n in $existingNotifs) {
        $seen[$n.Id] = $true
        try {
            $aName = ""
            try { $aName = $n.AppInfo.DisplayInfo.DisplayName } catch {}
            if ($aName -match 'Dofus|java') {
                if ($shouldHide) { try { $listener.RemoveNotification($n.Id) } catch {} }
            }
        } catch {}
    }
} catch {}

# === Main loop ===
# Track Dofus app names for fast identification
$knownDofusApps = @{}

while ($true) {
    try {
        $notifs = Await ($listener.GetNotificationsAsync([Windows.UI.Notifications.NotificationKinds]::Toast)) ([System.Collections.Generic.IReadOnlyList[Windows.UI.Notifications.UserNotification]])
        foreach ($n in $notifs) {
            $id = $n.Id
            
            # Check if this is a Dofus notification (fast path using cached app names)
            $appName = ""
            try { $appName = $n.AppInfo.DisplayInfo.DisplayName } catch {}
            $isDofus = ($appName -match 'Dofus|java')
            if ($isDofus) { $knownDofusApps[$appName] = $true }
            
            # ALWAYS remove Dofus notifications — even already-seen ones
            # This purges the Action Center backlog that causes Windows to slow down new toasts
            if ($isDofus -and $shouldHide) {
                try { $listener.RemoveNotification($id) } catch {}
            }
            
            # Only PROCESS new notifications (parse text, emit events)
            if (-not $seen.ContainsKey($id)) {
                $seen[$id] = $true
                if ($isDofus) {
                    # Inline processing (skip function call overhead)
                    try {
                        $binding = $n.Notification.Visual.GetBinding([Windows.UI.Notifications.KnownNotificationBindings]::ToastGeneric)
                        if ($binding) {
                            $texts = $binding.GetTextElements()
                            $allTexts = @()
                            foreach ($t in $texts) { if ($t.Text) { $allTexts += $t.Text } }
                            $rawText = ($allTexts -join ' ') -replace '[\r\n]+', ' '
                            $rawText = $rawText.Trim()
                            
                            # Dedup (2s)
                            $nowTicks = [System.DateTimeOffset]::Now.ToUnixTimeMilliseconds()
                            $contentKey = "$appName|$rawText"
                            $isDup = $false
                            if ($seenContent.ContainsKey($contentKey)) {
                                if (($nowTicks - $seenContent[$contentKey]) -lt 2000) { $isDup = $true }
                            }
                            $seenContent[$contentKey] = $nowTicks
                            
                            if (-not $isDup) {
                                # Parse dest + message
                                $dest = ""
                                $msgPart = $rawText
                                if ($rawText -match '^(.+?)\s+-\s+Dofus Retro v[\d.]+\s+(.+)$') {
                                    $dest = $Matches[1].Trim()
                                    $msgPart = $Matches[2].Trim()
                                } elseif ($rawText -match '^(.+?)\s+-\s+Dofus Retro') {
                                    $dest = $Matches[1].Trim()
                                }
                                
                                Write-Output "RAW_NOTIF:app=$appName|dest=$dest|msg=$msgPart"
                                [Console]::Out.Flush()
                                
                                # Classify and emit
                                # --- COMBAT TURN (FR / EN / ES) ---
                                $combatChar = $null
                                if ($msgPart -match "C'est .{1,2} (.+?) de jouer") {
                                    $combatChar = $Matches[1]
                                }
                                elseif ($msgPart -match "^(.+?)\s+'s turn") {
                                    $combatChar = $Matches[1]
                                }
                                elseif ($msgPart -match "(?:[Ll]e toca jugar a|[Ee]s (?:el )?turno de|[Tt]urno de)\s+(.+?)[\s!.]*$") {
                                    $combatChar = $Matches[1]
                                }
                                if ($combatChar) {
                                    Write-Output "COMBAT:$($combatChar.Trim())"
                                    [Console]::Out.Flush()
                                }
                                # --- GROUP INVITE (FR / EN / ES) ---
                                elseif ($msgPart -match "([\w][\w-]*(?:\[[\w]+\])?)\s+(?:t.invite|te invita)") {
                                    Write-Output "GROUP_INVITE:$dest|$($Matches[1])|$rawText"
                                    [Console]::Out.Flush()
                                }
                                elseif ($msgPart -match "invited to join (.+?)'s group") {
                                    Write-Output "GROUP_INVITE:$dest|$($Matches[1])|$rawText"
                                    [Console]::Out.Flush()
                                }
                                # --- CHALLENGE (FR / EN / ES) ---
                                elseif ($msgPart -match "([\w][\w-]*(?:\[[\w]+\])?)\s+(?:te d.fie|challenges? you|te desaf.a)") {
                                    Write-Output "DEFI:$dest|$($Matches[1])|$rawText"
                                    [Console]::Out.Flush()
                                }
                                # --- TRADE (FR / EN / ES) ---
                                elseif ($msgPart -match "([\w][\w-]*(?:\[[\w]+\])?)\s+(?:te propose|(?:wants to|offers? (?:a |to )?)trade|(?:wants to|offers? (?:a |to )?)exchange|te propone)") {
                                    Write-Output "ECHANGE:$dest|$($Matches[1])|$rawText"
                                    [Console]::Out.Flush()
                                }
                                # --- PM / DM (FR / EN / ES) ---
                                elseif ($msgPart -match "^(?:de|from)\s+(.+?)\s*:\s+(.+)$") {
                                    Write-Output "MP:$dest|$($Matches[1])|$($Matches[2])|||$rawText"
                                    [Console]::Out.Flush()
                                }
                                elseif ($msgPart -match "^(.+?) : (.+)$") {
                                    Write-Output "MP:$dest|$($Matches[1])|$($Matches[2])|||$rawText"
                                    [Console]::Out.Flush()
                                }
                            }
                        }
                    } catch {}
                }
            }
        }
        
        if ($seen.Count -gt 500) { $seen.Clear() }
        if ($seenContent.Count -gt 200) {
            $cutoff = [System.DateTimeOffset]::Now.ToUnixTimeMilliseconds() - 3000
            $keysToRemove = @($seenContent.Keys | Where-Object { $seenContent[$_] -lt $cutoff })
            foreach ($k in $keysToRemove) { $seenContent.Remove($k) }
        }
    } catch {
        Write-Output "PS1_ERROR:$($_.Exception.Message)"
        [Console]::Out.Flush()
    }
    Start-Sleep -Milliseconds $PollRate
    $loopCount++
    if ($loopCount % 2000 -eq 0) {
        $notifCount = 0
        try { $notifCount = $notifs.Count } catch {}
        Write-Output "HEARTBEAT:loop=$loopCount|seen=$($seen.Count)|pending=$notifCount"
        [Console]::Out.Flush()
    }
}

# Cleanup on exit
Restore-DND
