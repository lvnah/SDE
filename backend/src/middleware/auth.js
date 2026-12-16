// Sessions en mémoire et contrôle d'accès (point unique pour toute l'API)

export const sessions = new Map();

const MSG_SESSION = 'Session expirée';
const MSG_ADMIN = 'Droits administrateur requis pour cette action.';

export const lireToken = (req) => req.headers.authorization?.replace('Bearer ', '') || null;
export const utilisateurDeLaRequete = (req) => sessions.get(lireToken(req)) || null;

/** Applique une modification à toutes les sessions ouvertes d'un utilisateur. */
export function majSessionsUtilisateur(userId, champs) {
  for (const u of sessions.values()) if (u.id === userId) Object.assign(u, champs);
}

/** Compte connecté requis ; expose l'utilisateur dans req.user. */
export function requireAuth(req, res, next) {
  const user = utilisateurDeLaRequete(req);
  if (!user) return res.status(401).json({ error: MSG_SESSION });
  req.user = user;
  next();
}

/** Lecture pour les comptes connectés, écriture (POST/PUT/PATCH/DELETE) réservée ADMIN. */
export function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.method !== 'GET' && req.user.role !== 'ADMIN') return res.status(403).json({ error: MSG_ADMIN });
    next();
  });
}

/** Route entièrement réservée aux administrateurs (lecture comprise). */
export function requireAdminTotal(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'ADMIN') return res.status(403).json({ error: MSG_ADMIN });
    next();
  });
}
