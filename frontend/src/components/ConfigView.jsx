import { useState } from 'react';
import {
    Plus,
    Pencil,
    Trash2,
    Check,
    X,
    Loader2,
    Minus,
    Building2,
    ShieldCheck,
    Users,
    Calculator
} from 'lucide-react';
import { api } from '../services/api';
import ConfirmModal from './ConfirmModal';
import { TOUS_LES_GRADES } from '../constants/grades';
import { COULEURS_PALES_DESIGNATION, getStyleCouleurDesignation } from '../constants/couleurs';
import SidePanel from './SidePanel';

const POIDS_RAPIDES = [0.25, 0.5, 1, 1.5, 2, 3];

function parseReglesGrades(raw) {
    if (!raw) return {};
    if (typeof raw === 'object') return raw;
    try {
        return JSON.parse(raw) || {};
    } catch {
        return {};
    }
}

export default function ConfigView({ designations = [], departements = [], onRefresh, mode = 'complet' }) {
    const compact = mode === 'designations';
    const seulementDepts = mode === 'departements';
    const [desigModalOpen, setDesigModalOpen] = useState(false);
    const [editingDesig, setEditingDesig] = useState(null);
    const [formDesig, setFormDesig] = useState({
        nom: '',
        couleur: COULEURS_PALES_DESIGNATION[0].hex,
        poids_coef: '1',
        req_istc: false,
        req_port_arme: false,
        req_vmp: false,
        regles_grades_aptitudes: {
            istc_min_grade: '',
            port_arme_min_grade: '',
            vmp_min_grade: ''
        },
        grades_autorises: [...TOUS_LES_GRADES]
    });
    const [saveState, setSaveState] = useState('idle');
    const [errorDesig, setErrorDesig] = useState('');

    const [nouveauDept, setNouveauDept] = useState({ acronyme: '', nom: '' });
    const [deptState, setDeptState] = useState('idle');
    const [confirmState, setConfirmState] = useState({ open: false });

    const resetFormDesig = () => {
        setDesigModalOpen(false);
        setEditingDesig(null);
        setErrorDesig('');
        setFormDesig({
            nom: '',
            couleur: COULEURS_PALES_DESIGNATION[0].hex,
            poids_coef: '1',
            req_istc: false,
            req_port_arme: false,
            req_vmp: false,
            regles_grades_aptitudes: {
                istc_min_grade: '',
                port_arme_min_grade: '',
                vmp_min_grade: ''
            },
            grades_autorises: [...TOUS_LES_GRADES]
        });
    };

    const ouvrirCreationDesig = () => {
        setEditingDesig(null);
        setErrorDesig('');
        setFormDesig({
            nom: '',
            couleur: COULEURS_PALES_DESIGNATION[0].hex,
            poids_coef: '1',
            req_istc: false,
            req_port_arme: false,
            req_vmp: false,
            regles_grades_aptitudes: {
                istc_min_grade: '',
                port_arme_min_grade: '',
                vmp_min_grade: ''
            },
            grades_autorises: [...TOUS_LES_GRADES]
        });
        setDesigModalOpen(true);
    };

    const chargerEditionDesig = (d) => {
        const regles = parseReglesGrades(d.regles_grades_aptitudes);
        const grades =
            Array.isArray(d.grades_autorises) && d.grades_autorises.length > 0
                ? d.grades_autorises
                : [...TOUS_LES_GRADES];

        setEditingDesig(d);
        setErrorDesig('');
        setFormDesig({
            nom: d.nom || '',
            couleur: d.couleur || COULEURS_PALES_DESIGNATION[0].hex,
            poids_coef: String(d.poids_coef ?? 1),
            req_istc: (d.req_istc ?? d.istc_requis) === 1 || (d.req_istc ?? d.istc_requis) === true,
            req_port_arme:
                (d.req_port_arme ?? d.port_arme_requis) === 1 ||
                (d.req_port_arme ?? d.port_arme_requis) === true,
            req_vmp: (d.req_vmp ?? d.vmp_requis) === 1 || (d.req_vmp ?? d.vmp_requis) === true,
            regles_grades_aptitudes: {
                istc_min_grade: regles.istc_min_grade || '',
                port_arme_min_grade: regles.port_arme_min_grade || '',
                vmp_min_grade: regles.vmp_min_grade || ''
            },
            grades_autorises: grades
        });
        setDesigModalOpen(true);
    };

    const toggleGradeAutorise = (grade) => {
        setFormDesig((prev) => {
            const existe = prev.grades_autorises.includes(grade);
            if (existe && prev.grades_autorises.length === 1) return prev;
            const suivants = existe
                ? prev.grades_autorises.filter((g) => g !== grade)
                : TOUS_LES_GRADES.filter((g) => [...prev.grades_autorises, grade].includes(g));
            return { ...prev, grades_autorises: suivants };
        });
    };

    const ajusterPoids = (delta) => {
        setFormDesig((prev) => {
            const actuel = parseFloat(String(prev.poids_coef).replace(',', '.')) || 0;
            const suivant = Math.max(0.25, Math.min(10, Math.round((actuel + delta) * 100) / 100));
            return { ...prev, poids_coef: String(suivant) };
        });
    };

    const handleSaisiePoids = (val) => {
        const nettoye = val.replace(',', '.').replace(/[^0-9.]/g, '');
        const parties = nettoye.split('.');
        const propre = parties.length > 2 ? `${parties[0]}.${parties.slice(1).join('')}` : nettoye;
        setFormDesig((prev) => ({ ...prev, poids_coef: propre }));
    };

    const handleSaveDesignation = async (e) => {
        e.preventDefault();
        if (!formDesig.nom.trim()) return;
        const poidsNum = parseFloat(String(formDesig.poids_coef).replace(',', '.'));
        if (isNaN(poidsNum) || poidsNum <= 0) {
            setErrorDesig('Veuillez saisir un coefficient valide supérieur à 0 (ex : 0.25).');
            return;
        }

        setSaveState('saving');
        setErrorDesig('');
        try {
            const reglesNettoyees = {};
            if (formDesig.req_istc && formDesig.regles_grades_aptitudes.istc_min_grade) {
                reglesNettoyees.istc_min_grade = formDesig.regles_grades_aptitudes.istc_min_grade;
            }
            if (formDesig.req_port_arme && formDesig.regles_grades_aptitudes.port_arme_min_grade) {
                reglesNettoyees.port_arme_min_grade =
                    formDesig.regles_grades_aptitudes.port_arme_min_grade;
            }
            if (formDesig.req_vmp && formDesig.regles_grades_aptitudes.vmp_min_grade) {
                reglesNettoyees.vmp_min_grade = formDesig.regles_grades_aptitudes.vmp_min_grade;
            }

            const payload = {
                nom: formDesig.nom.trim(),
                couleur: formDesig.couleur,
                poids_coef: Math.round(poidsNum * 100) / 100,
                req_istc: formDesig.req_istc ? 1 : 0,
                req_port_arme: formDesig.req_port_arme ? 1 : 0,
                req_vmp: formDesig.req_vmp ? 1 : 0,
                regles_grades_aptitudes: reglesNettoyees,
                grades_autorises: formDesig.grades_autorises
            };

            if (editingDesig) {
                await api.updateDesignation(editingDesig.id, payload);
            } else {
                await api.createDesignation(payload);
            }

            setSaveState('saved');
            setTimeout(async () => {
                resetFormDesig();
                setSaveState('idle');
                await onRefresh();
            }, 280);
        } catch (err) {
            setErrorDesig(err.message || 'Erreur lors de l’enregistrement.');
            setSaveState('idle');
        }
    };

    const demanderSuppressionDesig = (d) => {
        setConfirmState({
            open: true,
            title: 'Supprimer ce type de désignation',
            message: `Voulez-vous supprimer « ${d.nom} » ?`,
            confirmLabel: 'Supprimer',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmState({ open: false });
                await api.deleteDesignation(d.id);
                if (editingDesig?.id === d.id) resetFormDesig();
                await onRefresh();
            }
        });
    };

    const handleAddDept = async (e) => {
        e.preventDefault();
        if (!nouveauDept.acronyme.trim()) return;
        setDeptState('saving');
        try {
            await api.createDepartement({
                acronyme: nouveauDept.acronyme.trim().toUpperCase(),
                nom: nouveauDept.nom.trim() || nouveauDept.acronyme.trim().toUpperCase()
            });
            setNouveauDept({ acronyme: '', nom: '' });
            setDeptState('idle');
            await onRefresh();
        } catch {
            setDeptState('idle');
        }
    };

    const demanderSuppressionDept = (dept) => {
        setConfirmState({
            open: true,
            title: 'Supprimer ce département',
            message: `Voulez-vous supprimer le département ${dept.acronyme} ?`,
            confirmLabel: 'Supprimer',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmState({ open: false });
                await api.deleteDepartement(dept.id);
                await onRefresh();
            }
        });
    };

    const styleApercu = getStyleCouleurDesignation(formDesig.couleur);
    const poidsNumeriqueActuel = parseFloat(String(formDesig.poids_coef).replace(',', '.'));
    const poidsValidePourExemple = !isNaN(poidsNumeriqueActuel) && poidsNumeriqueActuel > 0
        ? poidsNumeriqueActuel
        : 1;

    const aptitudesConfig = [
        {
            key: 'req_istc',
            minKey: 'istc_min_grade',
            label: 'ISTC valide'
        },
        {
            key: 'req_port_arme',
            minKey: 'port_arme_min_grade',
            label: "Port d'arme"
        },
        {
            key: 'req_vmp',
            minKey: 'vmp_min_grade',
            label: 'VMP valide'
        }
    ];

    return (
        <div className="space-y-6">
            <div className={compact || seulementDepts ? 'hidden' : ''}>
                <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">
                    Paramétrage
                </h2>
                <p className="text-xs font-medium text-zinc-400 mt-0.5">
                    Catégories, couleurs, grades, aptitudes et départements
                </p>
            </div>

            {desigModalOpen && (
                <SidePanel
                    largeur={520}
                    titre={editingDesig ? `Modifier : ${editingDesig.nom}` : 'Nouvelle catégorie de désignation'}
                    sousTitre="Intitulé, couleur, grades autorisés et aptitudes requises"
                    onClose={resetFormDesig}
                    onSubmit={handleSaveDesignation}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={resetFormDesig}
                                className="elastic-btn min-h-[42px] px-5 text-xs font-bold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] hover:text-white rounded-md cursor-pointer"
                            >
                                Annuler
                            </button>


                                <button
                                    type="submit"
                                    disabled={saveState !== 'idle'}
                                    className={`elastic-btn min-h-[42px] flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-bold border border-white/20 text-white rounded-md cursor-pointer ${saveState === 'saved'
                                        ? 'bg-emerald-600'
                                        : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
                                        }`}
                                >
                                    {saveState === 'saving' ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Check className="w-4 h-4" />
                                    )}
                                    <span>
                                        {saveState === 'saved'
                                            ? 'Enregistré'
                                            : editingDesig
                                                ? 'Mettre à jour la désignation'
                                                : 'Créer la désignation'}
                                    </span>
                                </button>
                        </>
                    }
                >
                                {/* Intitulé */}
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300 mb-1.5">
                                        Intitulé de la désignation
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Ex : Sentinelle, Permanence, Renfort..."
                                        value={formDesig.nom}
                                        onChange={(e) => setFormDesig({ ...formDesig, nom: e.target.value })}
                                        className="w-full min-h-[42px] rounded-md px-3.5 py-2.5 text-sm font-medium text-white bg-[#0B0B0F] border border-white/[0.1] placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                                    />
                                </div>

                                {/* Couleurs pâles prédéfinies (pastilles rondes) */}
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
                                            Couleur sur le planning
                                        </label>
                                        <span
                                            className="px-3 py-0.5 rounded-md text-[11px] font-bold border"
                                            style={{
                                                backgroundColor: styleApercu.bg,
                                                borderColor: styleApercu.border,
                                                color: styleApercu.hex
                                            }}
                                        >
                                            {formDesig.nom.trim() || 'Aperçu planning'}
                                        </span>
                                    </div>

                                    <div className="border-t border-white/[0.08] pt-3.5 flex flex-wrap items-center gap-3">
                                        {COULEURS_PALES_DESIGNATION.map((c) => {
                                            const actif = formDesig.couleur?.toLowerCase() === c.hex.toLowerCase();
                                            return (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    title={c.label}
                                                    onClick={() => setFormDesig({ ...formDesig, couleur: c.hex })}
                                                    className={`elastic-btn relative w-9 h-9 rounded-md flex items-center justify-center cursor-pointer transition-all ${actif
                                                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0B0B0F]'
                                                        : 'opacity-80 hover:opacity-100'
                                                        }`}
                                                    style={{ backgroundColor: c.hex }}
                                                >
                                                    {actif && <Check className="w-4 h-4 text-zinc-950 stroke-[3]" />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Poids dans le Coef. Général + Formule de calcul */}
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
                                        Poids dans le Coef. Général
                                    </label>

                                    <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() => ajusterPoids(-0.25)}
                                                className="elastic-btn w-10 h-10 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white flex items-center justify-center cursor-pointer"
                                                title="Diminuer de 0.25"
                                            >
                                                <Minus className="w-4 h-4" />
                                            </button>

                                            <div className="flex items-baseline justify-center gap-1.5 flex-1">
                                                <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={formDesig.poids_coef}
                                                    onChange={(e) => handleSaisiePoids(e.target.value)}
                                                    placeholder="0.25"
                                                    className="w-24 text-center font-mono text-lg font-bold text-white bg-transparent border-b border-white/15 focus:border-white focus:outline-none py-0.5"
                                                />
                                                <span className="text-xs font-bold text-zinc-400">pt(s) / tour</span>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => ajusterPoids(0.25)}
                                                className="elastic-btn w-10 h-10 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white flex items-center justify-center cursor-pointer"
                                                title="Augmenter de 0.25"
                                            >
                                                <Plus className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-white/[0.06]">
                                            <span className="text-[11px] font-medium text-zinc-500">Rapide :</span>
                                            <div className="flex flex-wrap items-center gap-1">
                                                {POIDS_RAPIDES.map((val) => {
                                                    const actif = poidsNumeriqueActuel === val;
                                                    return (
                                                        <button
                                                            key={val}
                                                            type="button"
                                                            onClick={() => setFormDesig({ ...formDesig, poids_coef: String(val) })}
                                                            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold cursor-pointer transition-colors ${actif
                                                                ? 'bg-[var(--accent)] text-white border border-white/25'
                                                                : 'bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 border border-white/[0.06]'
                                                                }`}
                                                        >
                                                            {val}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Formule de calcul réelle de l'application */}
                                        <div className="pt-2 border-t border-white/[0.06] flex items-start gap-2 text-[11px] text-zinc-400">
                                            <Calculator className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                                            <div className="leading-relaxed space-y-1">
                                                <div>
                                                    <span className="font-semibold text-zinc-300">Coef. désignation : </span>
                                                    <span className="font-mono text-zinc-200">
                                                        (Nb participations ÷ (Date du jour − Date d'entrée)) × 365
                                                    </span>
                                                </div>
                                                <div>
                                                    <span className="font-semibold text-zinc-300">Coef. Général : </span>
                                                    <span className="font-mono text-zinc-200">
                                                        Σ (Coef. désignation × {poidsValidePourExemple})
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                    </div>
                                </div>

                                {/* Grades autorisés à réaliser la désignation */}
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                                            <Users className="w-3.5 h-3.5 text-zinc-400" />
                                            <span>Grades autorisés ({formDesig.grades_autorises.length})</span>
                                        </label>

                                        <div className="flex items-center gap-1 text-[11px]">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setFormDesig({ ...formDesig, grades_autorises: [...TOUS_LES_GRADES] })
                                                }
                                                className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 font-semibold cursor-pointer"
                                            >
                                                Tous
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setFormDesig({
                                                        ...formDesig,
                                                        grades_autorises: ['AVT', 'AV1', 'CAL', 'CCH', 'SGT', 'SCH']
                                                    })
                                                }
                                                className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 font-semibold cursor-pointer"
                                            >
                                                MDR → SCH
                                            </button>
                                        </div>
                                    </div>

                                    <div className="border-t border-white/[0.08] pt-3 flex flex-wrap gap-1.5">
                                        {TOUS_LES_GRADES.map((grade) => {
                                            const actif = formDesig.grades_autorises.includes(grade);
                                            return (
                                                <button
                                                    key={grade}
                                                    type="button"
                                                    onClick={() => toggleGradeAutorise(grade)}
                                                    className={`elastic-btn px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${actif
                                                        ? 'bg-[var(--accent)] text-white border-white/25'
                                                        : 'bg-white/[0.03] border-white/[0.07] text-zinc-500 hover:text-zinc-300'
                                                        }`}
                                                >
                                                    {grade}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Prérequis obligatoires & grade minimum exigé */}
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-300">
                                        Prérequis & grade minimum exigé
                                    </label>

                                    <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
                                        {aptitudesConfig.map((apt) => {
                                            const checked = formDesig[apt.key];
                                            const minGrade = formDesig.regles_grades_aptitudes[apt.minKey] || '';
                                            return (
                                                <div
                                                    key={apt.key}
                                                    className="flex flex-wrap items-center justify-between gap-2 pb-2 last:pb-0 border-b last:border-b-0 border-white/[0.06]"
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormDesig({ ...formDesig, [apt.key]: !checked })}
                                                        className={`elastic-btn min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold border cursor-pointer ${checked
                                                            ? 'bg-emerald-500/20 border-emerald-400/35 text-emerald-200'
                                                            : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                                                            }`}
                                                    >
                                                        <ShieldCheck className="w-3.5 h-3.5" />
                                                        <span>{apt.label}</span>
                                                    </button>

                                                    {checked ? (
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-[11px] text-zinc-400">Exigé dès :</span>
                                                            <select
                                                                value={minGrade}
                                                                onChange={(e) =>
                                                                    setFormDesig({
                                                                        ...formDesig,
                                                                        regles_grades_aptitudes: {
                                                                            ...formDesig.regles_grades_aptitudes,
                                                                            [apt.minKey]: e.target.value
                                                                        }
                                                                    })
                                                                }
                                                                className="rounded-lg bg-[#14151B] border border-white/[0.12] px-2.5 py-1 text-xs font-bold text-white focus:outline-none cursor-pointer"
                                                            >
                                                                <option value="">Tous les grades</option>
                                                                {TOUS_LES_GRADES.map((g) => (
                                                                    <option key={g} value={g}>
                                                                        À partir de {g}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    ) : (
                                                        <span className="text-[11px] text-zinc-500">Non requis</span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                                {errorDesig && (
                                    <p className="text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/30 px-3.5 py-2.5 rounded-md">
                                        {errorDesig}
                                    </p>
                                )}
                </SidePanel>
            )}

            <div className="flex flex-col gap-6">
                {!seulementDepts && (
                <div className={`space-y-4`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h3 className={`${compact ? 'text-sm' : 'text-base'} font-bold text-white`}>
                            Désignations configurées ({designations.length})
                        </h3>
                        <button
                            type="button"
                            onClick={ouvrirCreationDesig}
                            className="elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold bg-[#975bef] hover:bg-[#a672f3] text-white border border-white/15 cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            <span>{compact ? 'Créer' : 'Créer une désignation'}</span>
                        </button>
                    </div>

                    <div className="divide-y divide-white/[0.07] border-t border-white/[0.08]">
                        {designations.length === 0 ? (
                            <p className="p-6 text-sm text-zinc-400 text-center">
                                Aucune catégorie configurée.
                            </p>
                        ) : (
                            designations.map((d) => {
                                const styleCouleur = getStyleCouleurDesignation(d.couleur);
                                const regles = parseReglesGrades(d.regles_grades_aptitudes);
                                const gradesList = Array.isArray(d.grades_autorises) ? d.grades_autorises : [];

                                return (
                                    <div
                                        key={d.id}
                                        className={`px-4 py-3.5 flex ${compact ? 'flex-nowrap px-3 py-3' : 'flex-wrap'} items-center justify-between gap-3 hover:bg-white/[0.02]`}
                                    >
                                        <div className="flex items-start gap-3 min-w-0">
                                            <span
                                                className="w-4 h-4 rounded-md shrink-0 border border-white/30 mt-1"
                                                style={{ backgroundColor: styleCouleur.hex }}
                                            />
                                            <div className="space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span
                                                        className="px-3 py-0.5 rounded-md text-xs font-bold border"
                                                        style={{
                                                            backgroundColor: styleCouleur.bg,
                                                            borderColor: styleCouleur.border,
                                                            color: styleCouleur.hex
                                                        }}
                                                    >
                                                        {d.nom}
                                                    </span>
                                                    <span className="font-mono text-xs font-bold text-zinc-300 bg-white/[0.06] px-2.5 py-0.5 rounded-md">
                                                        Poids : {Number(d.poids_coef ?? 1)}
                                                    </span>
                                                </div>

                                                {/* Aptitudes + grades min */}
                                                <div className="flex flex-wrap gap-1.5 text-[11px] text-zinc-300">
                                                    {(d.req_istc ?? d.istc_requis) === 1 && (
                                                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 text-emerald-200">
                                                            ISTC{regles.istc_min_grade ? ` (dès ${regles.istc_min_grade})` : ''}
                                                        </span>
                                                    )}
                                                    {(d.req_port_arme ?? d.port_arme_requis) === 1 && (
                                                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 text-emerald-200">
                                                            Port d'arme
                                                            {regles.port_arme_min_grade
                                                                ? ` (dès ${regles.port_arme_min_grade})`
                                                                : ''}
                                                        </span>
                                                    )}
                                                    {(d.req_vmp ?? d.vmp_requis) === 1 && (
                                                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/25 text-emerald-200">
                                                            VMP{regles.vmp_min_grade ? ` (dès ${regles.vmp_min_grade})` : ''}
                                                        </span>
                                                    )}
                                                    {!(d.req_istc ?? d.istc_requis) &&
                                                        !(d.req_port_arme ?? d.port_arme_requis) &&
                                                        !(d.req_vmp ?? d.vmp_requis) && (
                                                            <span className="text-zinc-500">Aucun prérequis matériel</span>
                                                        )}
                                                </div>

                                                {/* Grades éligibles */}
                                                <div className="text-[11px] text-zinc-400">
                                                    <span className="font-semibold text-zinc-300">Grades : </span>
                                                    {gradesList.length === TOUS_LES_GRADES.length
                                                        ? 'Tous les grades'
                                                        : gradesList.join(', ')}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => chargerEditionDesig(d)}
                                                title="Modifier couleur, grades, poids ou prérequis"
                                                className="elastic-btn w-9 h-9 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 hover:text-white flex items-center justify-center cursor-pointer"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => demanderSuppressionDesig(d)}
                                                title="Supprimer"
                                                className="elastic-btn w-9 h-9 rounded-md bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/25 text-rose-200 flex items-center justify-center cursor-pointer"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                )}

                {/* Départements (flex-1 pour aligner le bas du bloc sur le formulaire de gauche) */}
                {!compact && (
                <div className="flex-1 border-b border-white/[0.08] pb-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-4">
                        <div className="flex items-center gap-2.5">
                            <Building2 className="w-4 h-4 text-zinc-400" />
                            <h3 className="text-base font-bold text-white">
                                Départements ({departements.length})
                            </h3>
                        </div>

                        <form onSubmit={handleAddDept} className="flex flex-wrap gap-2">
                            <input
                                type="text"
                                required
                                placeholder="Acronyme (ex: DIL)"
                                value={nouveauDept.acronyme}
                                onChange={(e) =>
                                    setNouveauDept({ ...nouveauDept, acronyme: e.target.value.toUpperCase() })
                                }
                                className="w-40 min-h-[40px] rounded-md px-3.5 py-2 text-xs font-bold text-white bg-[#0B0B0F] border border-white/[0.1] uppercase focus:outline-none"
                            />
                            <input
                                type="text"
                                placeholder="Libellé complet (optionnel)"
                                value={nouveauDept.nom}
                                onChange={(e) => setNouveauDept({ ...nouveauDept, nom: e.target.value })}
                                className="flex-1 min-w-[180px] min-h-[40px] rounded-md px-3.5 py-2 text-xs font-medium text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={deptState !== 'idle'}
                                className="elastic-btn min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-white/20 text-xs font-bold text-white cursor-pointer"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Ajouter</span>
                            </button>
                        </form>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                        {departements.map((dept) => (
                            <div
                                key={dept.id}
                                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-[#0B0B0F] border border-white/[0.1] text-xs font-bold text-zinc-200"
                            >
                                <span>{dept.acronyme}</span>
                                <button
                                    type="button"
                                    onClick={() => demanderSuppressionDept(dept)}
                                    className="text-zinc-500 hover:text-rose-300 cursor-pointer"
                                    title="Supprimer ce département"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
                )}
            </div>

            <ConfirmModal {...confirmState} onCancel={() => setConfirmState({ open: false })} />
        </div>
    );
}
