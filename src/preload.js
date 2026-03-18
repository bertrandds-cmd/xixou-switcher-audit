/**
 * Xixou Switcher Rétro - Electron Edition
 * Preload Script - Bridge sécurisé
 */

const { contextBridge, ipcRenderer } = require('electron');

// Helper: safe IPC listener (removes previous before adding new)
function _safeOn(channel, cb) {
    ipcRenderer.removeAllListeners(channel);
    ipcRenderer.on(channel, cb);
}

// Exposer une API sécurisée au renderer
contextBridge.exposeInMainWorld('api', {
    // App info
    getAppInfo: () => ipcRenderer.invoke('get-app-info'),
    
    // Configuration
    getConfig: () => ipcRenderer.invoke('get-config'),
    saveConfig: (config) => ipcRenderer.invoke('save-config', config),
    
    // Fenêtres Dofus
    scanWindows: () => ipcRenderer.invoke('scan-windows'),
    focusWindow: (name) => ipcRenderer.invoke('focus-window', name),
    reorderWindows: (order) => ipcRenderer.invoke('reorder-windows', order),
    
    // Activation
    toggleActive: (active) => ipcRenderer.invoke('toggle-active', active),
    isRunning: () => ipcRenderer.invoke('is-running'),
    
    // Personnages
    setMainChar: (name) => ipcRenderer.invoke('set-main-char', name),
    setCharConfig: (name, config) => ipcRenderer.invoke('set-char-config', { name, charConfig: config }),
    
    // Overlay
    showOverlay: () => ipcRenderer.invoke('show-overlay'),
    hideOverlay: () => ipcRenderer.invoke('hide-overlay'),
    setOverlayPosition: (x, y) => ipcRenderer.invoke('set-overlay-position', { x, y }),
    setOverlayScale: (scale) => ipcRenderer.invoke('set-overlay-scale', scale),
    
    // Topmost
    setDofusTopmost: (topmost) => ipcRenderer.invoke('set-dofus-topmost', topmost),
    
    // Alerte déconnexion
    setAlertDisconnect: (enabled) => ipcRenderer.invoke('set-alert-disconnect', enabled),
    setAfkAlertSound: (enabled) => ipcRenderer.invoke('set-afk-alert-sound', enabled),
    setMpNotifSound: (enabled) => ipcRenderer.invoke('set-mp-notif-sound', enabled),
    setPerformanceMode: (enabled) => ipcRenderer.invoke('set-performance-mode', enabled),
    setPerfMinimize: (enabled) => ipcRenderer.invoke('set-perf-minimize', enabled),
    setAutoSwitchCombat: (enabled) => ipcRenderer.invoke('set-auto-switch-combat', enabled),
    setFlashMode: (enabled) => ipcRenderer.invoke('set-flash-mode', enabled),
    setHideNotifications: (enabled) => ipcRenderer.invoke('set-hide-notifications', enabled),
    setSaveMpMessages: (enabled) => ipcRenderer.invoke('set-save-mp-messages', enabled),
    openMpWindow: () => ipcRenderer.invoke('open-mp-window'),
    onCharDisconnected: (callback) => {
        _safeOn('char-disconnected', (event, name) => callback(name));
    },
    onCombatMonitorStatus: (callback) => {
        _safeOn('combat-monitor-status', (event, data) => callback(data));
    },
    onDofusMpReceived: (callback) => {
        _safeOn('dofus-mp-received', (event, data) => callback(data));
    },
    
    // Mises à jour
    checkUpdates: (silent) => ipcRenderer.invoke('check-updates', silent),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    
    // Stats
    getStats: () => ipcRenderer.invoke('get-stats'),
    getSessionHistory: () => ipcRenderer.invoke('get-session-history'),
    resetStats: () => ipcRenderer.invoke('reset-stats'),
    
    // Groupes
    getGroups: () => ipcRenderer.invoke('get-groups'),
    saveGroup: (group) => ipcRenderer.invoke('save-group', group),
    deleteGroup: (groupId) => ipcRenderer.invoke('delete-group', groupId),
    renameGroup: (id, name) => ipcRenderer.invoke('rename-group', { id, name }),
    loadGroup: (groupId) => ipcRenderer.invoke('load-group', groupId),
    
    // Tutorial & discord
    markTutorialSeen: (key) => ipcRenderer.invoke('mark-tutorial-seen', key),
    getTutorialSeen: (key) => ipcRenderer.invoke('get-tutorial-seen', key),
    markDiscordShown: () => ipcRenderer.invoke('mark-discord-shown'),

    // Dock
    showDock: () => ipcRenderer.invoke('show-dock'),
    hideDock: () => ipcRenderer.invoke('hide-dock'),
    saveDockConfig: (d) => ipcRenderer.invoke('save-dock-config', d),
    requestDockData: () => ipcRenderer.invoke('request-dock-data'),
    resizeDock: (w, h) => ipcRenderer.invoke('resize-dock', { w, h }),

    // Social switch
    setSocialSwitch: (s) => ipcRenderer.invoke('set-social-switch', s),
    onSocialNotification: (cb) => _safeOn('social-notification', (e, d) => cb(d)),

    // Combat Groups
    getCombatGroups: () => ipcRenderer.invoke('get-combat-groups'),
    saveCombatGroup: (g) => ipcRenderer.invoke('save-combat-group', g),
    deleteCombatGroup: (id) => ipcRenderer.invoke('delete-combat-group', id),
    setActiveCombatGroup: (id) => ipcRenderer.invoke('set-active-combat-group', id),

    // Flash settings
    saveFlashSettings: (s) => ipcRenderer.invoke('save-flash-settings', s),
    pauseFlash: (ms) => ipcRenderer.invoke('pause-flash', ms),

    // Ready All (Prêt All)
    saveReadySettings: (s) => ipcRenderer.invoke('save-ready-settings', s),
    triggerReadyAll: () => ipcRenderer.invoke('trigger-ready-all'),
    onReadyAllResult: (cb) => _safeOn('ready-all-result', (e, d) => cb(d)),

    // Dock events
    onDockUpdate: (cb) => _safeOn('dock-update', (e, d) => cb(d)),
    clearMpLogs: (charName) => ipcRenderer.invoke('clear-mp-logs', charName),

    // Fenêtre
    minimizeToTray: () => ipcRenderer.invoke('minimize-to-tray'),
    exportConfig: () => ipcRenderer.invoke('export-config'),
    exportCombat: () => ipcRenderer.invoke('export-combat'),
    exportMp: () => ipcRenderer.invoke('export-mp'),
    exportStats: () => ipcRenderer.invoke('export-stats'),
    importConfig: () => ipcRenderer.invoke('import-config'),
    openLogs: () => ipcRenderer.invoke('open-logs'),
    showMainWindow: () => ipcRenderer.invoke('show-main-window'),
    minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
    closeApp: () => ipcRenderer.invoke('close-app'),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
    simulateSocialNotif: (payload) => ipcRenderer.invoke('simulate-social-notif', payload),
    
    // Événements
    onConfigUpdated: (callback) => _safeOn('config-updated', (event, config) => callback(config)),
    onDebugLog: (callback) => _safeOn('debug-log', (event, msg) => callback(msg)),
    onWindowsUpdated: (callback) => _safeOn('windows-updated', (event, windows) => callback(windows)),
    onUpdateCheckResult: (callback) => _safeOn('update-check-result', (event, data) => callback(data)),
    onUpdateCheckError: (callback) => _safeOn('update-check-error', (event, error) => callback(error)),
    onUpdateStatus: (callback) => _safeOn('update-status', (event, data) => callback(data)),
    onUpdateReady: (callback) => _safeOn('update-ready', (event, data) => callback(data)),
    
    // Overlay specific
    onUpdateOverlay: (callback) => _safeOn('update-overlay', (event, data) => callback(data)),
    overlayFocusWindow: (name) => ipcRenderer.invoke('overlay-focus-window', name),
    overlayToggleExclude: (name) => ipcRenderer.invoke('overlay-toggle-exclude', name),
    overlayTogglePin: (name) => ipcRenderer.invoke('overlay-toggle-pin', name),
    focusOnly: (name) => ipcRenderer.invoke('focus-only', name),
    overlaySetMain: (name) => ipcRenderer.invoke('overlay-set-main', name),
    overlayDragEnd: (x, y) => ipcRenderer.invoke('overlay-drag-end', { x, y }),
    setOverlayOpacity: (opacity) => ipcRenderer.invoke('set-overlay-opacity', opacity),
    setOverlayClickthrough: (enabled) => ipcRenderer.invoke('set-overlay-clickthrough', enabled),
    
    // Online counter (from Node.js)
    onOnlineCount: (callback) => _safeOn('online-count', (event, count) => callback(count)),
    
    // Hub announcements & updates
    onHubAnnouncement: (callback) => _safeOn('hub-announcement', (event, data) => callback(data)),
    onHubUpdateAvailable: (callback) => _safeOn('hub-update-available', (event, data) => callback(data))
});
