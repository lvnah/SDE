import { useEffect, useMemo, useRef, useState } from 'react';
import DetailDesignationModal from './DetailDesignationModal';
import { formatDateFr as formatFr } from '../utils/date';
import { Plus, History, Clock, ChevronDown } from 'lucide-react';
import ConfigView from './ConfigView';
import { getStyleCouleurDesignation } from '../constants/couleurs';
import CategorieHistoriqueView from './CategorieHistoriqueView';
import { useApp } from '../contexts/useApp';



/**
 * Page « Suivi global des désignations » :
 * en-tête d'actions, panneau des désignations en attente,
 * désignations configurées (gauche) et historique par catégorie (droite).
 */
export default function SuiviView() {
    const {
        isAdmin,
        personnel,
        designations,
        departements,
        affectations,
        chargerDonnees: onRefresh,
        ouvrirCreation: onOpenNewDesignation
    } = useApp();
    const [detail, setDetail] = useState(null);
    const [attenteOuvert, setAttenteOuvert] = useState(false);
    const attenteRef = useRef(null);

    // Désignations en attente de validation : rangées dans un panneau à part
    const enAttente = useMemo(
        () => affectations.filter((a) => a.statut === 'BROUILLON').sort((a, b) => (a.date_debut || '').localeCompare(b.date_debut || '')),
        [affectations]
    );
    const valides = useMemo(() => affectations.filter((a) => a.statut !== 'BROUILLON'), [affectations]);

    useEffect(() => {
        if (!attenteOuvert) return undefined;
        const fermer = (e) => {
            if (attenteRef.current && !attenteRef.current.contains(e.target)) setAttenteOuvert(false);
        };
        const echap = (e) => e.key === 'Escape' && setAttenteOuvert(false);
        document.addEventListener('mousedown', fermer);
        document.addEventListener('keydown', echap);
        return () => {
            document.removeEventListener('mousedown', fermer);
            document.removeEventListener('keydown', echap);
        };
    }, [attenteOuvert]);

    return (
        <div className="space-y-5">
            {/* En-tête */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">Suivi global des désignations</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <div ref={attenteRef} className="relative">
                        <button
                            type="button"
                            onClick={() => setAttenteOuvert((o) => !o)}
                            disabled={enAttente.length === 0}
                            title={enAttente.length === 0 ? 'Aucune désignation en attente' : 'Voir les désignations en attente de validation'}
                            className={`elastic-btn min-h-[40px] inline-flex items-center gap-2 px-3.5 rounded-md text-xs font-bold border cursor-pointer disabled:cursor-default ${enAttente.length > 0
                                ? 'bg-[#975bef]/15 border-[#975bef]/35 text-purple-200 hover:bg-[#975bef]/25'
                                : 'bg-white/[0.03] border-white/[0.08] text-zinc-500'
                                }`}
                        >
                            <Clock className="w-4 h-4" />
                            <span>En attente</span>
                            <span className={`min-w-[22px] px-1.5 py-0.5 rounded text-[11px] font-mono ${enAttente.length > 0 ? 'bg-[#975bef]/30 text-purple-100' : 'bg-white/[0.06]'}`}>
                                {enAttente.length}
                            </span>
                            {enAttente.length > 0 && <ChevronDown className={`w-3.5 h-3.5 transition-transform ${attenteOuvert ? 'rotate-180' : ''}`} />}
                        </button>

                        {attenteOuvert && enAttente.length > 0 && (
                            <div className="absolute right-0 top-full mt-2 z-50 w-[360px] max-w-[calc(100vw-2rem)] bg-[#14151B] border border-white/[0.1] rounded-lg shadow-[0_16px_48px_rgba(0,0,0,0.6)] overflow-hidden">
                                <div className="px-3.5 py-2.5 border-b border-white/[0.07] text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                    En attente de validation ({enAttente.length})
                                </div>
                                <ul className="max-h-[360px] overflow-y-auto divide-y divide-white/[0.05]">
                                    {enAttente.map((a) => {
                                        const style = getStyleCouleurDesignation(a.designation_couleur);
                                        return (
                                            <li key={a.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setDetail(a);
                                                        setAttenteOuvert(false);
                                                    }}
                                                    className="w-full text-left px-3.5 py-2.5 flex items-center gap-3 hover:bg-white/[0.04] cursor-pointer"
                                                >
                                                    <span className="w-1 self-stretch rounded-sm shrink-0" style={{ backgroundColor: style.hex }} />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-xs font-bold text-white truncate">
                                                                {a.grade} {a.nom} {a.prenom}
                                                            </span>
                                                            <span className="text-[10px] font-bold text-zinc-500 shrink-0">{a.bureau}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between gap-2 text-[11px] mt-0.5">
                                                            <span className="font-bold truncate" style={{ color: style.hex }}>{a.designation_nom}</span>
                                                            <span className="text-zinc-400 font-mono shrink-0">
                                                                {formatFr(a.date_debut)} → {formatFr(a.date_fin)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </div>
                    {isAdmin && (
                        <button
                            type="button"
                            onClick={onOpenNewDesignation}
                            className="elastic-btn min-h-[40px] inline-flex items-center gap-2 px-4 rounded-md text-xs font-bold bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-white/20 text-white cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Nouvelle désignation</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Désignations configurées (gauche) + Historique par catégorie (droite) */}
            <div className={`grid gap-5 items-start ${isAdmin ? 'grid-cols-1 xl:grid-cols-[minmax(320px,400px)_1fr]' : 'grid-cols-1'}`}>
                {isAdmin && (
                    <div className="xl:sticky xl:top-4">
                        <ConfigView mode="designations" designations={designations} departements={departements} onRefresh={onRefresh} />
                    </div>
                )}
                <section className="min-w-0 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                        <History className="w-3.5 h-3.5" />
                        <span>Historique par catégorie</span>
                    </div>
                    <CategorieHistoriqueView embedded personnel={personnel} designations={designations} affectations={valides} departements={departements} />
                </section>
            </div>

            {detail && (
                <DetailDesignationModal
                    detail={detail}
                    onClose={() => setDetail(null)}
                    personnel={personnel}
                    designations={designations}
                    affectations={affectations}
                />
            )}
        </div>
    );
}
