import { X, CalendarDays, User, Users, CheckCircle2, Clock } from 'lucide-react';
import { getStyleCouleurDesignation } from '../constants/couleurs';
import { formatDateFr as formatFr, dureeJours } from '../utils/date';
import Modal from './Modal';

const nbJours = (a) => dureeJours(a.date_debut, a.date_fin);

/** Modale de détail d'une désignation (historique, panneau « En attente »). */
export default function DetailDesignationModal({ detail, onClose, personnel = [], designations = [], affectations = [] }) {
    if (!detail) return null;

        const style = getStyleCouleurDesignation(detail.designation_couleur);
        const typeDesig = designations.find((d) => d.id === detail.type_designation_id);
        const perso = personnel.find((p) => p.id === detail.personnel_id);
        const anneeDesig = (detail.date_debut || '').slice(0, 4);
        const memePersonne = affectations.filter(
            (x) => x.personnel_id === detail.personnel_id && (x.date_debut || '').startsWith(anneeDesig)
        );
        const coDesignes = affectations.filter(
            (x) =>
                x.id !== detail.id &&
                x.type_designation_id === detail.type_designation_id &&
                x.date_debut <= detail.date_fin &&
                x.date_fin >= detail.date_debut
        );
        const ligne = 'flex items-center justify-between gap-3 py-2 border-b border-white/[0.06] last:border-b-0 text-xs';
        return (
            <Modal onClose={onClose}>
                <div className="bg-[#14151B] border border-white/[0.12] rounded-lg w-full max-w-lg shadow-[0_24px_64px_rgba(0,0,0,0.75)] overflow-hidden" style={{ borderTop: `3px solid ${style.hex}` }}>
                    <div className="flex items-start justify-between gap-3 p-5 pb-3">
                        <div>
                            <div className="text-xs font-bold" style={{ color: style.hex }}>{detail.designation_nom}</div>
                            <h3 className="text-xl font-bold text-white mt-0.5">
                                {detail.grade} {detail.nom} {detail.prenom}
                            </h3>
                        </div>
                        <button type="button" onClick={() => onClose()} className="w-8 h-8 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer" title="Fermer">
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="px-5 pb-5 space-y-4">
                        <div className="divide-y divide-white/[0.06]">
                            <div className={ligne}>
                                <span className="text-zinc-400 inline-flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5" /> Période</span>
                                <span className="font-mono font-bold text-white">Du {formatFr(detail.date_debut)} au {formatFr(detail.date_fin)}</span>
                            </div>
                            <div className={ligne}>
                                <span className="text-zinc-400">Durée</span>
                                <span className="font-bold text-white">{nbJours(detail)} jour{nbJours(detail) > 1 ? 's' : ''}</span>
                            </div>
                            <div className={ligne}>
                                <span className="text-zinc-400">Statut</span>
                                {detail.statut === 'VALIDE' ? (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 font-bold">
                                        <CheckCircle2 className="w-3 h-3" /> Validé
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] font-bold">
                                        <Clock className="w-3 h-3" /> En attente
                                    </span>
                                )}
                            </div>
                            {typeDesig && (
                                <div className={ligne}>
                                    <span className="text-zinc-400">Poids dans le coef.</span>
                                    <span className="font-mono font-bold text-white">{Number(typeDesig.poids_coef ?? 1)}</span>
                                </div>
                            )}
                        </div>

                        <div className="divide-y divide-white/[0.06]">
                            <div className={ligne}>
                                <span className="text-zinc-400 inline-flex items-center gap-2"><User className="w-3.5 h-3.5" /> Département</span>
                                <span className="font-bold text-white">{detail.bureau || '—'}</span>
                            </div>
                            {perso && (
                                <>
                                    <div className={ligne}>
                                        <span className="text-zinc-400">Entrée dans l'unité</span>
                                        <span className="font-mono font-bold text-white">{formatFr(perso.date_entree_unite, '—')}</span>
                                    </div>
                                    <div className={ligne}>
                                        <span className="text-zinc-400">Coef. général</span>
                                        <span className="font-mono font-bold text-white">{Number(perso.coef_general ?? 0).toFixed(2)}</span>
                                    </div>
                                </>
                            )}
                            <div className={ligne}>
                                <span className="text-zinc-400">Désignations en {anneeDesig}</span>
                                <span className="font-bold text-white">{memePersonne.length}</span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 inline-flex items-center gap-2">
                                <Users className="w-3.5 h-3.5" /> Autres personnels sur la même période ({coDesignes.length})
                            </div>
                            {coDesignes.length === 0 ? (
                                <p className="text-xs text-zinc-500">Aucun autre personnel désigné.</p>
                            ) : (
                                <ul className="space-y-1">
                                    {coDesignes.map((x) => (
                                        <li key={x.id} className="flex items-center justify-between text-xs bg-[#0B0B0F] border border-white/[0.06] rounded-md px-3 py-1.5">
                                            <span className="font-bold text-white">{x.grade} {x.nom} {x.prenom}</span>
                                            <span className="font-mono text-zinc-400">{formatFr(x.date_debut)} → {formatFr(x.date_fin)}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>
            </Modal>
        );
}
