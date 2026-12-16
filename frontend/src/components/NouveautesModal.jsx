import { Sparkles, X } from 'lucide-react';
import Modal from './Modal';

import { NOUVEAUTES } from '../data/nouveautes';

export default function NouveautesModal({ onClose }) {

    return (
        <Modal onClose={onClose}>
            <div className="mask-modal bg-[#14151B] border border-white/[0.12] rounded-lg max-w-lg w-full max-h-[85vh] flex flex-col shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
                <div className="flex items-center justify-between gap-3 p-5 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-md bg-[var(--accent,#975bef)]/20 border border-white/[0.1] flex items-center justify-center">
                            <Sparkles className="w-4 h-4 text-purple-200" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-white leading-tight">Nouveautés</h3>
                            <p className="text-xs text-zinc-400">Dernières modifications de l’application</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="elastic-btn w-9 h-9 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer">
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="overflow-y-auto p-5 space-y-6">
                    {NOUVEAUTES.map((n, i) => (
                        <section key={n.version} className="space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-[11px] font-bold font-mono px-1.5 py-0.5 rounded border ${i === 0 ? 'bg-[#975bef]/20 border-[#975bef]/40 text-purple-200' : 'bg-white/[0.06] border-white/[0.1] text-zinc-300'}`}>
                                    v{n.version}
                                </span>
                                <h4 className="text-sm font-bold text-white">{n.titre}</h4>
                                <span className="ml-auto text-[11px] text-zinc-500 font-mono">{n.date}</span>
                            </div>
                            <ul className="space-y-1.5 pl-1">
                                {n.items.map((it) => (
                                    <li key={it} className="flex gap-2 text-xs text-zinc-300 leading-relaxed">
                                        <span className="mt-1.5 w-1 h-1 rounded-sm bg-zinc-500 shrink-0" />
                                        <span>{it}</span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ))}
                </div>
            </div>
        </Modal>
    );
}
