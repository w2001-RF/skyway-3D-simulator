# SKYWAY pour Windows (Electron)

Version de bureau hors ligne. `../index.html` reste la seule source du jeu : `scripts/prepare.js` en fait une copie dans `www/` où three.js, Trystero et les polices sont des fichiers locaux.

```
npm ci
npm start        # lance le jeu
npm run dist     # fabrique dist/SKYWAY-Installation-x.y.z.exe et SKYWAY-Portable-x.y.z.exe
```

Publier une version : changer `version` (`npm version 1.0.1 --no-git-tag-version`), adapter `RELEASE_NOTES.md`, commiter, puis

```
git tag desktop-v1.0.1
git push origin desktop-v1.0.1
```

GitHub Actions (`.github/workflows/desktop-release.yml`) fabrique les fichiers et crée la release.
