import { createPortal } from 'react-dom';
import { formatDateFr, dureeJours } from '../../utils/date';

/** Infobulle de survol d'une désignation du planning (au-dessus, sinon en dessous de la barre). */
export default function InfobulleDesignation({ infobulle, style }) {
    const m = infobulle.mission;
    const jours = dureeJours(m.date_debut, m.date_fin);
    const enAttente = m.statut === 'BROUILLON';
    const largeur = 260;
    const gauche = Math.max(12, Math.min(infobulle.x - largeur / 2, window.innerWidth - largeur - 12));
    // Hauteur fixe : au-dessus de la désignation s'il y a la place, sinon en dessous
    const hauteurEstimee = 140 + (m.conflits?.length || 0) * 18;
    const auDessus = infobulle.haut - hauteurEstimee - 8 >= 8;
    const positionVerticale = auDessus
        ? { bottom: window.innerHeight - infobulle.haut + 8 }
        : { top: infobulle.bas + 8 };
    return createPortal(
        <div
            className="fixed z-[9000] pointer-events-none bg-[#14151B] border border-white/[0.12] rounded-lg shadow-[0_16px_40px_rgba(0,0,0,0.55)] overflow-hidden"
            style={{ left: gauche, ...positionVerticale, width: largeur, borderTop: `3px solid ${style.hex}` }}
        >
            <div className="px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white truncate">{m.designation_nom}</span>
                <span
                    className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold border ${enAttente
                        ? 'bg-[#975bef]/15 border-[#975bef]/35 text-purple-200'
                        : 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                        }`}
                >
                    {m.statut === 'APERCU' ? 'Aperçu' : enAttente ? 'En attente' : 'Validée'}
                </span>
            </div>
            <div className="px-3.5 pb-3 space-y-1 text-xs">
                <div className="font-semibold text-zinc-100">
                    <span className="font-mono text-zinc-400 mr-1.5">{m.grade}</span>
                    {m.nom} {m.prenom}
                </div>
                <div className="text-zinc-300 font-mono">
                    {formatDateFr(m.date_debut)} → {formatDateFr(m.date_fin)}
                </div>
                <div className="text-zinc-400">
                    {jours} jour{jours > 1 ? 's' : ''}
                </div>
                {m.conflits?.map((c) => (
                    <div key={c} className="text-red-300 font-semibold">⚠ {c}</div>
                ))}
                {m.commentaire && <div className="pt-1 text-zinc-300 italic line-clamp-2">« {m.commentaire} »</div>}
            </div>
        </div>,
        document.body
    );
}
