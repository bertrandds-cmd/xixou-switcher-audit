# 🔍 Xixou Switcher Retro — Audit de sécurité

[![Version](https://img.shields.io/badge/version-3.5.5-blue)](https://xixou.io)
[![License](https://img.shields.io/badge/license-Source%20Disponible-orange)](/LICENSE)
[![Discord](https://img.shields.io/badge/Discord-Rejoindre-5865F2)](https://discord.gg/Z5zDqP7V4f)

**Ce dépôt contient les parties critiques du code source de [Xixou Switcher Retro](https://xixou.io), publiées pour transparence.**

Xixou Switcher est un outil de multiboxing pour Dofus Rétro 1.29 qui permet de naviguer entre les fenêtres de jeu avec des raccourcis clavier. Ce dépôt publie **tout le code qui touche au clavier et à la souris** pour prouver qu'il n'y a aucun keylogger.

---

## ⚠️ Ce n'est PAS un keylogger

La crainte légitime : *"Ce programme intercepte mes touches, est-ce qu'il enregistre mes mots de passe ?"*

**Réponse courte : Non.**

**Réponse longue — lisez le code vous-même :**

| Fichier | Ce qu'il fait | Ce qu'il ne fait PAS |
|---------|--------------|---------------------|
| [`src/input-handling.js`](/src/input-handling.js) | Vérifie si F1/F2/etc. sont enfoncés via `GetAsyncKeyState` | N'enregistre aucune frappe, ne scanne pas toutes les touches |
| [`src/key-capture-ui.js`](/src/key-capture-ui.js) | Capture UNE touche quand l'utilisateur configure un raccourci | Ne capture rien pendant le jeu |
| [`src/preload.js`](/src/preload.js) | Bridge IPC sécurisé Electron (liste exhaustive des canaux) | Aucun canal ne transmet des frappes ou données personnelles |
| [`src/notification-monitor.ps1`](/src/notification-monitor.ps1) | Lit les notifications Dofus (tours de combat, MP) via WinRT | Ne lit aucune autre notification, ne stocke rien |
| [`src/network-connections.js`](/src/network-connections.js) | Ping `hub.xixou.io` (compteur en ligne + mises à jour) | N'envoie AUCUNE donnée personnelle, noms, ou frappes |

---

## 🔬 Comment vérifier

### 1. La détection de touches (`input-handling.js`, section 4)

```javascript
// VOICI LA SEULE LECTURE DE TOUCHE :
const state = user32.GetAsyncKeyState(b.vkCode) & 0xFFFF;
const isDown = (state & 0x8000) !== 0;
if (isDown && !b.wasDown) {
    b.fn(); // Exécute navigate() → change de fenêtre
}
```

`GetAsyncKeyState(vkCode)` retourne **1 bit** : la touche est-elle enfoncée (oui/non).
- On vérifie UNIQUEMENT les touches configurées par l'utilisateur (max 5-6 touches).
- On ne scanne PAS les 256 VK codes.
- Le résultat n'est JAMAIS stocké, loggé, ou transmis sur le réseau.

### 2. La capture de configuration (`key-capture-ui.js`)

La capture de touche n'est active QUE quand la modale "Appuyez sur une touche..." est ouverte. En dehors de cette modale, le listener `keydown` fait un `return` immédiat si `capturingKey` est `null`.

### 3. Le bridge IPC (`preload.js`)

Liste complète de tous les canaux de communication entre le renderer et le main process. Aucun ne transmet de frappes clavier. Les données échangées sont :
- Config (touches assignées, thème, etc.)
- Liste des fenêtres Dofus détectées
- Commandes de focus (`focusWindow(hwnd)`)

### 4. Le script PowerShell (`notification-monitor.ps1`)

Ce script tourne en arrière-plan pour détecter les notifications Windows de Dofus (tours de combat, messages privés, invitations). Il :
- Utilise `UserNotificationListener` (WinRT) pour lire les toasts Windows
- Filtre uniquement les notifications des apps "Dofus" / "java" / "Ankama"
- Émet des événements simples vers le main process : `COMBAT:NomPerso`, `MP:dest|sender|message`
- Active le mode "Ne pas déranger" pour masquer les popups visuels

**Ce qu'il ne fait PAS :** lire les notifications d'autres apps, accéder aux mots de passe, ou transmettre quoi que ce soit sur le réseau.

### 5. Les connexions réseau (`network-connections.js`)

L'application contacte **un seul serveur** : `hub.xixou.io`. Trois appels :

| Endpoint | Données envoyées | Réponse |
|----------|-----------------|---------|
| `/ping?id=xs_xxx&v=3.5.5` | ID aléatoire + version | `{ count: 42 }` |
| `/announcement` | Rien | Texte d'annonce |
| `/version` | Rien | `{ version: "3.5.5" }` |

**Aucun nom de personnage, aucune frappe, aucun identifiant Ankama n'est transmis.**

### 6. Les API Windows utilisées (`input-handling.js`, section 1)

Chaque fonction Win32 est documentée. Aucune n'accède au contenu des fenêtres :
- `GetAsyncKeyState` — état pressé/relâché d'UNE touche
- `SetForegroundWindow` — met une fenêtre au premier plan
- `EnumWindows` — liste les fenêtres ouvertes (titres uniquement)
- `AttachThreadInput` — nécessaire pour que SetForegroundWindow fonctionne

---

## 📦 Structure

```
├── LICENSE                        # Licence source disponible (usage personnel uniquement)
├── README.md                      # Ce fichier
├── SECURITY.md                    # Politique de signalement de vulnérabilités
└── src/
    ├── input-handling.js          # 🔑 Tout le code clavier/souris (extrait de main.js)
    ├── key-capture-ui.js          # 🖱️ Capture de touche dans l'UI (extrait de renderer.js)
    ├── preload.js                 # 🔒 Bridge IPC Electron (fichier complet, non modifié)
    ├── notification-monitor.ps1   # 📢 Script PowerShell notifications Dofus (fichier complet)
    └── network-connections.js     # 🌐 Toutes les connexions réseau (extrait de main.js)
```

### Ce qui n'est PAS dans ce dépôt

Le reste du code (UI, thèmes, notifications combat, dock, overlay, gestion des groupes, statistiques, etc.) n'est pas publié ici car il ne touche pas aux entrées utilisateur et n'est pas pertinent pour l'audit de sécurité.

---

## 🛡️ Signaler une vulnérabilité

Si vous trouvez un problème de sécurité, merci de le signaler de manière responsable via [Discord](https://discord.gg/Z5zDqP7V4f) ou en ouvrant une issue GitHub.

---

## 📥 Télécharger Xixou Switcher

Le logiciel complet est disponible sur **[xixou.io](https://xixou.io)**.

---

*Publié par [xixou.io](https://xixou.io) — Dofus Rétro 1.29 community tools*
