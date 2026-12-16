// Référentiel unique des grades et de leurs catégories (MDR / Sous-off / Off)

export const CATEGORIES_GRADES = [
    { id: 'MDR', label: 'MDR', grades: ['AVT', 'AV1', 'CAL', 'CCH'] },
    { id: 'SOFF', label: 'SOUS-OFF', grades: ['SGT', 'SCH', 'ADJ', 'ADC', 'MAJ'] },
    { id: 'OFF', label: 'OFF', grades: ['LTN', 'CNE', 'CDT', 'LCL', 'COL'] }
];

export const TOUS_LES_GRADES = CATEGORIES_GRADES.flatMap((c) => c.grades);

/** Rang hiérarchique (1 = AVT … 14 = COL, 0 = inconnu). */
export const rangGrade = (grade) => TOUS_LES_GRADES.indexOf(grade) + 1;

/** Identifiant de catégorie d'un grade : 'MDR' | 'SOFF' | 'OFF' | 'AUTRE'. */
export function categorieGrade(grade) {
    return CATEGORIES_GRADES.find((c) => c.grades.includes(grade))?.id || 'AUTRE';
}

export const ORDRE_CATEGORIES = [...CATEGORIES_GRADES.map((c) => c.id), 'AUTRE'];

export const LIBELLE_CATEGORIE = Object.fromEntries([
    ...CATEGORIES_GRADES.map((c) => [c.id, c.label]),
    ['AUTRE', 'Autres']
]);
