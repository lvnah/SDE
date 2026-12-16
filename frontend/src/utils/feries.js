import { toISODateLocal } from './date';

/** Jours fériés en France métropolitaine pour une année : Map iso → nom. */
const cache = new Map();

export function joursFeries(annee) {
    if (cache.has(annee)) return cache.get(annee);
    // Dimanche de Pâques (algorithme de Meeus/Jones/Butcher)
    const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const moisPaques = Math.floor((h + l - 7 * m + 114) / 31) - 1;
    const jourPaques = ((h + l - 7 * m + 114) % 31) + 1;
    const paques = (decalage) => toISODateLocal(new Date(annee, moisPaques, jourPaques + decalage));
    const fixe = (mois, jour) => toISODateLocal(new Date(annee, mois - 1, jour));

    const feries = new Map([
        [fixe(1, 1), 'Jour de l’An'],
        [paques(1), 'Lundi de Pâques'],
        [fixe(5, 1), 'Fête du Travail'],
        [fixe(5, 8), 'Victoire 1945'],
        [paques(39), 'Ascension'],
        [paques(50), 'Lundi de Pentecôte'],
        [fixe(7, 14), 'Fête nationale'],
        [fixe(8, 15), 'Assomption'],
        [fixe(11, 1), 'Toussaint'],
        [fixe(11, 11), 'Armistice 1918'],
        [fixe(12, 25), 'Noël']
    ]);
    cache.set(annee, feries);
    return feries;
}

/** Nom du jour férié pour une date (objet Date), ou null. */
export const nomFerie = (date) => joursFeries(date.getFullYear()).get(toISODateLocal(date)) || null;
