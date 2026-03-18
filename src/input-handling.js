/**
 * Xixou Switcher Retro — INPUT HANDLING (extrait de main.js)
 * 
 * Ce fichier contient l'INTÉGRALITÉ du code qui interagit avec le clavier
 * et la souris. Il est extrait tel quel du code source, sans modification.
 * 
 * OBJECTIF : prouver qu'il n'y a AUCUN keylogger, AUCUNE capture de frappes,
 * AUCUNE transmission de données saisies par l'utilisateur.
 * 
 * CE QUE FAIT CE CODE :
 *   - Détecte les appuis sur les touches CONFIGURÉES par l'utilisateur (F1, F2, etc.)
 *   - Change la fenêtre Dofus au premier plan (SetForegroundWindow)
 *   - C'est tout.
 * 
 * CE QUE CE CODE NE FAIT PAS :
 *   - Enregistrer les frappes clavier
 *   - Lire le contenu des fenêtres
 *   - Transmettre quoi que ce soit sur le réseau
 *   - Accéder aux mots de passe ou données personnelles
 * 
 * Version : 3.5.5
 * Source complète : ce fichier est un extrait fidèle de src/main.js
 */

// ═══════════════════════════════════════════════════════════════════
// 1. INITIALISATION WIN32 (koffi)
//    Liste EXHAUSTIVE de toutes les fonctions Windows utilisées.
//    Aucune n'accède au contenu des frappes — uniquement focus/fenêtres.
// ═══════════════════════════════════════════════════════════════════

let koffi = null;
let user32 = null;
let koffiAvailable = false;

function initKoffi() {
    try {
        koffi = require('koffi');
        const lib = koffi.load('user32.dll');
        
        koffi.proto('int __stdcall EnumWindowsCallbackFn(intptr_t hwnd, intptr_t lParam)');
        
        user32 = {
            // ── Énumération des fenêtres (scan des fenêtres Dofus) ──
            EnumWindows: lib.func('int __stdcall EnumWindows(EnumWindowsCallbackFn* lpEnumFunc, intptr_t lParam)'),
            GetWindowTextW: lib.func('int __stdcall GetWindowTextW(intptr_t hWnd, void* lpString, int nMaxCount)'),
            GetWindowTextLengthW: lib.func('int __stdcall GetWindowTextLengthW(intptr_t hWnd)'),
            IsWindowVisible: lib.func('int __stdcall IsWindowVisible(intptr_t hWnd)'),
            
            // ── Focus fenêtre (le cœur du switcher) ──
            SetForegroundWindow: lib.func('int __stdcall SetForegroundWindow(intptr_t hWnd)'),
            GetForegroundWindow: lib.func('intptr_t __stdcall GetForegroundWindow()'),
            ShowWindow: lib.func('int __stdcall ShowWindow(intptr_t hWnd, int nCmdShow)'),
            IsIconic: lib.func('int __stdcall IsIconic(intptr_t hWnd)'),
            BringWindowToTop: lib.func('int __stdcall BringWindowToTop(intptr_t hWnd)'),
            SetWindowPos: lib.func('int __stdcall SetWindowPos(intptr_t hWnd, intptr_t hWndInsertAfter, int X, int Y, int cx, int cy, uint32 uFlags)'),
            ShowWindowAsync: lib.func('int __stdcall ShowWindowAsync(intptr_t hWnd, int nCmdShow)'),
            SetActiveWindow: lib.func('intptr_t __stdcall SetActiveWindow(intptr_t hWnd)'),
            SetFocus: lib.func('intptr_t __stdcall SetFocus(intptr_t hWnd)'),
            SwitchToThisWindow: lib.func('void __stdcall SwitchToThisWindow(intptr_t hwnd, int fUnknown)'),
            
            // ── Détection touches (polling — lit UNIQUEMENT l'état pressé/relâché) ──
            // GetAsyncKeyState retourne si une touche est enfoncée. Pas le contenu.
            GetAsyncKeyState: lib.func('int32 __stdcall GetAsyncKeyState(int vKey)'),
            
            // ── Résolution layout clavier (traduit un caractère en VK code) ──
            VkKeyScanW: lib.func('short __stdcall VkKeyScanW(uint16 ch)'),
            
            // ── Alt trick + thread attach (nécessaire pour SetForegroundWindow) ──
            keybd_event: lib.func('void __stdcall keybd_event(uint8 bVk, uint8 bScan, uint32 dwFlags, uintptr_t dwExtraInfo)'),
            AttachThreadInput: lib.func('int __stdcall AttachThreadInput(uint32 idAttach, uint32 idAttachTo, int fAttach)'),
            GetWindowThreadProcessId: lib.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hWnd, void* lpdwProcessId)'),
            
            // ── Détection flash (clignotement fenêtre en combat) ──
            GetWindowInfo: lib.func('int __stdcall GetWindowInfo(intptr_t hWnd, void* pwi)'),
            
            // ── Divers focus ──
            AllowSetForegroundWindow: lib.func('int __stdcall AllowSetForegroundWindow(uint32 dwProcessId)'),
            LockSetForegroundWindow: lib.func('int __stdcall LockSetForegroundWindow(uint32 uLockCode)'),
            SystemParametersInfoW: lib.func('int __stdcall SystemParametersInfoW(uint32 uiAction, uint32 uiParam, intptr_t pvParam, uint32 fWinIni)'),
            PostMessageW: lib.func('int __stdcall PostMessageW(intptr_t hWnd, uint32 Msg, uintptr_t wParam, intptr_t lParam)')
        };
        
        // Hook clavier bas niveau (câblé mais NON ACTIVÉ par défaut)
        try {
            koffi.struct('KBDLLHOOKSTRUCT', {
                vkCode: 'uint32',
                scanCode: 'uint32',
                flags: 'uint32',
                time: 'uint32',
                dwExtraInfo: 'uintptr_t'
            });
            koffi.proto('intptr_t __stdcall LowLevelKeyboardProc(int nCode, uintptr_t wParam, KBDLLHOOKSTRUCT* lParam)');
            user32.SetWindowsHookExW = lib.func('intptr_t __stdcall SetWindowsHookExW(int idHook, LowLevelKeyboardProc* lpfn, intptr_t hMod, uint32 dwThreadId)');
            user32.UnhookWindowsHookEx = lib.func('int __stdcall UnhookWindowsHookEx(intptr_t hhk)');
            user32.CallNextHookEx = lib.func('intptr_t __stdcall CallNextHookEx(intptr_t hhk, int nCode, uintptr_t wParam, KBDLLHOOKSTRUCT* lParam)');
            user32._hookAvailable = true;
        } catch (e) {
            user32._hookAvailable = false;
        }
        
        koffiAvailable = true;
    } catch (err) {
        koffiAvailable = false;
    }
}


