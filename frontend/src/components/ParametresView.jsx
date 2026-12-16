import { useState } from 'react';
import { Palette, Check, Shield, Monitor, Database, Square, Sun, Moon, Type } from 'lucide-react';
import { api } from '../services/api';
import ConfigView from './ConfigView';
import { THEMES_DISPONIBLES, getThemeActuel, appliquerTheme } from '../utils/theme';
import { useApp } from '../contexts/useApp';

export default function ParametresView() {
    const { user, departements, chargerDonnees: onRefresh, isAdmin, changerTheme: onThemeChange, preferences, changerPreference } = useApp();
    const themeUtilisateur = user?.theme;
    const { formeDesignations, afficherBdd, modeClair, taillePolice } = preferences;
    const onFormeDesignationsChange = (v) => changerPreference('formeDesignations', v);
    const onAfficherBddChange = (v) => changerPreference('afficherBdd', v);
    const onModeClairChange = (v) => changerPreference('modeClair', v);
    const onTaillePoliceChange = (v) => changerPreference('taillePolice', v);
    const [themeActif, setThemeActif] = useState(() => themeUtilisateur || getThemeActuel());

    const handleSelectTheme = (id) => {
        const nouveau = appliquerTheme(id);
        setThemeActif(nouveau);
        if (onThemeChange) onThemeChange(nouveau);
        api.setTheme(nouveau).catch((err) => console.error('Enregistrement du thème impossible :', err));
    };

    return (
        <div className="space-y-6 max-w-4xl">
            <div>
                <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">
                    Paramètres
                </h2>
                <p className="text-xs font-medium text-zinc-400 mt-0.5">
                    Apparence, préférences et départements
                </p>
            </div>

            {/* Bloc Couleur principale */}
            <div className="border-b border-white/[0.08] pb-6 space-y-5">
                <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
                    <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
                        <Palette className="w-5 h-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-white">Couleur principale de l'interface</h3>
                        <p className="text-xs text-zinc-400">
                            Fond noir profond conservé · Modifie la couleur des boutons, badges actifs et sélections
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {THEMES_DISPONIBLES.map((t) => {
                        const estSelectionne = themeActif === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => handleSelectTheme(t.id)}
                                className={`elastic-btn text-left p-4 rounded-lg border transition-all cursor-pointer flex flex-col justify-between gap-3 ${estSelectionne
                                    ? 'bg-[#1B1D26] border-white/30 shadow-[0_8px_28px_rgba(0,0,0,0.45)]'
                                    : 'bg-[#0B0B0F] border-white/[0.07] hover:border-white/[0.18]'
                                    }`}
                            >
                                <div className="flex items-center justify-between w-full">
                                    <div className="flex items-center gap-2.5">
                                        <span
                                            className="w-6 h-6 rounded-md border-2 shadow-inner shrink-0"
                                            style={{
                                                backgroundColor: t.pastille,
                                                borderColor: t.bordure
                                            }}
                                        />
                                        <span className="text-sm font-bold text-white">{t.nom}</span>
                                    </div>

                                    {estSelectionne && (
                                        <span className="w-6 h-6 rounded-md bg-white text-black flex items-center justify-center shrink-0">
                                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                                        </span>
                                    )}
                                </div>

                                <p className="text-xs text-zinc-400 leading-relaxed">{t.description}</p>
                            </button>
                        );
                    })}
                </div>

                {/* Aperçu en direct */}
                <div className="border-t border-white/[0.08] pt-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5 text-xs text-zinc-300">
                        <Monitor className="w-4 h-4 text-zinc-400" />
                        <span>Aperçu en direct des composants :</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="px-3 py-1 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs font-bold text-[var(--accent-text)]">
                            Badge Département
                        </span>
                        <button
                            type="button"
                            className="px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-white/20 text-xs font-bold text-white"
                        >
                            Bouton d'action principal
                        </button>
                    </div>
                </div>
            </div>

            {/* Bloc Mode clair / sombre */}
            <div className="border-b border-white/[0.08] pb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
                        {modeClair ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    </div>
                    <div>
                        <div className="text-sm font-bold text-white">Mode d’affichage</div>
                        <div className="text-[11px] text-zinc-400">Fond sombre ou thème clair à contraste élevé.</div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {[
                        { id: false, label: 'Sombre', Icone: Moon },
                        { id: true, label: 'Clair', Icone: Sun }
                    ].map(({ id, label, Icone }) => (
                        <button
                            key={label}
                            type="button"
                            onClick={() => onModeClairChange?.(id)}
                            className={`elastic-btn flex items-center gap-2 px-4 py-2 rounded-md border text-xs font-bold cursor-pointer ${modeClair === id
                                ? 'bg-[var(--accent)] border-white/20 text-white'
                                : 'bg-white/[0.05] border-white/[0.1] text-zinc-300 hover:text-white'
                                }`}
                        >
                            <Icone className="w-4 h-4" />
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Bloc Taille du texte */}
            <div className="border-b border-white/[0.08] pb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
                        <Type className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-sm font-bold text-white">Taille du texte</div>
                        <div className="text-[11px] text-zinc-400">Agrandit les textes et les éléments de toute l’application.</div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {[
                        { id: 'standard', label: 'Standard', taille: 'text-xs' },
                        { id: 'grand', label: 'Grand', taille: 'text-sm' }
                    ].map((o) => (
                        <button
                            key={o.id}
                            type="button"
                            onClick={() => onTaillePoliceChange?.(o.id)}
                            className={`elastic-btn px-4 py-2 rounded-md border font-bold cursor-pointer ${o.taille} ${taillePolice === o.id
                                ? 'bg-[var(--accent)] border-white/20 text-white'
                                : 'bg-white/[0.05] border-white/[0.1] text-zinc-300 hover:text-white'
                                }`}
                        >
                            {o.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Bloc Forme des désignations */}
            <div className="border-b border-white/[0.08] pb-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
                        <Square className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-sm font-bold text-white">Forme des désignations dans le planning</div>
                        <div className="text-[11px] text-zinc-400">Coins arrondis ou rectangulaires.</div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {[
                        { id: 'arrondi', label: 'Arrondi', forme: 'rounded-lg' },
                        { id: 'rectangle', label: 'Rectangulaire', forme: 'rounded-none' }
                    ].map((o) => {
                        const actif = formeDesignations === o.id;
                        return (
                            <button
                                key={o.id}
                                type="button"
                                onClick={() => onFormeDesignationsChange?.(o.id)}
                                className={`elastic-btn flex items-center gap-2 px-4 py-2 rounded-md border text-xs font-bold cursor-pointer ${actif
                                    ? 'bg-[var(--accent)] border-white/20 text-white'
                                    : 'bg-white/[0.05] border-white/[0.1] text-zinc-300 hover:text-white'
                                    }`}
                            >
                                <span className={`w-6 h-3.5 bg-white/80 ${o.forme}`} />
                                {o.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Bloc Affichage des pages */}
            {isAdmin && (
                <div className="border-b border-white/[0.08] pb-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
                            <Database className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-sm font-bold text-white">Afficher la page « Base de données SQLite »</div>
                            <div className="text-[11px] text-zinc-400">
                                Masque ou affiche l'onglet « Base de données » dans la navigation.
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        role="switch"
                        aria-checked={afficherBdd}
                        onClick={() => onAfficherBddChange?.(!afficherBdd)}
                        className={`relative w-12 h-7 rounded-md border transition-colors cursor-pointer shrink-0 ${afficherBdd
                            ? 'bg-[var(--accent)] border-white/20'
                            : 'bg-white/[0.08] border-white/[0.12]'
                            }`}
                    >
                        <span
                            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-md bg-white shadow transition-transform ${afficherBdd ? 'translate-x-5' : ''}`}
                        />
                    </button>
                </div>
            )}

            {/* Départements (anciennement dans « Paramétrage ») */}
            {isAdmin && <ConfigView mode="departements" departements={departements} onRefresh={onRefresh} />}

            {/* Bloc Informations système */}
            <div className="border-b border-white/[0.08] pb-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Shield className="w-5 h-5 text-zinc-400" />
                    <div>
                        <div className="text-xs font-bold text-white">Préférences enregistrées</div>
                        <div className="text-[11px] text-zinc-400">
                            Vos préférences (couleur, forme des désignations, pages affichées) sont enregistrées sur votre compte.
                        </div>
                    </div>
                </div>
                <span className="px-3 py-1 rounded-md bg-white/[0.06] border border-white/[0.1] text-[11px] font-mono font-bold text-zinc-300 uppercase">
                    Thème : {themeActif}
                </span>
            </div>
        </div>
    );
}
