import { useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import SidePanel from '../SidePanel';
import DatePicker from '../DatePicker';
import { api } from '../../services/api';
import { CATEGORIES_GRADES } from '../../constants/grades';
import { aujourdhuiISO } from '../../utils/date';

/** Formulaire de création / modification d’un personnel. */
export default function PersonnelFormModal({ editingPerso, departements, defaultDept, onClose, onRefresh }) {
    const getInitialForm = () => ({
        nigend: '',
        nom: '',
        prenom: '',
        grade: 'SGT',
        bureau: defaultDept,
        email: '',
        date_entree_unite: aujourdhuiISO(),
        istc_valide: false,
        istc_epaule_debut: '',
        istc_epaule_fin: '',
        istc_poing_debut: '',
        istc_poing_fin: '',
        port_arme_valide: false,
        port_arme_conclusion: null,
        vmp_valide: false
    });

    const [formData, setFormData] = useState(() =>
        editingPerso
            ? {
                nigend: editingPerso.nigend || '',
                nom: editingPerso.nom,
                prenom: editingPerso.prenom,
                grade: editingPerso.grade,
                bureau: editingPerso.bureau || defaultDept,
                email: editingPerso.email || '',
                date_entree_unite: editingPerso.date_entree_unite,
                istc_valide: editingPerso.istc_valide === 1,
                istc_epaule_debut: editingPerso.istc_epaule_debut || '',
                istc_epaule_fin: editingPerso.istc_epaule_fin || '',
                istc_poing_debut: editingPerso.istc_poing_debut || '',
                istc_poing_fin: editingPerso.istc_poing_fin || '',
                port_arme_valide: editingPerso.port_arme_valide === 1,
                port_arme_conclusion: editingPerso.port_arme_conclusion || null,
                vmp_valide: editingPerso.vmp_valide === 1
            }
            : getInitialForm()
    );
    const [saveState, setSaveState] = useState('idle');
    const [error, setError] = useState('');

    const handleSavePerso = async (e) => {
        e.preventDefault();
        setSaveState('saving');
        setError('');
        try {
            const payload = {
                ...formData,
                nom: formData.nom.trim().toUpperCase(),
                prenom: formData.prenom.trim(),
                istc_epaule_debut: formData.istc_epaule_debut || null,
                istc_epaule_fin: formData.istc_epaule_fin || null,
                istc_poing_debut: formData.istc_poing_debut || null,
                istc_poing_fin: formData.istc_poing_fin || null
            };
            if (editingPerso) {
                await api.updatePersonnel(editingPerso.id, payload);
            } else {
                await api.createPersonnel(payload);
            }
            setSaveState('saved');
            setTimeout(async () => {
                onClose();
                await onRefresh();
            }, 260);
        } catch (err) {
            setError(err.message);
            setSaveState('idle');
        }
    };

    const optionsDepartements = Array.from(
        new Set([
            ...departements.map((d) => d.acronyme).filter(Boolean),
            ...(formData.bureau ? [formData.bureau] : [])
        ])
    );

    return (
        <SidePanel
            titre={editingPerso ? 'Modifier la fiche personnel' : 'Ajouter un personnel'}
            sousTitre={editingPerso ? `${editingPerso.grade} ${editingPerso.nom} ${editingPerso.prenom}` : 'Identité, département et aptitudes'}
            onClose={onClose}
            onSubmit={handleSavePerso}
            footer={
                <>
                            <button
                                type="button"
                                onClick={() => onClose()}
                                className="elastic-btn min-h-[42px] px-5 py-2.5 text-xs font-bold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] hover:text-white rounded-md cursor-pointer"
                            >
                                Annuler
                            </button>
                            <button
                                type="submit"
                                disabled={saveState !== 'idle'}
                                className={`elastic-btn relative min-h-[42px] flex items-center gap-2 px-6 py-2.5 text-xs font-bold border border-white/25 text-white rounded-md cursor-pointer ${saveState === 'saved' ? 'bg-emerald-600' : 'bg-[#975bef] hover:bg-[#8647e6]'
                                    }`}
                            >
                                {saveState === 'saved' && (
                                    <span className="pulse-ring absolute inset-0 rounded-[inherit] bg-emerald-400/45 pointer-events-none" />
                                )}
                                {saveState === 'saving' ? (
                                    <Loader2 key="spin" className="icon-morph w-4 h-4 animate-spin" />
                                ) : saveState === 'saved' ? (
                                    <Check key="ok" className="icon-morph w-4 h-4 stroke-[3]" />
                                ) : (
                                    <Check key="idle" className="icon-morph w-4 h-4" />
                                )}
                                <span>{saveState === 'saved' ? 'Enregistré' : 'Enregistrer'}</span>
                            </button>
                </>
            }
        >
                        <div className="grid grid-cols-3 gap-3">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300 mb-1.5">Grade</label>
                                <select
                                    value={formData.grade}
                                    onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                                    className="w-full min-h-[42px] rounded-md px-3.5 py-2.5 text-sm font-bold text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                                >
                                    {CATEGORIES_GRADES.map((cat) => (
                                        <optgroup key={cat.label} label={cat.label} className="text-white bg-[#14151B] font-bold">
                                            {cat.grades.map((g) => (
                                                <option key={g} value={g} className="text-white bg-[#14151B] font-normal">
                                                    {g}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300 mb-1.5">Nom</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.nom}
                                    onChange={(e) => setFormData({ ...formData, nom: e.target.value.toUpperCase() })}
                                    className="w-full min-h-[42px] rounded-md px-3.5 py-2.5 text-sm font-medium text-white bg-[#0B0B0F] border border-white/[0.1] uppercase focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300 mb-1.5">Prénom</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.prenom}
                                    onChange={(e) => setFormData({ ...formData, prenom: e.target.value })}
                                    className="w-full min-h-[42px] rounded-md px-3.5 py-2.5 text-sm font-medium text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300 mb-1.5">Département</label>
                                <select
                                    required
                                    value={formData.bureau}
                                    onChange={(e) => setFormData({ ...formData, bureau: e.target.value })}
                                    className="w-full min-h-[42px] rounded-md px-3.5 py-2.5 text-sm font-bold text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                                >
                                    {optionsDepartements.map((acro) => (
                                        <option key={acro} value={acro} className="text-white bg-[#14151B]">
                                            {acro}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wide text-zinc-300 mb-1.5">Date d'entrée unité</label>
                                <DatePicker
                                    required
                                    value={formData.date_entree_unite}
                                    onChange={(val) => setFormData({ ...formData, date_entree_unite: val })}
                                />
                            </div>
                        </div>

                        <div className="border-t border-white/[0.08] pt-4 space-y-3">
                            <div className="text-xs font-bold uppercase tracking-wide text-zinc-300">Aptitudes validées</div>
                            <div className="flex flex-wrap gap-2.5 pt-0.5">
                                {[
                                    { key: 'istc_valide', label: 'ISTC à jour' },
                                    { key: 'port_arme_valide', label: "Port d'arme autorisé" },
                                    { key: 'vmp_valide', label: 'VMP à jour' }
                                ].map((item) => {
                                    const checked = formData[item.key];
                                    return (
                                        <button
                                            type="button"
                                            key={item.key}
                                            onClick={() =>
                                                setFormData({
                                                    ...formData,
                                                    [item.key]: !checked,
                                                    // Apte au port d'arme : plus de conclusion d'inaptitude
                                                    ...(item.key === 'port_arme_valide' && !checked ? { port_arme_conclusion: null } : {})
                                                })
                                            }
                                            className={`elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold border select-none cursor-pointer ${checked
                                                ? 'bg-emerald-500/25 border-emerald-400/35 text-emerald-100'
                                                : 'bg-white/[0.05] border-white/[0.08] text-zinc-300 hover:text-white'
                                                }`}
                                        >
                                            <Check
                                                key={checked ? 'on' : 'off'}
                                                className={`icon-morph w-4 h-4 ${checked ? 'opacity-100' : 'opacity-30'}`}
                                            />
                                            <span>{item.label}</span>
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    onClick={() =>
                                        setFormData({
                                            ...formData,
                                            port_arme_conclusion: formData.port_arme_conclusion ? null : 'INAPTE TEMPORAIRE À SERVIR',
                                            port_arme_valide: formData.port_arme_conclusion ? formData.port_arme_valide : false
                                        })
                                    }
                                    title="Conclusion OCA : INAPTE TEMPORAIRE À SERVIR"
                                    className={`elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold border select-none cursor-pointer ${formData.port_arme_conclusion
                                        ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                                        : 'bg-white/[0.05] border-white/[0.08] text-zinc-300 hover:text-white'
                                        }`}
                                >
                                    <X className={`w-4 h-4 ${formData.port_arme_conclusion ? 'opacity-100' : 'opacity-30'}`} />
                                    <span>Inapte port d'arme</span>
                                </button>
                            </div>
                            {formData.port_arme_conclusion && (
                                <p className="text-[11px] font-semibold text-rose-300">Conclusion : {formData.port_arme_conclusion}</p>
                            )}

                            <p className="text-[11px] text-zinc-500 leading-snug">
                                Cocher « ISTC à jour » suffit. Si des dates de fin sont saisies, elles priment : l'ISTC est valide tant qu'un module (Épaule ou Poing) n'est pas expiré.
                            </p>

                            {/* Dates ISTC Orchestra (Épaule / Poing) */}
                            <div className="pt-2 border-t border-white/[0.07] grid grid-cols-2 gap-2.5 text-xs">
                                <div>
                                    <span className="block text-[11px] font-semibold text-zinc-400 mb-1">ISTC Épaule (Début → Fin)</span>
                                    <div className="flex gap-1.5">
                                        <DatePicker
                                            size="sm"
                                            className="w-1/2"
                                            placeholder="--/--/----"
                                            value={formData.istc_epaule_debut}
                                            finPlage={formData.istc_epaule_fin}
                                            onEffacerFin={() => setFormData((f) => ({ ...f, istc_epaule_fin: '' }))}
                                            onChange={(val) => setFormData({ ...formData, istc_epaule_debut: val })}
                                        />
                                        <DatePicker
                                            size="sm"
                                            className="w-1/2"
                                            placeholder="--/--/----"
                                            min={formData.istc_epaule_debut || undefined}
                                            debutPlage={formData.istc_epaule_debut}
                                            value={formData.istc_epaule_fin}
                                            onChange={(val) => setFormData({ ...formData, istc_epaule_fin: val })}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <span className="block text-[11px] font-semibold text-zinc-400 mb-1">ISTC Poing (Début → Fin)</span>
                                    <div className="flex gap-1.5">
                                        <DatePicker
                                            size="sm"
                                            className="w-1/2"
                                            placeholder="--/--/----"
                                            value={formData.istc_poing_debut}
                                            finPlage={formData.istc_poing_fin}
                                            onEffacerFin={() => setFormData((f) => ({ ...f, istc_poing_fin: '' }))}
                                            onChange={(val) => setFormData({ ...formData, istc_poing_debut: val })}
                                        />
                                        <DatePicker
                                            size="sm"
                                            className="w-1/2"
                                            placeholder="--/--/----"
                                            min={formData.istc_poing_debut || undefined}
                                            debutPlage={formData.istc_poing_debut}
                                            value={formData.istc_poing_fin}
                                            onChange={(val) => setFormData({ ...formData, istc_poing_fin: val })}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {error && (
                            <p className="mask-reveal text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/30 px-4 py-3 rounded-md">
                                {error}
                            </p>
                        )}

        </SidePanel>
    );
}
