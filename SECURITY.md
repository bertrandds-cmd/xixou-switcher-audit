# 🛡️ Politique de sécurité

## Signaler une vulnérabilité

Si vous découvrez un problème de sécurité dans Xixou Switcher Retro :

1. **NE PAS** créer une issue publique
2. Contactez-nous sur [Discord](https://discord.gg/Z5zDqP7V4f) en message privé
3. Ou envoyez un message via [xixou.io](https://xixou.io)

Nous nous engageons à :
- Accuser réception sous 48h
- Corriger les vulnérabilités critiques sous 7 jours
- Créditer le rapporteur (sauf demande d'anonymat)

## Périmètre

Ce dépôt couvre le code de gestion des entrées clavier/souris.
Le code complet du logiciel n'est pas open source (voir [LICENSE](/LICENSE)).

## Ce que nous considérons comme vulnérabilité

- Capture de données non consentie (frappes, écran, réseau)
- Exfiltration de données vers un serveur tiers
- Exécution de code arbitraire
- Élévation de privilèges

## Ce qui n'est PAS une vulnérabilité

- `GetAsyncKeyState` qui détecte les touches configurées (comportement attendu)
- `SetForegroundWindow` qui change la fenêtre active (comportement attendu)
- `AttachThreadInput` temporaire pour le focus (technique Win32 standard)
