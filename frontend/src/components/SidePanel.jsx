import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Panneau latéral droit réutilisable (formulaires, fiches).
 * - `onSubmit` fourni → le panneau est un <form>.
 * - `bloquant` = false → la page reste visible et utilisable derrière (ex. aperçu sur le planning).
 * - `entete` remplace l'en-tête standard (titre / sous-titre).
 */
export default function SidePanel({
    titre,
    sousTitre,
    entete,
    onClose,
    onSubmit,
    footer,
    children,
    largeur = 440,
    bloquant = true
}) {
    useEffect(() => {
        const echap = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', echap);
        return () => document.removeEventListener('keydown', echap);
    }, [onClose]);

    const Conteneur = onSubmit ? 'form' : 'aside';

    return createPortal(
        <div
            className={`fixed inset-0 z-[9400] ${bloquant ? 'bg-black/30' : 'pointer-events-none'}`}
            onMouseDown={bloquant ? (e) => e.target === e.currentTarget && onClose() : undefined}
        >
            <Conteneur
                onSubmit={onSubmit}
                style={{ width: largeur }}
                className="fiche-panel pointer-events-auto absolute right-0 top-0 h-full max-w-[94vw] bg-[#14151B] border-l border-white/[0.1] shadow-[0_0_40px_rgba(0,0,0,0.5)] flex flex-col"
            >
                <header className="p-5 border-b border-white/[0.08] flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        {entete || (
                            <>
                                <h3 className="text-lg font-bold text-white truncate">{titre}</h3>
                                {sousTitre && <div className="text-xs text-zinc-400 mt-0.5">{sousTitre}</div>}
                            </>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        title="Fermer (Échap)"
                        className="elastic-btn w-9 h-9 shrink-0 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </header>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>

                {footer && <footer className="p-4 border-t border-white/[0.08] flex justify-end gap-2.5">{footer}</footer>}
            </Conteneur>
        </div>,
        document.body
    );
}
