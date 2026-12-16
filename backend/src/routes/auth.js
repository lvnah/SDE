import express from 'express';
import crypto from 'crypto';
import db from '../config/database.js';
import { verifierMotDePasse } from '../services/passwordService.js';
import { sessions, lireToken, requireAuth, majSessionsUtilisateur } from '../middleware/auth.js';

const router = express.Router();


// POST /api/auth/login
router.post('/login', (req, res) => {
    const username = req.body.username?.trim().toLowerCase();
    const password = req.body.password?.trim();

    const ligne = db
        .prepare('SELECT id, username, password, role, nom_affiche, theme, preferences FROM users WHERE LOWER(username) = ?')
        .get(username);

    if (!ligne || !verifierMotDePasse(password, ligne.password)) {
        return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
    }

    const { password: _motDePasse, ...user } = ligne;
    try {
        user.preferences = JSON.parse(user.preferences || '{}');
    } catch {
        user.preferences = {};
    }

    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, user);

    res.json({ token, user });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
    const token = lireToken(req);
    if (token) sessions.delete(token);
    res.json({ success: true });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
});

// PUT /api/auth/theme : thème de couleur propre à l'utilisateur connecté
const THEMES_VALIDES = ['gris', 'bleu', 'vert', 'rouge', 'violet'];
router.put('/theme', requireAuth, (req, res) => {
    const { user } = req;
    const theme = req.body.theme;
    if (!THEMES_VALIDES.includes(theme)) return res.status(400).json({ error: 'Thème inconnu.' });
    db.prepare('UPDATE users SET theme = ? WHERE id = ?').run(theme, user.id);
    majSessionsUtilisateur(user.id, { theme });
    res.json({ theme });
});

// PUT /api/auth/preferences : préférences d'affichage propres à l'utilisateur connecté
const PREFS_VALIDES = {
    formeDesignations: (v) => v === 'arrondi' || v === 'rectangle',
    afficherBdd: (v) => typeof v === 'boolean',
    modeClair: (v) => typeof v === 'boolean',
    taillePolice: (v) => ['standard', 'grand'].includes(v)
};
router.put('/preferences', requireAuth, (req, res) => {
    const { user } = req;
    const maj = {};
    for (const [cle, valide] of Object.entries(PREFS_VALIDES)) {
        if (cle in (req.body || {})) {
            if (!valide(req.body[cle])) return res.status(400).json({ error: `Valeur invalide pour ${cle}.` });
            maj[cle] = req.body[cle];
        }
    }
    const preferences = { ...(user.preferences || {}), ...maj };
    db.prepare('UPDATE users SET preferences = ? WHERE id = ?').run(JSON.stringify(preferences), user.id);
    majSessionsUtilisateur(user.id, { preferences });
    res.json({ preferences });
});

export default router;