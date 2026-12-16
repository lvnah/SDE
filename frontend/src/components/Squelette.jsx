/** Blocs gris animés affichés pendant un chargement, à la forme du contenu attendu. */
export function Bloc({ className = '' }) {
    return <div className={`bg-white/[0.06] rounded-md animate-pulse ${className}`} />;
}

/** Lignes de liste / tableau. */
export function SqueletteLignes({ lignes = 6, hauteur = 'h-9' }) {
    return (
        <div className="space-y-2" aria-busy="true" aria-label="Chargement">
            {Array.from({ length: lignes }, (_, i) => (
                <Bloc key={i} className={hauteur} />
            ))}
        </div>
    );
}

/** Page entière : en-tête, barre d'outils puis grille (planning) ou liste. */
export function SquelettePage({ grille = false }) {
    return (
        <div className="space-y-5" aria-busy="true" aria-label="Chargement">
            <div className="flex items-center justify-between gap-4">
                <Bloc className="h-8 w-64" />
                <Bloc className="h-9 w-40" />
            </div>
            <div className="flex gap-2">
                <Bloc className="h-9 w-24" />
                <Bloc className="h-9 w-32" />
                <Bloc className="h-9 w-48" />
            </div>
            {grille ? (
                <div className="flex gap-4">
                    <div className="hidden lg:block w-[228px] space-y-3">
                        <Bloc className="h-44" />
                        <Bloc className="h-24" />
                    </div>
                    <div className="flex-1 space-y-1.5">
                        <Bloc className="h-12" />
                        {Array.from({ length: 8 }, (_, i) => (
                            <div key={i} className="flex gap-1.5">
                                <Bloc className="h-12 w-[200px] shrink-0" />
                                <Bloc className="h-12 flex-1 opacity-60" />
                            </div>
                        ))}
                    </div>
                </div>
            ) : (
                <SqueletteLignes lignes={8} hauteur="h-12" />
            )}
        </div>
    );
}
