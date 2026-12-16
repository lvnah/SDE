// PersonnelView.jsx
import { useState, useMemo, useImperativeHandle } from 'react';
import { formatDateFr as formatDate, aujourdhuiISO } from '../utils/date';
import { expirationsAVenir } from '../utils/aptitudes';
import { UserPlus, Search, CalendarOff, Trash2, Pencil, Info, History, FileSpreadsheet, Check, X } from 'lucide-react';
import { api } from '../services/api';
import ConfirmModal from './ConfirmModal';
import ImportExcelModal from './personnel/ImportExcelModal';
import HistoriqueModal from './personnel/HistoriqueModal';
import CoefficientsModal from './personnel/CoefficientsModal';
import PersonnelFormModal from './personnel/PersonnelFormModal';
import IndispoModal from './personnel/IndispoModal';
import { useApp } from '../contexts/useApp';

const formatDateFr = (dateStr) => formatDate(dateStr, '—');

export default function PersonnelView({ embedded = false, ref }) {
    const { isAdmin, personnel, departements, affectations, chargerDonnees: onRefresh } = useApp();
    const defaultDept = departements[0]?.acronyme || 'DIL';

    const [search, setSearch] = useState('');
    const [filtreDept, setFiltreDept] = useState('TOUS');

    // Modales : chacune gère son propre état interne
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [modalPerso, setModalPerso] = useState(null); // { perso: null | personnel }
    const [indispoModalPerso, setIndispoModalPerso] = useState(null);
    const [historiquePerso, setHistoriquePerso] = useState(null);
    const [coefDetailPerso, setCoefDetailPerso] = useState(null);
    const [confirmState, setConfirmState] = useState({ open: false });

    const personnelFiltre = useMemo(() => {
        return personnel.filter((p) => {
            const q = search.trim().toLowerCase();
            const matchQuery =
                !q ||
                p.nom.toLowerCase().includes(q) ||
                p.prenom.toLowerCase().includes(q) ||
                p.grade.toLowerCase().includes(q) ||
                (p.bureau && p.bureau.toLowerCase().includes(q));
            const matchDept = filtreDept === 'TOUS' || p.bureau === filtreDept;
            return matchQuery && matchDept;
        });
    }, [personnel, search, filtreDept]);

    const ouvrirModaleImport = () => setImportModalOpen(true);
    const ouvrirCreation = () => setModalPerso({ perso: null });
    const ouvrirEdition = (p) => setModalPerso({ perso: p });
    const ouvrirHistorique = (p) => setHistoriquePerso(p);
    const ouvrirIndispos = (p) => setIndispoModalPerso(p);

    const demanderSuppressionPerso = (p) => {
        setConfirmState({
            open: true,
            title: 'Retirer ce personnel',
            message: `Voulez-vous retirer ${p.grade} ${p.nom} ${p.prenom} de l'effectif ? Ses désignations et indisponibilités seront aussi supprimées.`,
            confirmLabel: 'Retirer',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmState({ open: false });
                await api.deletePersonnel(p.id);
                await onRefresh();
            }
        });
    };

    // Permet à la page « Suivi » de déclencher l'import Excel et la création depuis son en-tête
    useImperativeHandle(ref, () => ({ ouvrirImport: ouvrirModaleImport, ouvrirCreation }));

    return (
        <div className="space-y-4">
            <div className={`flex flex-wrap items-center justify-between gap-4 ${embedded ? 'hidden' : ''}`}>
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">
                        Effectif & Aptitudes
                    </h2>
                </div>

                {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={ouvrirModaleImport}
                            className="elastic-btn min-h-[44px] flex items-center gap-2 bg-[#14151B] hover:bg-white/[0.08] border border-white/[0.12] text-zinc-200 hover:text-white text-xs font-bold px-5 py-2.5 rounded-md cursor-pointer"
                        >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                            <span>Importer Excel (Orchestra / OCA)</span>
                        </button>

                        <button
                            type="button"
                            onClick={ouvrirCreation}
                            className="elastic-btn min-h-[44px] flex items-center gap-2 bg-[#975bef] hover:bg-[#8647e6] border border-white/25 text-white text-xs font-bold px-6 py-2.5 rounded-md shadow-[0_6px_24px_var(--accent-glow)] cursor-pointer"
                        >
                            <UserPlus className="w-4 h-4" />
                            <span>Ajouter un personnel</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Barre de recherche et filtre département */}
            <div className="border-b border-white/[0.08] pb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Rechercher par nom, prénom, grade..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full min-h-[40px] pl-10 pr-4 py-2 text-xs font-medium text-white bg-[#0B0B0F] border border-white/[0.07] rounded-md placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                    />
                </div>

                <div className="border-l-2 border-white/[0.12] pl-3 py-1">
                    <select
                        value={filtreDept}
                        onChange={(e) => setFiltreDept(e.target.value)}
                        className="text-xs font-bold text-zinc-100 bg-transparent focus:outline-none cursor-pointer"
                    >
                        <option value="TOUS" className="text-white bg-[#14151B]">
                            Tous les départements
                        </option>
                        {departements.map((d) => (
                            <option key={d.id} value={d.acronyme} className="text-white bg-[#14151B]">
                                {d.acronyme}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Tableau Effectif & Aptitudes */}
            <div className="border-y border-white/[0.08] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-[#101116] border-b border-white/[0.08] text-xs font-bold uppercase tracking-wider text-zinc-300">
                            <th className="py-3.5 px-4 bg-[#121318]">Grade / Nom</th>
                            <th className="py-3.5 px-4">Département</th>
                            <th className="py-3.5 px-4">Entrée unité</th>
                            <th className="py-3.5 px-4 text-center">ISTC (Orchestra)</th>
                            <th className="py-3.5 px-4 text-center">Port d'arme</th>
                            <th className="py-3.5 px-4 text-center">VMP</th>
                            <th className="py-3.5 px-4 text-center">Coef. Général</th>
                            <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-sm">
                        {personnelFiltre.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="p-10 text-center text-sm text-zinc-400">
                                    Aucun personnel trouvé.
                                </td>
                            </tr>
                        ) : (
                            personnelFiltre.map((p) => {
                                const nbTours = affectations.filter((a) => a.personnel_id === p.id).length;
                                const aujourdhui = aujourdhuiISO();
                                const epauleOk = Boolean(p.istc_epaule_fin && p.istc_epaule_fin >= aujourdhui);
                                const poingOk = Boolean(p.istc_poing_fin && p.istc_poing_fin >= aujourdhui);
                                const aDatesIstc =
                                    p.istc_epaule_debut ||
                                    p.istc_epaule_fin ||
                                    p.istc_poing_debut ||
                                    p.istc_poing_fin;

                                const expirations = expirationsAVenir([p], aujourdhui, 30);
                                const couleurExpiration = expirations.some((e) => e.expiree)
                                    ? 'text-red-400'
                                    : expirations.length ? 'text-amber-300' : '';

                                return (
                                    <tr key={p.id} className="hover:bg-white/[0.02] transition-colors duration-150">
                                        <td
                                            className={`py-3.5 px-4 font-bold bg-[#121318] ${couleurExpiration || 'text-white'}`}
                                            title={expirations.map((e) => `${e.aptitude} ${e.expiree ? 'expirée' : 'expire'} le ${formatDate(e.fin)}`).join('\n') || undefined}
                                        >
                                            <span className={`inline-block min-w-[48px] text-center bg-white/[0.07] border border-white/[0.1] ${couleurExpiration || 'text-zinc-100'} text-xs font-bold px-2.5 py-0.5 rounded-md mr-2.5`}>
                                                {p.grade}
                                            </span>
                                            {p.nom} {p.prenom}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className="inline-block px-3 py-0.5 rounded-md bg-[#975bef]/20 border border-[#975bef]/35 text-xs font-bold text-purple-200">
                                                {p.bureau}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-zinc-300 font-mono text-xs font-medium">
                                            {formatDateFr(p.date_entree_unite)}
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            {!aDatesIstc ? (
                                                p.istc_valide === 1 ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold">
                                                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                                        <span>Valide</span>
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/25 text-rose-300 text-[11px] font-bold">
                                                        <X className="w-3.5 h-3.5" />
                                                        <span>Invalide</span>
                                                    </span>
                                                )
                                            ) : (
                                                <div className="inline-flex flex-col items-center gap-1.5 text-left">
                                                    {(epauleOk || poingOk) && (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold">
                                                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                                            <span>Valide</span>
                                                        </span>
                                                    )}

                                                    {!epauleOk && (
                                                        <div className="flex items-center justify-between gap-2 py-0.5">
                                                            <span className="text-[11px] font-bold text-zinc-300">Épaule</span>
                                                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/25 text-rose-300 text-[10px] font-bold">
                                                                <X className="w-3 h-3" />
                                                                <span>Invalide</span>
                                                            </span>
                                                            {p.istc_epaule_debut && (
                                                                <span className="text-[10px] font-mono text-zinc-400">
                                                                    {formatDateFr(p.istc_epaule_debut)} → {formatDateFr(p.istc_epaule_fin)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}

                                                    {!poingOk && (
                                                        <div className="flex items-center justify-between gap-2 py-0.5">
                                                            <span className="text-[11px] font-bold text-zinc-300">Poing</span>
                                                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/25 text-rose-300 text-[10px] font-bold">
                                                                <X className="w-3 h-3" />
                                                                <span>Invalide</span>
                                                            </span>
                                                            {p.istc_poing_debut && (
                                                                <span className="text-[10px] font-mono text-zinc-400">
                                                                    {formatDateFr(p.istc_poing_debut)} → {formatDateFr(p.istc_poing_fin)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            {p.port_arme_valide === 1 ? (
                                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                                                    <Check className="w-4 h-4 stroke-[2.5]" />
                                                </span>
                                            ) : p.port_arme_conclusion ? (
                                                <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold leading-tight bg-rose-500/15 border border-rose-400/30 text-rose-300">
                                                    {p.port_arme_conclusion}
                                                </span>
                                            ) : (
                                                <X className="w-4 h-4 text-zinc-600 mx-auto" />
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            {p.vmp_valide === 1 ? (
                                                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                                                    <Check className="w-4 h-4 stroke-[2.5]" />
                                                </span>
                                            ) : (
                                                <X className="w-4 h-4 text-zinc-600 mx-auto" />
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            <button
                                                type="button"
                                                onClick={() => setCoefDetailPerso(p)}
                                                className="elastic-btn min-h-[34px] inline-flex items-center gap-1.5 font-mono font-bold text-white bg-white/[0.06] hover:bg-[#975bef]/25 border border-white/[0.1] hover:border-[#975bef]/45 px-3.5 py-1 rounded-md text-xs cursor-pointer"
                                                title="Voir le détail des coefficients"
                                            >
                                                <span>{Number(p.coef_general).toFixed(2)}</span>
                                                <Info className="w-3.5 h-3.5 text-zinc-300" />
                                            </button>
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => ouvrirHistorique(p)}
                                                    title="Historique des désignations avec dates"
                                                    className="elastic-btn h-9 px-3 rounded-md bg-white/[0.06] hover:bg-[#975bef]/25 border border-white/[0.1] hover:border-[#975bef]/45 text-zinc-200 hover:text-white inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                                                >
                                                    <History className="w-3.5 h-3.5 text-purple-300" />
                                                    <span>{nbTours}</span>
                                                </button>

                                                {isAdmin && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => ouvrirIndispos(p)}
                                                            title="Gérer les indisponibilités"
                                                            className="elastic-btn w-9 h-9 rounded-md bg-[#975bef]/15 hover:bg-[#975bef]/30 border border-[#975bef]/30 text-purple-200 flex items-center justify-center cursor-pointer"
                                                        >
                                                            <CalendarOff className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => ouvrirEdition(p)}
                                                            title="Modifier"
                                                            className="elastic-btn w-9 h-9 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 hover:text-white flex items-center justify-center cursor-pointer"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => demanderSuppressionPerso(p)}
                                                            title="Retirer de l'effectif"
                                                            className="elastic-btn w-9 h-9 rounded-md bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/25 text-rose-200 flex items-center justify-center cursor-pointer"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {isAdmin && importModalOpen && (
                <ImportExcelModal personnel={personnel} defaultDept={defaultDept} onClose={() => setImportModalOpen(false)} onRefresh={onRefresh} />
            )}
            {historiquePerso && (
                <HistoriqueModal perso={historiquePerso} affectations={affectations} onClose={() => setHistoriquePerso(null)} />
            )}
            {coefDetailPerso && <CoefficientsModal perso={coefDetailPerso} onClose={() => setCoefDetailPerso(null)} />}
            {isAdmin && modalPerso && (
                <PersonnelFormModal
                    key={modalPerso.perso?.id ?? 'nouveau'}
                    editingPerso={modalPerso.perso}
                    departements={departements}
                    defaultDept={defaultDept}
                    onClose={() => setModalPerso(null)}
                    onRefresh={onRefresh}
                />
            )}
            {isAdmin && indispoModalPerso && (
                <IndispoModal perso={indispoModalPerso} onClose={() => setIndispoModalPerso(null)} onRefresh={onRefresh} />
            )}


            <ConfirmModal {...confirmState} onCancel={() => setConfirmState({ open: false })} />
        </div >
    );
}
