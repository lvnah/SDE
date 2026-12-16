import { useState, useMemo, useRef } from 'react';
import { Check, X, Loader2, FileSpreadsheet, AlertTriangle, Database, ArrowRight, Upload } from 'lucide-react';
import Modal from '../Modal';
import { api } from '../../services/api';
import { formatDateFr, aujourdhuiISO } from '../../utils/date';
import { parserFichierPersonnelExcel, FORMAT_EXCEL_ATTENDU } from '../../utils/importExcelPersonnel';

/** Modale d’import Excel : lecture, comparatif des doublons et enregistrement. */
const fmt = (d) => formatDateFr(d, '—');

export default function ImportExcelModal({ personnel, defaultDept, onClose, onRefresh }) {
    const fileInputRef = useRef(null);
    const [importRows, setImportRows] = useState([]);
    const [choixDoublons, setChoixDoublons] = useState({});
    const [importError, setImportError] = useState('');
    const [importingState, setImportingState] = useState('idle');

    const handleSelectExcel = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImportError('');
        setImportingState('idle');
        try {
            const parsed = await parserFichierPersonnelExcel(file, personnel);

            const initChoix = {};
            const rowsAvecComparatif = parsed.map((row, idx) => {
                const existant = personnel.find(
                    (p) =>
                        p.nom.trim().toUpperCase() === row.nom.trim().toUpperCase() &&
                        p.prenom.trim().toLowerCase() === row.prenom.trim().toLowerCase()
                );
                if (existant) {
                    initChoix[idx] = 'EXCEL';
                }
                // Blocs absents du fichier : aperçu avec les valeurs déjà en base (inchangées)
                const champs = row.champs || { identite: true, istc: true, portArme: true };
                const complet = { ...row };
                if (existant && !champs.identite) {
                    Object.assign(complet, { grade: existant.grade, bureau: existant.bureau, date_entree_unite: existant.date_entree_unite });
                }
                if (existant && !champs.istc) {
                    Object.assign(complet, {
                        istc_valide: existant.istc_valide,
                        istc_epaule_debut: existant.istc_epaule_debut,
                        istc_epaule_fin: existant.istc_epaule_fin,
                        istc_epaule_valide: Boolean(existant.istc_epaule_fin && existant.istc_epaule_fin >= aujourdhuiISO()),
                        istc_poing_debut: existant.istc_poing_debut,
                        istc_poing_fin: existant.istc_poing_fin,
                        istc_poing_valide: Boolean(existant.istc_poing_fin && existant.istc_poing_fin >= aujourdhuiISO())
                    });
                }
                if (existant && !champs.portArme) {
                    Object.assign(complet, { port_arme_valide: existant.port_arme_valide, port_arme_motif: 'Inchangé (feuille absente)' });
                }
                return { ...complet, existant: existant || null };
            });

            setChoixDoublons(initChoix);
            setImportRows(rowsAvecComparatif);
        } catch (err) {
            setImportError(err.message || 'Erreur lors de la lecture du fichier Excel.');
            setImportRows([]);
        } finally {
            e.target.value = '';
        }
    };

    const nbDoublons = useMemo(
        () => importRows.filter((r) => Boolean(r.existant)).length,
        [importRows]
    );

    const nbAImporter = useMemo(
        () =>
            importRows.filter((r, idx) => !r.existant || (choixDoublons[idx] || 'EXCEL') === 'EXCEL').length,
        [importRows, choixDoublons]
    );

    const confirmerImportExcel = async () => {
        if (!importRows.length) return;
        setImportingState('saving');
        setImportError('');
        try {
            for (let idx = 0; idx < importRows.length; idx++) {
                const row = importRows[idx];
                const existant = row.existant;

                if (existant && choixDoublons[idx] === 'BDD') {
                    continue;
                }

                const { champs = { identite: true, istc: true, portArme: true } } = row;
                const payload = {
                    nigend: existant?.nigend || '',
                    nom: champs.identite ? row.nom.trim().toUpperCase() : existant.nom,
                    prenom: champs.identite ? row.prenom.trim() : existant.prenom,
                    grade: (champs.identite && row.grade) || existant?.grade || 'SGT',
                    bureau: (champs.identite && row.bureau) || existant?.bureau || defaultDept,
                    email: existant?.email || '',
                    date_entree_unite:
                        (champs.identite && row.date_entree_unite) || existant?.date_entree_unite || aujourdhuiISO(),
                    // Feuille absente du fichier : on conserve les valeurs déjà en base
                    istc_valide: champs.istc ? row.istc_valide === 1 : existant?.istc_valide === 1,
                    istc_epaule_debut: champs.istc ? row.istc_epaule_debut || null : existant?.istc_epaule_debut || null,
                    istc_epaule_fin: champs.istc ? row.istc_epaule_fin || null : existant?.istc_epaule_fin || null,
                    istc_poing_debut: champs.istc ? row.istc_poing_debut || null : existant?.istc_poing_debut || null,
                    istc_poing_fin: champs.istc ? row.istc_poing_fin || null : existant?.istc_poing_fin || null,
                    port_arme_valide: champs.portArme ? row.port_arme_valide === 1 : existant?.port_arme_valide === 1,
                    port_arme_conclusion: champs.portArme ? row.port_arme_conclusion || null : existant?.port_arme_conclusion || null,
                    vmp_valide: champs.portArme ? row.vmp_valide === 1 : existant?.vmp_valide === 1
                };

                if (existant) {
                    await api.updatePersonnel(existant.id, payload);
                } else {
                    await api.createPersonnel(payload);
                }
            }

            setImportingState('saved');
            setTimeout(async () => {
                await onRefresh();
            }, 300);
        } catch (err) {
            setImportError(err.message || 'Erreur lors de l’enregistrement des personnels.');
            setImportingState('idle');
        }
    };

    return (
                <Modal onClose={onClose}>
                    <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleSelectExcel} className="hidden" />
                    <div className="mask-modal bg-[#14151B]/95 backdrop-blur-2xl border border-white/[0.12] rounded-lg max-w-5xl w-full p-6 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] max-h-[90vh] flex flex-col">
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-2 border-b border-white/[0.08]">
                            <div>
                                <h3 className="text-xl font-bold text-white">
                                    Importation Excel · Effectif, ISTC (Poics) & Port d'armes (OCA)
                                </h3>
                                <p className="text-xs text-zinc-400 mt-1">
                                    {importRows.length > 0
                                        ? `${importRows.length} personnel(s) analysé(s)${nbDoublons > 0
                                            ? ` · ${nbDoublons} déjà présent(s) en base de données (comparatif ci-dessous)`
                                            : ''
                                        }`
                                        : 'Sélectionnez un fichier Excel (.xlsx / .xls) contenant une ou plusieurs des feuilles ci-dessous'}
                                </p>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-xs font-bold cursor-pointer"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    <span>{importRows.length > 0 || importError ? 'Choisir un autre fichier' : 'Choisir un fichier Excel'}</span>
                                </button>

                                {nbDoublons > 0 && (
                                    <div className="inline-flex items-center bg-[#0B0B0F] border border-white/[0.08] p-1 rounded-md gap-1 text-[11px] font-bold">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const next = {};
                                                importRows.forEach((r, i) => {
                                                    if (r.existant) next[i] = 'BDD';
                                                });
                                                setChoixDoublons(next);
                                            }}
                                            className="px-3 py-1 rounded-md text-zinc-300 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                                        >
                                            Tout garder (BDD)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const next = {};
                                                importRows.forEach((r, i) => {
                                                    if (r.existant) next[i] = 'EXCEL';
                                                });
                                                setChoixDoublons(next);
                                            }}
                                            className="px-3 py-1 rounded-md bg-[#975bef]/25 text-purple-200 hover:bg-[#975bef]/40 cursor-pointer"
                                        >
                                            Tout écraser (Excel)
                                        </button>
                                    </div>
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

                        {/* Encart Format attendu des 3 onglets et colonnes obligatoires */}
                        <div className="border-t border-white/[0.08] pt-4 space-y-2.5">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
                                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                                <span>Feuilles reconnues : une ou plusieurs au choix (les feuilles absentes ne modifient rien)</span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                                {FORMAT_EXCEL_ATTENDU.map((spec) => (
                                    <div
                                        key={spec.onglet}
                                        className="border-b border-white/[0.07] py-3 space-y-1.5"
                                    >
                                        <div className="font-bold text-purple-200">
                                            Page « {spec.onglet} »
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                            {spec.colonnes.map((col) => (
                                                <span
                                                    key={col}
                                                    className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[11px] font-mono text-zinc-300"
                                                >
                                                    {col}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {importError && (
                            <div className="flex items-start gap-2.5 text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/35 px-4 py-3.5 rounded-lg">
                                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-300 mt-0.5" />
                                <div>
                                    <div className="font-bold text-rose-100">Fichier Excel non conforme</div>
                                    <div className="mt-0.5">{importError}</div>
                                </div>
                            </div>
                        )}

                        {importRows.length > 0 && (
                            <div className="overflow-auto border-y border-white/[0.08]">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-[#101116] border-b border-white/[0.08] text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                                            <th className="py-3 px-3">Agent</th>
                                            <th className="py-3 px-3">Dép. / Arrivée</th>
                                            <th className="py-3 px-3">Statut Orchestra (ISTC)</th>
                                            <th className="py-3 px-3">Dates Modules ISTC (Poics)</th>
                                            <th className="py-3 px-3">Port d'armes (OCA)</th>
                                            <th className="py-3 px-3 text-right">Version conservée</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/[0.07]">
                                        {importRows.map((r, idx) => {
                                            const existant = r.existant;
                                            const choix = choixDoublons[idx] || 'EXCEL';
                                            return (
                                                <tr
                                                    key={`${r.nom}-${r.prenom}-${idx}`}
                                                    className={existant ? 'bg-amber-500/[0.04]' : 'hover:bg-white/[0.02]'}
                                                >
                                                    <td className="py-3 px-3 font-bold text-white align-top">
                                                        <div className="flex items-center gap-2">
                                                            <span className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.1]">
                                                                {r.grade}
                                                            </span>
                                                            <span>
                                                                {r.nom} {r.prenom}
                                                            </span>
                                                        </div>
                                                        {existant && (
                                                            <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/30 text-[10px] font-bold text-amber-200">
                                                                <Database className="w-3 h-3" />
                                                                <span>Déjà en BDD</span>
                                                            </div>
                                                        )}
                                                    </td>

                                                    <td className="py-3 px-3 text-zinc-300 font-mono align-top">
                                                        <div>
                                                            <span className="font-bold text-purple-300 mr-2">{r.bureau}</span>
                                                            {fmt(r.date_entree_unite)}
                                                        </div>
                                                        {existant &&
                                                            (existant.bureau !== r.bureau ||
                                                                existant.grade !== r.grade ||
                                                                existant.date_entree_unite !== r.date_entree_unite) && (
                                                                <div className="mt-1 text-[10px] text-amber-200/80">
                                                                    BDD : {existant.grade} · {existant.bureau} ·{' '}
                                                                    {fmt(existant.date_entree_unite)}
                                                                </div>
                                                            )}
                                                    </td>

                                                    <td className="py-3 px-3 align-top">
                                                        {r.istc_valide === 1 ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 font-bold">
                                                                <Check className="w-3.5 h-3.5" />
                                                                <span>Valide sur Orchestra</span>
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/30 text-rose-200 font-bold">
                                                                <X className="w-3.5 h-3.5" />
                                                                <span>Invalide sur Orchestra</span>
                                                            </span>
                                                        )}
                                                        {existant && (
                                                            <div className="mt-1 text-[10px] text-amber-200/80">
                                                                BDD : {existant.istc_valide === 1 ? 'Valide' : 'Invalide'}
                                                            </div>
                                                        )}
                                                    </td>

                                                    <td className="py-3 px-3 font-mono text-[11px] text-zinc-300 space-y-1 align-top">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="text-zinc-500">Épaule :</span>
                                                            {r.istc_epaule_debut ? (
                                                                <>
                                                                    <span>
                                                                        {fmt(r.istc_epaule_debut)} →{' '}
                                                                        {fmt(r.istc_epaule_fin)}
                                                                    </span>
                                                                    <span
                                                                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${r.istc_epaule_valide
                                                                            ? 'bg-emerald-500/20 text-emerald-300'
                                                                            : 'bg-rose-500/20 text-rose-300'
                                                                            }`}
                                                                    >
                                                                        {r.istc_epaule_valide ? 'valide' : 'invalide'}
                                                                    </span>
                                                                </>
                                                            ) : (
                                                                <span className="text-zinc-500">Absent</span>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="text-zinc-500">Poing :</span>
                                                            {r.istc_poing_debut ? (
                                                                <>
                                                                    <span>
                                                                        {fmt(r.istc_poing_debut)} →{' '}
                                                                        {fmt(r.istc_poing_fin)}
                                                                    </span>
                                                                    <span
                                                                        className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${r.istc_poing_valide
                                                                            ? 'bg-emerald-500/20 text-emerald-300'
                                                                            : 'bg-rose-500/20 text-rose-300'
                                                                            }`}
                                                                    >
                                                                        {r.istc_poing_valide ? 'valide' : 'invalide'}
                                                                    </span>
                                                                </>
                                                            ) : (
                                                                <span className="text-zinc-500">Absent</span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    <td className="py-3 px-3 align-top">
                                                        {r.port_arme_valide === 1 ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 font-bold">
                                                                <Check className="w-3.5 h-3.5" />
                                                                <span>Apte</span>
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/30 text-rose-200 font-bold">
                                                                <X className="w-3.5 h-3.5" />
                                                                <span>{r.port_arme_motif || 'Inapte'}</span>
                                                            </span>
                                                        )}
                                                        {existant && (
                                                            <div className="mt-1 text-[10px] text-amber-200/80">
                                                                BDD : {existant.port_arme_valide === 1 ? 'Apte' : 'Inapte'}
                                                            </div>
                                                        )}
                                                    </td>

                                                    <td className="py-3 px-3 text-right align-top">
                                                        {existant ? (
                                                            <div className="inline-flex flex-col gap-1 bg-[#14151B] border border-white/[0.1] p-1 rounded-md">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setChoixDoublons((prev) => ({ ...prev, [idx]: 'EXCEL' }))
                                                                    }
                                                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${choix === 'EXCEL'
                                                                        ? 'bg-[#975bef] text-white'
                                                                        : 'text-zinc-400 hover:text-white'
                                                                        }`}
                                                                >
                                                                    <FileSpreadsheet className="w-3 h-3" />
                                                                    <span>Fichier Excel</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setChoixDoublons((prev) => ({ ...prev, [idx]: 'BDD' }))
                                                                    }
                                                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${choix === 'BDD'
                                                                        ? 'bg-amber-500/30 text-amber-100 border border-amber-400/40'
                                                                        : 'text-zinc-400 hover:text-white'
                                                                        }`}
                                                                >
                                                                    <Database className="w-3 h-3" />
                                                                    <span>Garder BDD</span>
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500/15 border border-sky-400/30 text-sky-200 text-[11px] font-bold">
                                                                <ArrowRight className="w-3 h-3" />
                                                                <span>Nouvelle fiche</span>
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => onClose()}
                                className="elastic-btn min-h-[42px] px-5 py-2.5 text-xs font-bold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] hover:text-white rounded-md cursor-pointer"
                            >
                                Fermer
                            </button>
                            {importRows.length > 0 && (
                                <button
                                    type="button"
                                    onClick={confirmerImportExcel}
                                    disabled={importingState !== 'idle' || nbAImporter === 0}
                                    className={`elastic-btn relative min-h-[42px] flex items-center gap-2 px-6 py-2.5 text-xs font-bold border border-white/25 text-white rounded-md cursor-pointer disabled:opacity-40 ${importingState === 'saved' ? 'bg-emerald-600' : 'bg-[#975bef] hover:bg-[#8647e6]'
                                        }`}
                                >
                                    {importingState === 'saving' ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Check className="w-4 h-4" />
                                    )}
                                    <span>
                                        {importingState === 'saved'
                                            ? 'Importation terminée'
                                            : `Appliquer (${nbAImporter} fiche${nbAImporter > 1 ? 's' : ''})`}
                                    </span>
                                </button>
                            )}
                        </div>
                    </div>
                </Modal>
    );
}
