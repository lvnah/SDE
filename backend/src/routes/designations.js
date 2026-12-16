import express from 'express';
import db from '../config/database.js';

const router = express.Router();

// GET /api/designations
router.get('/', (req, res) => {
  try {
    const types = db.prepare('SELECT * FROM types_designation WHERE actif = 1').all();
    res.json(
      types.map((t) => ({
        ...t,
        couleur: t.couleur || '#93c5fd',
        regles_grades_aptitudes: t.regles_grades_aptitudes
          ? JSON.parse(t.regles_grades_aptitudes)
          : {},
        grades_autorises: t.grades_autorises
          ? JSON.parse(t.grades_autorises)
          : ['AVT', 'AV1', 'CAL', 'CCH', 'SGT', 'SCH']
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/designations
router.post('/', (req, res) => {
  const {
    nom,
    couleur,
    poids_coef,
    req_istc,
    req_port_arme,
    req_vmp,
    regles_grades_aptitudes,
    grades_autorises
  } = req.body;

  try {
    const info = db
      .prepare(
        `INSERT INTO types_designation (nom, couleur, poids_coef, req_istc, req_port_arme, req_vmp, regles_grades_aptitudes, grades_autorises)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        nom,
        couleur || '#93c5fd',
        poids_coef ?? 0.25,
        req_istc ? 1 : 0,
        req_port_arme ? 1 : 0,
        req_vmp ? 1 : 0,
        JSON.stringify(regles_grades_aptitudes || {}),
        JSON.stringify(grades_autorises || ['AVT', 'AV1', 'CAL', 'CCH', 'SGT', 'SCH'])
      );
    res.status(201).json({ id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/designations/:id
router.put('/:id', (req, res) => {
  const {
    nom,
    couleur,
    poids_coef,
    req_istc,
    req_port_arme,
    req_vmp,
    regles_grades_aptitudes,
    grades_autorises
  } = req.body;

  try {
    const existant = db.prepare('SELECT * FROM types_designation WHERE id = ?').get(req.params.id);
    if (!existant) {
      return res.status(404).json({ error: 'Désignation introuvable.' });
    }

    const gradesFinal = grades_autorises
      ? JSON.stringify(grades_autorises)
      : existant.grades_autorises;

    const reglesFinal = regles_grades_aptitudes !== undefined
      ? JSON.stringify(regles_grades_aptitudes)
      : existant.regles_grades_aptitudes;

    db.prepare(
      `UPDATE types_designation
       SET nom = ?, couleur = ?, poids_coef = ?, req_istc = ?, req_port_arme = ?, req_vmp = ?, regles_grades_aptitudes = ?, grades_autorises = ?
       WHERE id = ?`
    ).run(
      nom ?? existant.nom,
      couleur || existant.couleur || '#93c5fd',
      poids_coef ?? existant.poids_coef,
      req_istc !== undefined ? (req_istc ? 1 : 0) : existant.req_istc,
      req_port_arme !== undefined ? (req_port_arme ? 1 : 0) : existant.req_port_arme,
      req_vmp !== undefined ? (req_vmp ? 1 : 0) : existant.req_vmp,
      reglesFinal,
      gradesFinal,
      req.params.id
    );
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/designations/:id
router.delete('/:id', (req, res) => {
  try {
    db.prepare('UPDATE types_designation SET actif = 0 WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
