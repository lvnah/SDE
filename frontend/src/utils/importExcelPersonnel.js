import * as XLSX from 'xlsx';
import { aujourdhuiISO } from './date';

export const FORMAT_EXCEL_ATTENDU = [
    {
        onglet: 'personnels',
        colonnes: ['Grade', 'Administré', 'Département', "Date d'arrivée"]
    },
    {
        onglet: 'Poics',
        colonnes: [
            'Nom',
            'Prénom',
            'Libellé du poic',
            'Date de réalisation sur ORCHESTRA',
            'Date de fin de validité sur ORCHESTRA',
            'Validité du poic'
        ]
    },
    {
        onglet: 'Aptitudes - OCA',
        colonnes: ['Nom', 'Prénom', "Type d'aptitude", 'Conclusion']
    }
];

function normaliserTexte(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u2018\u2019\u02bc`´]/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .toUpperCase();
}

function nettoyerDateExcel(val) {
    if (!val && val !== 0) return null;

    if (typeof val === 'number') {
        const parsed = XLSX.SSF.parse_date_code(val);
        if (parsed) {
            const m = String(parsed.m).padStart(2, '0');
            const d = String(parsed.d).padStart(2, '0');
            return `${parsed.y}-${m}-${d}`;
        }
    }

    const str = String(val).trim();
    const matchFR = str.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (matchFR) {
        return `${matchFR[3]}-${matchFR[2]}-${matchFR[1]}`;
    }
    const matchISO = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (matchISO) {
        return `${matchISO[1]}-${matchISO[2]}-${matchISO[3]}`;
    }
    return null;
}

function separerNomPrenom(administre) {
    const propre = String(administre || '').replace(/\s+/g, ' ').trim();
    const morceaux = propre.split(' ');
    if (morceaux.length === 1) {
        return { nom: morceaux[0].toUpperCase(), prenom: '' };
    }
    const noms = [];
    const prenoms = [];
    for (const mot of morceaux) {
        if (prenoms.length === 0 && mot === mot.toUpperCase() && /[A-ZÀ-Ÿ]/.test(mot)) {
            noms.push(mot);
        } else {
            prenoms.push(mot);
        }
    }
    if (noms.length === 0) {
        return { nom: morceaux[0].toUpperCase(), prenom: morceaux.slice(1).join(' ') };
    }
    return {
        nom: noms.join(' '),
        prenom: prenoms.join(' ')
    };
}

function trouverOngletStrict(workbook, nomExact) {
    const cible = normaliserTexte(nomExact);
    const nomTrouve = workbook.SheetNames.find((name) => normaliserTexte(name) === cible);
    return nomTrouve ? workbook.Sheets[nomTrouve] : null;
}

function lireFeuilleEtValiderColonnes(sheet, nomOnglet, colonnesRequises) {
    const matrice = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (!matrice.length) {
        throw new Error(`Import refusé : l'onglet « ${nomOnglet} » est vide.`);
    }

    const colonnesNormRequises = colonnesRequises.map(normaliserTexte);

    // Recherche de la ligne contenant les en-têtes attendus (gère les titres fusionnés en ligne 1 comme "Poics")
    let headerIdx = -1;
    let meilleurScore = 0;

    for (let i = 0; i < Math.min(10, matrice.length); i++) {
        const rowNorm = matrice[i].map(normaliserTexte);
        const score = colonnesNormRequises.filter((req) => rowNorm.includes(req)).length;
        if (score > meilleurScore) {
            meilleurScore = score;
            headerIdx = i;
        }
        if (score === colonnesNormRequises.length) {
            break;
        }
    }

    if (headerIdx === -1 || meilleurScore === 0) {
        throw new Error(
            `Import refusé : impossible de trouver les colonnes attendues dans l'onglet « ${nomOnglet} » (${colonnesRequises.join(', ')}).`
        );
    }

    const headersBruts = matrice[headerIdx].map((h) => String(h || '').trim());
    const headersNorm = headersBruts.map(normaliserTexte);

    const colonnesManquantes = colonnesRequises.filter(
        (col) => !headersNorm.includes(normaliserTexte(col))
    );

    if (colonnesManquantes.length > 0) {
        throw new Error(
            `Import refusé : colonne(s) manquante(s) dans l'onglet « ${nomOnglet} » : ${colonnesManquantes.join(', ')}.`
        );
    }

    const lignes = [];
    for (let r = headerIdx + 1; r < matrice.length; r++) {
        const rowArr = matrice[r];
        if (!rowArr || rowArr.every((cell) => String(cell || '').trim() === '')) continue;
        const obj = {};
        headersBruts.forEach((h, idx) => {
            if (h) obj[h] = rowArr[idx] !== undefined ? rowArr[idx] : '';
        });
        lignes.push(obj);
    }
    return lignes;
}

function getCol(row, nomCol) {
    const cible = normaliserTexte(nomCol);
    for (const [key, val] of Object.entries(row)) {
        if (normaliserTexte(key) === cible) return val;
    }
    return '';
}

