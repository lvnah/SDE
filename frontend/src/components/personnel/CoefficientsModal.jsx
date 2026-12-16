import { X } from 'lucide-react';
import Modal from '../Modal';
import { formatDateFr } from '../../utils/date';

/** Détail du calcul des coefficients d’un personnel. */
const fmt = (d) => formatDateFr(d, '—');

export default function CoefficientsModal({ perso: coefDetailPerso, onClose }) {

    return (
                <Modal onClose={() => onClose()}>
                    <div className="mask-modal bg-[#14151B]/95 backdrop-blur-2xl border border-white/[0.12] rounded-lg max-w-md w-full p-6 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
                        <div className="flex justify-between items-start pb-2">
                            <div>
                                <h3 className="text-xl font-bold text-white">
                                    {coefDetailPerso.grade} {coefDetailPerso.nom} {coefDetailPerso.prenom}
                                </h3>
                                <p className="text-sm text-zinc-400">
                                    Présent depuis le {fmt(coefDetailPerso.date_entree_unite)} ({coefDetailPerso.jours_presence} jours)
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

                        <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
                            {Object.entries(coefDetailPerso.coefs_details || {}).map(([id, det]) => (
                                <div key={id} className="flex items-center justify-between px-4 py-3 text-sm">
                                    <div>
                                        <div className="font-bold text-white">{det.nom}</div>
                                        <div className="text-xs text-zinc-400">{det.participations} tour(s) validé(s)</div>
                                    </div>
                                    <span className="font-mono font-bold text-white">{det.coef.toFixed(2)}</span>
                                </div>
                            ))}
                        </div>

                        <div className="flex justify-between items-center bg-[#975bef]/20 border border-[#975bef]/40 px-4 py-3.5 rounded-lg">
                            <span className="text-sm font-bold text-purple-100">Coefficient Général</span>
                            <span className="font-mono text-base font-bold text-white">
                                {Number(coefDetailPerso.coef_general).toFixed(2)}
                            </span>
                        </div>
                    </div>
                </Modal>
    );
}
