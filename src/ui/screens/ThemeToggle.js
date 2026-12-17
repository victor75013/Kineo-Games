/* --------------------------------------------------
   Fichier : src/ui/screens/ThemeToggle.js
   Rôle    : Bascule mode clair / mode sombre de l'accueil
-------------------------------------------------- */

const STORAGE_KEY = 'kineo-theme';

function savedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function setupThemeToggle(button) {
  const apply = theme => {
    document.documentElement.dataset.theme = theme;
    const dark = theme === 'dark';
    button.setAttribute('aria-pressed', String(dark));
    button.title = dark ? 'Passer en mode clair' : 'Passer en mode sombre';
  };

  apply(savedTheme());
  button.onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    apply(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sans stockage, le choix vaut pour cette session seulement.
    }
  };
}
