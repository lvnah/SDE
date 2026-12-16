import express from 'express';
import db from '../config/database.js';

const router = express.Router();

// GET /api/departements
router.get('/', (req, res) => {
    try {
        const rows = db.prepare('SELECT * FROM departements WHERE actif = 1 ORDER BY acronyme ASC').all();
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/departements
router.post('/', (req, res) => {
    const acronyme = (req.body.acronyme || '').trim().toUpperCase();
    if (!acronyme) {
        return res.status(400).json({ error: 'Acronyme requis.' });
    }
    try {
        const existant = db.prepare('SELECT * FROM departements WHERE acronyme = ?').get(acronyme);
        if (existant) {
            db.prepare('UPDATE departements SET actif = 1 WHERE id = ?').run(existant.id);
            return res.status(201).json({ id: existant.id, acronyme });
        }
        const info = db.prepare('INSERT INTO departements (acronyme) VALUES (?)').run(acronyme);
        res.status(201).json({ id: info.lastInsertRowid, acronyme });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// PUT /api/departements/:id
router.put('/:id', (req, res) => {
    const nouveau = (req.body.acronyme || '').trim().toUpperCase();
    if (!nouveau) {
        return res.status(400).json({ error: 'Acronyme requis.' });
    }
    try {
        const ancien = db.prepare('SELECT acronyme FROM departements WHERE id = ?').get(req.params.id);
        if (!ancien) {
            return res.status(404).json({ error: 'Département introuvable.' });
        }

        const tx = db.transaction(() => {
            db.prepare('UPDATE departements SET acronyme = ? WHERE id = ?').run(nouveau, req.params.id);
            // Répercute automatiquement le renommage sur les personnels affectés à cet acronyme
            db.prepare('UPDATE personnel SET bureau = ? WHERE bureau = ?').run(nouveau, ancien.acronyme);
        });
        tx();

        res.json({ success: true });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// DELETE /api/departements/:id
router.delete('/:id', (req, res) => {
    try {
        db.prepare('UPDATE departements SET actif = 0 WHERE id = ?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

export default router;