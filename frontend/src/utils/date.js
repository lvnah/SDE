// Utilitaires de dates partagés. Format affiché : JJ/MM/AAAA ; format stocké : AAAA-MM-JJ.

export const MOIS_COURTS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEP', 'OCT', 'NOV', 'DÉC'];
export const MOIS_LONGS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

export function formatDateFr(dateStr, vide = '') {
    if (!dateStr) return vide;
    const [y, m, d] = String(dateStr).slice(0, 10).split('-');
    if (!y || !m || !d) return String(dateStr);
    return `${d}/${m}/${y}`;
}

/** Date locale au format AAAA-MM-JJ (sans décalage UTC). */
export function toISODateLocal(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export const aujourdhuiISO = () => toISODateLocal(new Date());

/** Nombre de jours inclusifs entre deux dates AAAA-MM-JJ. */
export function dureeJours(debut, fin) {
    if (!debut || !fin) return 0;
    return Math.round((new Date(`${fin}T00:00:00`) - new Date(`${debut}T00:00:00`)) / 86400000) + 1;
}
