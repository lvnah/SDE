import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Trash2, Loader2, Check, X } from 'lucide-react';
import { api } from '../../services/api';
import { formatDateFr } from '../../utils/date';
import DatePicker from '../DatePicker';
import Modal from '../Modal';

/** Détail d'une désignation : modification des dates, remplacement, validation, suppression. */
export default function DetailAffectationModal({ affectation, isAdmin, onClose, onRefresh, onValider, onSupprimer }) {
    const detailModal = affectation;
    const [datesEdit, setDatesEdit] = useState({ debut: affectation.date_debut, fin: affectation.date_fin });
    const [savingDates, setSavingDates] = useState(false);
    const [commentaire, setCommentaire] = useState(affectation.commentaire || '');
    const [commentaireEnregistre, setCommentaireEnregistre] = useState(affectation.commentaire || '');
    const [etatCommentaire, setEtatCommentaire] = useState('idle'); // idle | saving | saved
    const [erreurCommentaire, setErreurCommentaire] = useState('');
    const enregistrerCommentaire = async () => {
        setEtatCommentaire('saving');
        setErreurCommentaire('');
        try {
            const res = await api.updateCommentaire(affectation.id, commentaire);
            setCommentaireEnregistre(res.commentaire || '');
            setCommentaire(res.commentaire || '');
            setEtatCommentaire('saved');
            onRefresh?.();
            setTimeout(() => setEtatCommentaire('idle'), 1500);
        } catch (err) {
            setErreurCommentaire(err.message);
            setEtatCommentaire('idle');
        }
    };
    const [erreurDates, setErreurDates] = useState('');
    const [candidatsRemplacement, setCandidatsRemplacement] = useState([]);
    const [loadingCandidats, setLoadingCandidats] = useState(isAdmin && affectation.statut === 'BROUILLON');
    const [replacingId, setReplacingId] = useState(null);
    const [replacedId, setReplacedId] = useState(null);

    const enregistrerDates = async () => {
        if (!detailModal) return;
        if (!datesEdit.debut || !datesEdit.fin || datesEdit.fin < datesEdit.debut) {
            setErreurDates('La date de fin doit être postérieure ou égale à la date de début.');
            return;
        }
        setSavingDates(true);
        setErreurDates('');
        try {
            await api.updateAffectation(detailModal.id, { date_debut: datesEdit.debut, date_fin: datesEdit.fin });
            onClose();
            await onRefresh();
        } catch (err) {
            setErreurDates(err?.message || 'Modification impossible.');
        } finally {
            setSavingDates(false);
        }
    };

    // Recalcule les remplaçants disponibles selon les dates en cours d'édition
    useEffect(() => {
        if (!isAdmin || !detailModal || detailModal.statut !== 'BROUILLON' || !datesEdit.debut || !datesEdit.fin || datesEdit.fin < datesEdit.debut) return undefined;
        let annule = false;
        const t = setTimeout(async () => {
            setLoadingCandidats(true);
            try {
                const eligibles = await api.getEligibles({
                    type_designation_id: detailModal.type_designation_id,
                    date_debut: datesEdit.debut,
                    date_fin: datesEdit.fin
                });
                if (!annule) setCandidatsRemplacement(eligibles.filter((c) => c.id !== detailModal.personnel_id));
            } catch {
                if (!annule) setCandidatsRemplacement([]);
            } finally {
                if (!annule) setLoadingCandidats(false);
            }
        }, datesEdit.debut === detailModal.date_debut && datesEdit.fin === detailModal.date_fin ? 0 : 250);
        return () => {
            annule = true;
            clearTimeout(t);
        };
    }, [isAdmin, detailModal, datesEdit.debut, datesEdit.fin]);

    const confirmerRemplacement = async (nouveauPersonnelId) => {
        if (!detailModal) return;
        setReplacingId(nouveauPersonnelId);
        try {
            await api.updateAffectation(detailModal.id, {
                personnel_id: nouveauPersonnelId,
                ...(detailModal.statut === 'BROUILLON' ? { date_debut: datesEdit.debut, date_fin: datesEdit.fin } : {})
            });
            setReplacingId(null);
            setReplacedId(nouveauPersonnelId);
            setTimeout(async () => {
                onClose();
                await onRefresh();
            }, 260);
        } catch {
            setReplacingId(null);
        }
    };

    return (
                <Modal onClose={() => onClose()}>
                    <div className="mask-modal bg-[#14151B] border border-white/[0.12] rounded-lg max-w-lg w-full p-6 space-y-5 shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
                        <div className="flex justify-between items-start">
                            <div>
                                <span
                                    className={`text-xs font-bold px-3 py-1 rounded-md border ${detailModal.statut === 'BROUILLON'
                                        ? 'bg-[#975bef]/20 border-[#975bef]/40 text-purple-200'
                                        : 'bg-emerald-500/20 border-emerald-400/30 text-emerald-200'
                                        }`}
                                >
                                    {detailModal.statut === 'BROUILLON' ? 'En attente' : 'Validé'}
                                </span>
                                <h3 className="text-xl font-bold text-white mt-2.5">
                                    {detailModal.designation_nom}
                                </h3>
                                <p className="text-sm text-zinc-300 mt-0.5">
                                    Du {formatDateFr(detailModal.date_debut)} au {formatDateFr(detailModal.date_fin)} · Titulaire :{' '}
                                    <strong className="text-white">
                                        {detailModal.grade} {detailModal.nom} {detailModal.prenom} (
                                        {detailModal.bureau})
                                    </strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => onClose()}
                                className="elastic-btn w-10 h-10 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {isAdmin ? (
                            <div className="space-y-2">
                                <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300">Commentaire</label>
                                <textarea
                                    value={commentaire}
                                    onChange={(e) => setCommentaire(e.target.value)}
                                    maxLength={500}
                                    rows={2}
                                    placeholder="Ajouter un commentaire…"
                                    className="w-full rounded-md px-3 py-2 text-sm text-white bg-[#0B0B0F] border border-white/[0.1] resize-y focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                                />
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] text-rose-300">{erreurCommentaire}</span>
                                    {(commentaire.trim() !== commentaireEnregistre || etatCommentaire === 'saved') && (
                                        <div className="flex gap-2">
                                            {etatCommentaire !== 'saved' && (
                                                <button
                                                    type="button"
                                                    onClick={() => setCommentaire(commentaireEnregistre)}
                                                    className="h-8 px-3 rounded-md text-xs font-bold text-zinc-300 hover:text-white bg-white/[0.05] border border-white/[0.08] cursor-pointer"
                                                >
                                                    Annuler
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={enregistrerCommentaire}
                                                disabled={etatCommentaire !== 'idle'}
                                                className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-md text-xs font-bold text-white border border-white/20 cursor-pointer ${etatCommentaire === 'saved' ? 'bg-emerald-600' : 'bg-[#975bef] hover:bg-[#8647e6]'}`}
                                            >
                                                {etatCommentaire === 'saving' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                                                {etatCommentaire === 'saved' ? 'Enregistré' : 'Enregistrer'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            commentaireEnregistre && (
                                <p className="text-sm text-zinc-300 border-l-2 border-white/[0.12] pl-3 py-1 whitespace-pre-line">{commentaireEnregistre}</p>
                            )
                        )}

                        {isAdmin && detailModal.statut === 'BROUILLON' && (
                            <div className="space-y-2">
                                <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300">
                                    Modifier les dates :
                                </label>
                                <div className="flex flex-wrap items-end gap-2">
                                    <div className="flex-1 min-w-[150px]">
                                        <span className="block text-[11px] text-zinc-500 mb-1">Début</span>
                                        <DatePicker value={datesEdit.debut} finPlage={datesEdit.fin} onEffacerFin={() => setDatesEdit((d) => ({ ...d, fin: '' }))} onChange={(v) => setDatesEdit((d) => ({ ...d, debut: v }))} size="sm" />
                                    </div>
                                    <div className="flex-1 min-w-[150px]">
                                        <span className="block text-[11px] text-zinc-500 mb-1">Fin</span>
                                        <DatePicker value={datesEdit.fin} min={datesEdit.debut} debutPlage={datesEdit.debut} onChange={(v) => setDatesEdit((d) => ({ ...d, fin: v }))} size="sm" />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={enregistrerDates}
                                        disabled={savingDates || (datesEdit.debut === detailModal.date_debut && datesEdit.fin === detailModal.date_fin)}
                                        className="elastic-btn min-h-[36px] px-4 rounded-md text-xs font-bold bg-[#975bef] hover:bg-[#8547e0] border border-white/20 text-white cursor-pointer disabled:opacity-40 disabled:cursor-default"
                                    >
                                        {savingDates ? 'Enregistrement…' : 'Enregistrer'}
                                    </button>
                                </div>
                                {erreurDates && <p className="text-xs text-red-300">{erreurDates}</p>}
                            </div>
                        )}

                        {isAdmin && detailModal.statut === 'BROUILLON' && (
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300">
                                        Remplacer par un personnel disponible :
                                    </label>
                                </div>
                                <div className="max-h-52 overflow-y-auto border-y border-white/[0.08] divide-y divide-white/[0.07]">
                                    {loadingCandidats && candidatsRemplacement.length === 0 ? (
                                        <div className="p-3 space-y-2">
                                            <div className="h-10 bg-white/[0.06] rounded-md animate-pulse" />
                                            <div className="h-10 bg-white/[0.06] rounded-md animate-pulse" />
                                        </div>
                                    ) : candidatsRemplacement.length === 0 ? (
                                        <p className="p-5 text-sm text-zinc-400 text-center">
                                            Aucun autre personnel disponible sur cette période.
                                        </p>
                                    ) : (
                                        candidatsRemplacement.map((c) => {
                                            const isRep = replacingId === c.id;
                                            const isDone = replacedId === c.id;
                                            return (
                                                <div
                                                    key={c.id}
                                                    className="flex items-center justify-between p-3.5 hover:bg-white/[0.04] text-sm"
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <span className="px-2.5 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.1] text-xs font-bold text-white">
                                                            {c.grade}
                                                        </span>
                                                        <span className="font-bold text-white">
                                                            {c.nom} {c.prenom}
                                                        </span>
                                                        <span className="text-xs font-medium text-zinc-400">
                                                            ({c.bureau})
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-xs font-mono font-bold text-zinc-300">
                                                            {c.coef_general.toFixed(2)}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => confirmerRemplacement(c.id)}
                                                            disabled={isRep || isDone}
                                                            className={`elastic-btn relative min-h-[36px] flex items-center gap-1.5 text-xs font-bold border border-white/20 text-white px-4 py-1.5 rounded-md cursor-pointer ${isDone
                                                                ? 'bg-emerald-600'
                                                                : 'bg-[#975bef] hover:bg-[#8647e6]'
                                                                }`}
                                                        >
                                                            {isDone && (
                                                                <span className="pulse-ring absolute inset-0 rounded-[inherit] bg-emerald-400/45 pointer-events-none" />
                                                            )}
                                                            {isRep ? (
                                                                <Loader2
                                                                    key="spin"
                                                                    className="icon-morph w-3.5 h-3.5 animate-spin"
                                                                />
                                                            ) : isDone ? (
                                                                <Check
                                                                    key="done"
                                                                    className="icon-morph w-3.5 h-3.5 stroke-[3]"
                                                                />
                                                            ) : (
                                                                <RefreshCw key="rep" className="icon-morph w-3.5 h-3.5" />
                                                            )}
                                                            <span>{isDone ? 'Remplacé' : 'Remplacer'}</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-3 border-t border-white/[0.08]">
                            {isAdmin ? (
                                <button
                                    type="button"
                                    onClick={() => onSupprimer(detailModal.id)}
                                    className="elastic-btn min-h-[40px] flex items-center gap-1.5 text-xs font-bold text-rose-300 hover:text-white px-4 py-2 rounded-md bg-rose-500/10 hover:bg-rose-500/25 border border-rose-400/20 cursor-pointer"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    <span>Supprimer</span>
                                </button>
                            ) : (
                                <span />
                            )}

                            <div className="flex gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => onClose()}
                                    className="elastic-btn min-h-[40px] px-5 py-2 text-xs font-bold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] hover:text-white rounded-md cursor-pointer"
                                >
                                    Fermer
                                </button>
                                {isAdmin && detailModal.statut === 'BROUILLON' && (
                                    <button
                                        type="button"
                                        onClick={() => onValider([detailModal.id])}
                                        className="elastic-btn min-h-[40px] flex items-center gap-1.5 px-5 py-2 text-xs font-bold bg-[#975bef] hover:bg-[#8647e6] border border-white/25 text-white rounded-md cursor-pointer"
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>Valider</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </Modal>
    );
}
