// Palette des désignations et style associé à une couleur

// Couleurs pastel (pas de teintes vives / néon)
export const COULEURS_PALES_DESIGNATION = [
    { id: 'bleu-pale', label: 'Bleu ciel pâle', hex: '#a9c7ea', bg: 'rgba(169, 199, 234, 0.22)', border: 'rgba(169, 199, 234, 0.45)' },
    { id: 'vert-sauge', label: 'Vert sauge pâle', hex: '#b5dcbf', bg: 'rgba(181, 220, 191, 0.22)', border: 'rgba(181, 220, 191, 0.45)' },
    { id: 'ambre-doux', label: 'Jaune sable pâle', hex: '#ece2a8', bg: 'rgba(236, 226, 168, 0.22)', border: 'rgba(236, 226, 168, 0.45)' },
    { id: 'peche-pale', label: 'Pêche pâle', hex: '#f1caa6', bg: 'rgba(241, 202, 166, 0.22)', border: 'rgba(241, 202, 166, 0.45)' },
    { id: 'rose-poudre', label: 'Rose poudré', hex: '#efbdc4', bg: 'rgba(239, 189, 196, 0.22)', border: 'rgba(239, 189, 196, 0.45)' },
    { id: 'lavande-pale', label: 'Lavande pâle', hex: '#cec0e8', bg: 'rgba(206, 192, 232, 0.22)', border: 'rgba(206, 192, 232, 0.45)' },
    { id: 'cyan-glace', label: 'Cyan glacé', hex: '#b1dbe1', bg: 'rgba(177, 219, 225, 0.22)', border: 'rgba(177, 219, 225, 0.45)' },
    { id: 'gris-perle', label: 'Gris perle', hex: '#d4d4d8', bg: 'rgba(212, 212, 216, 0.22)', border: 'rgba(212, 212, 216, 0.45)' },
    { id: 'menthe', label: 'Menthe', hex: '#bfe3d6', bg: 'rgba(191, 227, 214, 0.22)', border: 'rgba(191, 227, 214, 0.45)' },
    { id: 'turquoise', label: 'Turquoise doux', hex: '#a8d8d0', bg: 'rgba(168, 216, 208, 0.22)', border: 'rgba(168, 216, 208, 0.45)' },
    { id: 'pervenche', label: 'Pervenche', hex: '#b8c0ea', bg: 'rgba(184, 192, 234, 0.22)', border: 'rgba(184, 192, 234, 0.45)' },
    { id: 'glycine', label: 'Glycine', hex: '#dcc3e6', bg: 'rgba(220, 195, 230, 0.22)', border: 'rgba(220, 195, 230, 0.45)' },
    { id: 'framboise', label: 'Framboise pâle', hex: '#e8b4c8', bg: 'rgba(232, 180, 200, 0.22)', border: 'rgba(232, 180, 200, 0.45)' },
    { id: 'corail', label: 'Corail doux', hex: '#f0b9a8', bg: 'rgba(240, 185, 168, 0.22)', border: 'rgba(240, 185, 168, 0.45)' },
    { id: 'abricot', label: 'Abricot', hex: '#f3d2a2', bg: 'rgba(243, 210, 162, 0.22)', border: 'rgba(243, 210, 162, 0.45)' },
    { id: 'citron', label: 'Citron pâle', hex: '#eef0b0', bg: 'rgba(238, 240, 176, 0.22)', border: 'rgba(238, 240, 176, 0.45)' },
    { id: 'pistache', label: 'Pistache', hex: '#cfe3b0', bg: 'rgba(207, 227, 176, 0.22)', border: 'rgba(207, 227, 176, 0.45)' },
    { id: 'olive', label: 'Olive tendre', hex: '#d6d8b4', bg: 'rgba(214, 216, 180, 0.22)', border: 'rgba(214, 216, 180, 0.45)' },
    { id: 'sable', label: 'Sable', hex: '#e3d5bf', bg: 'rgba(227, 213, 191, 0.22)', border: 'rgba(227, 213, 191, 0.45)' },
    { id: 'ardoise', label: 'Ardoise claire', hex: '#bcc8d4', bg: 'rgba(188, 200, 212, 0.22)', border: 'rgba(188, 200, 212, 0.45)' }
];

// Anciennes couleurs vives encore en base → leur équivalent pastel
const ANCIENNES_COULEURS = {
    '#93c5fd': '#a9c7ea',
    '#86efac': '#b5dcbf',
    '#fde047': '#ece2a8',
    '#fdba74': '#f1caa6',
    '#fda4af': '#efbdc4',
    '#d8b4fe': '#cec0e8',
    '#67e8f9': '#b1dbe1'
};

/** Adoucit n'importe quelle couleur hex en pastel (saturation limitée, luminosité élevée). */
function pasteliser(hex) {
    const n = parseInt(hex.slice(1, 7), 16);
    if (Number.isNaN(n) || hex.length < 7) return hex;
    let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0;
    const l0 = (max + min) / 2;
    const d = max - min;
    if (d) {
        h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h *= 60;
    }
    const s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
    const s = Math.min(s0, 0.55), l = Math.max(l0, 0.78);
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}

export function getStyleCouleurDesignation(couleurHex) {
    const brut = String(couleurHex || '').toLowerCase();
    const hex = ANCIENNES_COULEURS[brut] || brut;
    const trouve = COULEURS_PALES_DESIGNATION.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
    if (trouve) return trouve;
    if (hex.startsWith('#')) {
        const doux = pasteliser(hex);
        return { hex: doux, bg: `${doux}33`, border: `${doux}73` };
    }
    return COULEURS_PALES_DESIGNATION[0];
}