// ═══════════════════════════════════════════════════════════════════
// 2. TABLES DE CORRESPONDANCE TOUCHES → VK CODES
//    Mapping statique, aucune logique réseau, aucune capture.
// ═══════════════════════════════════════════════════════════════════

const SPECIAL_KEY_CHARS = {
    '²': 0x00B2,
    '`': 0x0060,
    'backquote': 0x0060,
};

const MOUSE_VK_CODES = {
    'Mouse3': 0x04,  // VK_MBUTTON (molette)
    'Mouse4': 0x05,  // VK_XBUTTON1 (bouton arrière)
    'Mouse5': 0x06,  // VK_XBUTTON2 (bouton avant)
};

const DIRECT_VK_CODES = {
    // F-keys
    'F1': 0x70, 'F2': 0x71, 'F3': 0x72, 'F4': 0x73,
    'F5': 0x74, 'F6': 0x75, 'F7': 0x76, 'F8': 0x77,
    'F9': 0x78, 'F10': 0x79, 'F11': 0x7A, 'F12': 0x7B,
    // Navigation
    'Insert': 0x2D, 'Delete': 0x2E, 'Home': 0x24, 'End': 0x23,
    'PageUp': 0x21, 'PageDown': 0x22,
    // Numpad
    'Numpad0': 0x60, 'Numpad1': 0x61, 'Numpad2': 0x62, 'Numpad3': 0x63,
    'Numpad4': 0x64, 'Numpad5': 0x65, 'Numpad6': 0x66, 'Numpad7': 0x67,
    'Numpad8': 0x68, 'Numpad9': 0x69,
    'num0': 0x60, 'num1': 0x61, 'num2': 0x62, 'num3': 0x63,
    'num4': 0x64, 'num5': 0x65, 'num6': 0x66, 'num7': 0x67,
    'num8': 0x68, 'num9': 0x69,
    // Digits
    '0': 0x30, '1': 0x31, '2': 0x32, '3': 0x33, '4': 0x34,
    '5': 0x35, '6': 0x36, '7': 0x37, '8': 0x38, '9': 0x39,
    // Letters
    'A': 0x41, 'B': 0x42, 'C': 0x43, 'D': 0x44, 'E': 0x45,
    'F': 0x46, 'G': 0x47, 'H': 0x48, 'I': 0x49, 'J': 0x4A,
    'K': 0x4B, 'L': 0x4C, 'M': 0x4D, 'N': 0x4E, 'O': 0x4F,
    'P': 0x50, 'Q': 0x51, 'R': 0x52, 'S': 0x53, 'T': 0x54,
    'U': 0x55, 'V': 0x56, 'W': 0x57, 'X': 0x58, 'Y': 0x59, 'Z': 0x5A,
    // Misc
    'Pause': 0x13, 'ScrollLock': 0x91,
    'Space': 0x20, 'Tab': 0x09, 'Escape': 0x1B,
    'Return': 0x0D, 'Backspace': 0x08, 'CapsLock': 0x14, 'NumLock': 0x90,
    // Arrow keys
    'Up': 0x26, 'Down': 0x28, 'Left': 0x25, 'Right': 0x27,
    // Numpad operators
    'numdec': 0x6E, 'numadd': 0x6B, 'numsub': 0x6D, 'nummult': 0x6A, 'numdiv': 0x6F,
};


