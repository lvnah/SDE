import { TOUS_LES_GRADES } from '../constants/grades';

/** Une aptitude n'est exigée qu'à partir d'un grade minimum (si défini). */
export function aptitudeRequisePourGrade(grade, minGrade) {
    if (!minGrade) return true;
    const iMin = TOUS_LES_GRADES.indexOf(minGrade);
    const iGrade = TOUS_LES_GRADES.indexOf(grade);
    if (iMin === -1 || iGrade === -1) return true;
    return iGrade >= iMin;
}

/** ISTC à jour : la case cochée suffit ; des dates de fin, si saisies, priment. */
export function istcAJour(p, dateRef) {
    const fins = [p.istc_epaule_fin, p.istc_poing_fin].filter(Boolean);
    const aDates = fins.length > 0 || p.istc_epaule_debut || p.istc_poing_debut;
    if (!aDates) return p.istc_valide === 1;
    return fins.some((fin) => fin >= dateRef);
}

/** Aptitudes datées (ISTC Épaule / Poing) qui expirent dans les `jours` prochains, ou déjà expirées depuis peu. */
export function expirationsAVenir(personnel, aujourdhui, jours = 30) {
    const limite = new Date(aujourdhui);
    limite.setDate(limite.getDate() + jours);
    const limiteIso = limite.toISOString().slice(0, 10);
    const liste = [];
    for (const p of personnel) {
        for (const [cle, libelle] of [['istc_epaule_fin', 'ISTC Épaule'], ['istc_poing_fin', 'ISTC Poing']]) {
            const fin = p[cle];
            if (fin && fin <= limiteIso) liste.push({ perso: p, aptitude: libelle, fin, expiree: fin < aujourdhui });
        }
    }
    return liste.sort((a, b) => a.fin.localeCompare(b.fin));
}
