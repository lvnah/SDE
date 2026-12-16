/**
 * Import d'un fichier texte de planning, une désignation par ligne :
 * Nom Prénom <TAB> Date de début <TAB> Date de fin <TAB> Désignation
 */

const normaliser = (str) =>
    String(str || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toUpperCase();

/** Compare les noms sans espaces, tirets ni apostrophes (noms composés). */
const compacter = (str) => normaliser(str).replace(/[\s'’`-]/g, '');

/** Lit le fichier en UTF-8, ou en Windows-1252 s'il vient d'un export Windows. */
export async function lireFichierTexte(file) {
    const buffer = await file.arrayBuffer();
    const utf8 = new TextDecoder('utf-8').decode(buffer);
    if (!utf8.includes('\uFFFD')) return utf8.replace(/^\uFEFF/, '');
    return new TextDecoder('windows-1252').decode(buffer);
}

/** JJ/MM/AAAA, JJ/MM/AA, JJ-MM-AAAA, JJ.MM.AAAA ou AAAA-MM-JJ → AAAA-MM-JJ (null si invalide). */
export function lireDate(val) {
    const str = String(val || '').trim();
    let a, m, j;
    const fr = str.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
    const iso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (fr) [j, m, a] = [Number(fr[1]), Number(fr[2]), Number(fr[3].length === 2 ? `20${fr[3]}` : fr[3])];
    else if (iso) [a, m, j] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    else return null;
    const d = new Date(Date.UTC(a, m - 1, j));
    if (d.getUTCFullYear() !== a || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== j) return null;
    return `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
}

/**
 * Analyse le texte et renvoie une ligne par désignation, avec `erreurs` (vide = importable).
 */
export function analyserPlanningTxt(texte, { personnel, designations, affectations, indisponibilites = [] }) {
    const parNom = new Map();
    for (const p of personnel) {
        for (const cle of [compacter(`${p.nom}${p.prenom}`), compacter(`${p.prenom}${p.nom}`)]) {
            if (!parNom.has(cle)) parNom.set(cle, []);
            if (!parNom.get(cle).includes(p)) parNom.get(cle).push(p);
        }
    }
    const typeParNom = new Map(designations.map((d) => [compacter(d.nom), d]));
    const dejaPrises = affectations.map((a) => ({ ...a }));
    const lignes = [];

    texte.split(/\r?\n/).forEach((brut, i) => {
        if (!brut.trim()) return;
        const cols = brut.split('\t').map((c) => c.trim());
        // Ligne d'en-tête éventuelle
        if (lignes.length === 0 && !lireDate(cols[1]) && /date/i.test(brut)) return;

        const [nomComplet = '', debutBrut = '', finBrut = '', ...resteDesignation] = cols;
        const designationBrute = resteDesignation.filter(Boolean).join(' ');
        const ligne = { numero: i + 1, nomComplet, debutBrut, finBrut, designationBrute, erreurs: [] };

        if (cols.length < 4) {
            ligne.erreurs.push('4 colonnes attendues, séparées par des tabulations');
            lignes.push(ligne);
            return;
        }

        const candidats = parNom.get(compacter(nomComplet)) || [];
        if (candidats.length === 0) ligne.erreurs.push('Personnel introuvable');
        else if (candidats.length > 1) ligne.erreurs.push('Plusieurs personnels portent ce nom');
        else ligne.perso = candidats[0];

        ligne.date_debut = lireDate(debutBrut);
        ligne.date_fin = lireDate(finBrut);
        if (!ligne.date_debut) ligne.erreurs.push(`Date de début invalide (${debutBrut || 'vide'})`);
        if (!ligne.date_fin) ligne.erreurs.push(`Date de fin invalide (${finBrut || 'vide'})`);
        if (ligne.date_debut && ligne.date_fin && ligne.date_fin < ligne.date_debut) {
            ligne.erreurs.push('Date de fin avant la date de début');
        }

        ligne.type = typeParNom.get(compacter(designationBrute));
        if (!ligne.type) ligne.erreurs.push(`Désignation inconnue (${designationBrute || 'vide'})`);

        if (ligne.erreurs.length === 0) {
            const { perso, date_debut: debut, date_fin: fin } = ligne;
            const absence = indisponibilites.find(
                (x) => x.personnel_id === perso.id && x.date_debut <= fin && x.date_fin >= debut
            );
            if (absence) ligne.erreurs.push(`Indisponible (${absence.motif || 'absence'})`);
            const conflit = dejaPrises.find(
                (a) => a.personnel_id === perso.id && a.date_debut <= fin && a.date_fin >= debut
            );
            if (conflit) {
                ligne.erreurs.push(conflit.depuisFichier ? `Chevauche la ligne ${conflit.depuisFichier}` : 'Déjà désigné sur cette période');
            }
            if (ligne.erreurs.length === 0) {
                dejaPrises.push({ personnel_id: perso.id, date_debut: debut, date_fin: fin, depuisFichier: ligne.numero });
            }
        }
        lignes.push(ligne);
    });

    return lignes;
}