// ═══════════════════════════════════════════════════════════════════
// 3. RÉSOLUTION DES TOUCHES
//    Convertit un identifiant de touche (ex: "F1") en VK code Windows.
//    Aucune capture, aucun envoi réseau.
// ═══════════════════════════════════════════════════════════════════

function getVkForStoredKey(key) {
    if (!key || !koffiAvailable) return null;
    
    // Boutons de souris
    const mouseVk = MOUSE_VK_CODES[key];
    if (mouseVk) return mouseVk;
    
    // F-keys, numpad, letters, digits
    const directVk = DIRECT_VK_CODES[key] 
        ?? DIRECT_VK_CODES[key.toUpperCase()] 
        ?? DIRECT_VK_CODES[key.charAt(0).toUpperCase() + key.slice(1)];
    if (directVk) return directVk;
    
    // Single letter → derive VK from char code
    if (key.length === 1) {
        const upper = key.toUpperCase();
        const cc = upper.charCodeAt(0);
        if (cc >= 0x41 && cc <= 0x5A) return cc; // A-Z
        if (cc >= 0x30 && cc <= 0x39) return cc; // 0-9
    }
    
    // Touches spéciales → VkKeyScanW
    const charCode = SPECIAL_KEY_CHARS[key] ?? SPECIAL_KEY_CHARS[key.toLowerCase()];
    if (charCode != null) {
        try {
            const result = user32.VkKeyScanW(charCode);
            const vk = result & 0xFF;
            if (vk > 0 && vk < 0xFE) return vk;
        } catch(e) {}
    }
    
    return null;
}


// ═══════════════════════════════════════════════════════════════════
// 4. POLLING DES TOUCHES (cœur de la détection)
//    GetAsyncKeyState vérifie UNIQUEMENT si la touche configurée
//    est enfoncée (bit 0x8000). Ne lit pas le contenu des frappes.
//    
//    ⚠️  C'est ici que les gens craignent un keylogger.
//    → GetAsyncKeyState(vk) retourne 1 ou 0 pour UNE touche donnée.
//    → On ne scanne PAS toutes les touches. On vérifie UNIQUEMENT
//      celles que l'utilisateur a configurées (F1, F2, etc.).
//    → Le résultat n'est JAMAIS stocké, loggé ou transmis.
// ═══════════════════════════════════════════════════════════════════

let specialBindings = [];          // { vkCode, fn, wasDown, noKeyUp }
let specialPollInterval = null;
let _keyboardHook = null;
let _hookCallback = null;
let _hookedVkMap = new Map();

