/**
 * Xixou Switcher Retro — CONNEXIONS RÉSEAU (extrait de main.js)
 * 
 * Ce fichier contient l'INTÉGRALITÉ du code qui accède au réseau.
 * 
 * RÉSUMÉ : l'application contacte UN SEUL serveur (hub.xixou.io)
 * pour 3 fonctions :
 *   1. Compteur "en ligne" (combien d'utilisateurs actifs)
 *   2. Annonces (maintenance, nouveautés)
 *   3. Vérification de mise à jour (numéro de version)
 * 
 * DONNÉES ENVOYÉES :
 *   - Un ID de session aléatoire (ex: "xs_k7f2m9a1lz5")
 *   - Le numéro de version (ex: "3.5.5")
 *   - C'est tout.
 * 
 * DONNÉES NON ENVOYÉES :
 *   ✗ Aucun nom de personnage
 *   ✗ Aucune frappe clavier
 *   ✗ Aucun identifiant Ankama / mot de passe
 *   ✗ Aucune donnée de jeu
 *   ✗ Aucune adresse IP stockée côté serveur
 * 
 * Version : 3.5.5
 */

const https = require('https');

const ONLINE_API_URL = 'https://hub.xixou.io';
let _onlineSessionId = null;
let _onlinePingTimer = null;
let _onlineCount = 0;


// ═══════════════════════════════════════════════════════════════════
// 1. SESSION ID (généré aléatoirement, aucun lien avec le compte)
// ═══════════════════════════════════════════════════════════════════

function getOnlineSessionId() {
    if (_onlineSessionId) return _onlineSessionId;
    if (config._onlineSessionId) {
        _onlineSessionId = config._onlineSessionId;
    } else {
        // ID aléatoire, PAS lié au compte Ankama
        _onlineSessionId = 'xs_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        config._onlineSessionId = _onlineSessionId;
    }
    return _onlineSessionId;
}


// ═══════════════════════════════════════════════════════════════════
// 2. PING "EN LIGNE" — seules données envoyées : id + version
//    Réponse : { count: 42 } (nombre d'utilisateurs en ligne)
// ═══════════════════════════════════════════════════════════════════

function pingOnlineNode() {
    const id = getOnlineSessionId();
    // ← VOICI L'URL EXACTE appelée :
    const url = `${ONLINE_API_URL}/ping?id=${id}&v=${APP_VERSION}`;
    // Exemple : https://hub.xixou.io/ping?id=xs_k7f2m9a1lz5&v=3.5.5
    // Rien d'autre n'est envoyé.
    https.get(url, { timeout: 5000 }, (res) => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => {
            try {
                const json = JSON.parse(data);
                _onlineCount = json.count || 1;
            } catch { _onlineCount = 1; }
            broadcastOnlineCount();
        });
    }).on('error', () => { _onlineCount = Math.max(_onlineCount, 1); });
}

function leaveOnlineNode() {
    if (!_onlineSessionId) return;
    const url = `${ONLINE_API_URL}/leave?id=${_onlineSessionId}`;
    https.get(url, { timeout: 3000 }, () => {}).on('error', () => {});
}

function startOnlinePing() {
    if (_onlinePingTimer) return;
    pingOnlineNode();
    _onlinePingTimer = setInterval(pingOnlineNode, 60000); // toutes les 60s
    checkHubAnnouncement();
    setInterval(checkHubAnnouncement, 5 * 60 * 1000);      // toutes les 5min
    checkHubVersion();
    setInterval(checkHubVersion, 10 * 60 * 1000);           // toutes les 10min
}

function stopOnlinePing() {
    if (_onlinePingTimer) { clearInterval(_onlinePingTimer); _onlinePingTimer = null; }
    leaveOnlineNode();
}


// ═══════════════════════════════════════════════════════════════════
// 3. ANNONCES — lecture seule, aucune donnée envoyée
// ═══════════════════════════════════════════════════════════════════

let _lastAnnouncementDate = null;

function checkHubAnnouncement() {
    const aUrl = `${ONLINE_API_URL}/announcement`;
    // GET simple, aucun paramètre utilisateur
    https.get(aUrl, { timeout: 5000 }, (res) => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => {
            try {
                const json = JSON.parse(data);
                if (!json.active) return;
                if (json.date === _lastAnnouncementDate) return;
                _lastAnnouncementDate = json.date;
                // Affiche l'annonce dans l'interface
                if (mainWindow && !mainWindow.isDestroyed()) {
                    mainWindow.webContents.send('hub-announcement', json);
                }
            } catch {}
        });
    }).on('error', () => {});
}


// ═══════════════════════════════════════════════════════════════════
// 4. MISE À JOUR — lecture seule, aucune donnée envoyée
// ═══════════════════════════════════════════════════════════════════

function checkHubVersion() {
    const vUrl = `${ONLINE_API_URL}/version`;
    // GET simple, aucun paramètre utilisateur
    https.get(vUrl, { timeout: 5000 }, (res) => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => {
            try {
                const json = JSON.parse(data);
                if (json.version && json.version !== APP_VERSION) {
                    if (mainWindow && !mainWindow.isDestroyed()) {
                        mainWindow.webContents.send('hub-update-available', {
                            version: json.version,
                            changelog: json.changelog,
                            download_url: json.download_url,
                            exe_url: json.exe_url
                        });
                    }
                }
            } catch {}
        });
    }).on('error', () => {});
}

function broadcastOnlineCount() {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('online-count', _onlineCount);
    }
}
