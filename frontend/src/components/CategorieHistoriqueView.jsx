import { formatDateFr, MOIS_LONGS, dureeJours, aujourdhuiISO } from '../utils/date';
import DetailDesignationModal from './DetailDesignationModal';
// CategorieHistoriqueView.jsx
import { useState, useMemo } from 'react';
import { Search, CheckCircle2, Clock, CalendarDays } from 'lucide-react';
import { getStyleCouleurDesignation } from '../constants/couleurs';
import { useApp } from '../contexts/useApp';

const JOURS_COURTS = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];


export default function CategorieHistoriqueView({
    designations: designationsProp,
    affectations: affectationsProp,
    departements: departementsProp,
    personnel: personnelProp,
    embedded = false
}) {
    // Données partagées par défaut ; une vue intégrée peut en fournir un sous-ensemble
    const app = useApp();
    const designations = designationsProp ?? app.designations;
    const affectations = affectationsProp ?? app.affectations;
    const departements = departementsProp ?? app.departements;
    const personnel = personnelProp ?? app.personnel;
    const [detail, setDetail] = useState(null);
    const [selectedCat, setSelectedCat] = useState('TOUTES');
    const [filtreAnnee, setFiltreAnnee] = useState('TOUTES');
    const [filtreDept, setFiltreDept] = useState('TOUS');
    const [search, setSearch] = useState('');

    const anneesDisponibles = useMemo(() => {
        const set = new Set();
        affectations.forEach((a) => {
            if (a.date_debut) set.add(a.date_debut.slice(0, 4));
        });
        return Array.from(set).sort((a, b) => Number(b) - Number(a));
    }, [affectations]);

    const categoriesNoms = useMemo(() => {
        const noms = new Set(designations.map((d) => d.nom));
        affectations.forEach((a) => {
            if (a.designation_nom) noms.add(a.designation_nom);
        });
        return Array.from(noms);
    }, [designations, affectations]);

    const affectationsFiltrees = useMemo(() => {
        const q = search.trim().toLowerCase();
        return affectations
            .filter((a) => {
                if (selectedCat !== 'TOUTES' && a.designation_nom !== selectedCat) return false;
                if (filtreAnnee !== 'TOUTES' && !a.date_debut.startsWith(filtreAnnee)) return false;
                if (filtreDept !== 'TOUS' && a.bureau !== filtreDept) return false;
                if (q) {
                    const full = `${a.grade} ${a.nom} ${a.prenom} ${a.bureau}`.toLowerCase();
                    if (!full.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => b.date_debut.localeCompare(a.date_debut));
    }, [affectations, selectedCat, filtreAnnee, filtreDept, search]);

    // Agenda : regroupement par mois (plus récent en haut)
    const parMois = useMemo(() => {
        const map = new Map();
        affectationsFiltrees.forEach((a) => {
            const cle = a.date_debut.slice(0, 7);
            if (!map.has(cle)) map.set(cle, []);
            map.get(cle).push(a);
        });
        return Array.from(map.entries());
    }, [affectationsFiltrees]);

    const aujourdhui = aujourdhuiISO();

    return (
        <div className="space-y-4">
            <div className={`flex flex-wrap items-center justify-between gap-4 ${embedded ? 'hidden' : ''}`}>
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">
                        Historique par catégorie
                    </h2>
                    <p className="text-xs font-medium text-zinc-400 mt-0.5">
                        Passages par type de désignation - {affectationsFiltrees.length} passage{affectationsFiltrees.length > 1 ? 's' : ''}
                    </p>
                </div>
            </div>

            {/* Sélecteur de catégorie (pilules) + Filtres */}
            <div className="border-b border-white/[0.08] pb-3.5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setSelectedCat('TOUTES')}
                        className={`elastic-btn min-h-[38px] px-4 py-1.5 rounded-md text-xs font-bold border cursor-pointer ${selectedCat === 'TOUTES'
                            ? 'bg-[#975bef] text-white border-white/25'
                            : 'bg-[#0B0B0F] border-white/[0.08] text-zinc-300 hover:text-white'
                            }`}
                    >
                        Toutes les catégories ({affectations.length})
                    </button>

                    {categoriesNoms.map((cat) => {
                        const count = affectations.filter((a) => a.designation_nom === cat).length;
                        const active = selectedCat === cat;
                        return (
                            <button
                                type="button"
                                key={cat}
                                onClick={() => setSelectedCat(cat)}
                                className={`elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-1.5 rounded-md text-xs font-bold border cursor-pointer ${active
                                    ? 'bg-[#975bef] text-white border-white/25'
                                    : 'bg-[#0B0B0F] border-white/[0.08] text-zinc-300 hover:text-white'
                                    }`}
                            >
                                <span>{cat}</span>
                                <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${active ? 'bg-white/20 text-white' : 'bg-white/[0.07] text-zinc-400'
                                        }`}
                                >
                                    {count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                    <div className="relative flex-1 min-w-[220px] max-w-md">
                        <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Filtrer par grade, nom ou prénom..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full min-h-[38px] pl-10 pr-4 py-2 text-xs font-medium text-white bg-[#0B0B0F] border border-white/[0.07] rounded-md placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="border-l-2 border-white/[0.12] pl-3 py-1">
                            <select
                                value={filtreAnnee}
                                onChange={(e) => setFiltreAnnee(e.target.value)}
                                className="text-xs font-bold text-zinc-100 bg-transparent focus:outline-none cursor-pointer"
                            >
                                <option value="TOUTES" className="text-white bg-[#14151B]">Toutes les années</option>
                                {anneesDisponibles.map((yr) => (
                                    <option key={yr} value={yr} className="text-white bg-[#14151B]">
                                        Année {yr}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="border-l-2 border-white/[0.12] pl-3 py-1">
                            <select
                                value={filtreDept}
                                onChange={(e) => setFiltreDept(e.target.value)}
                                className="text-xs font-bold text-zinc-100 bg-transparent focus:outline-none cursor-pointer"
                            >
                                <option value="TOUS" className="text-white bg-[#14151B]">Tous départements</option>
                                {departements.map((d) => (
                                    <option key={d.id} value={d.acronyme} className="text-white bg-[#14151B]">
                                        {d.acronyme}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            {/* Agenda chronologique : date · désignation · personnel */}
            <div className="border-t border-white/[0.08] overflow-hidden">
                {parMois.length === 0 ? (
                    <p className="p-10 text-center text-sm text-zinc-500">Aucune désignation sur la période sélectionnée.</p>
                ) : (
                    <div className="max-h-[640px] overflow-y-auto">
                        {parMois.map(([cle, items]) => {
                            const [an, mo] = cle.split('-');
                            return (
                                <section key={cle}>
                                    <div className="sticky top-0 z-10 bg-[#121318] border-y border-white/[0.08] px-4 py-2 flex items-center justify-between">
                                        <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-300">
                                            <CalendarDays className="w-3.5 h-3.5 text-zinc-500" />
                                            {MOIS_LONGS[Number(mo) - 1]} {an}
                                        </span>
                                        <span className="text-[11px] font-mono text-zinc-500">
                                            {items.length} désignation{items.length > 1 ? 's' : ''}
                                        </span>
                                    </div>
                                    <ul className="divide-y divide-white/[0.05]">
                                        {items.map((item) => {
                                            const style = getStyleCouleurDesignation(item.designation_couleur);
                                            const debut = new Date(`${item.date_debut}T00:00:00`);
                                            const estValide = item.statut === 'VALIDE';
                                            const enCours = item.date_debut <= aujourdhui && item.date_fin >= aujourdhui;
                                            const aVenir = item.date_debut > aujourdhui;
                                            const jours = dureeJours(item.date_debut, item.date_fin);
                                            return (
                                                <li key={item.id}>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDetail(item)}
                                                        title="Voir le détail"
                                                        className="w-full text-left px-4 py-3 grid grid-cols-[56px_minmax(0,1fr)_auto] sm:grid-cols-[56px_minmax(150px,200px)_minmax(0,1fr)_auto] items-center gap-4 hover:bg-white/[0.04] transition-colors cursor-pointer"
                                                    >
                                                        {/* Date */}
                                                        <div className={`text-center rounded-md border py-1 ${enCours ? 'border-red-400/40 bg-red-400/10' : 'border-white/[0.08] bg-[#0B0B0F]'}`}>
                                                            <div className={`text-[10px] font-bold ${enCours ? 'text-red-300' : 'text-zinc-500'}`}>{JOURS_COURTS[debut.getDay()]}</div>
                                                            <div className="text-lg font-extrabold leading-none text-white font-mono">{String(debut.getDate()).padStart(2, '0')}</div>
                                                        </div>

                                                        {/* Désignation + période */}
                                                        <div className="min-w-0 hidden sm:block">
                                                            <div className="flex items-center gap-2 min-w-0">
                                                                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: style.hex }} />
                                                                <span className="text-sm font-bold text-white truncate">{item.designation_nom}</span>
                                                            </div>
                                                            <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                                                → {formatDateFr(item.date_fin)} · {jours} j
                                                            </div>
                                                        </div>

                                                        {/* Personnel */}
                                                        <div className="min-w-0 flex items-center gap-2.5">
                                                            <span className="shrink-0 min-w-[44px] text-center px-2 py-0.5 rounded-md bg-white/[0.07] border border-white/[0.1] text-xs font-bold text-zinc-100">
                                                                {item.grade}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <div className="text-sm font-semibold text-white truncate">
                                                                    {item.nom} {item.prenom}
                                                                </div>
                                                                <div className="text-[11px] text-zinc-400 truncate">
                                                                    <span className="sm:hidden" style={{ color: style.hex }}>{item.designation_nom} · </span>
                                                                    {item.bureau}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Statut */}
                                                        <div className="flex items-center gap-1.5 justify-end">
                                                            {enCours && (
                                                                <span className="hidden md:inline px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-400/12 border border-red-300/25 text-red-200">En cours</span>
                                                            )}
                                                            {aVenir && (
                                                                <span className="hidden md:inline px-1.5 py-0.5 rounded text-[10px] font-bold bg-white/[0.06] border border-white/[0.1] text-zinc-300">À venir</span>
                                                            )}
                                                            <span
                                                                title={estValide ? 'Validée' : 'En attente'}
                                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${estValide
                                                                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                                                                    : 'bg-[#975bef]/15 border-[#975bef]/35 text-purple-200'
                                                                    }`}
                                                            >
                                                                {estValide ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                                                                <span className="hidden lg:inline">{estValide ? 'Validée' : 'En attente'}</span>
                                                            </span>
                                                        </div>
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            );
                        })}
                    </div>
                )}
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