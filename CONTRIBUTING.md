# Contribuer

## Principe

`main` doit toujours être jouable. Personne ne pousse directement dessus :
on travaille sur une **branche courte** (quelques jours maximum) et on la fusionne
par **Pull Request**.

On ne crée pas de branche permanente par domaine (`da`, `logique`...) : les dossiers
séparent déjà les domaines (voir le tableau « Qui touche à quoi » du README).

## Nommage des branches

- `art/<sujet>` : DA, couleurs, assets (ex. `art/skin-joueur`)
- `logic/<sujet>` : logique de jeu (ex. `logic/nouveau-obstacle`)
- `ui/<sujet>` : interface et styles (ex. `ui/ecran-titre`)
- `content/<sujet>` : textes et titres (ex. `content/traduction-menu`)
- `fix/<sujet>` : correction de bug

## Workflow

```bash
git switch main && git pull
git switch -c art/skin-joueur
# ... travail, commits ...
git push -u origin art/skin-joueur
# puis ouvrir une Pull Request sur GitHub
```

Avant de commencer une tâche, faire `git pull` sur `main` ; pendant la tâche, 
récupérer régulièrement `main` (`git merge main`) pour éviter les gros conflits.

## Commits

Messages courts, à l'impératif, en français : « Ajoute l'obstacle mur »,
« Change la couleur du joueur ».

## Règles d'or

- Une couleur de la scène 3D ? → `src/theme.js`, pas dans le code de gameplay.
- Un texte visible ? → `content/texts.js`, pas dans le code.
- Une valeur de difficulté ? → `src/core/config.js`.
- Ne pas committer de fichiers générés ou système (voir `.gitignore`).
