import { useState, useMemo, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import {
    CheckCircle2,
    Plus,
    ChevronLeft,
    ChevronRight,
    Maximize2,
    Minimize2,
    CalendarCheck,
    X,
    Search,
    PanelLeftClose,
    PanelLeftOpen,
    AlertTriangle,
    FileDown,
    Check,
    Upload
} from 'lucide-react';
import { api } from '../services/api';
import { formatDateFr, toISODateLocal, MOIS_COURTS } from '../utils/date';
import { categorieGrade, ORDRE_CATEGORIES, LIBELLE_CATEGORIE } from '../constants/grades';
import ConfirmModal from './ConfirmModal';
import ImportPlanningModal from './planning/ImportPlanningModal';
import { getStyleCouleurDesignation } from '../constants/couleurs';
import InfobulleDesignation from './planning/InfobulleDesignation';
import { detecterConflits } from '../utils/conflits';
import { exporterPlanningMoisPdf } from '../utils/exportPlanningPdf';
import DetailAffectationModal from './planning/DetailAffectationModal';
import FichePersonnelPanel from './planning/FichePersonnelPanel';
import usePlanningHauteur from '../hooks/usePlanningHauteur';
import { getLundiDeLaSemaine, getQuatreSemainesEnJours } from '../utils/planning';
import { useApp } from '../contexts/useApp';
const MOIS = MOIS_COURTS;

/** Intitulé d'une barre du planning : affiché seulement s'il tient en entier, sinon rien. */
function LibelleBarre({ texte, style }) {
    const ref = useRef(null);
    const [tient, setTient] = useState(true);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const mesurer = () => setTient(el.scrollWidth <= el.clientWidth);
        mesurer();
        const obs = new ResizeObserver(mesurer);
        obs.observe(el);
        return () => obs.disconnect();
    }, [texte]);
    return (
        <span
            ref={ref}
            className="absolute inset-y-0 z-[2] flex items-center pointer-events-none font-extrabold text-[11px] text-zinc-950 whitespace-nowrap overflow-hidden"
            style={{ ...style, visibility: tient ? 'visible' : 'hidden' }}
        >
            {texte}
        </span>
    );
}

/** Assombrit une couleur hex (bordure des désignations en attente). */
function assombrir(hex, taux) {
    const n = parseInt(String(hex).slice(1, 7), 16);
    if (Number.isNaN(n)) return 'rgba(0,0,0,0.35)';
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - taux)));
    return `rgb(${c.join(', ')})`;
}

