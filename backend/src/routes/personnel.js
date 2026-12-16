import express from 'express';
import db from '../config/database.js';
import { calculerCoefficientsPersonnel } from '../services/coefService.js';

const router = express.Router();

// GET /api/personnel
router.get('/', (req, res) => {
  try {
    const liste = calculerCoefficientsPersonnel();
    res.json(liste);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/personnel
router.post('/', (req, res) => {
  const {
    nigend,
    nom,
    prenom,
    grade,
    bureau,
    email,
    date_entree_unite,
    istc_valide,
    istc_epaule_debut,
    istc_epaule_fin,
    istc_poing_debut,
    istc_poing_fin,
    port_arme_valide,
    vmp_valide,
    port_arme_conclusion
  } = req.body;

  try {
    const doublon = db
      .prepare(
        `SELECT id FROM personnel
         WHERE LOWER(TRIM(nom)) = LOWER(TRIM(?))
           AND LOWER(TRIM(prenom)) = LOWER(TRIM(?))
           AND date_entree_unite = ?`
      )
      .get(nom || '', prenom || '', date_entree_unite || '');

    if (doublon) {
      return res.status(409).json({
        error: `Ce personnel (${nom} ${prenom}, entrée le ${date_entree_unite}) existe déjà.`
      });
    }

    const info = db
      .prepare(
        `INSERT INTO personnel (
           nigend, nom, prenom, grade, bureau, email, date_entree_unite,
           istc_valide, istc_epaule_debut, istc_epaule_fin, istc_poing_debut, istc_poing_fin,
           port_arme_valide, vmp_valide, port_arme_conclusion
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        nigend || null,
        nom,
        prenom,
        grade,
        bureau,
        email || null,
        date_entree_unite,
        istc_valide ? 1 : 0,
        istc_epaule_debut || null,
        istc_epaule_fin || null,
        istc_poing_debut || null,
        istc_poing_fin || null,
        port_arme_valide ? 1 : 0,
        vmp_valide ? 1 : 0,
        port_arme_conclusion || null
      );
    res.status(201).json({ id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/personnel/:id
router.put('/:id', (req, res) => {
  const {
    nigend,
    nom,
    prenom,
    grade,
    bureau,
    email,
    date_entree_unite,
    istc_valide,
    istc_epaule_debut,
    istc_epaule_fin,
    istc_poing_debut,
    istc_poing_fin,
    port_arme_valide,
    vmp_valide,
    port_arme_conclusion
  } = req.body;

  try {
    db.prepare(
      `UPDATE personnel 
       SET nigend = ?, nom = ?, prenom = ?, grade = ?, bureau = ?, email = ?, 
           date_entree_unite = ?, istc_valide = ?,
           istc_epaule_debut = ?, istc_epaule_fin = ?, istc_poing_debut = ?, istc_poing_fin = ?,
           port_arme_valide = ?, vmp_valide = ?, port_arme_conclusion = ?
       WHERE id = ?`
    ).run(
      nigend || null,
      nom,
      prenom,
      grade,
      bureau,
      email || null,
      date_entree_unite,
      istc_valide ? 1 : 0,
      istc_epaule_debut || null,
      istc_epaule_fin || null,
      istc_poing_debut || null,
      istc_poing_fin || null,
      port_arme_valide ? 1 : 0,
      vmp_valide ? 1 : 0,
      port_arme_conclusion || null,
      req.params.id
    );
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/personnel/:id
router.delete('/:id', (req, res) => {
  try {
    // Suppression définitive : ses désignations et indisponibilités partent avec lui
    db.transaction((id) => {
      db.prepare('DELETE FROM affectations WHERE personnel_id = ?').run(id);
      db.prepare('DELETE FROM indisponibilites WHERE personnel_id = ?').run(id);
      db.prepare('DELETE FROM personnel WHERE id = ?').run(id);
    })(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/personnel/:id/indisponibilites
router.get('/:id/indisponibilites', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM indisponibilites WHERE personnel_id = ? ORDER BY date_debut DESC')
    .all(req.params.id);
  res.json(rows);
});

// POST /api/personnel/:id/indisponibilites
router.post('/:id/indisponibilites', (req, res) => {
  const { date_debut, date_fin, motif } = req.body;
  try {

    const info = db
      .prepare('INSERT INTO indisponibilites (personnel_id, date_debut, date_fin, motif) VALUES (?, ?, ?, ?)')
      .run(req.params.id, date_debut, date_fin, motif || 'Indisponible');
    res.status(201).json({ id: info.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/personnel/indisponibilites/:indispoId
router.delete('/indisponibilites/:indispoId', (req, res) => {
  db.prepare('DELETE FROM indisponibilites WHERE id = ?').run(req.params.indispoId);
  res.json({ success: true });
});

export default router;
