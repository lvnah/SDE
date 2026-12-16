// DesignationModal.jsx — panneau de création d'une désignation, avec aperçu en direct sur le planning
import { useState, useEffect } from 'react';
import SidePanel from './SidePanel';
import { Check, Loader2, Plus, Eye, Search } from 'lucide-react';
import { api } from '../services/api';
import DatePicker from './DatePicker';
import { dureeJours } from '../utils/date';
import { getStyleCouleurDesignation } from '../constants/couleurs';
import { useApp } from '../contexts/useApp';

const LABEL = 'block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5';
const CHAMP = 'w-full min-h-[40px] rounded-md px-3 py-2 text-sm text-white bg-[#0B0B0F] border border-white/[0.1] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]';

export default function DesignationModal() {
    const { designations, creation, fermerCreation: onClose, chargerDonnees: onSuccess, setApercuDesignation: onApercu } = useApp();
    const personnelFixe = creation?.personnel || null;
    const dateInitiale = creation?.date || '';
    const [typeId, setTypeId] = useState(designations[0]?.id || '');
    const [dateDebut, setDateDebut] = useState(dateInitiale);
    const [dateFin, setDateFin] = useState(dateInitiale);
    const [commentaire, setCommentaire] = useState('');
    const [validerDirectement, setValiderDirectement] = useState(false);
    const [eligibles, setEligibles] = useState([]);
    const [exclus, setExclus] = useState([]);
    const [selectedPersoId, setSelectedPersoId] = useState(null);
    const [loadingEligibles, setLoadingEligibles] = useState(false);
    const [submitState, setSubmitState] = useState('idle'); // idle | loading | success
    const [error, setError] = useState('');
    const [recherche, setRecherche] = useState('');

    const periodeInvalide = Boolean(dateDebut && dateFin && dateFin < dateDebut);
    const saisieComplete = Boolean(typeId && dateDebut && dateFin) && !periodeInvalide;

    useEffect(() => {
        if (!saisieComplete) return undefined;
        let annule = false;
        const charger = async () => {
            setError('');
            setLoadingEligibles(true);
            try {
                const res = await api.getEligibles({ type_designation_id: typeId, date_debut: dateDebut, date_fin: dateFin, avec_exclus: 1 });
                if (annule) return;
                const liste = res.eligibles;
                setEligibles(liste);
                setExclus(res.exclus);
                if (!personnelFixe) {
                    setSelectedPersoId((prev) => (liste.some((p) => p.id === prev) ? prev : liste[0]?.id || null));
                } else if (liste.some((p) => p.id === personnelFixe.id)) {
                    setSelectedPersoId(personnelFixe.id);
                } else {
                    setSelectedPersoId(null);
                    const exclu = res.exclus.find((p) => p.id === personnelFixe.id);
                    const pourquoi = exclu?.raisons?.length ? ` : ${exclu.raisons.join(', ')}` : '';
                    setError(`${personnelFixe.nom} ${personnelFixe.prenom} ne peut pas être désigné${pourquoi}.`);
                }
            } catch (err) {
                if (!annule) {
                    setError(err.message);
                    setEligibles([]);
                    setExclus([]);
                }
            } finally {
                if (!annule) setLoadingEligibles(false);
            }
        };
        charger();
        return () => {
            annule = true;
        };
    }, [saisieComplete, typeId, dateDebut, dateFin, personnelFixe]);

    const termes = recherche.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean);
    const correspond = (p) => {
        if (!termes.length) return true;
        const texte = `${p.nom} ${p.prenom} ${p.grade} ${p.bureau || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        return termes.every((t) => texte.includes(t));
    };
    const eligiblesAffiches = saisieComplete ? eligibles : [];
    const exclusAffiches = saisieComplete ? exclus.filter(correspond) : [];
    const eligiblesFiltres = eligiblesAffiches.map((p, idx) => ({ p, idx })).filter(({ p }) => correspond(p));
    const persoChoisi = saisieComplete ? selectedPersoId : null;
    const perso = eligiblesAffiches.find((p) => p.id === persoChoisi) || null;
    const typeChoisi = designations.find((d) => String(d.id) === String(typeId));
    const erreurAffichee = periodeInvalide ? 'La date de fin doit être postérieure ou égale à la date de début.' : error;

    // Aperçu de la désignation directement sur le planning avant enregistrement
    useEffect(() => {
        if (!onApercu) return undefined;
        onApercu(
            perso && typeChoisi
                ? {
                    id: 'apercu',
                    statut: 'APERCU',
                    type_designation_id: typeChoisi.id,
                    designation_nom: typeChoisi.nom,
                    designation_couleur: typeChoisi.couleur,
                    personnel_id: perso.id,
                    grade: perso.grade,
                    nom: perso.nom,
                    prenom: perso.prenom,
                    bureau: perso.bureau,
                    date_debut: dateDebut,
                    date_fin: dateFin
                }
                : null
        );
        return undefined;
    }, [onApercu, perso, typeChoisi, dateDebut, dateFin]);

    // Retire l'aperçu du planning à la fermeture du panneau
    useEffect(() => () => onApercu?.(null), [onApercu]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!persoChoisi) return;
        setSubmitState('loading');
        setError('');
        try {
            const { id } = await api.createAffectation({
                type_designation_id: Number(typeId),
                personnel_id: Number(persoChoisi),
                date_debut: dateDebut,
                date_fin: dateFin,
                commentaire
            });
            if (validerDirectement) await api.validerAffectations([id]);
            setSubmitState('success');
            setTimeout(async () => {
                await onSuccess();
                onClose();
            }, 260);
        } catch (err) {
            setError(err.message);
            setSubmitState('idle');
        }
    };

    const jours = saisieComplete ? dureeJours(dateDebut, dateFin) : 0;

    return (
        <SidePanel
            largeur={420}
            titre="Nouvelle désignation"
            sousTitre={
                <span className="flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" /> Aperçu en direct sur le planning
                </span>
            }
            onClose={onClose}
            onSubmit={handleSubmit}
            footer={<>
                    <button
                        type="button"
                        onClick={onClose}
                        className="elastic-btn min-h-[40px] px-5 text-xs font-bold text-zinc-300 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] hover:text-white rounded-md cursor-pointer"
                    >
                        Annuler
                    </button>
                    <button
                        type="submit"
                        disabled={!persoChoisi || submitState !== 'idle'}
                        className={`elastic-btn relative min-h-[40px] flex items-center gap-2 px-5 text-xs font-bold border border-white/25 disabled:opacity-40 text-white rounded-md cursor-pointer ${submitState === 'success' ? 'bg-emerald-600' : 'bg-[#975bef] hover:bg-[#8647e6]'}`}
                    >
                        {submitState === 'loading' ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : submitState === 'success' ? (
                            <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                            <Plus className="w-4 h-4 stroke-[2.5]" />
                        )}
                        <span>{submitState === 'success' ? 'Enregistrée' : validerDirectement ? 'Enregistrer et valider' : 'Enregistrer'}</span>
                    </button>
</>}
        >
                    <div>
                        <label className={LABEL}>Catégorie de désignation</label>
                        <div className="relative">
                            <span
                                className="absolute left-3 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: getStyleCouleurDesignation(typeChoisi?.couleur).hex }}
                            />
                            <select required value={typeId} onChange={(e) => setTypeId(e.target.value)} className={`${CHAMP} pl-8 cursor-pointer font-semibold`}>
                                {designations.map((d) => (
                                    <option key={d.id} value={d.id} className="text-white bg-[#14151B]">
                                        {d.nom}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className={LABEL}>Date de début</label>
                            <DatePicker required value={dateDebut} finPlage={dateFin} onEffacerFin={() => setDateFin('')} onChange={setDateDebut} />
                        </div>
                        <div>
                            <label className={LABEL}>Date de fin</label>
                            <DatePicker required value={dateFin} min={dateDebut} debutPlage={dateDebut} onChange={setDateFin} />
                        </div>
                    </div>
                    {jours > 0 && <p className="-mt-2 text-[11px] text-zinc-400">{jours} jour{jours > 1 ? 's' : ''}</p>}

                    <div>
                        <div className="flex items-center justify-between">
                            <label className={LABEL}>Personnel concerné</label>
                            {loadingEligibles && <Loader2 className="w-3.5 h-3.5 text-[var(--accent)] animate-spin mb-1.5" />}
                        </div>
                        {personnelFixe ? (
                            <div className={`${CHAMP} flex items-center gap-2`}>
                                <span className="px-2 py-0.5 rounded bg-white/[0.08] text-[11px] font-bold">{personnelFixe.grade}</span>
                                <span className="font-semibold truncate">
                                    {personnelFixe.nom} {personnelFixe.prenom}
                                </span>
                            </div>
                        ) : (<>
                            <div className="relative mb-2">
                                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={recherche}
                                    onChange={(e) => setRecherche(e.target.value)}
                                    placeholder="Rechercher un personnel (nom, prénom, grade…)"
                                    className={`${CHAMP} pl-8`}
                                />
                            </div>
                            <div className="rounded-md divide-y divide-white/[0.07] max-h-56 overflow-y-auto bg-[#0B0B0F] border border-white/[0.1]">
                                {!dateDebut || !dateFin ? (
                                    <p className="p-4 text-xs text-zinc-400 text-center">Renseignez les dates pour afficher les personnels disponibles.</p>
                                ) : loadingEligibles && eligiblesAffiches.length === 0 ? (
                                    <div className="p-3 space-y-2">
                                        <div className="h-9 bg-white/[0.06] rounded-md animate-pulse" />
                                        <div className="h-9 bg-white/[0.06] rounded-md animate-pulse" />
                                    </div>
                                ) : (<>
                                    {eligiblesAffiches.length === 0 && (
                                    <p className="p-4 text-xs text-zinc-400 text-center">Aucun personnel disponible répondant aux critères sur cette période.</p>
                                    )}
                                    {eligiblesAffiches.length > 0 && eligiblesFiltres.length === 0 && exclusAffiches.length === 0 && (
                                    <p className="p-4 text-xs text-zinc-400 text-center">Aucun personnel ne correspond à « {recherche} ».</p>
                                    )}
                                    {eligiblesFiltres.map(({ p, idx }) => {
                                        const actif = persoChoisi === p.id;
                                        return (
                                            <button
                                                type="button"
                                                key={p.id}
                                                onClick={() => setSelectedPersoId(p.id)}
                                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left cursor-pointer transition-colors ${actif ? 'bg-[var(--accent)] text-white' : 'text-zinc-200 hover:bg-white/[0.04]'}`}
                                            >
                                                <span className="flex items-center gap-2 min-w-0">
                                                    <span className={`text-[11px] font-mono w-4 text-right ${actif ? 'text-white/80' : 'text-zinc-500'}`}>{idx + 1}</span>
                                                    <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${actif ? 'bg-white/20' : 'bg-white/[0.08]'}`}>{p.grade}</span>
                                                    <span className="text-xs font-bold truncate">
                                                        {p.nom} {p.prenom}
                                                    </span>
                                                    <span className={`text-[11px] ${actif ? 'text-white/80' : 'text-zinc-500'}`}>{p.bureau}</span>
                                                </span>
                                                <span className="text-[11px] font-mono font-bold shrink-0">{Number(p.coef_general).toFixed(2)}</span>
                                            </button>
                                        );
                                    })}
                                    {exclusAffiches.length > 0 && (
                                        <div className="px-3 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wide text-zinc-500">
                                            Non éligibles ({exclusAffiches.length})
                                        </div>
                                    )}
                                    {exclusAffiches.map((p) => (
                                        <div
                                            key={p.id}
                                            title={p.raisons.join(' · ')}
                                            className="w-full flex items-center justify-between gap-2 px-3 py-2 opacity-50 cursor-not-allowed"
                                        >
                                            <span className="flex items-center gap-2 min-w-0">
                                                <span className="w-4" />
                                                <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-white/[0.08] text-zinc-300">{p.grade}</span>
                                                <span className="text-xs font-bold truncate text-zinc-300">
                                                    {p.nom} {p.prenom}
                                                </span>
                                            </span>
                                            <span className="text-[10px] font-semibold text-rose-300 text-right shrink-0 max-w-[50%]">{p.raisons.join(' · ')}</span>
                                        </div>
                                    ))}
                                </>)}
                            </div>
                        </>)}
                    </div>

                    <div>
                        <label className={LABEL}>Coefficient associé</label>
                        <div className={`${CHAMP} flex items-center justify-between font-mono`}>
                            <span>{perso ? Number(perso.coef_general).toFixed(2) : '—'}</span>
                            <span className="text-[11px] font-sans text-zinc-500">plus il est bas, plus le personnel est prioritaire</span>
                        </div>
                    </div>

                    <div>
                        <label className={LABEL}>Commentaire (facultatif)</label>
                        <textarea
                            value={commentaire}
                            onChange={(e) => setCommentaire(e.target.value)}
                            maxLength={500}
                            rows={3}
                            placeholder="Précision, consigne, remplacement prévu…"
                            className={`${CHAMP} resize-y`}
                        />
                    </div>

                    <div>
                        <label className={LABEL}>Validation</label>
                        <div className="grid grid-cols-2 gap-1 bg-[#0B0B0F] p-1 rounded-md border border-white/[0.1]">
                            {[
                                { id: false, label: 'En attente' },
                                { id: true, label: 'Validée' }
                            ].map((o) => (
                                <button
                                    key={o.label}
                                    type="button"
                                    onClick={() => setValiderDirectement(o.id)}
                                    className={`py-1.5 rounded text-xs font-bold cursor-pointer ${validerDirectement === o.id ? 'bg-[var(--accent)] text-white' : 'text-zinc-400 hover:text-white'}`}
                                >
                                    {o.label}
                                </button>
                            ))}
                        </div>
                        {validerDirectement && <p className="mt-1.5 text-[11px] text-zinc-400">La désignation sera validée et les coefficients mis à jour.</p>}
                    </div>

                    {erreurAffichee && (
                        <p className="mask-reveal text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/30 px-3 py-2.5 rounded-md">{erreurAffichee}</p>
                    )}
        </SidePanel>
    );
}
