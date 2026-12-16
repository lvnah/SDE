import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Hauteur du planning = bas du panneau latéral (écrans larges).
 * Les lignes gardent une taille fixe ; une ligne de remplissage complète l'espace vide.
 * `actif` = false (plein écran) désactive le calcul ; `deps` relance la mesure.
 */
export default function usePlanningHauteur(actif, deps) {
    const asideRef = useRef(null);
    const grilleRef = useRef(null);
    const [hauteurGrille, setHauteurGrille] = useState(null);
    const [enteteGrille, setEnteteGrille] = useState(0);
    const [remplissageGrille, setRemplissageGrille] = useState(0);
    const [hauteurPanneau, setHauteurPanneau] = useState(null);

    useLayoutEffect(() => {
        const calculer = () => {
            const grille = grilleRef.current;
            if (!grille || !actif || window.innerWidth < 1024) {
                setHauteurGrille(null);
                setHauteurPanneau(null);
                setRemplissageGrille(0);
                return;
            }
                        // Toute la page (pied « Suivi désignations ESIOC » compris) tient dans la fenêtre, sans défilement
            const r = grille.getBoundingClientRect();
            const hautAbsolu = r.top + window.scrollY;
            // Espace réservé sous le contenu (pied de page, marges) : mesuré depuis le bas du <main>
            const main = grille.closest('main');
            const basContenu = (main ? main.getBoundingClientRect().bottom : r.bottom) + window.scrollY;
            const sousLaGrille = document.documentElement.scrollHeight - basContenu;
            const dispo = window.innerHeight - hautAbsolu - sousLaGrille;
            const thead = grille.querySelector('thead');
            const hEntete = thead ? thead.getBoundingClientRect().height : 0;
            const hauteur = Math.max(Math.floor(dispo), hEntete + 120);
            // Lignes à taille fixe : on complète la grille vide sous le dernier personnel
            const table = grille.querySelector('table');
            const filler = grille.querySelector('[data-remplissage]');
            const hTable = (table ? table.getBoundingClientRect().height : 0) - (filler ? filler.getBoundingClientRect().height : 0);
            const barre = grille.offsetHeight - grille.clientHeight;
            setRemplissageGrille(Math.max(0, Math.floor(hauteur - 2 - barre - hTable)));
            setEnteteGrille(hEntete);
            setHauteurGrille(hauteur);
            // Le panneau latéral s'arrête au même niveau que la grille (défilement interne si besoin)
            const aside = asideRef.current;
            setHauteurPanneau(aside ? Math.floor(r.top + hauteur - aside.getBoundingClientRect().top) : null);
        };
        calculer();
        const ro = new ResizeObserver(calculer);
        if (asideRef.current) ro.observe(asideRef.current);
        window.addEventListener('resize', calculer);
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', calculer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [actif, ...deps]);


    return { asideRef, grilleRef, hauteurGrille, hauteurPanneau, enteteGrille, remplissageGrille };
}