export default function PlanningView() {
    const {
        isAdmin,
        annee,
        setAnnee,
        personnel,
        designations,
        affectations,
        setAffectations,
        indisponibilites,
        chargerDonnees: onRefresh,
        ouvrirCreation: onOpenNewDesignation,
        preferences: { formeDesignations },
        apercuDesignation: apercu
    } = useApp();
    const rectangle = formeDesignations === 'rectangle';
    const maintenant = new Date();
    const anneeCourante = maintenant.getFullYear();
    const moisCourantIdx = maintenant.getMonth();
    const aujourdhuiStr = toISODateLocal(maintenant);

    const anneesDisponibles = [
        anneeCourante - 2,
        anneeCourante - 1,
        anneeCourante,
        anneeCourante + 1,
        anneeCourante + 2
    ];

    const [dateDebut4Semaines, setDateDebut4Semaines] = useState(
        () => new Date(maintenant.getFullYear(), maintenant.getMonth(), 1)
    );
    const [miniCalDate, setMiniCalDate] = useState(
        () => new Date(maintenant.getFullYear(), maintenant.getMonth(), 1)
    );
    const [selectedMiniCalDate, setSelectedMiniCalDate] = useState(null);

    // Le mini-calendrier suit le mois/l'année affichés (flèches, sélecteurs de mois ou d'année)
    const cleMoisAffiche = `${dateDebut4Semaines.getFullYear()}-${dateDebut4Semaines.getMonth()}`;
    const [moisSynchronise, setMoisSynchronise] = useState(cleMoisAffiche);
    if (moisSynchronise !== cleMoisAffiche) {
        setMoisSynchronise(cleMoisAffiche);
        setMiniCalDate(new Date(dateDebut4Semaines.getFullYear(), dateDebut4Semaines.getMonth(), 1));
    }

    const miniCalJours = useMemo(() => {
        const y = miniCalDate.getFullYear();
        const m = miniCalDate.getMonth();
        const premier = new Date(y, m, 1);
        const debut = getLundiDeLaSemaine(premier);
        const liste = [];
        for (let i = 0; i < 42; i++) {
            const d = new Date(debut);
            d.setDate(debut.getDate() + i);
            liste.push({
                date: d,
                iso: toISODateLocal(d),
                numero: d.getDate(),
                estMoisCourant: d.getMonth() === m
            });
        }
        return liste;
    }, [miniCalDate]);

    const [isExpanded, setIsExpanded] = useState(false);
    const [sidebarVisible, setSidebarVisible] = useState(() => localStorage.getItem('sde_planning_sidebar') !== 'masquee');
    const basculerSidebar = () =>
        setSidebarVisible((v) => {
            localStorage.setItem('sde_planning_sidebar', v ? 'masquee' : 'visible');
            return !v;
        });
    const [filtreStatut, setFiltreStatut] = useState('TOUS');
    const [selectedDesignations, setSelectedDesignations] = useState([]);
    const [recherchePersonnel, setRecherchePersonnel] = useState('');
    const [hoveredCol, setHoveredCol] = useState(null);
    const [flashPeriodeCourante, setFlashPeriodeCourante] = useState(false);

    const [detailModal, setDetailModal] = useState(null);
    const [fichePerso, setFichePerso] = useState(null);
    // Amène le planning sur le mois de la désignation en cours de saisie
    const [moisApercu, setMoisApercu] = useState(null);
    const cleApercu = apercu?.date_debut?.slice(0, 7) || null;
    if (cleApercu !== moisApercu) {
        setMoisApercu(cleApercu);
        if (cleApercu) {
            const [y, m] = cleApercu.split('-').map(Number);
            setDateDebut4Semaines(new Date(y, m - 1, 1));
            if (y !== annee) setAnnee(y);
        }
    }
    const fermerFiche = useCallback(() => setFichePerso(null), []);
    const [infobulle, setInfobulle] = useState(null);
    const afficherInfobulle = (e, mission) => {
        const r = e.currentTarget.getBoundingClientRect();
        setInfobulle({ mission, x: e.clientX, haut: r.top, bas: r.bottom });
    };
    useEffect(() => {
        if (!infobulle) return undefined;
        const masquer = () => setInfobulle(null);
        window.addEventListener('scroll', masquer, true);
        return () => window.removeEventListener('scroll', masquer, true);
    }, [infobulle]);
    const deplacerInfobulle = (e) => setInfobulle((i) => (i ? { ...i, x: e.clientX } : i));
    const [selectionBrute, setSelectedBrouillonIds] = useState([]);
    // Ne garde que les désignations encore existantes et toujours en attente (supprimées ou validées entre-temps → retirées)
    const selectedBrouillonIds = useMemo(() => {
        const enAttente = new Set(affectations.filter((a) => a.statut === 'BROUILLON').map((a) => a.id));
        return selectionBrute.filter((id) => enAttente.has(id));
    }, [selectionBrute, affectations]);
    const [confirmState, setConfirmState] = useState({ open: false });
    const [importOuvert, setImportOuvert] = useState(false);

    const toggleSelectBrouillon = (id) => {
        setSelectedBrouillonIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const { jours: jours4Semaines, semaines: entetes4Semaines } = useMemo(
        () => getQuatreSemainesEnJours(dateDebut4Semaines),
        [dateDebut4Semaines]
    );

    const moisActifJours = useMemo(() => {
        const milieu = jours4Semaines[10] || jours4Semaines[0];
        return milieu ? milieu.moisIdx : moisCourantIdx;
    }, [jours4Semaines, moisCourantIdx]);

    const getCouleurPourDesignation = (nomOuId, couleurDirecte = null) => {
        if (couleurDirecte) return getStyleCouleurDesignation(couleurDirecte);
        const desig = designations.find((d) => d.id === nomOuId || d.nom === nomOuId);
        if (desig?.couleur) return getStyleCouleurDesignation(desig.couleur);
        const affAvecCouleur = affectations.find(
            (a) => (a.type_designation_id === nomOuId || a.designation_nom === nomOuId) && a.designation_couleur
        );
        return getStyleCouleurDesignation(affAvecCouleur?.designation_couleur);
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isExpanded && !detailModal && !fichePerso && !confirmState.open) {
                setIsExpanded(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isExpanded, detailModal, fichePerso, confirmState.open]);

    const changerAnnee = (nouvelleAnnee) => {
        setAnnee(nouvelleAnnee);
        setDateDebut4Semaines((prev) => new Date(nouvelleAnnee, prev.getMonth(), 1));
    };


    const selectionnerMoisPourJours = (moisIdx) => {
        setDateDebut4Semaines(new Date(annee, moisIdx, 1));
        setSelectedMiniCalDate(null);
        setHoveredCol(null);
    };

    const decalerSemaines = (nbSemaines) => {
        const deltaMois = nbSemaines > 0 ? 1 : -1;
        setDateDebut4Semaines((prev) => {
            const next = new Date(prev.getFullYear(), prev.getMonth() + deltaMois, 1);
            if (next.getFullYear() >= anneeCourante - 2 && next.getFullYear() <= anneeCourante + 2) {
                setAnnee(next.getFullYear());
            }
            return next;
        });
        setSelectedMiniCalDate(null);
        setHoveredCol(null);
    };

    const revenirPeriodeEnCours = () => {
        setAnnee(anneeCourante);
        setDateDebut4Semaines(new Date(maintenant.getFullYear(), maintenant.getMonth(), 1));
        setMiniCalDate(new Date(maintenant.getFullYear(), maintenant.getMonth(), 1));
        setSelectedMiniCalDate(null);
        setFlashPeriodeCourante(true);
        setTimeout(() => setFlashPeriodeCourante(false), 900);
    };

    const typesPresents = useMemo(() => {
        const depuisConfig = designations.map((d) => d.nom).filter(Boolean);
        const depuisAffectations = affectations.map((a) => a.designation_nom).filter(Boolean);
        return Array.from(new Set([...depuisConfig, ...depuisAffectations]));
    }, [designations, affectations]);

    // Multi-sélection libre de plusieurs désignations dans le filtre
    const toggleDesignationFilter = (nom) => {
        setSelectedDesignations((prev) =>
            prev.includes(nom) ? prev.filter((item) => item !== nom) : [...prev, nom]
        );
    };

    const bornesJours = useMemo(() => {
        if (jours4Semaines.length === 0) return { debut: `${annee}-01-01`, fin: `${annee}-12-31` };
        return {
            debut: jours4Semaines[0].iso,
            fin: jours4Semaines[jours4Semaines.length - 1].iso
        };
    }, [jours4Semaines, annee]);

    const affectationsFiltrees = useMemo(() => {
        const liste = apercu ? [...affectations, apercu] : affectations;
        return liste.filter((a) => {
            if (a === apercu) return true; // l'aperçu reste visible quels que soient les filtres
            const matchPeriode = a.date_debut <= bornesJours.fin && a.date_fin >= bornesJours.debut;
            const matchStatut = filtreStatut === 'TOUS' || a.statut === filtreStatut;
            const matchDesignation =
                selectedDesignations.length === 0 || selectedDesignations.includes(a.designation_nom);
            return matchPeriode && matchStatut && matchDesignation;
        });
    }, [affectations, apercu, bornesJours, filtreStatut, selectedDesignations]);

    // Badge COEF : couleur selon l'écart à la moyenne de l'effectif
    const coefMoyen = useMemo(() => {
        const valeurs = personnel.map((p) => p.coef_general || 0);
        return valeurs.length ? valeurs.reduce((t, v) => t + v, 0) / valeurs.length : 0;
    }, [personnel]);
    const classeCoef = (coef) => {
        if (!coef) return 'coef-nul';
        if (!coefMoyen) return 'coef-moyen';
        const r = coef / coefMoyen;
        return r < 0.75 ? 'coef-faible' : r <= 1.25 ? 'coef-moyen' : r <= 2 ? 'coef-eleve' : 'coef-tres-eleve';
    };

    const personnelTrie = useMemo(() => {
        let liste = [...personnel];
        if (selectedDesignations.length > 0 || filtreStatut !== 'TOUS') {
            const idsAvecDesignation = new Set(affectationsFiltrees.map((a) => a.personnel_id));
            liste = liste.filter((p) => idsAvecDesignation.has(p.id));
        }
        const q = recherchePersonnel.trim().toLowerCase();
        if (q) {
            liste = liste.filter((p) => `${p.nom} ${p.prenom} ${p.prenom} ${p.nom} ${p.grade}`.toLowerCase().includes(q));
        }
        // Regroupement visuel par catégorie de grade (ordre stable dans chaque groupe)
        liste = liste
            .map((p, i) => ({ p, i }))
            .sort((a, b) => ORDRE_CATEGORIES.indexOf(categorieGrade(a.p.grade)) - ORDRE_CATEGORIES.indexOf(categorieGrade(b.p.grade)) || a.i - b.i)
            .map(({ p }) => p);
        return liste;
    }, [personnel, recherchePersonnel, selectedDesignations, filtreStatut, affectationsFiltrees]);

    // Hauteur du planning = bas du panneau latéral ; les lignes s'étirent s'il y a peu de personnels
    const { asideRef, grilleRef, hauteurGrille, hauteurPanneau, enteteGrille, remplissageGrille } = usePlanningHauteur(!isExpanded, [
        sidebarVisible,
        personnelTrie,
        recherchePersonnel,
        filtreStatut,
        selectedDesignations
    ]);

    const indisposFiltrees = useMemo(() => {
        return indisponibilites.filter((ind) => {
            return ind.date_debut <= bornesJours.fin && ind.date_fin >= bornesJours.debut;
        });
    }, [indisponibilites, bornesJours]);

    // Alertes : indisponibilité, double désignation, aptitude manquante
    const conflits = useMemo(
        () => detecterConflits({ affectations, indisponibilites, personnel, designations }),
        [affectations, indisponibilites, personnel, designations]
    );

    const brouillonsIds = useMemo(
        () => affectationsFiltrees.filter((a) => a.statut === 'BROUILLON').map((a) => a.id),
        [affectationsFiltrees]
    );


    const getContenuDuJour = (personnelId, jourIso) => {
        return {
            missions: affectationsFiltrees.filter(
                (a) =>
                    a.personnel_id === personnelId &&
                    a.date_debut <= jourIso &&
                    a.date_fin >= jourIso
            ),
            absences: indisposFiltrees.filter(
                (ind) =>
                    ind.personnel_id === personnelId &&
                    ind.date_debut <= jourIso &&
                    ind.date_fin >= jourIso
            )
        };
    };

    const ouvrirDetail = (aff) => setDetailModal(aff);

    // Fait défiler la grille pour que l'aperçu soit visible à gauche du panneau de saisie
    useEffect(() => {
        if (!apercu) return;
        const id = requestAnimationFrame(() => {
            const grille = grilleRef.current;
            const el = grille?.querySelector('.designation-apercu');
            if (!grille || !el) return;
            const g = grille.getBoundingClientRect();
            const r = el.getBoundingClientRect();
            const zoneFixe = 270; // colonnes Personnel + Coef.
            grille.scrollBy({ left: r.left - (g.left + zoneFixe + 24), behavior: 'smooth' });
            const ligne = el.closest('tr')?.getBoundingClientRect();
            if (ligne && (ligne.top < g.top + 70 || ligne.bottom > g.bottom)) {
                grille.scrollBy({ top: ligne.top - g.top - 120, behavior: 'smooth' });
            }
        });
        return () => cancelAnimationFrame(id);
    }, [apercu, grilleRef]);


    const demanderValidation = (ids) => {
        if (!ids.length) return;
        setConfirmState({
            open: true,
            title: 'Valider les désignations',
            message: `Confirmer la validation définitive de ${ids.length} désignation(s) ? Les coefficients seront mis à jour.`,
            confirmLabel: 'Valider',
            variant: 'primary',
            onConfirm: async () => {
                setConfirmState({ open: false });
                if (setAffectations) {
                    setAffectations((prev) =>
                        prev.map((a) => (ids.includes(a.id) ? { ...a, statut: 'VALIDE' } : a))
                    );
                }
                setDetailModal(null);
                await api.validerAffectations(ids);
                await onRefresh();
            }
        });
    };

    const demanderSuppression = (id) => {
        setConfirmState({
            open: true,
            title: 'Supprimer la désignation',
            message: 'Cette ligne sera retirée du planning. Confirmer la suppression ?',
            confirmLabel: 'Supprimer',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmState({ open: false });
                if (setAffectations) {
                    setAffectations((prev) => prev.filter((a) => a.id !== id));
                }
                setDetailModal(null);
                await api.deleteAffectation(id);
                await onRefresh();
            }
        });
    };


    return (
        <div
            className={
                isExpanded
                    ? 'fixed inset-0 z-50 bg-[#0B0B0F] overflow-y-auto px-6 py-5 space-y-4'
                    : 'space-y-4'
            }
        >
            {/* Barre de navigation temporelle + Grille avec panneau latéral */}
            <div className={!isExpanded ? 'flex flex-col lg:flex-row gap-5 items-start' : 'space-y-4'}>
                {!isExpanded && sidebarVisible && (
                    <aside ref={asideRef} style={hauteurPanneau ? { maxHeight: hauteurPanneau } : undefined} className="overflow-y-auto select-none w-full lg:w-[228px] shrink-0 self-start lg:border-r border-white/[0.08] lg:pr-3 divide-y divide-white/[0.07]">
                        {/* Mini-calendrier */}
                        <div className="p-3 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-bold text-white">
                                    {MOIS[miniCalDate.getMonth()]} {miniCalDate.getFullYear()}
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedMiniCalDate(null);
                                            setMiniCalDate(
                                                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                                            );
                                        }}
                                        className="elastic-btn w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedMiniCalDate(null);
                                            setMiniCalDate(
                                                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                                            );
                                        }}
                                        className="elastic-btn w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-bold text-zinc-500">
                                {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map((j) => (
                                    <div key={j} className="py-1">
                                        {j}
                                    </div>
                                ))}
                            </div>

                            <div className="grid grid-cols-7 gap-0.5 text-center">
                                {miniCalJours.map((d) => {
                                    const isToday = d.iso === aujourdhuiStr;
                                    const isSelected = d.iso === selectedMiniCalDate;
                                    const inRange =
                                        d.iso >= bornesJours.debut &&
                                        d.iso <= bornesJours.fin;
                                    return (
                                        <button
                                            key={d.iso}
                                            type="button"
                                            onClick={() => {
                                                setSelectedMiniCalDate((prev) => (prev === d.iso ? null : d.iso));
                                                setDateDebut4Semaines(new Date(d.date.getFullYear(), d.date.getMonth(), 1));
                                                if (d.date.getFullYear() !== annee) {
                                                    setAnnee(d.date.getFullYear());
                                                }
                                            }}
                                            className={`h-6 rounded text-[11px] font-bold flex items-center justify-center cursor-pointer transition-colors ${isSelected
                                                ? 'bg-blue-500 text-white font-extrabold'
                                                : isToday
                                                    ? 'bg-red-400 text-zinc-950 font-extrabold'
                                                    : inRange
                                                        ? 'bg-[#975bef]/30 text-white'
                                                        : d.estMoisCourant
                                                            ? 'text-zinc-200 hover:bg-white/[0.08]'
                                                            : 'text-zinc-600 hover:bg-white/[0.04]'
                                                }`}
                                        >
                                            {d.numero}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Filtres par catégorie */}
                            <div className="p-3 space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Catégories</span>
                                    {(selectedDesignations.length > 0 || filtreStatut !== 'TOUS') && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedDesignations([]);
                                                setFiltreStatut('TOUS');
                                            }}
                                            className="text-[11px] font-bold text-[#975bef] hover:text-white cursor-pointer"
                                        >
                                            Réinitialiser
                                        </button>
                                    )}
                                </div>
                                <div className="space-y-0.5">
                                    {typesPresents.map((nom) => {
                                        const actif = selectedDesignations.includes(nom);
                                        const styleDesig = getCouleurPourDesignation(nom);
                                        return (
                                            <button
                                                key={nom}
                                                type="button"
                                                onClick={() => toggleDesignationFilter(nom)}
                                                className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-xs font-semibold text-left cursor-pointer transition-colors ${actif
                                                    ? 'bg-white/[0.1] text-white'
                                                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                                                    }`}
                                            >
                                                <span
                                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                                    style={{ backgroundColor: styleDesig.hex }}
                                                />
                                                <span className="truncate">{nom}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Filtres par statut */}
                            <div className="p-3 space-y-1.5">
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                    Statut
                                </label>
                                <div className="grid grid-cols-3 gap-1 bg-[#0B0B0F] p-1 rounded-md border border-white/[0.06]">
                                    {[
                                        { id: 'TOUS', label: 'Tous' },
                                        { id: 'BROUILLON', label: 'Attente' },
                                        { id: 'VALIDE', label: 'Validé' }
                                    ].map((st) => (
                                        <button
                                            key={st.id}
                                            type="button"
                                            onClick={() => setFiltreStatut(st.id)}
                                            className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${filtreStatut === st.id
                                                ? 'bg-[#975bef] text-white'
                                                : 'text-zinc-400 hover:text-white'
                                                }`}
                                        >
                                            {st.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            {isAdmin && (
                                <p className="p-3 text-[11px] leading-snug text-zinc-500">
                                    Astuce : <kbd className="px-1 py-0.5 rounded bg-white/[0.08] border border-white/[0.12] text-zinc-300 font-mono text-[10px]">Maj</kbd> + clic sur une désignation en attente pour en sélectionner plusieurs.
                                </p>
                            )}
                    </aside>
                )}

                <div className={!isExpanded ? 'flex-1 min-w-0 w-full flex flex-col gap-4' : 'space-y-4'}>
            {/* Barre de navigation temporelle (compacte) */}
            <div className="border-b border-white/[0.08] pb-3 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                    {!isExpanded && (
                        <button
                            type="button"
                            onClick={basculerSidebar}
                            title={sidebarVisible ? 'Masquer le panneau latéral' : 'Afficher le panneau latéral'}
                            className="elastic-btn w-9 h-9 rounded-md bg-[#0B0B0F] border border-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                            {sidebarVisible ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
                        </button>
                    )}
                    {/* Précédent / période / suivant */}
                    <div
                        className={`inline-flex items-center bg-[#0B0B0F] border border-white/[0.08] rounded-md`}
                    >
                        <button
                            type="button"
                            onClick={() => decalerSemaines(-1)}
                            title="Mois précédent"
                            className="elastic-btn w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-l-md cursor-pointer"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <select
                                value={moisActifJours}
                                onChange={(e) => selectionnerMoisPourJours(Number(e.target.value))}
                                aria-label="Mois"
                                className="h-10 pl-3 pr-1 bg-transparent border-l border-white/[0.08] text-xs font-bold text-zinc-100 focus:outline-none cursor-pointer"
                            >
                                {MOIS.map((m, idx) => (
                                    <option key={m} value={idx} className="bg-[#14151B]">{m}</option>
                                ))}
                            </select>
                        <select
                            value={annee}
                            onChange={(e) => changerAnnee(Number(e.target.value))}
                            aria-label="Année"
                            className="h-10 pl-3 pr-1 bg-transparent border-l border-white/[0.08] text-xs font-bold text-zinc-100 focus:outline-none cursor-pointer"
                        >
                            {anneesDisponibles.map((yr) => (
                                <option key={yr} value={yr} className="bg-[#14151B]">{yr}</option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() => decalerSemaines(1)}
                            title="Mois suivant"
                            className="elastic-btn w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] border-l border-white/[0.08] rounded-r-md cursor-pointer"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={revenirPeriodeEnCours}
                        title="Revenir à aujourd'hui"
                        className="elastic-btn h-10 inline-flex items-center gap-1.5 px-3.5 rounded-md text-xs font-bold text-zinc-200 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] cursor-pointer"
                    >
                        <CalendarCheck className="w-4 h-4 text-zinc-400" />
                        <span className="hidden 2xl:inline">Aujourd'hui</span>
                    </button>

                    <div className="relative w-[170px] 2xl:w-[240px]">
                        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="search"
                            value={recherchePersonnel}
                            onChange={(e) => setRecherchePersonnel(e.target.value)}
                            placeholder="Rechercher un personnel…"
                            aria-label="Rechercher un personnel par nom"
                            className="w-full h-10 rounded-md pl-9 pr-3 text-xs font-semibold text-zinc-100 bg-[#0B0B0F] border border-white/[0.08] placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                        />
                    </div>

                    {/* Actions : à droite de la barre */}
                    <div className="ml-auto flex items-center gap-2">
                        {conflits.size > 0 && (
                            <span
                                title={[...conflits.entries()].map(([id, r]) => {
                                    const a = affectations.find((x) => x.id === id);
                                    return a ? `${a.grade} ${a.nom} – ${a.designation_nom} (${formatDateFr(a.date_debut)}) : ${r.join(', ')}` : '';
                                }).join('\n')}
                                className="h-9 inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-bold text-red-300 bg-red-500/10 border border-red-400/30 cursor-help"
                            >
                                <AlertTriangle className="w-4 h-4" />
                                {conflits.size}<span className="hidden 2xl:inline"> conflit{conflits.size > 1 ? 's' : ''}</span>
                            </span>
                        )}
                        {isAdmin && selectedBrouillonIds.length > 0 && (
                            <div className="inline-flex items-center rounded-md border border-emerald-300/60 overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => {
                                        demanderValidation(selectedBrouillonIds);
                                        setSelectedBrouillonIds([]);
                                    }}
                                    className="h-9 flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold px-3 cursor-pointer"
                                >
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>Valider ({selectedBrouillonIds.length})</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedBrouillonIds([])}
                                    title="Annuler la sélection"
                                    className="h-9 w-8 flex items-center justify-center bg-emerald-600/80 hover:bg-emerald-600 text-zinc-950 cursor-pointer"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                        {isAdmin && brouillonsIds.length > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    demanderValidation(brouillonsIds);
                                    setSelectedBrouillonIds([]);
                                }}
                                title="Valider toutes les désignations en attente"
                                className="elastic-btn h-9 flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-200 text-xs font-bold px-3 rounded-md cursor-pointer"
                            >
                                <CheckCircle2 className="w-4 h-4 text-zinc-400" />
                                <span className="hidden 2xl:inline">Tout valider</span>
                                <span className="px-1.5 rounded bg-white/[0.08] font-mono">{brouillonsIds.length}</span>
                            </button>
                        )}
                        {isAdmin && (
                            <button
                                type="button"
                                onClick={() => setImportOuvert(true)}
                                title="Importer un planning (.txt)"
                                className="elastic-btn h-9 flex items-center gap-1.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-200 text-xs font-bold px-3 rounded-md cursor-pointer"
                            >
                                <Upload className="w-4 h-4 text-zinc-400" />
                                <span className="hidden 2xl:inline">Importer</span>
                            </button>
                        )}
                        {isAdmin && (
                            <button
                                type="button"
                                onClick={() => onOpenNewDesignation?.()}
                                title="Nouvelle désignation"
                                className="elastic-btn h-9 flex items-center gap-1.5 bg-[#975bef] hover:bg-[#8647e6] border border-white/20 text-white text-xs font-bold px-3.5 rounded-md cursor-pointer"
                            >
                                <Plus className="w-4 h-4 stroke-[2.5]" />
                                <span>Nouvelle</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() =>
                                exporterPlanningMoisPdf({
                                    annee: dateDebut4Semaines.getFullYear(),
                                    mois: dateDebut4Semaines.getMonth(),
                                    personnel: personnelTrie,
                                    affectations: affectations.filter((a) => a.id !== 'apercu'),
                                    indisponibilites,
                                    designations
                                })
                            }
                            title="Exporter le mois affiché en PDF"
                            className="elastic-btn w-9 h-9 rounded-md bg-[#0B0B0F] border border-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                            <FileDown className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsExpanded((prev) => !prev)}
                            title={isExpanded ? 'Revenir à la taille normale (Échap)' : 'Agrandir le planning'}
                            className="elastic-btn w-9 h-9 rounded-md bg-[#0B0B0F] border border-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                        </button>
                    </div>
                </div>

                {/* Filtres ergonomiques en mode Agrandir */}
                {isExpanded && (
                    <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                                Catégories :
                            </span>
                            {typesPresents.map((nom) => {
                                const actif = selectedDesignations.includes(nom);
                                const styleDesig = getCouleurPourDesignation(nom);
                                return (
                                    <button
                                        key={nom}
                                        type="button"
                                        onClick={() => toggleDesignationFilter(nom)}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors border ${actif
                                            ? 'bg-white/[0.12] border-white/25 text-white'
                                            : 'bg-[#0B0B0F] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                                            }`}
                                    >
                                        <span
                                            className="w-2 h-2 rounded-full shrink-0"
                                            style={{ backgroundColor: styleDesig.hex }}
                                        />
                                        <span>{nom}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap">
                            <div className="inline-flex items-center gap-1 bg-[#0B0B0F] p-1 rounded-md border border-white/[0.08]">
                                {[
                                    { id: 'TOUS', label: 'Tous' },
                                    { id: 'BROUILLON', label: 'Attente' },
                                    { id: 'VALIDE', label: 'Validé' }
                                ].map((st) => (
                                    <button
                                        key={st.id}
                                        type="button"
                                        onClick={() => setFiltreStatut(st.id)}
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${filtreStatut === st.id
                                            ? 'bg-[#975bef] text-white'
                                            : 'text-zinc-400 hover:text-white'
                                            }`}
                                    >
                                        {st.label}
                                    </button>
                                ))}
                            </div>

                            {(selectedDesignations.length > 0 || filtreStatut !== 'TOUS') && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedDesignations([]);
                                        setFiltreStatut('TOUS');
                                    }}
                                    className="text-xs font-bold text-[#975bef] hover:text-white cursor-pointer"
                                >
                                    Réinitialiser
                                </button>
                            )}
                        </div>
                    </div>
                )}

            </div>

            {/* Tableau Planning : Mode "Par mois" (12 mois) OU Mode "Par jours (4 semaines / 28 jours)" */}
                <div ref={grilleRef} style={hauteurGrille ? { height: hauteurGrille, scrollPaddingTop: enteteGrille } : undefined} className={`planning-scroll bg-[#14151B] border border-white/[0.08] rounded-lg overflow-auto overscroll-contain`}>
                    <table className="select-none w-full table-fixed border-collapse text-left min-w-[1380px]">
                        <thead className="sticky top-0 z-20 bg-[#121318]">
                            <tr className="bg-[#0D0E13] border-b border-white/[0.08] text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                                <th
                                    rowSpan={2}
                                    className="sticky left-0 z-30 py-2.5 px-3 w-[200px] bg-[#1B1D26] border-r border-white/[0.1] whitespace-nowrap"
                                >
                                    Personnel
                                </th>
                                <th
                                    rowSpan={2}
                                    className="sticky left-[200px] z-30 py-2.5 px-1.5 w-[58px] text-center bg-[#1B1D26] border-r border-white/[0.1] whitespace-nowrap shadow-[2px_0_0_rgba(0,0,0,0.35)]"
                                >
                                    Coef.
                                </th>
                                {entetes4Semaines.map((sem, sIdx) => (
                                    <th
                                        key={sem.key}
                                        colSpan={sem.colSpan}
                                        className={`py-1.5 px-1 text-center border-r-2 border-r-zinc-500/70 last:border-r-0 whitespace-nowrap overflow-hidden text-ellipsis ${sIdx % 2 === 1 ? 'bg-white/[0.02]' : ''
                                            }`}
                                    >
                                        <span className="text-white font-extrabold">{sem.label}</span>
                                    </th>
                                ))}
                            </tr>

                            <tr className="bg-[#101116] border-b border-white/[0.08] text-[10px] font-bold text-zinc-400">
                                {jours4Semaines.map((j, idx) => {
                                    const isAujourdhui = j.iso === aujourdhuiStr;
                                    const isSelectedDay = j.iso === selectedMiniCalDate;
                                    const isDebutSemaine = idx > 0 && j.semaineIndex !== jours4Semaines[idx - 1].semaineIndex;
                                    return (
                                        <th
                                            title={j.ferie || undefined}
                                            key={j.iso}
                                            onMouseEnter={() => setHoveredCol(idx)}
                                            onMouseLeave={() => setHoveredCol(null)}
                                            className={`py-1.5 px-0.5 text-center border-r border-white/[0.06] last:border-r-0 transition-colors whitespace-nowrap ${j.horsMois ? 'opacity-40' : ''} ${isDebutSemaine ? 'border-l-2 border-l-zinc-500/70' : ''
                                                } ${isSelectedDay
                                                    ? 'bg-blue-500/25 text-blue-200 border-x border-x-blue-400/70'
                                                    : isAujourdhui
                                                        ? `ligne-aujourdhui text-red-300 ${j.isWeekend ? 'jour-weekend' : ''} ${flashPeriodeCourante ? 'bg-red-400/20' : ''}`
                                                        : hoveredCol === idx
                                                        ? 'bg-white/[0.06] text-white'
                                                        : j.isWeekend
                                                            ? 'jour-weekend text-zinc-500'
                                                            : ''
                                                }`}
                                        >
                                            <div className="uppercase tracking-tighter text-[10px]">{j.jourNom}</div>
                                            <div className={`font-mono text-xs font-extrabold ${isAujourdhui ? 'inline-block min-w-[22px] px-1 rounded-full bg-red-500 text-white' : 'text-zinc-100'}`}>
                                                {j.numero}
                                            </div>
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>

                        <tbody key={`${filtreStatut}-${recherchePersonnel}-${selectedDesignations.join(",")}`} className="divide-y divide-white/[0.06]">
                            {personnelTrie.length === 0 ? (
                                <tr>
                                    <td colSpan={30} className="p-10 text-center text-sm text-zinc-400">
                                        {recherchePersonnel.trim()
                                            ? `Aucun personnel ne correspond à « ${recherchePersonnel.trim()} ».`
                                            : selectedDesignations.length > 0
                                            ? 'Aucun personnel n’a effectué les désignations sélectionnées sur ces 4 semaines.'
                                            : 'Aucun personnel enregistré.'}
                                    </td>
                                </tr>
                            ) : (
                                personnelTrie.flatMap((p, i) => [
                                    (i === 0 || categorieGrade(personnelTrie[i - 1].grade) !== categorieGrade(p.grade)) && (
                                        <tr key={`cat-${p.id}`} className="bg-[#0B0B0F]">
                                            <td colSpan={jours4Semaines.length + 2} className="p-0 border-y border-white/[0.08]">
                                                <div className="sticky left-0 inline-flex items-center px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                                                {LIBELLE_CATEGORIE[categorieGrade(p.grade)]}
                                                <span className="ml-2 text-zinc-500 font-mono">{personnelTrie.filter((x) => categorieGrade(x.grade) === categorieGrade(p.grade)).length}</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ),
                                    (
                                    <tr
                                        key={p.id}
                                        className={`${isExpanded ? 'h-[68px]' : 'h-[58px]'
                                            } hover:bg-white/[0.02] transition-colors duration-150`}
                                    >
                                        <td className="sticky left-0 z-10 px-3 bg-[#1B1D26] border-r border-white/[0.1] align-middle overflow-hidden">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="shrink-0 inline-flex items-center justify-center rounded-md bg-white/[0.07] border border-white/[0.1] font-bold text-zinc-100 w-11 py-0.5 text-[11px]">
                                                    {p.grade}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => setFichePerso(p)}
                                                    title={`Voir la fiche de ${p.grade} ${p.nom} ${p.prenom}`}
                                                    className="min-w-0 flex flex-col text-left leading-tight hover:underline underline-offset-2 cursor-pointer text-[13px]"
                                                >
                                                    <span className="font-bold text-white truncate">{p.nom}</span>
                                                    <span className="font-medium text-zinc-400 text-[11px] truncate">{p.prenom}</span>
                                                </button>
                                            </div>
                                        </td>

                                        <td
                                            className={`sticky left-[200px] z-10 px-1 text-xs text-center font-mono font-bold bg-[#1B1D26] border-r border-white/[0.1] shadow-[2px_0_0_rgba(0,0,0,0.35)] align-middle ${p.coef_general === 0 ? 'text-zinc-500' : 'text-zinc-100'
                                                }`}
                                        >
                                            <span className={`coef-badge ${classeCoef(p.coef_general)}`}>{p.coef_general.toFixed(2)}</span>
                                        </td>

                                        {jours4Semaines.map((j, jIdx) => {
                                            const { missions, absences } = getContenuDuJour(p.id, j.iso);
                                            const prevContenu = jIdx > 0 ? getContenuDuJour(p.id, jours4Semaines[jIdx - 1].iso) : null;
                                            const nextContenu = jIdx < jours4Semaines.length - 1 ? getContenuDuJour(p.id, jours4Semaines[jIdx + 1].iso) : null;
                                            const isAujourdhui = j.iso === aujourdhuiStr;
                                            const isSelectedDay = j.iso === selectedMiniCalDate;
                                            const isHovered = hoveredCol === jIdx;
                                            const isDebutSemaine = jIdx > 0 && j.semaineIndex !== jours4Semaines[jIdx - 1].semaineIndex;
                                            // Une désignation/absence qui continue sur le jour voisin : pas de séparation grise
                                            const bordureDroite = 'border-r border-white/[0.07] last:border-r-0';
                                            const bordureX = (couleur) =>
                                                `border-l ${couleur} border-r ${couleur}`;

                                            return (
                                                <td
                                                    key={j.iso}
                                                    onClick={
                                                        isAdmin && missions.length === 0 && absences.length === 0
                                                            ? () => onOpenNewDesignation?.({ personnel: p, date: j.iso })
                                                            : undefined
                                                    }
                                                    title={isAdmin && missions.length === 0 && absences.length === 0 ? `Créer une désignation pour ${p.nom} ${p.prenom} le ${formatDateFr(j.iso)}` : undefined}
                                                    onMouseEnter={() => setHoveredCol(jIdx)}
                                                    onMouseLeave={() => setHoveredCol(null)}
                                                    className={`py-0.5 px-0 ${isSelectedDay ? '' : bordureDroite} align-middle transition-colors ${isDebutSemaine && !isSelectedDay && !isAujourdhui ? 'border-l-2 border-l-zinc-500/70' : ''
                                                        } ${isAujourdhui ? 'ligne-aujourdhui' : ''} ${isSelectedDay
                                                            ? `bg-blue-500/15 ${bordureX('border-blue-400/50')}`
                                                            : isHovered
                                                                ? 'bg-white/[0.05]'
                                                                : j.isWeekend
                                                                    ? 'jour-weekend'
                                                                    : ''
                                                        }`}
                                                >
                                                    <div className="flex flex-col gap-0.5 justify-center select-none">
                                                        {missions.map((mission) => {
                                                            const styleDesig = getCouleurPourDesignation(
                                                                mission.type_designation_id || mission.designation_nom,
                                                                mission.designation_couleur
                                                            );
                                                            const isBrouillon = mission.statut === 'BROUILLON';
                                                            const isSelectedForVal = selectedBrouillonIds.includes(mission.id);
                                                            const hasPrev = Boolean(prevContenu?.missions.some((m) => m.id === mission.id));
                                                            const hasNext = Boolean(nextContenu?.missions.some((m) => m.id === mission.id));
                                                            const radiusClass =
                                                                hasPrev && hasNext
                                                                    ? 'rounded-none'
                                                                    : hasPrev
                                                                        ? 'rounded-r-md rounded-l-none'
                                                                        : hasNext
                                                                            ? 'rounded-l-md rounded-r-none'
                                                                            : 'rounded-md';
                                                            // Nombre de jours visibles de la barre à partir d'ici (pour la largeur de l'intitulé)
                                                            let nbJoursBarre = 1;
                                                            if (!hasPrev) {
                                                                while (
                                                                    jIdx + nbJoursBarre < jours4Semaines.length &&
                                                                    getContenuDuJour(p.id, jours4Semaines[jIdx + nbJoursBarre].iso).missions.some((m) => m.id === mission.id)
                                                                ) nbJoursBarre++;
                                                            }
                                                            const couleurBord = assombrir(styleDesig.hex, 0.45);

                                                            return (
                                                                <button
                                                                    type="button"
                                                                    key={`m-${mission.id}-${j.iso}`}
                                                                    onMouseDown={(e) => {
                                                                        if (e.shiftKey) e.preventDefault();
                                                                    }}
                                                                    onClick={(e) => {
                                                                        if (isAdmin && isBrouillon && (e.shiftKey || e.metaKey)) {
                                                                            e.preventDefault();
                                                                            toggleSelectBrouillon(mission.id);
                                                                        } else {
                                                                            ouvrirDetail(mission);
                                                                        }
                                                                    }}
                                                                    onMouseEnter={(e) => afficherInfobulle(e, { ...mission, conflits: conflits.get(mission.id) })}
                                                                    onMouseMove={deplacerInfobulle}
                                                                    onMouseLeave={() => setInfobulle(null)}
                                                                    style={{
                                                                        backgroundColor: styleDesig.hex,
                                                                        color: '#09090b',
                                                                        // Désignation sur plusieurs jours : la barre recouvre les bordures des cellules (aucune coupure)
                                                                        marginLeft: hasPrev ? -2 : 0,
                                                                        marginRight: hasNext ? -1 : 0,
                                                                        width: `calc(100% + ${(hasPrev ? 2 : 0) + (hasNext ? 1 : 0)}px)`,
                                                                        // Contour : fin et sombre, ou épais et vert vif quand la désignation est sélectionnée
                                                                        boxShadow: (() => {
                                                                            const c = isSelectedForVal ? '#10b981' : isBrouillon ? couleurBord : 'rgba(0,0,0,0.28)';
                                                                            const e = isSelectedForVal ? 3 : isBrouillon ? 2 : 1;
                                                                            return [
                                                                                `inset 0 ${e}px 0 ${c}`,
                                                                                `inset 0 -${e}px 0 ${c}`,
                                                                                ...(hasPrev ? [] : [`inset ${e}px 0 0 ${c}`]),
                                                                                ...(hasNext ? [] : [`inset -${e}px 0 0 ${c}`])
                                                                            ].join(', ');
                                                                        })(),
                                                                        ...(isBrouillon
                                                                            ? {
                                                                                backgroundImage:
                                                                                    'repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(0,0,0,0.08) 5px, rgba(0,0,0,0.08) 10px)',
                                                                                backgroundAttachment: 'fixed'
                                                                            }
                                                                            : {})
                                                                    }}
                                                                    className={`${mission.id === 'apercu' ? 'designation-apercu ' : ''}${hasPrev || hasNext ? 'z-[1]' : 'elastic-btn'} select-none relative block h-7 px-1 overflow-visible hover:brightness-110 ${!hasPrev ? 'z-[2]' : ''} ${rectangle ? 'rounded-none' : radiusClass} text-left font-extrabold text-[11px] leading-none cursor-pointer ${''
                                                                        }`}
                                                                >
                                                                    {isSelectedForVal && !hasPrev ? (
                                                                        <span className="absolute left-1 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-[0_0_0_1.5px_#fff]">
                                                                            <Check className="w-3 h-3" strokeWidth={3.5} />
                                                                        </span>
                                                                    ) : null}
                                                                    {!hasPrev && mission.designation_nom ? (
                                                                        <LibelleBarre
                                                                            texte={mission.designation_nom}
                                                                            style={{ left: isSelectedForVal ? 24 : 6, width: `calc(${nbJoursBarre * 100}% - ${isSelectedForVal ? 30 : 12}px)` }}
                                                                        />
                                                                    ) : null}
                                                                    {'\u00A0'}
                                                                    {conflits.has(mission.id) && (
                                                                        <span className="absolute top-0.5 right-0.5 z-[3] w-3.5 h-3.5 rounded-full bg-red-500 text-white text-[9px] font-black leading-[14px] text-center shadow-[0_0_0_1.5px_#fff]" aria-label="Conflit">!</span>
                                                                    )}
                                                                </button>
                                                            );
                                                        })}

                                                        {absences.map((abs) => {
                                                            const hasPrev = Boolean(prevContenu?.absences.some((a) => a.id === abs.id));
                                                            const hasNext = Boolean(nextContenu?.absences.some((a) => a.id === abs.id));
                                                            const radiusClass =
                                                                hasPrev && hasNext
                                                                    ? 'rounded-none'
                                                                    : hasPrev
                                                                        ? 'rounded-r-md rounded-l-none'
                                                                        : hasNext
                                                                            ? 'rounded-l-md rounded-r-none'
                                                                            : 'rounded-md';

                                                            return (
                                                                <div
                                                                    key={`a-${abs.id}-${j.iso}`}
                                                                    title={`${abs.motif} · Du ${formatDateFr(
                                                                        abs.date_debut
                                                                    )} au ${formatDateFr(abs.date_fin)}`}
                                                                    style={{
                                                                        // Absence sur plusieurs jours : barre continue par-dessus les bordures des cellules
                                                                        marginLeft: hasPrev ? -2 : 0,
                                                                        marginRight: hasNext ? -1 : 0,
                                                                        width: `calc(100% + ${(hasPrev ? 2 : 0) + (hasNext ? 1 : 0)}px)`
                                                                    }}
                                                                    className={`relative ${hasPrev || hasNext ? 'z-[1]' : ''} py-1 px-1 ${rectangle ? 'rounded-none' : radiusClass} bg-zinc-600 text-zinc-100 text-left text-[11px] font-bold leading-none truncate`}
                                                                >
                                                                    {!hasPrev ? 'ABS' : '\u00A0'}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                )])
                            )}
                        </tbody>
                        {remplissageGrille > 0 && (
                            <tbody aria-hidden="true">
                                <tr data-remplissage style={{ height: remplissageGrille }}>
                                    <td className="sticky left-0 z-10 bg-[#1B1D26] border-r border-white/[0.1]" />
                                    <td className="sticky left-[200px] z-10 bg-[#1B1D26] border-r border-white/[0.1] shadow-[2px_0_0_rgba(0,0,0,0.35)]" />
                                    {jours4Semaines.map((j, idx) => (
                                        <td
                                            key={j.iso}
                                            className={`border-r border-white/[0.07] last:border-r-0 ${idx > 0 && j.semaineIndex !== jours4Semaines[idx - 1].semaineIndex ? 'border-l-2 border-l-zinc-500/70' : ''} ${j.isWeekend ? 'jour-weekend' : ''}`}
                                        />
                                    ))}
                                </tr>
                            </tbody>
                        )}
                    </table>
                    
                </div>
                </div>
            </div>

            {infobulle && !detailModal && (
                <InfobulleDesignation
                    infobulle={infobulle}
                    style={getCouleurPourDesignation(infobulle.mission.type_designation_id || infobulle.mission.designation_nom, infobulle.mission.designation_couleur)}
                />
            )}

            {fichePerso && (
                <FichePersonnelPanel
                    perso={personnel.find((x) => x.id === fichePerso.id) || fichePerso}
                    affectations={affectations}
                    onClose={fermerFiche}
                    onOpenDesignation={(m) => {
                        setFichePerso(null);
                        setDetailModal(m);
                    }}
                />
            )}

            {detailModal && (
                <DetailAffectationModal
                    key={detailModal.id}
                    affectation={detailModal}
                    isAdmin={isAdmin}
                    onClose={() => setDetailModal(null)}
                    onRefresh={onRefresh}
                    onValider={demanderValidation}
                    onSupprimer={demanderSuppression}
                />
            )}


            {importOuvert && <ImportPlanningModal onClose={() => setImportOuvert(false)} />}
            <ConfirmModal aPositionner {...confirmState} onCancel={() => setConfirmState({ open: false })} />
        </div>
    );
}
