import {
  LogOut,
  Loader2,
  Settings,
  CalendarDays,
  Users,
  ClipboardList,
  Plus,
  Database,
  BellRing
} from 'lucide-react';
import { AppProvider } from './contexts/AppContext';
import { useApp } from './contexts/useApp';
import LoginView from './components/LoginView';
import PlanningView from './components/PlanningView';
import DesignationModal from './components/DesignationModal';
import PersonnelView from './components/PersonnelView';
import CategorieHistoriqueView from './components/CategorieHistoriqueView';
import ParametresView from './components/ParametresView';
import DatabaseView from './components/DatabaseView';
import SuiviView from './components/SuiviView';
import NouveautesModal from './components/NouveautesModal';
import { SquelettePage } from './components/Squelette';

export default function App() {
  return (
    <AppProvider>
      <Application />
    </AppProvider>
  );
}

function Application() {
  const {
    user, setUser, authChecking, isAdmin, deconnecter: handleLogout,
    onglet, setOnglet, loading, preferences,
    creation, ouvrirCreation,
    nouveautesOpen, setNouveautesOpen, nouveautesVues, ouvrirNouveautes
  } = useApp();
  const { afficherBdd } = preferences;

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#0B0B0F] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#975bef] animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginView onLoginSuccess={(u) => setUser(u)} />;
  }

  const tabs = isAdmin
    ? [
      { id: 'PLANNING', label: 'Planning', icon: CalendarDays },
      { id: 'SUIVI', label: 'Désignations', icon: ClipboardList },
      { id: 'PERSONNEL', label: 'Personnel', icon: Users },
      ...(afficherBdd ? [{ id: 'DATABASE', label: 'Base de données', icon: Database }] : [])
    ]
    : [
      { id: 'PLANNING', label: 'Planning', icon: CalendarDays },
      { id: 'SUIVI', label: 'Désignations', icon: ClipboardList },
      { id: 'PERSONNEL', label: 'Effectif', icon: Users },
    ];

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-zinc-100 font-sans antialiased selection:bg-[#975bef] selection:text-white p-2 sm:p-3 lg:p-4 flex gap-3 lg:gap-4">
      {/* Rail latéral gauche inspiré de la maquette */}
      <aside className="hidden md:flex flex-col items-center justify-between w-[72px] shrink-0 border-r border-white/[0.08] py-4 sticky top-4 h-[calc(100vh-2rem)]">
        <div className="flex flex-col items-center gap-3 w-full px-2">

          {isAdmin && (
            <button
              type="button"
              onClick={() => ouvrirCreation()}
              title="Nouvelle désignation"
              className="elastic-btn w-11 h-11 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}

          <div className="w-8 h-px bg-white/[0.08] my-1" />

          <nav className="flex flex-col items-center gap-2 w-full">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const actif = onglet === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOnglet(tab.id)}
                  title={tab.label}
                  className={`elastic-btn w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${actif
                    ? 'bg-[#975bef] text-white border border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)]'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.06] border border-transparent'
                    }`}
                >
                  <Icon className="w-5 h-5" />
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2 w-full px-2">
          <button
            type="button"
            onClick={ouvrirNouveautes}
            title="Nouveautés"
            className="elastic-btn relative w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer transition-colors text-zinc-400 hover:text-white hover:bg-white/[0.06] border border-transparent"
          >
            <BellRing className="w-5 h-5" />
            {!nouveautesVues && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-sm bg-[#975bef]" />}
          </button>

          <button
            type="button"
            onClick={() => setOnglet('PARAMETRES')}
            title="Apparence & paramètres"
            className={`elastic-btn w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${onglet === 'PARAMETRES'
              ? 'bg-[#975bef] text-white border border-white/20 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25)]'
              : 'text-zinc-400 hover:text-white hover:bg-white/[0.06] border border-transparent'
              }`}
          >
            <Settings className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleLogout}
            title="Se déconnecter"
            className="elastic-btn w-11 h-11 rounded-lg flex items-center justify-center cursor-pointer transition-colors bg-red-500/10 border border-red-400/25 text-red-400 hover:bg-red-500/20 hover:text-red-300"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </aside>

      {/* Conteneur principal arrondi */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 flex flex-col gap-5">
        <header className="flex md:hidden flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
          <div className="w-9 h-9 rounded-lg bg-[#975bef] border border-white/20 flex items-center justify-center shrink-0">
            <span className="font-black text-base tracking-tighter text-white select-none">S</span>
          </div>

          {/* Navigation mobile */}
          <nav className="flex items-center bg-[#0B0B0F] border border-white/[0.08] p-1 rounded-md gap-1 overflow-x-auto">
            {tabs.map((tab) => {
              const actif = onglet === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOnglet(tab.id)}
                  className={`elastic-btn min-h-[34px] px-3.5 py-1.5 rounded-md text-xs font-bold select-none cursor-pointer whitespace-nowrap ${actif
                    ? 'bg-[#975bef] text-white border border-white/20'
                    : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 min-w-0">
        {loading ? (
          <SquelettePage grille={onglet === 'PLANNING'} />
        ) : (
          <div key={onglet}>
            {onglet === 'PLANNING' && <PlanningView />}
            {onglet === 'SUIVI' && <SuiviView />}
            {onglet === 'PERSONNEL' && <PersonnelView />}
            {onglet === 'CATEGORIES' && <CategorieHistoriqueView />}
            {onglet === 'PARAMETRES' && <ParametresView />}
            {onglet === 'DATABASE' && isAdmin && afficherBdd && <DatabaseView />}
          </div>
        )}
        </main>

        <footer className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span className="font-semibold text-zinc-400">Suivi désignations ESIOC</span>
          <span>Escadron des systèmes d’information opérationnels et de cyberdéfense</span>
        </footer>
      </div>

      {nouveautesOpen && <NouveautesModal onClose={() => setNouveautesOpen(false)} />}

      {isAdmin && creation && <DesignationModal />}
    </div>
  );
}
