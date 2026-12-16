import { useCallback, useEffect, useState } from 'react';
import { AppContext } from './useApp';
import { api } from '../services/api';
import { appliquerTheme, getThemeActuel, appliquerAffichage } from '../utils/theme';
import { VERSION_NOUVEAUTES } from '../data/nouveautes';
import { rangGrade } from '../constants/grades';

// Tri de base : par grade (ordre hiérarchique), puis nom et prénom
const trierParGrade = (liste) =>
    [...liste].sort(
        (a, b) =>
            (rangGrade(a.grade) || 99) - (rangGrade(b.grade) || 99) ||
            `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr')
    );

/**
 * État partagé de l'application, centralisé en un seul endroit :
 * session, préférences, données métier et ouverture de la création de désignation.
 * Les vues le lisent via `useApp()` (./useApp) au lieu de se le faire passer en props.
 */
const DONNEES_VIDES = { personnel: [], designations: [], departements: [], affectations: [], indisponibilites: [] };

export function AppProvider({ children }) {
    // Session
    const [user, setUser] = useState(null);
    const [authChecking, setAuthChecking] = useState(() => Boolean(localStorage.getItem('sde_token')));

    // Navigation
    const [onglet, setOnglet] = useState('PLANNING');
    const [annee, setAnnee] = useState(new Date().getFullYear());

    // Données métier (chargées ensemble)
    const [donnees, setDonnees] = useState(DONNEES_VIDES);
    const [loading, setLoading] = useState(true);
    const setAffectations = useCallback(
        (maj) => setDonnees((d) => ({ ...d, affectations: typeof maj === 'function' ? maj(d.affectations) : maj })),
        []
    );

    // Création de désignation (panneau + aperçu sur le planning)
    const [creation, setCreation] = useState(null); // null = fermé, sinon { personnel?, date? }
    const [apercuDesignation, setApercuDesignation] = useState(null);
    const ouvrirCreation = useCallback((preset) => setCreation(preset || {}), []);
    const fermerCreation = useCallback(() => setCreation(null), []);

    // Nouveautés
    const [nouveautesOpen, setNouveautesOpen] = useState(false);
    const [nouveautesVues, setNouveautesVues] = useState(() => localStorage.getItem('sde_nouveautes_vues') === VERSION_NOUVEAUTES);
    const ouvrirNouveautes = () => {
        setNouveautesOpen(true);
        setNouveautesVues(true);
        localStorage.setItem('sde_nouveautes_vues', VERSION_NOUVEAUTES);
    };

    // Préférences propres à chaque utilisateur (enregistrées côté serveur)
    const prefs = user?.preferences || {};
    const preferences = {
        formeDesignations: prefs.formeDesignations === 'rectangle' ? 'rectangle' : 'arrondi',
        afficherBdd: prefs.afficherBdd !== false,
        modeClair: prefs.modeClair === true,
        taillePolice: prefs.taillePolice === 'grand' ? 'grand' : 'standard'
    };
    const changerPreference = (cle, valeur) => {
        setUser((u) => (u ? { ...u, preferences: { ...(u.preferences || {}), [cle]: valeur } } : u));
        api.setPreferences({ [cle]: valeur }).catch((err) => console.error('Enregistrement des préférences impossible :', err));
    };
    const changerTheme = (theme) => setUser((u) => ({ ...u, theme }));

    useEffect(() => {
        appliquerTheme(user?.theme || getThemeActuel());
    }, [user]);

    useEffect(() => {
        appliquerAffichage({ modeClair: preferences.modeClair, taillePolice: preferences.taillePolice });
    }, [preferences.modeClair, preferences.taillePolice]);

    useEffect(() => {
        if (!localStorage.getItem('sde_token')) return;
        api
            .getMe()
            .then((res) => setUser(res.user))
            .catch(() => localStorage.removeItem('sde_token'))
            .finally(() => setAuthChecking(false));
    }, []);

    const chargerDonnees = useCallback(async () => {
        if (!user) return;
        try {
            const [personnel, designations, departements, planning] = await Promise.all([
                api.getPersonnel(),
                api.getDesignations(),
                api.getDepartements(),
                api.getPlanning(new Date().getFullYear())
            ]);
            setDonnees({
                personnel: trierParGrade(personnel),
                designations,
                departements,
                affectations: planning.affectations || [],
                indisponibilites: planning.indisponibilites || []
            });
        } catch (err) {
            console.error('Erreur chargement données :', err);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        const charger = async () => chargerDonnees();
        charger();
    }, [chargerDonnees]);

    const deconnecter = async () => {
        await api.logout().catch(() => { });
        localStorage.removeItem('sde_token');
        setUser(null);
        setOnglet('PLANNING');
    };

    const valeur = {
        user,
        setUser,
        authChecking,
        isAdmin: user?.role === 'ADMIN',
        deconnecter,
        onglet,
        setOnglet,
        annee,
        setAnnee,
        ...donnees,
        setAffectations,
        loading,
        chargerDonnees,
        preferences,
        changerPreference,
        changerTheme,
        creation,
        ouvrirCreation,
        fermerCreation,
        apercuDesignation,
        setApercuDesignation,
        nouveautesOpen,
        setNouveautesOpen,
        nouveautesVues,
        ouvrirNouveautes
    };

    return <AppContext.Provider value={valeur}>{children}</AppContext.Provider>;
}
