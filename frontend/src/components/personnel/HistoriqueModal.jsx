import { useState, useMemo, useEffect } from 'react';
import { X, Calendar, CheckCircle2, Clock } from 'lucide-react';
import Modal from '../Modal';
import { api } from '../../services/api';
import { formatDateFr, dureeJours } from '../../utils/date';

/** Historique individuel (missions et indisponibilités) d’un personnel. */
const fmt = (d) => formatDateFr(d, '—');

export default function HistoriqueModal({ perso, affectations, onClose }) {
    const historiquePerso = perso;
    const [historiqueAnnee, setHistoriqueAnnee] = useState('TOUTES');
    const [historiqueIndispos, setHistoriqueIndispos] = useState([]);

    useEffect(() => {
        let annule = false;
        const charger = async () => {
            try {
                const liste = await api.getIndispos(perso.id);
                if (!annule) setHistoriqueIndispos(liste);
            } catch {
                if (!annule) setHistoriqueIndispos([]);
            }
        };
        charger();
        return () => {
            annule = true;
        };
    }, [perso.id]);

    const missionsDuPersonnel = useMemo(() => {
        if (!historiquePerso) return [];
        return affectations
            .filter((a) => a.personnel_id === historiquePerso.id)
            .filter((a) => historiqueAnnee === 'TOUTES' || a.date_debut.startsWith(historiqueAnnee))
            .sort((a, b) => b.date_debut.localeCompare(a.date_debut));
    }, [historiquePerso, affectations, historiqueAnnee]);

    const anneesHistoriquePerso = useMemo(() => {
        if (!historiquePerso) return [];
        const set = new Set();
        affectations
            .filter((a) => a.personnel_id === historiquePerso.id)
            .forEach((a) => set.add(a.date_debut.slice(0, 4)));
        return Array.from(set).sort((a, b) => Number(b) - Number(a));
    }, [historiquePerso, affectations]);

    return (
                <Modal onClose={() => onClose()}>
                    <div className="mask-modal bg-[#14151B]/95 backdrop-blur-2xl border border-white/[0.12] rounded-lg max-w-xl w-full p-6 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] max-h-[90vh] flex flex-col">
                        <div className="flex justify-between items-start pb-2 border-b border-white/[0.08]">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.1] text-xs font-bold text-white">
                                        {historiquePerso.grade}
                                    </span>
                                    <h3 className="text-xl font-bold text-white">
                                        {historiquePerso.nom} {historiquePerso.prenom}
                                    </h3>
                                </div>
                                <p className="text-xs text-zinc-400 mt-1">
                                    Département {historiquePerso.bureau} · Entrée unité le {fmt(historiquePerso.date_entree_unite)} · Coef. {Number(historiquePerso.coef_general).toFixed(2)}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                {anneesHistoriquePerso.length > 0 && (
                                    <select
                                        value={historiqueAnnee}
                                        onChange={(e) => setHistoriqueAnnee(e.target.value)}
                                        className="min-h-[36px] rounded-md px-3.5 py-1 text-xs font-bold text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none cursor-pointer"
                                    >
                                        <option value="TOUTES" className="bg-[#14151B]">Toutes années</option>
                                        {anneesHistoriquePerso.map((yr) => (
                                            <option key={yr} value={yr} className="bg-[#14151B]">{yr}</option>
                                        ))}
                                    </select>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onClose()}
                                    className="elastic-btn w-10 h-10 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="overflow-y-auto space-y-4 pr-1">
                            <div>
                                <div className="text-xs font-bold uppercase tracking-wider text-zinc-300 mb-2">
                                    Désignations effectuées ({missionsDuPersonnel.length})
                                </div>
                                <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
                                    {missionsDuPersonnel.length === 0 ? (
                                        <p className="p-6 text-sm text-zinc-400 text-center">
                                            Aucune désignation enregistrée pour ce personnel.
                                        </p>
                                    ) : (
                                        missionsDuPersonnel.map((m) => {
                                            const estValide = m.statut === 'VALIDE';
                                            const jours = Math.max(1, dureeJours(m.date_debut, m.date_fin));
                                            return (
                                                <div key={m.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                                                    <div>
                                                        <div className="text-sm font-bold text-white">{m.designation_nom}</div>
                                                        <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5 font-mono">
                                                            <Calendar className="w-3.5 h-3.5 text-purple-300" />
                                                            <span>
                                                                Du {fmt(m.date_debut)} au {fmt(m.date_fin)}
                                                            </span>
                                                            <span className="text-zinc-500">({jours} j)</span>
                                                        </div>
                                                    </div>

                                                    <span
                                                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-[11px] font-bold border ${estValide
                                                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                                                            : 'bg-[#975bef]/15 border-[#975bef]/35 text-purple-200'
                                                            }`}
                                                    >
                                                        {estValide ? (
                                                            <>
                                                                <CheckCircle2 className="w-3 h-3" />
                                                                <span>Validé</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Clock className="w-3 h-3" />
                                                                <span>En attente</span>
                                                            </>
                                                        )}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            {historiqueIndispos.length > 0 && (
                                <div>
                                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                                        Périodes d'indisponibilité ({historiqueIndispos.length})
                                    </div>
                                    <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
                                        {historiqueIndispos.map((ind) => (
                                            <div key={ind.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                                                <span className="font-bold text-zinc-200">{ind.motif}</span>
                                                <span className="font-mono text-zinc-400">
                                                    Du {fmt(ind.date_debut)} au {fmt(ind.date_fin)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </Modal>
    );
}
