import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Dernier élément cliqué (bouton, barre du planning…) : la modale s'ouvre à côté de lui.
 * Écouté en phase de capture pour être enregistré avant l'ouverture de la modale.
 */
let dernierClic = null;
if (typeof document !== 'undefined') {
    document.addEventListener(
        'pointerdown',
        (e) => {
            const cible = e.target instanceof Element ? e.target.closest('button, a, [role="button"], td') || e.target : null;
            const r = cible?.getBoundingClientRect();
            dernierClic = r ? { x: r.left, y: r.top, largeur: r.width, hauteur: r.height, t: Date.now() } : null;
        },
        true
    );
}

const MARGE = 12;

/** Place le panneau sous l'élément cliqué (ou au-dessus s'il manque de place), toujours dans l'écran. */
function calculerPosition(ancre, panneau) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { width: l, height: h } = panneau;
    let left = ancre.x + ancre.largeur / 2 - l / 2;
    left = Math.min(Math.max(MARGE, left), vw - l - MARGE);
    let top = ancre.y + ancre.hauteur + 8;
    if (top + h > vh - MARGE) top = ancre.y - h - 8; // au-dessus
    if (top < MARGE) top = Math.max(MARGE, (vh - h) / 2); // trop grand : centré verticalement
    return { left: Math.max(MARGE, left), top };
}

/**
 * Fenêtre modale commune : fond assombri, fermeture au clic extérieur et à la touche Échap.
 * Centrée sur l'écran ; avec `aPositionner` (planning uniquement), s'ouvre près de l'élément cliqué.
 */
export default function Modal({ onClose, children, zIndex = 9999, className = '', aPositionner = false }) {
    const contenuRef = useRef(null);
    // L'ancre est figée à l'ouverture : seul un clic tout juste précédent compte
    const [ancre] = useState(() => (aPositionner && dernierClic && Date.now() - dernierClic.t < 1500 ? dernierClic : null));
    const [position, setPosition] = useState(null);

    useEffect(() => {
        if (!onClose) return undefined;
        const echap = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', echap);
        return () => document.removeEventListener('keydown', echap);
    }, [onClose]);

    useLayoutEffect(() => {
        if (!ancre || !contenuRef.current) return undefined;
        const placer = () => {
            // Premier élément réellement affiché (ignore p. ex. un <input type="file"> caché)
            const enfants = [...(contenuRef.current?.firstElementChild?.children || [])];
            const el = enfants.find((e) => e.getBoundingClientRect().width > 0);
            if (!el) return;
            const r = el.getBoundingClientRect();
            setPosition({ ...calculerPosition(ancre, r), largeur: r.width });
        };
        placer();
        window.addEventListener('resize', placer);
        return () => window.removeEventListener('resize', placer);
    }, [ancre]);

    const ancree = Boolean(ancre);

    return createPortal(
        <div
            className={`fixed inset-0 bg-black/40 ${ancree ? '' : 'flex items-center justify-center p-4'} ${className}`}
            style={{ zIndex }}
            onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
        >
            {ancree ? (
                <div
                    ref={contenuRef}
                    className="absolute max-h-[calc(100vh-24px)] overflow-y-auto"
                    style={{
                        left: position?.left ?? MARGE,
                        top: position?.top ?? MARGE,
                        // 1er rendu sur toute la largeur pour mesurer la taille naturelle du panneau, puis ajusté
                        width: position ? position.largeur : `calc(100vw - ${2 * MARGE}px)`,
                        visibility: position ? 'visible' : 'hidden'
                    }}
                >
                    <div className="flex justify-center">{children}</div>
                </div>
            ) : (
                children
            )}
        </div>,
        document.body
    );
}
