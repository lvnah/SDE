import { useState, useEffect } from 'react';
import { Check, X, Trash2, Plus, Loader2 } from 'lucide-react';
import { SqueletteLignes } from '../Squelette';
import Modal from '../Modal';
import { api } from '../../services/api';
import { formatDateFr } from '../../utils/date';

/** Gestion des indisponibilités d’un personnel. */
const fmt = (d) => formatDateFr(d, '—');

export default function IndispoModal({ perso, onClose, onRefresh }) {
    const indispoModalPerso = perso;
    const [indisposListe, setIndisposListe] = useState([]);
    const [loadingIndispos, setLoadingIndispos] = useState(true);
    const [indispoAddState, setIndispoAddState] = useState('idle');
    const [indispoForm, setIndispoForm] = useState({ date_debut: '', date_fin: '', motif: 'Stage / Formation' });

    useEffect(() => {
        let annule = false;
        const charger = async () => {
            try {
                const liste = await api.getIndispos(perso.id);
                if (!annule) setIndisposListe(liste);
            } catch {
                if (!annule) setIndisposListe([]);
            } finally {
                if (!annule) setLoadingIndispos(false);
            }
        };
        charger();
        return () => {
            annule = true;
        };
    }, [perso.id]);

    const handleAddIndispo = async (e) => {
        e.preventDefault();
        setIndispoAddState('saving');
        try {
            await api.addIndispo(indispoModalPerso.id, indispoForm);
            const liste = await api.getIndispos(indispoModalPerso.id);
            setIndisposListe(liste);
            setIndispoForm({ date_debut: '', date_fin: '', motif: 'Stage / Formation' });
            setIndispoAddState('saved');
            setTimeout(() => setIndispoAddState('idle'), 500);
            await onRefresh();
        } catch {
            setIndispoAddState('idle');
        }
    };

    const handleDeleteIndispo = async (id) => {
        await api.deleteIndispo(id);
        const liste = await api.getIndispos(indispoModalPerso.id);
        setIndisposListe(liste);
        await onRefresh();
    };

    return (
                <Modal onClose={() => onClose()}>
                    <div className="mask-modal bg-[#14151B]/95 backdrop-blur-2xl border border-white/[0.12] rounded-lg max-w-lg w-full p-6 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] max-h-[90vh] overflow-y-auto">
                        <div className="flex justify-between items-center pb-2">
                            <div>
                                <h3 className="text-xl font-bold text-white">
                                    Indisponibilités · {indispoModalPerso.grade} {indispoModalPerso.nom}
                                </h3>
                                <p className="text-sm text-zinc-400">
                                    Périodes d'exclusion automatique lors des désignations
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

                        <form
                            onSubmit={handleAddIndispo}
                            className="grid grid-cols-12 gap-2.5 items-end border-t border-white/[0.08] pt-3.5"
                        >
                            <div className="col-span-4">
                                <label className="block text-xs font-bold text-zinc-300 mb-1">Motif</label>
                                <select
                                    value={indispoForm.motif}
                                    onChange={(e) => setIndispoForm({ ...indispoForm, motif: e.target.value })}
                                    className="w-full min-h-[38px] rounded-md px-3 py-2 text-xs font-semibold text-white bg-white/[0.06] border border-white/[0.1] focus:outline-none"
                                >
                                    <option value="Permissions" className="text-white bg-[#14151B]">Permissions</option>
                                    <option value="Stage / Formation" className="text-white bg-[#14151B]">Stage / Formation</option>
                                    <option value="OPEX / MCD" className="text-white bg-[#14151B]">OPEX / MCD</option>
                                    <option value="Arrêt maladie / Inapte" className="text-white bg-[#14151B]">Arrêt maladie / Inapte</option>
                                    <option value="Mission extérieure" className="text-white bg-[#14151B]">Mission extérieure</option>
                                </select>
                            </div>
                            <div className="col-span-3">
                                <label className="block text-xs font-bold text-zinc-300 mb-1">Début</label>
                                <input
                                    type="date"
                                    required
                                    value={indispoForm.date_debut}
                                    onChange={(e) => setIndispoForm({ ...indispoForm, date_debut: e.target.value })}
                                    className="w-full min-h-[38px] rounded-md px-2.5 py-2 text-xs font-medium text-white bg-white/[0.06] border border-white/[0.1] focus:outline-none"
                                />
                            </div>
                            <div className="col-span-3">
                                <label className="block text-xs font-bold text-zinc-300 mb-1">Fin</label>
                                <input
                                    type="date"
                                    required
                                    min={indispoForm.date_debut}
                                    value={indispoForm.date_fin}
                                    onChange={(e) => setIndispoForm({ ...indispoForm, date_fin: e.target.value })}
                                    className="w-full min-h-[38px] rounded-md px-2.5 py-2 text-xs font-medium text-white bg-white/[0.06] border border-white/[0.1] focus:outline-none"
                                />
                            </div>
                            <div className="col-span-2">
                                <button
                                    type="submit"
                                    disabled={indispoAddState !== 'idle'}
                                    className={`elastic-btn relative w-full min-h-[38px] flex items-center justify-center py-2 border border-white/20 text-white rounded-md text-xs font-bold cursor-pointer ${indispoAddState === 'saved' ? 'bg-emerald-600' : 'bg-[#975bef] hover:bg-[#8647e6]'
                                        }`}
                                >
                                    {indispoAddState === 'saved' && (
                                        <span className="pulse-ring absolute inset-0 rounded-md bg-emerald-400/45 pointer-events-none" />
                                    )}
                                    {indispoAddState === 'saving' ? (
                                        <Loader2 key="spin" className="icon-morph w-4 h-4 animate-spin" />
                                    ) : indispoAddState === 'saved' ? (
                                        <Check key="ok" className="icon-morph w-4 h-4 stroke-[3]" />
                                    ) : (
                                        <Plus key="add" className="icon-morph w-4 h-4" />
                                    )}
                                </button>
                            </div>
                        </form>

                        <div className="max-h-52 overflow-y-auto divide-y divide-white/[0.07] border-y border-white/[0.08]">
                            {loadingIndispos ? (
                                <SqueletteLignes lignes={4} />
                            ) : indisposListe.length === 0 ? (
                                <p className="p-5 text-sm text-zinc-400 text-center">
                                    Aucune indisponibilité enregistrée.
                                </p>
                            ) : (
                                indisposListe.map((ind) => (
                                    <div key={ind.id} className="mask-reveal flex justify-between items-center px-4 py-3 text-xs hover:bg-white/[0.03]">
                                        <div>
                                            <span className="font-bold text-white">{ind.motif}</span>
                                            <span className="text-zinc-400 ml-2 font-mono">
                                                du {fmt(ind.date_debut)} au {fmt(ind.date_fin)}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteIndispo(ind.id)}
                                            className="elastic-btn text-rose-200 hover:text-white p-2 rounded-md bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/25 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </Modal>
    );
}