function analyserPoics(lignes, aujourdhuiISO) {
    let istcEpaule = null;
    let istcPoing = null;
    for (const r of lignes) {
        const libellePoic = normaliserTexte(getCol(r, 'Libellé du poic'));
        const dateRealisationOrch = nettoyerDateExcel(getCol(r, 'Date de réalisation sur ORCHESTRA'));
        const dateFinOrch = nettoyerDateExcel(getCol(r, 'Date de fin de validité sur ORCHESTRA'));
        const validiteTexte = normaliserTexte(getCol(r, 'Validité du poic'));
        const estModuleValide =
            validiteTexte === 'VALIDE SUR ORCHESTRA' ||
            (validiteTexte !== 'INVALIDE' && Boolean(dateFinOrch && dateFinOrch >= aujourdhuiISO));
        const infoModule = { debut: dateRealisationOrch, fin: dateFinOrch, valide: estModuleValide };

        if (libellePoic.includes("QUALIF. ISTC MODULE DE BASE, ARME D'EPAULE")) {
            if (!istcEpaule || (dateFinOrch && dateFinOrch > (istcEpaule.fin || ''))) istcEpaule = infoModule;
        }
        if (libellePoic.includes('QUALIF. ISTC MODULE DE BASE, ARME DE POING')) {
            if (!istcPoing || (dateFinOrch && dateFinOrch > (istcPoing.fin || ''))) istcPoing = infoModule;
        }
    }
    return {
        istc_valide: istcEpaule?.valide && istcPoing?.valide ? 1 : 0,
        istc_epaule_debut: istcEpaule?.debut || null,
        istc_epaule_fin: istcEpaule?.fin || null,
        istc_epaule_valide: Boolean(istcEpaule?.valide),
        istc_poing_debut: istcPoing?.debut || null,
        istc_poing_fin: istcPoing?.fin || null,
        istc_poing_valide: Boolean(istcPoing?.valide)
    };
}

function analyserOca(lignes) {
    const lignesPortArme = lignes.filter((r) =>
        normaliserTexte(getCol(r, "Type d'aptitude")).includes("APTITUDE PORT D'ARMES")
    );
    const inapteTemporaire = lignesPortArme.some((r) =>
        normaliserTexte(getCol(r, 'Conclusion')).includes('INAPTE TEMPORAIRE A SERVIR')
    );
    // Inapte uniquement si la conclusion « APTITUDE PORT D'ARMES » indique « INAPTE TEMPORAIRE À SERVIR » ; apte sinon.
    // VMP valide dès qu'une ligne « Aptitude générale au service » est présente
    const vmpValide = lignes.some((r) =>
        normaliserTexte(getCol(r, "Type d'aptitude")).includes('APTITUDE GENERALE AU SERVICE')
    );
    return {
        vmp_valide: vmpValide ? 1 : 0,
        port_arme_valide: inapteTemporaire ? 0 : 1,
        port_arme_motif: inapteTemporaire ? 'INAPTE TEMPORAIRE À SERVIR' : 'Apte',
        port_arme_conclusion: inapteTemporaire ? 'INAPTE TEMPORAIRE À SERVIR' : null
    };
}

/**
 * Lit un classeur contenant une ou plusieurs des feuilles attendues
 * (« personnels », « Poics », « Aptitudes - OCA »). Les feuilles absentes sont ignorées.
 * - Les personnels de la feuille « personnels » sont créés ou mis à jour.
 * - Les lignes Poics / OCA mettent à jour les personnels déjà présents en base
 *   (ou listés dans la feuille « personnels »). Un nom/prénom inconnu bloque l'import.
 * Chaque ligne retournée indique les blocs de données fournis : identite, istc, portArme.
 */
