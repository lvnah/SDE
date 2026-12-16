// Calculs de calendrier propres au planning (semaines ISO, grille du mois)
import { formatDateFr, toISODateLocal } from './date';
import { nomFerie } from './feries';

export const JOURS_COURTS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function getLundiDeLaSemaine(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const jour = d.getDay() || 7;
    d.setDate(d.getDate() - (jour - 1));
    return d;
}

function getNumeroSemaineISO(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

export function getQuatreSemainesEnJours(premierDuMois) {
    const y = premierDuMois.getFullYear();
    const m = premierDuMois.getMonth();
    const nbJours = new Date(y, m + 1, 0).getDate();
    const jours = [];
    const semaines = [];

    // Toujours des semaines complètes : du lundi précédant le 1er au dimanche suivant le dernier jour
    const decalageDebut = (new Date(y, m, 1).getDay() + 6) % 7; // 0 = lundi
    const decalageFin = (7 - new Date(y, m, nbJours).getDay()) % 7; // 0 = dimanche
    for (let d = 1 - decalageDebut; d <= nbJours + decalageFin; d++) {
        const cur = new Date(y, m, d);
        const iso = toISODateLocal(cur);
        const dayOfWeek = cur.getDay();
        const numSem = getNumeroSemaineISO(cur);
        const semKey = `S${numSem}`;

        let semObj = semaines[semaines.length - 1];
        if (!semObj || semObj.key !== semKey) {
            semObj = {
                key: semKey,
                label: `S${String(numSem).padStart(2, '0')}`,
                debutIso: iso,
                finIso: iso,
                colSpan: 0
            };
            semaines.push(semObj);
        }
        semObj.finIso = iso;
        semObj.colSpan += 1;

        jours.push({
            iso,
            jourNom: JOURS_COURTS[dayOfWeek],
            numero: String(cur.getDate()).padStart(2, '0'),
            moisIdx: cur.getMonth(),
            horsMois: cur.getMonth() !== m,
            // Les jours fériés sont grisés comme les week-ends
            ferie: nomFerie(cur),
            isWeekend: dayOfWeek === 0 || dayOfWeek === 6 || Boolean(nomFerie(cur)),
            semaineIndex: semaines.length - 1
        });
    }

    semaines.forEach((s) => {
        s.plage = `${formatDateFr(s.debutIso)} - ${formatDateFr(s.finIso)}`;
    });

    return { jours, semaines };
}
