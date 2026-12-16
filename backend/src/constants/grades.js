// Référentiel unique des grades (du plus bas au plus haut)
export const TOUS_LES_GRADES = [
  'AVT', 'AV1', 'CAL', 'CCH',
  'SGT', 'SCH', 'ADJ', 'ADC', 'MAJ',
  'LTN', 'CNE', 'CDT', 'LCL', 'COL'
];

/** Une aptitude n'est exigée qu'à partir d'un grade minimum (si défini). */
export function aptitudeRequisePourGrade(grade, minGrade) {
  if (!minGrade) return true;
  const idxMin = TOUS_LES_GRADES.indexOf(minGrade);
  const idxGrade = TOUS_LES_GRADES.indexOf(grade);
  if (idxMin === -1 || idxGrade === -1) return true;
  return idxGrade >= idxMin;
}

/**
 * ISTC à jour : la case cochée suffit ; si des dates de fin sont renseignées,
 * elles priment (au moins un module Épaule ou Poing valide à la date donnée).
 */
export function istcAJour(p, dateRef) {
  const fins = [p.istc_epaule_fin, p.istc_poing_fin].filter(Boolean);
  const aDates = fins.length > 0 || p.istc_epaule_debut || p.istc_poing_debut;
  if (!aDates) return p.istc_valide === 1;
  return fins.some((fin) => fin >= dateRef);
}