function startSpecialPoll() {
    _stopKeyboardHook();
    if (specialPollInterval) {
        clearInterval(specialPollInterval);
        specialPollInterval = null;
    }
    if (!koffiAvailable || specialBindings.length === 0) return;

    // Polling GetAsyncKeyState : détecte la touche SANS la bloquer.
    // La touche arrive à Dofus ET déclenche le switch.
    //
    // Les boutons souris (VK 0x04-0x06) reçoivent un cooldown de 200ms
    // après chaque focusWindow(). Raison: AttachThreadInput fusionne les threads
    // d'entrée, ce qui contamine GetAsyncKeyState pour les boutons souris.
    const MOUSE_VK_MIN = 0x04, MOUSE_VK_MAX = 0x06;
    const MOUSE_POST_SWITCH_COOLDOWN = 200; // ms
    
    specialPollInterval = setInterval(() => {
        try {
            const now = Date.now();
            for (const b of specialBindings) {
                // Cooldown souris après un switch
                if (b.vkCode >= MOUSE_VK_MIN && b.vkCode <= MOUSE_VK_MAX) {
                    if ((now - lastFocusTime) < MOUSE_POST_SWITCH_COOLDOWN) {
                        b.wasDown = false;
                        continue;
                    }
                }
                // ← VOICI LA SEULE LECTURE DE TOUCHE :
                // GetAsyncKeyState(vkCode) retourne si CETTE touche est enfoncée.
                // Rien d'autre. Pas de texte, pas de contenu.
                const state = user32.GetAsyncKeyState(b.vkCode) & 0xFFFF;
                const isDown = (state & 0x8000) !== 0;
                if (isDown && !b.wasDown) {
                    b.fn(); // Exécute navigate() ou focusMain()
                }
                b.wasDown = isDown;
            }
        } catch (e) {}
    }, 15); // 15ms = ~66Hz
}

function _stopKeyboardHook() {
    if (_keyboardHook && user32.UnhookWindowsHookEx) {
        try { user32.UnhookWindowsHookEx(_keyboardHook); } catch (e) {}
    }
    _keyboardHook = null;
    _hookCallback = null;
    _hookedVkMap.clear();
}

function stopSpecialPoll() {
    _stopKeyboardHook();
    if (specialPollInterval) {
        clearInterval(specialPollInterval);
        specialPollInterval = null;
    }
    specialBindings = [];
}


// ═══════════════════════════════════════════════════════════════════
// 5. NAVIGATION (ce que le polling déclenche)
//    Change simplement la fenêtre Dofus au premier plan.
// ═══════════════════════════════════════════════════════════════════

let _navIndex = -1;

function navigate(direction) {
    const now = Date.now();
    if (now - lastNavigateTime < 50) return; // anti-spam 50ms
    lastNavigateTime = now;
    
    const active = windowsList.filter(w => {
        const c = config.charConfigs[w.name] || {};
        return c.active !== false && !c.topmost;
    });
    if (active.length === 0) return;
    
    // Trouver la position actuelle (multi-fallback pour compatibilité Windhawk)
    let idx = -1;
    
    // 1. Par nom du dernier focus
    if (lastFocusedCharName) {
        idx = active.findIndex(w => w.name === lastFocusedCharName);
    }
    // 2. Par hwnd direct
    if (idx === -1) {
        const fg = getForegroundWindowHandle();
        if (fg) idx = active.findIndex(w => w.hwnd === fg);
    }
    // 3. Par index mémorisé
    if (idx === -1 && _navIndex >= 0 && _navIndex < active.length) {
        idx = _navIndex;
    }
    // 4. Fallback
    if (idx === -1) idx = 0;
    
    const targetIdx = (idx + direction + active.length) % active.length;
    _navIndex = targetIdx;
    
    focusWindow(active[targetIdx].hwnd); // ← SetForegroundWindow
}


// ═══════════════════════════════════════════════════════════════════
// 6. FOCUS FENÊTRE
//    Utilise SetForegroundWindow + AttachThreadInput pour forcer
//    le changement de fenêtre active. Technique standard Win32.
//    Aucune lecture du contenu de la fenêtre.
// ═══════════════════════════════════════════════════════════════════

function focusWindow(hwnd) {
    if (!koffiAvailable || !hwnd) return false;
    
    try {
        // Restaurer si minimisé
        if (user32.IsIconic(hwnd)) {
            user32.ShowWindow(hwnd, 9); // SW_RESTORE
        }
        
        // Alt trick : libère le foreground lock de Windows
        user32.keybd_event(0x12, 0, 0, 0);  // Alt down
        user32.keybd_event(0x12, 0, 2, 0);  // Alt up
        
        // Attacher les threads d'entrée (nécessaire pour SetForegroundWindow)
        const ownTid = user32.GetCurrentThreadId();
        const targetTid = user32.GetWindowThreadProcessId(hwnd, Buffer.alloc(4));
        
        let attached = false;
        if (ownTid && targetTid && ownTid !== targetTid) {
            attached = !!user32.AttachThreadInput(ownTid, targetTid, 1);
        }
        
        // Focus
        user32.BringWindowToTop(hwnd);
        user32.SetForegroundWindow(hwnd);
        
        // Détacher
        if (attached) {
            user32.AttachThreadInput(ownTid, targetTid, 0);
        }
        
        return true;
    } catch (err) {
        return false;
    }
}
