import { aptitudeRequisePourGrade, istcAJour } from './aptitudes';

const chevauche = (a, b) => a.date_debut <= b.date_fin && b.date_debut <= a.date_fin;

/**
 * Conflits par désignation : indisponibilité, double désignation, aptitude manquante.
 * Retourne une Map id → [raisons].
 */
export function detecterConflits({ affectations, indisponibilites, personnel, designations }) {
    const persoParId = new Map(personnel.map((p) => [p.id, p]));
    const typeParId = new Map(designations.map((d) => [d.id, d]));
    const parPerso = new Map();
    for (const a of affectations) {
        if (!parPerso.has(a.personnel_id)) parPerso.set(a.personnel_id, []);
        parPerso.get(a.personnel_id).push(a);
    }
    const conflits = new Map();
    const ajouter = (id, raison) => {
        if (!conflits.has(id)) conflits.set(id, []);
        if (!conflits.get(id).includes(raison)) conflits.get(id).push(raison);
    };

    for (const a of affectations) {
        if (a.id === 'apercu') continue;
        for (const ind of indisponibilites) {
            if (ind.personnel_id === a.personnel_id && chevauche(a, ind)) ajouter(a.id, `Indisponible (${ind.motif})`);
        }
        for (const autre of parPerso.get(a.personnel_id) || []) {
            if (autre.id !== a.id && autre.id !== 'apercu' && chevauche(a, autre)) ajouter(a.id, `Déjà désigné : ${autre.designation_nom}`);
        }
        const p = persoParId.get(a.personnel_id);
        const t = typeParId.get(a.type_designation_id);
        if (!p || !t) continue;
        const r = t.regles_grades_aptitudes || {};
        if (t.req_istc === 1 && aptitudeRequisePourGrade(p.grade, r.istc_min_grade) && !istcAJour(p, a.date_fin)) ajouter(a.id, 'ISTC non valide');
        if (t.req_port_arme === 1 && aptitudeRequisePourGrade(p.grade, r.port_arme_min_grade) && p.port_arme_valide !== 1) ajouter(a.id, "Inapte au port d'arme");
        if (t.req_vmp === 1 && aptitudeRequisePourGrade(p.grade, r.vmp_min_grade) && p.vmp_valide !== 1) ajouter(a.id, 'VMP manquante');
    }
    return conflits;
}
