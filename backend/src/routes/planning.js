import express from 'express';
import db from '../config/database.js';
import { getPersonnelDesignable } from '../services/coefService.js';
import { formatDateFr } from '../utils/date.js';

const router = express.Router();

router.get('/', (req, res) => {
  const anneeRef = parseInt(req.query.annee, 10) || new Date().getFullYear();
  const dateMin = `${anneeRef - 2}-01-01`;
  const dateMax = `${anneeRef + 2}-12-31`;

  const affectations = db
    .prepare(
      `SELECT 
        a.id, a.date_debut, a.date_fin, a.statut, a.commentaire,
        a.type_designation_id, td.nom AS designation_nom, td.couleur AS designation_couleur,
        a.personnel_id, p.grade, p.nom, p.prenom, p.bureau
      FROM affectations a
      JOIN types_designation td ON a.type_designation_id = td.id
      JOIN personnel p ON a.personnel_id = p.id
      WHERE a.date_debut <= ? AND a.date_fin >= ?
      ORDER BY a.date_debut ASC, td.nom ASC`
    )
    .all(dateMax, dateMin);

  const indisponibilites = db
    .prepare(
      `SELECT id, personnel_id, date_debut, date_fin, motif
       FROM indisponibilites
       WHERE date_debut <= ? AND date_fin >= ?
       ORDER BY date_debut ASC`
    )
    .all(dateMax, dateMin);

  res.json({
    periode: { debut: dateMin, fin: dateMax, annee_reference: anneeRef },
    affectations,
    indisponibilites
  });
});

router.get('/eligibles', (req, res) => {
  const { type_designation_id, date_debut, date_fin, avec_exclus } = req.query;

  if (!type_designation_id || !date_debut || !date_fin) {
    return res.status(400).json({ error: 'Paramètres manquants.' });
  }

  try {
    const candidats = getPersonnelDesignable({
      typeDesignationId: Number(type_designation_id),
      dateDebut: date_debut,
      dateFin: date_fin,
      avecExclus: avec_exclus === '1'
    });
    res.json(candidats);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/affectations', (req, res) => {
  const { type_designation_id, personnel_id, date_debut, date_fin, commentaire } = req.body;
  const note = typeof commentaire === 'string' && commentaire.trim() ? commentaire.trim().slice(0, 500) : null;
  try {
    // Toujours créée « en attente » : la validation passe par la route dédiée (mise à jour des coefficients)
    const info = db
      .prepare(
        `INSERT INTO affectations (type_designation_id, personnel_id, date_debut, date_fin, statut, commentaire)
         VALUES (?, ?, ?, ?, 'BROUILLON', ?)`
      )
      .run(type_designation_id, personnel_id, date_debut, date_fin, note);
    res.status(201).json({ id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/affectations/:id', (req, res) => {
  const { personnel_id, date_debut, date_fin } = req.body;
  try {
    const aff = db.prepare('SELECT * FROM affectations WHERE id = ?').get(req.params.id);
    if (!aff) return res.status(404).json({ error: 'Désignation introuvable.' });

    const datesChangent = (date_debut && date_debut !== aff.date_debut) || (date_fin && date_fin !== aff.date_fin);
    if (datesChangent && aff.statut !== 'BROUILLON') {
      return res.status(400).json({ error: 'Les dates d’une désignation validée ne peuvent pas être modifiées.' });
    }

    if (personnel_id && Number(personnel_id) !== aff.personnel_id && aff.statut !== 'BROUILLON') {
      return res.status(400).json({ error: 'Une désignation validée ne peut pas être réattribuée : supprimez-la si nécessaire.' });
    }

    const debut = date_debut || aff.date_debut;
    const fin = date_fin || aff.date_fin;
    const persoId = personnel_id || aff.personnel_id;
    if (fin < debut) {
      return res.status(400).json({ error: 'La date de fin doit être postérieure ou égale à la date de début.' });
    }

    // Disponibilité de la personne sur la (nouvelle) période
    const absence = db
      .prepare('SELECT date_debut, date_fin, motif FROM indisponibilites WHERE personnel_id = ? AND date_debut <= ? AND date_fin >= ? LIMIT 1')
      .get(persoId, fin, debut);
    if (absence) {
      return res.status(409).json({
        error: `Personnel indisponible sur cette période (${absence.motif || 'absence'} du ${formatDateFr(absence.date_debut)} au ${formatDateFr(absence.date_fin)}).`
      });
    }
    const conflit = db
      .prepare(
        `SELECT a.date_debut, a.date_fin, td.nom FROM affectations a
         JOIN types_designation td ON td.id = a.type_designation_id
         WHERE a.personnel_id = ? AND a.id <> ? AND a.date_debut <= ? AND a.date_fin >= ? LIMIT 1`
      )
      .get(persoId, aff.id, fin, debut);
    if (conflit) {
      return res.status(409).json({
        error: `Personnel déjà désigné sur cette période (${conflit.nom} du ${formatDateFr(conflit.date_debut)} au ${formatDateFr(conflit.date_fin)}).`
      });
    }

    db.prepare('UPDATE affectations SET personnel_id = ?, date_debut = ?, date_fin = ? WHERE id = ?').run(persoId, debut, fin, aff.id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Commentaire modifiable quel que soit le statut (en attente ou validée)
router.patch('/affectations/:id/commentaire', (req, res) => {
  try {
    const aff = db.prepare('SELECT id FROM affectations WHERE id = ?').get(req.params.id);
    if (!aff) return res.status(404).json({ error: 'Désignation introuvable.' });
    const commentaire = String(req.body.commentaire ?? '').trim().slice(0, 500) || null;
    db.prepare('UPDATE affectations SET commentaire = ? WHERE id = ?').run(commentaire, aff.id);
    res.json({ success: true, commentaire });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/affectations/valider', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Aucune affectation sélectionnée.' });
  }

  const placeholders = ids.map(() => '?').join(',');
  db.prepare(`UPDATE affectations SET statut = 'VALIDE' WHERE id IN (${placeholders})`).run(...ids);
  res.json({ success: true, valides: ids.length });
});

router.delete('/affectations/:id', (req, res) => {
  db.prepare('DELETE FROM affectations WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