export async function parserFichierPersonnelExcel(file, personnelExistant = []) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });

    const sheetPersonnels = trouverOngletStrict(workbook, 'personnels');
    const sheetPoics = trouverOngletStrict(workbook, 'Poics');
    const sheetOca = trouverOngletStrict(workbook, 'Aptitudes - OCA');

    if (!sheetPersonnels && !sheetPoics && !sheetOca) {
        throw new Error(
            `Import refusé : aucune feuille reconnue. Noms attendus : ${FORMAT_EXCEL_ATTENDU.map((f) => `« ${f.onglet} »`).join(', ')}. Feuilles trouvées : ${workbook.SheetNames.map((n) => `« ${n} »`).join(', ') || 'aucune'}.`
        );
    }

    const rowsPersonnels = sheetPersonnels
        ? lireFeuilleEtValiderColonnes(sheetPersonnels, 'personnels', FORMAT_EXCEL_ATTENDU[0].colonnes)
        : [];
    const rowsPoics = sheetPoics
        ? lireFeuilleEtValiderColonnes(sheetPoics, 'Poics', FORMAT_EXCEL_ATTENDU[1].colonnes)
        : [];
    const rowsOca = sheetOca
        ? lireFeuilleEtValiderColonnes(sheetOca, 'Aptitudes - OCA', FORMAT_EXCEL_ATTENDU[2].colonnes)
        : [];

    const aujourdhui = aujourdhuiISO();
    // Les noms / prénoms composés (espaces, tirets, apostrophes) sont comparés sans ces séparateurs.
    const compacter = (str) => normaliserTexte(str).replace(/[\s'-]/g, '');
    const cle = (nom, prenom) => `${compacter(nom)}|${compacter(prenom)}`;
    const cleComplete = (nom, prenom) => compacter(`${nom}${prenom}`);
    const resultat = new Map();

    // 1. Feuille « personnels » : identité complète
    for (const row of rowsPersonnels) {
        const administreBrut = String(getCol(row, 'Administré')).trim();
        if (!administreBrut) continue;
        const { nom, prenom } = separerNomPrenom(administreBrut);
        resultat.set(cle(nom, prenom), {
            nom,
            prenom,
            grade: String(getCol(row, 'Grade')).trim().toUpperCase(),
            bureau: String(getCol(row, 'Département')).trim().toUpperCase(),
            date_entree_unite: nettoyerDateExcel(getCol(row, "Date d'arrivée")) || aujourdhui,
            champs: { identite: true, istc: false, portArme: false }
        });
    }

    if (sheetPersonnels && resultat.size === 0 && !sheetPoics && !sheetOca) {
        throw new Error("Import refusé : aucune ligne de personnel renseignée dans l'onglet « personnels ».");
    }

    // 2. Feuilles Poics / OCA : rattachement par nom + prénom
    const existantsParCle = new Map(personnelExistant.map((p) => [cle(p.nom, p.prenom), p]));
    // Repli : même nom complet mais découpage nom / prénom différent (ex. « LE GALL » / « Jean Marc »)
    const parNomComplet = new Map();
    for (const p of personnelExistant) parNomComplet.set(cleComplete(p.nom, p.prenom), { cle: cle(p.nom, p.prenom), p });
    for (const [k, row] of resultat) parNomComplet.set(cleComplete(row.nom, row.prenom), { cle: k, p: row });
    const introuvables = new Map();
    const rattacher = (lignes, nomFeuille) => {
        const parAgent = new Map();
        for (const r of lignes) {
            const nom = String(getCol(r, 'Nom')).trim();
            const prenom = String(getCol(r, 'Prénom')).trim();
            if (!nom && !prenom) continue;
            let k = cle(nom, prenom);
            if (!resultat.has(k) && !existantsParCle.has(k)) {
                const repli = parNomComplet.get(cleComplete(nom, prenom));
                if (repli) k = repli.cle;
            }
            if (!resultat.has(k)) {
                const existant = existantsParCle.get(k);
                if (!existant) {
                    if (!introuvables.has(k)) introuvables.set(k, { nom: nom.toUpperCase(), prenom, feuilles: new Set() });
                    introuvables.get(k).feuilles.add(nomFeuille);
                    continue;
                }
                resultat.set(k, {
                    nom: existant.nom,
                    prenom: existant.prenom,
                    champs: { identite: false, istc: false, portArme: false }
                });
            }
            if (!parAgent.has(k)) parAgent.set(k, []);
            parAgent.get(k).push(r);
        }
        return parAgent;
    };

    const poicsParAgent = sheetPoics ? rattacher(rowsPoics, 'Poics') : new Map();
    const ocaParAgent = sheetOca ? rattacher(rowsOca, 'Aptitudes - OCA') : new Map();

    if (introuvables.size > 0) {
        const liste = [...introuvables.values()]
            .map((i) => `${i.nom} ${i.prenom} (${[...i.feuilles].join(', ')})`)
            .join(' ; ');
        const err = new Error(
            `Import refusé : ${introuvables.size} personnel(s) introuvable(s) : ${liste}. Créez-le(s) manuellement ou ajoutez une feuille « personnels » dans le fichier.`
        );
        err.introuvables = [...introuvables.values()].map((i) => ({ ...i, feuilles: [...i.feuilles] }));
        throw err;
    }

    // 3. Données ISTC / port d'armes pour chaque agent concerné
    for (const [k, row] of resultat) {
        if (sheetPoics && (poicsParAgent.has(k) || row.champs.identite)) {
            Object.assign(row, analyserPoics(poicsParAgent.get(k) || [], aujourdhui));
            row.champs.istc = true;
        }
        if (sheetOca && (ocaParAgent.has(k) || row.champs.identite)) {
            Object.assign(row, analyserOca(ocaParAgent.get(k) || []));
            row.champs.portArme = true;
        }
    }

    const lignes = [...resultat.values()];
    if (lignes.length === 0) {
        throw new Error('Import refusé : aucune donnée exploitable dans les feuilles reconnues.');
    }
    return lignes;
}
