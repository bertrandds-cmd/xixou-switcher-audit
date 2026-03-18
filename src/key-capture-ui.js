/**
 * Xixou Switcher Retro — KEY CAPTURE UI (extrait de renderer.js)
 * 
 * Ce fichier montre comment l'interface capture les touches configurées
 * par l'utilisateur. Le mécanisme est simple :
 * 
 *   1. L'utilisateur clique sur un bouton "F1" dans l'interface
 *   2. Une modale "Appuyez sur une touche..." s'affiche
 *   3. L'utilisateur appuie sur la touche souhaitée
 *   4. Le code identifié est stocké dans config.keys (ex: "F1", "²", "Mouse4")
 *   5. La config est envoyée au main process via IPC sécurisé (preload.js)
 * 
 * AUCUNE touche n'est capturée en dehors de cette modale.
 * AUCUNE frappe n'est enregistrée pendant le jeu.
 * La seule donnée stockée est le NOM de la touche choisie (ex: "F1").
 */

// ── Capture de touche (activée uniquement quand la modale est ouverte) ──

let capturingKey = null;      // { type: 'prev'|'next'|'main'|'readySwitch', btn }
let capturingCharKey = null;  // { name: 'NomPerso', btn }

function startKeyCapture(keyType, btn) {
    if (isRunning) {
        alert('Désactivez le switcher avant de modifier les touches.');
        return;
    }
    
    showModal('modal-capture');
    capturingKey = { type: keyType, btn };
    btn.classList.add('capturing');
    btn.textContent = '...';
}

function handleKeyCapture(e) {
    if (!capturingKey && !capturingCharKey) return;
    
    e.preventDefault();
    e.stopImmediatePropagation();
    
    // Escape = annuler
    if (e.key === 'Escape') {
        if (capturingKey) {
            config.keys = config.keys || {};
            delete config.keys[capturingKey.type];
            window.api.saveConfig({ keys: config.keys });
            capturingKey.btn.textContent = '...';
            capturingKey = null;
        }
        closeAllModals();
        return;
    }
    
    // Ignorer les modificateurs seuls
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    
    // Convertir e.code en identifiant stockable
    const key = codeToStoredKey(e.code, e.key);
    if (!key) return;
    
    if (capturingKey) {
        config.keys = config.keys || {};
        config.keys[capturingKey.type] = key;
        
        // Envoi au main process via IPC sécurisé (voir preload.js)
        window.api.saveConfig({ keys: config.keys });
        
        capturingKey.btn.textContent = formatKeyDisplay(key);
        capturingKey = null;
    }
    
    closeAllModals();
}

// Écoute les touches UNIQUEMENT quand la modale de capture est ouverte
document.addEventListener('keydown', handleKeyCapture, true);

// ── Capture des boutons souris (molette, arrière, avant) ──

document.addEventListener('mousedown', (e) => {
    if (!capturingKey && !capturingCharKey) return;
    
    const mouseMap = { 1: 'Mouse3', 3: 'Mouse4', 4: 'Mouse5' };
    const key = mouseMap[e.button];
    if (!key) return;
    
    e.preventDefault();
    
    if (capturingKey) {
        config.keys = config.keys || {};
        config.keys[capturingKey.type] = key;
        window.api.saveConfig({ keys: config.keys });
        capturingKey.btn.textContent = formatKeyDisplay(key);
        capturingKey = null;
    }
    
    closeAllModals();
}, true);


// ── Conversion e.code → identifiant stocké ──
// Indépendant du layout AZERTY/QWERTY

function codeToStoredKey(code, fallbackKey) {
    if (/^F\d{1,2}$/.test(code)) return code;
    
    const numpadMap = {
        'Numpad0': 'num0', 'Numpad1': 'num1', 'Numpad2': 'num2', 'Numpad3': 'num3',
        'Numpad4': 'num4', 'Numpad5': 'num5', 'Numpad6': 'num6', 'Numpad7': 'num7',
        'Numpad8': 'num8', 'Numpad9': 'num9',
        'NumpadDecimal': 'numdec', 'NumpadAdd': 'numadd', 'NumpadSubtract': 'numsub',
        'NumpadMultiply': 'nummult', 'NumpadDivide': 'numdiv', 'NumpadEnter': 'Return'
    };
    if (numpadMap[code]) return numpadMap[code];
    
    const letterMatch = code.match(/^Key([A-Z])$/);
    if (letterMatch) return letterMatch[1];
    
    const digitMatch = code.match(/^Digit(\d)$/);
    if (digitMatch) return digitMatch[1];
    
    const specialMap = {
        'Space': 'Space', 'Enter': 'Return', 'Tab': 'Tab',
        'Backspace': 'Backspace', 'Delete': 'Delete', 'Insert': 'Insert',
        'Home': 'Home', 'End': 'End', 'PageUp': 'PageUp', 'PageDown': 'PageDown',
        'ArrowUp': 'Up', 'ArrowDown': 'Down', 'ArrowLeft': 'Left', 'ArrowRight': 'Right',
    };
    if (specialMap[code]) return specialMap[code];
    
    if (fallbackKey && fallbackKey.length === 1) return fallbackKey.toUpperCase();
    return fallbackKey || null;
}
