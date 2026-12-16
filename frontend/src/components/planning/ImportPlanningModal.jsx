import { useRef, useState } from 'react';
import { Upload, Check, X, Loader2, FileText } from 'lucide-react';
import Modal from '../Modal';
import { api } from '../../services/api';
import { useApp } from '../../contexts/useApp';
import { formatDateFr } from '../../utils/date';
import { lireFichierTexte, analyserPlanningTxt } from '../../utils/importPlanningTxt';

/** Import d'un .txt : Nom Prénom ⇥ Date de début ⇥ Date de fin ⇥ Désignation. */
export default function ImportPlanningModal({ onClose }) {
    const { personnel, designations, affectations, indisponibilites, chargerDonnees } = useApp();
    const fileRef = useRef(null);
    const [fichier, setFichier] = useState('');
    const [lignes, setLignes] = useState([]);
    const [etat, setEtat] = useState('idle'); // idle | import | fini
    const [erreur, setErreur] = useState('');
    const [resultat, setResultat] = useState(null);

    const valides = lignes.filter((l) => l.erreurs.length === 0);
    const enErreur = lignes.length - valides.length;

    const choisir = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setErreur('');
        setResultat(null);
        setEtat('idle');
        try {
            const texte = await lireFichierTexte(file);
            const analyse = analyserPlanningTxt(texte, { personnel, designations, affectations, indisponibilites });
            if (analyse.length === 0) throw new Error('Le fichier ne contient aucune ligne.');
            setFichier(file.name);
            setLignes(analyse);
        } catch (err) {
            setLignes([]);
            setErreur(err.message);
        }
    };

    const importer = async () => {
        setEtat('import');
        const ids = [];
        const echecs = [];
        for (const l of valides) {
            try {
                const { id } = await api.createAffectation({
                    type_designation_id: l.type.id,
                    personnel_id: l.perso.id,
                    date_debut: l.date_debut,
                    date_fin: l.date_fin
                });
                ids.push(id);
            } catch (err) {
                echecs.push(`Ligne ${l.numero} : ${err.message}`);
            }
        }
        // Les désignations importées sont validées directement
        if (ids.length) {
            try {
                await api.validerAffectations(ids);
            } catch (err) {
                echecs.push(`Validation : ${err.message}`);
            }
        }
        setResultat({ ok: ids.length, echecs });
        setEtat('fini');
        await chargerDonnees();
    };

    return (
        <Modal onClose={onClose}>
            <input ref={fileRef} type="file" accept=".txt,text/plain" onChange={choisir} className="hidden" />
            <div className="mask-modal bg-[#14151B]/95 backdrop-blur-2xl border border-white/[0.12] rounded-lg max-w-4xl w-full p-6 space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.75)] max-h-[90vh] flex flex-col">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-2 border-b border-white/[0.08]">
                    <div>
                        <h3 className="text-xl font-bold text-white">Importer un planning (.txt)</h3>
                        <p className="text-xs text-zinc-400 mt-1">
                            {lignes.length > 0
                                ? `${fichier} · ${valides.length} ligne(s) importable(s)${enErreur ? ` · ${enErreur} en erreur (ignorée(s))` : ''}`
                                : 'Une désignation par ligne, colonnes séparées par des tabulations.'}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => fileRef.current?.click()}
                            className="elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-xs font-bold cursor-pointer"
                        >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{lignes.length ? 'Choisir un autre fichier' : 'Choisir un fichier .txt'}</span>
                        </button>
                        <button type="button" onClick={onClose} className="p-2 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {erreur && <p className="text-xs font-semibold text-rose-300">{erreur}</p>}

                {lignes.length === 0 ? (
                    <div className="rounded-md border border-white/[0.08] bg-[#0B0B0F] p-4 text-xs text-zinc-300 space-y-2">
                        <div className="flex items-center gap-2 font-bold text-zinc-200">
                            <FileText className="w-4 h-4" /> Format attendu
                        </div>
                        <pre className="font-mono text-[11px] text-zinc-400 whitespace-pre-wrap">{'Nom Prénom ⇥ Date de début ⇥ Date de fin ⇥ Désignation\nDUPONT Jean ⇥ 05/01/2027 ⇥ 11/01/2027 ⇥ Semaine base\nLE GALL Anne-Marie ⇥ 12/01/2027 ⇥ 12/01/2027 ⇥ GPI'}</pre>
                        <p className="text-zinc-500">
                            ⇥ = tabulation. Le personnel doit déjà exister et la désignation doit porter le nom d'une catégorie existante.
                            Dates au format JJ/MM/AAAA ou AAAA-MM-JJ. Les désignations importées sont directement validées.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-auto rounded-md border border-white/[0.08] min-h-0">
                        <table className="w-full text-xs">
                            <thead className="sticky top-0 bg-[#17181F] text-[10px] uppercase tracking-wide text-zinc-500">
                                <tr>
                                    <th className="text-left px-3 py-2">Ligne</th>
                                    <th className="text-left px-3 py-2">Personnel</th>
                                    <th className="text-left px-3 py-2">Période</th>
                                    <th className="text-left px-3 py-2">Désignation</th>
                                    <th className="text-left px-3 py-2">Statut</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/[0.06]">
                                {lignes.map((l) => {
                                    const ok = l.erreurs.length === 0;
                                    return (
                                        <tr key={l.numero} className={ok ? '' : 'bg-rose-500/[0.06]'}>
                                            <td className="px-3 py-1.5 font-mono text-zinc-500">{l.numero}</td>
                                            <td className="px-3 py-1.5 font-semibold text-zinc-100">
                                                {l.perso ? `${l.perso.grade} ${l.perso.nom} ${l.perso.prenom}` : l.nomComplet || '—'}
                                            </td>
                                            <td className="px-3 py-1.5 font-mono text-zinc-300">
                                                {l.date_debut ? formatDateFr(l.date_debut) : l.debutBrut || '—'} → {l.date_fin ? formatDateFr(l.date_fin) : l.finBrut || '—'}
                                            </td>
                                            <td className="px-3 py-1.5 text-zinc-300">{l.type?.nom || l.designationBrute || '—'}</td>
                                            <td className="px-3 py-1.5">
                                                {ok ? (
                                                    <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                                                        <Check className="w-3.5 h-3.5" /> OK
                                                    </span>
                                                ) : (
                                                    <span className="font-semibold text-rose-300">{l.erreurs.join(' · ')}</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {resultat && (
                    <div className="text-xs space-y-1">
                        <p className="font-bold text-emerald-300">{resultat.ok} désignation(s) importée(s) et validée(s).</p>
                        {resultat.echecs.map((e) => (
                            <p key={e} className="text-rose-300">{e}</p>
                        ))}
                    </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.08]">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-md text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/[0.06] cursor-pointer">
                        {etat === 'fini' ? 'Fermer' : 'Annuler'}
                    </button>
                    {etat !== 'fini' && (
                        <button
                            type="button"
                            disabled={valides.length === 0 || etat === 'import'}
                            onClick={importer}
                            className="elastic-btn inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--accent)] text-white text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            {etat === 'import' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                            Importer {valides.length} désignation(s)
                        </button>
                    )}
                </div>
            </div>
        </Modal>
    );
}
