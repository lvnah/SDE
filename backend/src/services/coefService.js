import db from '../config/database.js';
import { aptitudeRequisePourGrade, istcAJour } from '../constants/grades.js';

function getJoursPresence(dateEntreeStr, dateReference = new Date()) {
  const entree = new Date(dateEntreeStr);
  const diffMs = dateReference - entree;
  const jours = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, jours);
}

export function calculerCoefficientsPersonnel(personnelId = null) {
  const types = db.prepare('SELECT * FROM types_designation WHERE actif = 1').all();

  const queryPerso = personnelId
    ? db.prepare('SELECT * FROM personnel WHERE id = ?').all(personnelId)
    : db.prepare('SELECT * FROM personnel').all();

  const statsStmt = db.prepare(`
    SELECT 
      personnel_id, 
      type_designation_id, 
      COUNT(*) as total,
      MAX(date_fin) as derniere_date
    FROM affectations
    WHERE statut = 'VALIDE'
    GROUP BY personnel_id, type_designation_id
  `);

  const statsMap = new Map();
  for (const row of statsStmt.all()) {
    statsMap.set(`${row.personnel_id}_${row.type_designation_id}`, {
      total: row.total,
      derniere_date: row.derniere_date
    });
  }

  return queryPerso.map((perso) => {
    const joursPresence = getJoursPresence(perso.date_entree_unite);
    const coefsParDesignation = {};
    let coefGeneral = 0;

    for (const type of types) {
      const stat = statsMap.get(`${perso.id}_${type.id}`) || { total: 0, derniere_date: null };
      const coef = (stat.total / joursPresence) * 365;

      coefsParDesignation[type.id] = {
        nom: type.nom,
        participations: stat.total,
        derniere_date: stat.derniere_date,
        coef: Number(coef.toFixed(4))
      };

      coefGeneral += coef * type.poids_coef;
    }

    return {
      ...perso,
      jours_presence: joursPresence,
      coef_general: Number(coefGeneral.toFixed(4)),
      coefs_details: coefsParDesignation
    };
  });
}

export function getPersonnelDesignable({ typeDesignationId, dateDebut, dateFin, avecExclus = false }) {
  const type = db.prepare('SELECT * FROM types_designation WHERE id = ?').get(typeDesignationId);
  if (!type) {
    throw new Error('Type de désignation introuvable.');
  }

  const gradesAutorises = JSON.parse(type.grades_autorises);
  let reglesGrades = {};
  try {
    reglesGrades = type.regles_grades_aptitudes
      ? typeof type.regles_grades_aptitudes === 'string'
        ? JSON.parse(type.regles_grades_aptitudes)
        : type.regles_grades_aptitudes
      : {};
  } catch {
    reglesGrades = {};
  }

  const indispos = db
    .prepare('SELECT DISTINCT personnel_id FROM indisponibilites WHERE date_debut <= ? AND date_fin >= ?')
    .all(dateFin, dateDebut)
    .map((r) => r.personnel_id);

  const dejaAffectes = db
    .prepare('SELECT DISTINCT personnel_id FROM affectations WHERE date_debut <= ? AND date_fin >= ?')
    .all(dateFin, dateDebut)
    .map((r) => r.personnel_id);

  const indisposSet = new Set(indispos);
  const affectesSet = new Set(dejaAffectes);
  const tousAvecCoefs = calculerCoefficientsPersonnel();

  // Raisons d'inéligibilité (vide = éligible)
  const raisonsExclusion = (p) => {
    const raisons = [];
    if (!gradesAutorises.includes(p.grade)) raisons.push('Grade non autorisé');
    if (indisposSet.has(p.id)) raisons.push('Indisponible');
    if (affectesSet.has(p.id)) raisons.push('Déjà désigné sur la période');
    if (type.req_istc === 1 && aptitudeRequisePourGrade(p.grade, reglesGrades.istc_min_grade) && !istcAJour(p, dateFin)) {
      raisons.push('ISTC manquant');
    }
    if (type.req_port_arme === 1 && aptitudeRequisePourGrade(p.grade, reglesGrades.port_arme_min_grade) && p.port_arme_valide !== 1) {
      raisons.push(p.port_arme_conclusion ? `Port d'arme : ${p.port_arme_conclusion}` : "Inapte au port d'arme");
    }
    if (type.req_vmp === 1 && aptitudeRequisePourGrade(p.grade, reglesGrades.vmp_min_grade) && p.vmp_valide !== 1) {
      raisons.push('VMP manquante');
    }
    return raisons;
  };

  const exclus = [];
  const eligibles = tousAvecCoefs.filter((p) => {
    const raisons = raisonsExclusion(p);
    if (raisons.length) exclus.push({ ...p, raisons });
    return raisons.length === 0;
  });

  eligibles.sort((a, b) => {
    if (a.coef_general !== b.coef_general) {
      return a.coef_general - b.coef_general;
    }

    const detailA = a.coefs_details[typeDesignationId] || { coef: 0, derniere_date: null };
    const detailB = b.coefs_details[typeDesignationId] || { coef: 0, derniere_date: null };

    if (detailA.coef !== detailB.coef) {
      return detailA.coef - detailB.coef;
    }

    if (!detailA.derniere_date && !detailB.derniere_date) {
      return a.date_entree_unite.localeCompare(b.date_entree_unite);
    }
    if (!detailA.derniere_date) return -1;
    if (!detailB.derniere_date) return 1;

    return detailA.derniere_date.localeCompare(detailB.derniere_date);
  });

  if (avecExclus) {
    exclus.sort((a, b) => a.nom.localeCompare(b.nom));
    return { eligibles, exclus };
  }
  return eligibles;
}