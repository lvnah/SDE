import { useState, useRef, useEffect, useMemo, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { MOIS_LONGS, toISODateLocal as toISO, formatDateFr } from '../utils/date';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X, ChevronDown } from 'lucide-react';


function getLundi(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const jour = d.getDay() || 7;
    d.setDate(d.getDate() - (jour - 1));
    return d;
}

export default function DatePicker({
    value = '',
    onChange,
    placeholder = 'Choisir une date',
    required = false,
    min,
    max,
    size = 'md',
    className = '',
    debutPlage,
    finPlage,
    onEffacerFin
}) {
    // Plage colorée : ce sélecteur est la date de fin (debutPlage) ou de début (finPlage) d'une période
    const [survol, setSurvol] = useState(null);
    // Début choisi après la fin → la date de fin est effacée
    const choisir = (iso) => {
        onChange(iso);
        if (finPlage && iso > finPlage) onEffacerFin?.();
    };
    const [open, setOpen] = useState(false);
    const [mode, setMode] = useState('jours'); // 'jours' | 'annees'
    const estDesactive = (iso) => (min && iso < min) || (max && iso > max);
    const sm = size === 'sm';
    const containerRef = useRef(null);
    const popoverRef = useRef(null);
    const [pos, setPos] = useState(null);

    useLayoutEffect(() => {
        if (!open) return;
        const placer = () => {
            const btn = containerRef.current;
            if (!btn) return;
            const r = btn.getBoundingClientRect();
            const largeur = 280;
            const hauteur = popoverRef.current?.offsetHeight || 340;
            const left = Math.max(8, Math.min(r.left, window.innerWidth - largeur - 8));
            const enDessous = r.bottom + 8 + hauteur <= window.innerHeight || r.top < hauteur + 8;
            const top = enDessous ? r.bottom + 8 : r.top - 8 - hauteur;
            setPos({ top: Math.max(8, top), left });
        };
        placer();
        window.addEventListener('resize', placer);
        window.addEventListener('scroll', placer, true);
        return () => {
            window.removeEventListener('resize', placer);
            window.removeEventListener('scroll', placer, true);
        };
    }, [open]);

    const todayIso = toISO(new Date());

    const [viewDate, setViewDate] = useState(() => {
        if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
            const [y, m] = value.split('-').map(Number);
            return new Date(y, m - 1, 1);
        }
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });

    useEffect(() => {
        if (!open) return;
        const handleKey = (e) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('keydown', handleKey);
        const handleClickOutside = (e) => {
            if (
                containerRef.current && !containerRef.current.contains(e.target) &&
                !(popoverRef.current && popoverRef.current.contains(e.target))
            ) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKey);
        };
    }, [open]);

    const jours = useMemo(() => {
        const y = viewDate.getFullYear();
        const m = viewDate.getMonth();
        const debut = getLundi(new Date(y, m, 1));
        const liste = [];
        for (let i = 0; i < 42; i++) {
            const d = new Date(debut);
            d.setDate(debut.getDate() + i);
            liste.push({
                iso: toISO(d),
                numero: d.getDate(),
                estMoisCourant: d.getMonth() === m
            });
        }
        return liste;
    }, [viewDate]);

    return (
        <div ref={containerRef} className={`relative ${className}`}>
            {required && (
                <input
                    tabIndex={-1}
                    aria-hidden="true"
                    required
                    value={value || ''}
                    onChange={() => { }}
                    className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
                />
            )}
            <button
                type="button"
                onClick={() => {
                    if (!open) {
                        setMode('jours');
                        if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
                            const [y, m] = value.split('-').map(Number);
                            setViewDate(new Date(y, m - 1, 1));
                        }
                    }
                    setOpen(!open);
                }}
                className={`relative w-full ${sm ? 'min-h-[32px] rounded-lg px-2 py-1.5' : 'min-h-[42px] rounded-md px-3.5 py-2.5'} text-sm font-medium text-left bg-[#0B0B0F] border border-white/[0.1] hover:border-white/[0.2] focus:outline-none focus:ring-2 focus:ring-[#975bef] flex items-center justify-between gap-2 cursor-pointer`}
            >
                <span className={`${value ? 'text-white font-mono' : 'text-zinc-500'} ${sm ? 'text-[11px]' : 'text-xs'} truncate`}>
                    {value ? formatDateFr(value) : placeholder}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                    {value && !required && (
                        <span
                            role="button"
                            tabIndex={-1}
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange('');
                            }}
                            className="text-zinc-500 hover:text-zinc-200 p-0.5"
                            title="Effacer"
                        >
                            <X className="w-3.5 h-3.5" />
                        </span>
                    )}
                    <CalendarIcon className={`${sm ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-zinc-400`} />
                </div>
            </button>

            {open && createPortal(
                <div
                    ref={popoverRef}
                    style={{ position: 'fixed', top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
                    className="z-[100000] w-[280px] bg-[#14151B] border border-white/[0.12] rounded-lg p-4 shadow-[0_24px_64px_rgba(0,0,0,0.8)] space-y-3">
                    <div className="flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => setMode((m) => (m === 'jours' ? 'annees' : 'jours'))}
                            className="inline-flex items-center gap-1 text-sm font-bold text-white hover:text-[#c4a3f7] cursor-pointer"
                            title="Cliquer pour choisir le mois et l'année"
                        >
                            {MOIS_LONGS[viewDate.getMonth()]} {viewDate.getFullYear()}
                            <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${mode === 'annees' ? 'rotate-180' : ''}`} />
                        </button>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() =>
                                    setViewDate((prev) => mode === 'annees' ? new Date(prev.getFullYear() - 12, prev.getMonth(), 1) : new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                                }
                                className="w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    setViewDate((prev) => mode === 'annees' ? new Date(prev.getFullYear() + 12, prev.getMonth(), 1) : new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                                }
                                className="w-7 h-7 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                    {mode === 'jours' && (
                        <p className="-mt-1.5 text-[10px] text-zinc-500">Astuce : clique sur le mois ou l'année pour en changer rapidement.</p>
                    )}

                    {mode === 'annees' ? (
                        <div className="space-y-3">
                            <div className="grid grid-cols-4 gap-1">
                                {Array.from({ length: 12 }, (_, i) => viewDate.getFullYear() - 6 + i).map((y) => (
                                    <button
                                        key={y}
                                        type="button"
                                        onClick={() => setViewDate((prev) => new Date(y, prev.getMonth(), 1))}
                                        className={`h-8 rounded-md text-[11px] font-bold cursor-pointer ${y === viewDate.getFullYear() ? 'bg-[#975bef] text-white' : 'text-zinc-200 hover:bg-white/[0.08]'}`}
                                    >
                                        {y}
                                    </button>
                                ))}
                            </div>
                            <div className="grid grid-cols-3 gap-1 pt-2 border-t border-white/[0.07]">
                                {MOIS_LONGS.map((nom, i) => (
                                    <button
                                        key={nom}
                                        type="button"
                                        onClick={() => {
                                            setViewDate((prev) => new Date(prev.getFullYear(), i, 1));
                                            setMode('jours');
                                        }}
                                        className={`h-8 rounded-md text-[11px] font-bold cursor-pointer ${i === viewDate.getMonth() ? 'bg-white/[0.12] text-white' : 'text-zinc-300 hover:bg-white/[0.08]'}`}
                                    >
                                        {nom.slice(0, 4)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (<>
                        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-zinc-500">
                            {['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map((j) => (
                                <div key={j} className="py-1">
                                    {j}
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-7 gap-1 text-center">
                            {jours.map((d) => {
                                const borneA = debutPlage || (finPlage ? (survol && (!finPlage || survol <= finPlage) ? survol : value) : value);
                                const borneB = finPlage || (debutPlage ? (survol && survol >= debutPlage ? survol : value) : value);
                                const enPlage = (debutPlage || finPlage) && borneA && borneB && d.iso > borneA && d.iso < borneB;
                                const isBorne = (debutPlage || finPlage) && (d.iso === borneA || d.iso === borneB);
                                const isSelected = d.iso === value || isBorne;
                                const isToday = d.iso === todayIso;
                                const disabled = estDesactive(d.iso);
                                return (
                                    <button
                                        key={d.iso}
                                        type="button"
                                        disabled={disabled}
                                        onMouseEnter={() => setSurvol(d.iso)}
                                        onMouseLeave={() => setSurvol(null)}
                                        onClick={() => {
                                            choisir(d.iso);
                                            setOpen(false);
                                        }}
                                        className={`h-7 rounded-md text-[11px] font-bold flex items-center justify-center cursor-pointer transition-colors ${disabled
                                            ? 'text-zinc-700 cursor-not-allowed line-through'
                                            : isSelected
                                                ? 'bg-[#975bef] text-white font-extrabold'
                                                : enPlage
                                                    ? 'bg-[#975bef]/25 text-white'
                                                    : isToday
                                                        ? 'bg-red-400/20 text-red-200 border border-red-400/50'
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
                    </>)}

                    <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between">
                        <button
                            type="button"
                            disabled={estDesactive(todayIso)}
                            onClick={() => {
                                choisir(todayIso);
                                setOpen(false);
                            }}
                            className="text-[11px] font-bold text-red-300 hover:text-red-200 cursor-pointer"
                        >
                            Aujourd'hui
                        </button>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="text-[11px] font-bold text-zinc-400 hover:text-white cursor-pointer"
                        >
                            Fermer
                        </button>

                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
