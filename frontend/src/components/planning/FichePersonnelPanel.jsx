import { useEffect, useMemo, useState } from 'react';
import SidePanel from '../SidePanel';
import { Mail, Building2, CalendarDays, ShieldCheck, ShieldX, CalendarOff, Clock, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { formatDateFr, aujourdhuiISO, dureeJours } from '../../utils/date';
import { getStyleCouleurDesignation } from '../../constants/couleurs';

const fmt = (d) => formatDateFr(d, '—');

function Aptitude({ label, valide, detail }) {
    return (
        <div className="flex items-center justify-between gap-2 py-1.5">
            <span className="text-xs text-zinc-300">{label}</span>
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${valide ? 'text-emerald-300' : 'text-zinc-500'}`}>
                {valide ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldX className="w-3.5 h-3.5" />}
                {detail || (valide ? 'Valide' : 'Non')}
            </span>
        </div>
    );
}

function Section({ titre, children }) {
    return (
        <section className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{titre}</h4>
            {children}
        </section>
    );
}

/** Panneau latéral « fiche personnel » : identité, aptitudes, coefficients, désignations et absences. */
export default function FichePersonnelPanel({ perso, affectations = [], onClose, onOpenDesignation }) {
    const [indispos, setIndispos] = useState([]);
    const aujourdhui = aujourdhuiISO();

    useEffect(() => {
        let annule = false;
        const charger = async () => {
            try {
                const liste = await api.getIndispos(perso.id);
                if (!annule) setIndispos(liste);
            } catch {
                if (!annule) setIndispos([]);
            }
        };
        charger();
        return () => {
            annule = true;
        };
    }, [perso.id]);

    const missions = useMemo(
        () => affectations.filter((a) => a.personnel_id === perso.id).sort((a, b) => b.date_debut.localeCompare(a.date_debut)),
        [affectations, perso.id]
    );
    const aVenir = missions.filter((m) => m.date_fin >= aujourdhui).reverse();
    const passees = missions.filter((m) => m.date_fin < aujourdhui);
    const parType = useMemo(() => {
        const map = new Map();
        missions
            .filter((m) => m.statut !== 'BROUILLON')
            .forEach((m) => {
                const e = map.get(m.designation_nom) || { nom: m.designation_nom, couleur: m.designation_couleur, nb: 0, jours: 0 };
                e.nb += 1;
                e.jours += dureeJours(m.date_debut, m.date_fin);
                map.set(m.designation_nom, e);
            });
        return [...map.values()].sort((a, b) => b.nb - a.nb);
    }, [missions]);
    const indisposAVenir = indispos.filter((i) => i.date_fin >= aujourdhui);

    const ligneMission = (m) => {
        const style = getStyleCouleurDesignation(m.designation_couleur);
        return (
            <button
                key={m.id}
                type="button"
                onClick={() => onOpenDesignation?.(m)}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md hover:bg-white/[0.04] text-left cursor-pointer"
            >
                <span className="w-1 self-stretch rounded-sm shrink-0" style={{ backgroundColor: style.hex }} />
                <span className="flex-1 min-w-0">
                    <span className="block text-xs font-bold text-white truncate">{m.designation_nom}</span>
                    <span className="block text-[11px] font-mono text-zinc-400">
                        {fmt(m.date_debut)} → {fmt(m.date_fin)}
                    </span>
                </span>
                {m.statut === 'BROUILLON' ? (
                    <Clock className="w-3.5 h-3.5 text-purple-300 shrink-0" title="En attente" />
                ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" title="Validée" />
                )}
            </button>
        );
    };

    return (
        <SidePanel largeur={380} onClose={onClose} entete={<><div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-white/[0.07] border border-white/[0.1] text-[11px] font-bold text-zinc-100">{perso.grade}</span>
                            <span className="text-[11px] font-bold text-zinc-400">{perso.bureau}</span>
                        </div>
                        <h3 className="mt-1.5 text-lg font-bold text-white truncate">
                            {perso.nom} {perso.prenom}
                        </h3></>}>
            <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { label: 'Coef.', val: Number(perso.coef_general || 0).toFixed(2) },
                            { label: 'Validées', val: missions.filter((m) => m.statut !== 'BROUILLON').length },
                            { label: 'En attente', val: missions.filter((m) => m.statut === 'BROUILLON').length }
                        ].map((k) => (
                            <div key={k.label} className="border-t border-white/[0.08] pt-2.5 text-center">
                                <div className="text-base font-mono font-bold text-white">{k.val}</div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{k.label}</div>
                            </div>
                        ))}
                    </div>

                    <Section titre="Informations">
                        <div className="space-y-1.5 text-xs text-zinc-300">
                            <div className="flex items-center gap-2"><Building2 className="w-3.5 h-3.5 text-zinc-500" />Département {perso.bureau || '—'}</div>
                            <div className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-zinc-500" />Entrée unité le {fmt(perso.date_entree_unite)}</div>
                            {perso.email && <div className="flex items-center gap-2 truncate"><Mail className="w-3.5 h-3.5 text-zinc-500" />{perso.email}</div>}
                            {perso.nigend && <div className="text-zinc-500 font-mono">NIGEND {perso.nigend}</div>}
                        </div>
                    </Section>

                    <Section titre="Aptitudes">
                        <div className="divide-y divide-white/[0.06]">
                            <Aptitude label="ISTC épaule" valide={Boolean(perso.istc_epaule_fin && perso.istc_epaule_fin >= aujourdhui)} detail={perso.istc_epaule_fin ? `jusqu’au ${fmt(perso.istc_epaule_fin)}` : null} />
                            <Aptitude label="ISTC poing" valide={Boolean(perso.istc_poing_fin && perso.istc_poing_fin >= aujourdhui)} detail={perso.istc_poing_fin ? `jusqu’au ${fmt(perso.istc_poing_fin)}` : null} />
                            <Aptitude label="Port d’arme" valide={perso.port_arme_valide === 1} />
                            <Aptitude label="VMP" valide={perso.vmp_valide === 1} />
                        </div>
                    </Section>

                    {parType.length > 0 && (
                        <Section titre="Répartition des désignations validées">
                            <div className="space-y-1">
                                {parType.map((t) => (
                                    <div key={t.nom} className="flex items-center gap-2 text-xs">
                                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: getStyleCouleurDesignation(t.couleur).hex }} />
                                        <span className="flex-1 truncate text-zinc-200">{t.nom}</span>
                                        <span className="font-mono text-zinc-400">{t.nb} · {t.jours} j</span>
                                    </div>
                                ))}
                            </div>
                        </Section>
                    )}

                    <Section titre={`À venir (${aVenir.length})`}>
                        {aVenir.length ? <div className="-mx-2.5">{aVenir.map(ligneMission)}</div> : <p className="text-xs text-zinc-500">Aucune désignation à venir.</p>}
                    </Section>

                    <Section titre={`Indisponibilités à venir (${indisposAVenir.length})`}>
                        {indisposAVenir.length ? (
                            <div className="space-y-1">
                                {indisposAVenir.map((i) => (
                                    <div key={i.id} className="flex items-center gap-2 text-xs text-zinc-300">
                                        <CalendarOff className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                        <span className="flex-1 truncate">{i.motif}</span>
                                        <span className="font-mono text-zinc-400">{fmt(i.date_debut)} → {fmt(i.date_fin)}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-zinc-500">Aucune indisponibilité prévue.</p>
                        )}
                    </Section>

                    {passees.length > 0 && (
                        <Section titre={`Historique (${passees.length})`}>
                            <div className="-mx-2.5">{passees.slice(0, 15).map(ligneMission)}</div>
                        </Section>
                    )}
            </div>
        </SidePanel>
    );
}
