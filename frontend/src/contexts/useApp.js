import { createContext, useContext } from 'react';

export const AppContext = createContext(null);

/** Accès à l'état partagé de l'application (voir AppProvider). */
export function useApp() {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>.');
    return ctx;
}
