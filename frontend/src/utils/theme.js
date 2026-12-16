export const THEMES_DISPONIBLES = [
    {
        id: 'gris',
        nom: 'Gris (Défaut)',
        description: 'Thème noir et gris neutre à contraste élevé pour une lecture prolongée',
        pastille: '#52525b',
        bordure: '#a1a1aa'
    },
    {
        id: 'bleu',
        nom: 'Bleu',
        description: 'Accents bleu cobalt sur fond noir profond',
        pastille: '#2563eb',
        bordure: '#60a5fa'
    },
    {
        id: 'vert',
        nom: 'Vert',
        description: 'Accents vert émeraude sur fond noir',
        pastille: '#059669',
        bordure: '#34d399'
    },
    {
        id: 'rouge',
        nom: 'Rouge',
        description: 'Accents rouge carmin sur fond noir',
        pastille: '#dc2626',
        bordure: '#f87171'
    },
    {
        id: 'violet',
        nom: 'Violet',
        description: 'Accents violets sur fond noir',
        pastille: '#975bef',
        bordure: '#c084fc'
    }
];

const STORAGE_KEY = 'sde_app_theme';

export function getThemeActuel() {
    return localStorage.getItem(STORAGE_KEY) || 'gris';
}

export function appliquerTheme(themeId) {
    const valide = THEMES_DISPONIBLES.some((t) => t.id === themeId) ? themeId : 'gris';
    document.documentElement.setAttribute('data-theme', valide);
    localStorage.setItem(STORAGE_KEY, valide);
    return valide;
}

export function appliquerAffichage({ modeClair = false, taillePolice = 'standard' } = {}) {
    const html = document.documentElement;
    if (modeClair) html.setAttribute('data-mode', 'clair');
    else html.removeAttribute('data-mode');
    html.setAttribute('data-taille', taillePolice);
}
