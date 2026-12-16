import crypto from 'crypto';

// Hachage des mots de passe avec scrypt (inclus dans Node, sans dépendance)
// Format stocké : scrypt$<sel hex>$<hash hex>
const PREFIXE = 'scrypt$';

export function estHache(stocke) {
    return typeof stocke === 'string' && stocke.startsWith(PREFIXE);
}

export function hacherMotDePasse(motDePasse) {
    const sel = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(String(motDePasse), sel, 64).toString('hex');
    return `${PREFIXE}${sel}$${hash}`;
}

export function verifierMotDePasse(motDePasse, stocke) {
    if (!estHache(stocke)) return false;
    const [, sel, hash] = stocke.split('$');
    const attendu = Buffer.from(hash, 'hex');
    const calcule = crypto.scryptSync(String(motDePasse ?? ''), sel, attendu.length);
    return crypto.timingSafeEqual(attendu, calcule);
}
