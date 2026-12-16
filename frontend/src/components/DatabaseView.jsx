import { useState, useEffect, useCallback, useRef } from 'react';
import { Database, Play, Trash2, RefreshCw, Table as TableIcon, Terminal, Loader2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { SqueletteLignes } from './Squelette';
import * as XLSX from 'xlsx';
import { api } from '../services/api';
import ConfirmModal from './ConfirmModal';
import { aujourdhuiISO } from '../utils/date';
import { useApp } from '../contexts/useApp';

export default function DatabaseView() {
    const { chargerDonnees: onRefresh, deconnecter: onSessionTerminee } = useApp();
    const [tables, setTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState(null);
    const [tableData, setTableData] = useState({ columns: [], rows: [], total: 0 });
    const [loadingTables, setLoadingTables] = useState(true);
    const [loadingData, setLoadingData] = useState(false);

    const [sql, setSql] = useState('SELECT * FROM personnel LIMIT 20;');
    const [queryResult, setQueryResult] = useState(null);
    const [queryError, setQueryError] = useState('');
    const [runningQuery, setRunningQuery] = useState(false);

    const [confirmState, setConfirmState] = useState({ open: false });
    const [exportEnCours, setExportEnCours] = useState(null);
    const [exportErreur, setExportErreur] = useState('');

    const inputImportRef = useRef(null);

    const demanderImport = (fichier) => {
        if (!fichier) return;
        setConfirmState({
            open: true,
            title: 'Importer une base de données',
            message: `Remplacer TOUTES les données actuelles par celles de « ${fichier.name} » ? Une sauvegarde de la base actuelle sera faite automatiquement sur le serveur. Tout le monde sera déconnecté après l'import.`,
            confirmLabel: 'Importer et remplacer',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmState({ open: false });
                setExportEnCours('import');
                setExportErreur('');
                try {
                    const res = await api.importDbSqlite(fichier);
                    window.alert(
                        `Import terminé (${res.tables.length} tables).\nSauvegarde de l'ancienne base : ${res.sauvegarde}\n\nVous allez être déconnecté.`
                    );
                    if (onSessionTerminee) onSessionTerminee();
                } catch (err) {
                    setExportErreur(err.message);
                } finally {
                    setExportEnCours(null);
                }
            }
        });
    };

    const dateDuJour = aujourdhuiISO;

    const telechargerBlob = (blob, nom) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nom;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const exporter = async (format) => {
        setExportEnCours(format);
        setExportErreur('');
        try {
            if (format === 'sqlite') {
                telechargerBlob(await api.downloadDbSqlite(), `sde-${dateDuJour()}.sqlite`);
            } else {
                const donnees = await api.exportDbJson();
                const classeur = XLSX.utils.book_new();
                Object.entries(donnees).forEach(([table, rows]) => {
                    const feuille = rows.length ? XLSX.utils.json_to_sheet(rows) : XLSX.utils.aoa_to_sheet([['(table vide)']]);
                    XLSX.utils.book_append_sheet(classeur, feuille, table.slice(0, 31));
                });
                XLSX.writeFile(classeur, `sde-${dateDuJour()}.xlsx`);
            }
        } catch (err) {
            setExportErreur(err.message);
        } finally {
            setExportEnCours(null);
        }
    };

    const chargerTables = useCallback(async () => {
        setLoadingTables(true);
        try {
            const list = await api.getDbTables();
            setTables(list);
            if (list.length > 0 && !selectedTable) {
                setSelectedTable(list[0].name);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingTables(false);
        }
    }, [selectedTable]);

    const chargerTableData = useCallback(async (tableName) => {
        if (!tableName) return;
        setLoadingData(true);
        try {
            const res = await api.getDbTableData(tableName, 200, 0);
            setTableData(res);
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingData(false);
        }
    }, []);

    useEffect(() => {
        const charger = async () => chargerTables();
        charger();
    }, [chargerTables]);

    useEffect(() => {
        const charger = async () => chargerTableData(selectedTable);
        if (selectedTable) charger();
    }, [selectedTable, chargerTableData]);

    const handleRunQuery = async (e) => {
        e.preventDefault();
        if (!sql.trim()) return;
        setRunningQuery(true);
        setQueryError('');
        setQueryResult(null);
        try {
            const res = await api.runDbQuery(sql);
            setQueryResult(res);
            if (res.type === 'run') {
                await chargerTables();
                if (selectedTable) await chargerTableData(selectedTable);
                if (onRefresh) onRefresh();
            }
        } catch (err) {
            setQueryError(err.message || 'Erreur lors de la requête SQL.');
        } finally {
            setRunningQuery(false);
        }
    };

    const demanderSuppressionLigne = (rowid) => {
        setConfirmState({
            open: true,
            title: 'Supprimer cette ligne',
            message: `Supprimer définitivement la ligne (rowid ${rowid}) de la table "${selectedTable}" ?`,
            confirmLabel: 'Supprimer',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmState({ open: false });
                await api.deleteDbRow(selectedTable, rowid);
                await chargerTables();
                await chargerTableData(selectedTable);
                if (onRefresh) onRefresh();
            }
        });
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">
                        Base de données SQLite
                    </h2>
                    <p className="text-xs font-medium text-zinc-400 mt-0.5">
                        Inspection des tables et console SQL directe - {tables.length} table{tables.length > 1 ? 's' : ''}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={() => exporter('excel')}
                    disabled={!!exportEnCours}
                    title="Toutes les tables, une feuille par table (mots de passe exclus)"
                    className="elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold bg-[#14151B] border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer disabled:opacity-50"
                >
                    {exportEnCours === 'excel' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                    <span>Télécharger (Excel)</span>
                </button>
                <button
                    type="button"
                    onClick={() => exporter('sqlite')}
                    disabled={!!exportEnCours}
                    title="Copie complète du fichier de base de données (sauvegarde)"
                    className="elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold bg-[#14151B] border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer disabled:opacity-50"
                >
                    {exportEnCours === 'sqlite' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    <span>Sauvegarde (.sqlite)</span>
                </button>
                <input
                    ref={inputImportRef}
                    type="file"
                    accept=".sqlite,.db,.sqlite3"
                    className="hidden"
                    onChange={(e) => {
                        demanderImport(e.target.files?.[0]);
                        e.target.value = '';
                    }}
                />
                <button
                    type="button"
                    onClick={() => inputImportRef.current?.click()}
                    disabled={!!exportEnCours}
                    title="Remplacer les données par celles d'un fichier .sqlite (sauvegarde automatique avant)"
                    className="elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold bg-[#14151B] border border-amber-400/30 text-amber-200 hover:text-amber-100 cursor-pointer disabled:opacity-50"
                >
                    {exportEnCours === 'import' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>Importer (.sqlite)</span>
                </button>
                <button
                    type="button"
                    onClick={() => {
                        chargerTables();
                        if (selectedTable) chargerTableData(selectedTable);
                    }}
                    className="elastic-btn min-h-[38px] inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-bold bg-[#14151B] border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer"
                >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Actualiser</span>
                </button>
                </div>
            </div>

            {exportErreur && (
                <p className="text-xs font-semibold text-rose-200 bg-rose-500/20 border border-rose-400/30 px-4 py-3 rounded-md">
                    Opération impossible : {exportErreur}
                </p>
            )}

            <div className="flex flex-col lg:flex-row gap-5 items-start">
                {/* Liste des tables */}
                <aside className="w-full lg:w-[240px] shrink-0 border-t border-white/[0.08] pt-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-400 px-1">
                        <Database className="w-3.5 h-3.5" />
                        <span>Tables</span>
                    </div>

                    {loadingTables ? (
                        <SqueletteLignes lignes={4} />
                    ) : (
                        <div className="space-y-1">
                            {tables.map((t) => {
                                const actif = selectedTable === t.name;
                                return (
                                    <button
                                        key={t.name}
                                        type="button"
                                        onClick={() => setSelectedTable(t.name)}
                                        className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${actif
                                            ? 'bg-[#975bef] text-white'
                                            : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                                            }`}
                                    >
                                        <span className="flex items-center gap-2 truncate">
                                            <TableIcon className="w-3.5 h-3.5 shrink-0 opacity-80" />
                                            <span className="truncate">{t.name}</span>
                                        </span>
                                        <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${actif ? 'bg-white/20 text-white' : 'bg-white/[0.06] text-zinc-400'}`}>
                                            {t.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </aside>

                {/* Contenu principal : Table + Console SQL */}
                <div className="flex-1 min-w-0 w-full space-y-5">
                    {/* Contenu de la table sélectionnée */}
                    <div className="border-t border-white/[0.08] pt-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="text-sm font-bold text-white">
                                {selectedTable ? `Table : ${selectedTable}` : 'Sélectionnez une table'}
                            </div>
                            <span className="text-xs font-mono text-zinc-400">
                                {tableData.total} ligne{tableData.total > 1 ? 's' : ''}
                            </span>
                        </div>

                        {loadingData ? (
                            <SqueletteLignes lignes={4} />
                        ) : (
                            <div className="overflow-x-auto max-h-[380px] border border-white/[0.07] rounded-lg">
                                <table className="w-full border-collapse text-left text-xs">
                                    <thead className="bg-[#14151B] sticky top-0 z-10 border-b border-white/[0.08]">
                                        <tr>
                                            {tableData.columns.map((col) => (
                                                <th key={col.name} className="py-2 px-3 font-bold text-zinc-300 whitespace-nowrap border-r border-white/[0.06] last:border-r-0">
                                                    <span>{col.name}</span>
                                                    <span className="ml-1.5 text-[10px] font-mono text-zinc-500">{col.type || 'ANY'}</span>
                                                </th>
                                            ))}
                                            <th className="py-2 px-3 text-right font-bold text-zinc-400 w-[60px]">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/[0.06]">
                                        {tableData.rows.length === 0 ? (
                                            <tr>
                                                <td colSpan={tableData.columns.length + 1} className="py-8 text-center text-zinc-500">
                                                    Table vide.
                                                </td>
                                            </tr>
                                        ) : (
                                            tableData.rows.map((row) => (
                                                <tr key={row._rowid_} className="hover:bg-white/[0.03]">
                                                    {tableData.columns.map((col) => (
                                                        <td key={col.name} className="py-2 px-3 font-mono text-[11px] text-zinc-200 max-w-[260px] truncate border-r border-white/[0.05] last:border-r-0">
                                                            {row[col.name] === null ? <span className="text-zinc-600 italic">NULL</span> : String(row[col.name])}
                                                        </td>
                                                    ))}
                                                    <td className="py-2 px-3 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => demanderSuppressionLigne(row._rowid_)}
                                                            title="Supprimer cette ligne"
                                                            className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5 inline" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Console SQL */}
                    <form onSubmit={handleRunQuery} className="border-t border-white/[0.08] pt-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-sm font-bold text-white">
                                <Terminal className="w-4 h-4 text-[#975bef]" />
                                <span>Console SQL</span>
                            </div>
                            <button
                                type="submit"
                                disabled={runningQuery}
                                className="elastic-btn min-h-[34px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold bg-[#975bef] hover:bg-[#8647e6] text-white cursor-pointer disabled:opacity-50"
                            >
                                {runningQuery ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                                <span>Exécuter</span>
                            </button>
                        </div>

                        <textarea
                            rows={3}
                            value={sql}
                            onChange={(e) => setSql(e.target.value)}
                            placeholder="SELECT * FROM personnel;"
                            className="w-full rounded-lg bg-[#14151B] border border-white/[0.1] p-3 font-mono text-xs text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#975bef]"
                        />

                        {queryError && (
                            <div className="p-3 rounded-md bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs font-mono">
                                {queryError}
                            </div>
                        )}

                        {queryResult?.type === 'run' && (
                            <div className="p-3 rounded-md bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-mono">
                                Requête exécutée : {queryResult.changes} ligne(s) modifiée(s).
                            </div>
                        )}

                        {queryResult?.type === 'select' && (
                            <div className="overflow-x-auto max-h-[260px] border border-white/[0.07] rounded-lg">
                                <table className="w-full border-collapse text-left text-xs">
                                    <thead className="bg-[#14151B] sticky top-0 border-b border-white/[0.08]">
                                        <tr>
                                            {queryResult.columns.map((c) => (
                                                <th key={c} className="py-2 px-3 font-bold text-zinc-300 whitespace-nowrap border-r border-white/[0.06] last:border-r-0">
                                                    {c}
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/[0.06]">
                                        {queryResult.rows.map((r, i) => (
                                            <tr key={i} className="hover:bg-white/[0.03]">
                                                {queryResult.columns.map((c) => (
                                                    <td key={c} className="py-2 px-3 font-mono text-[11px] text-zinc-200 max-w-[260px] truncate border-r border-white/[0.05] last:border-r-0">
                                                        {r[c] === null ? <span className="text-zinc-600 italic">NULL</span> : String(r[c])}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </form>
                </div>
            </div>

            <ConfirmModal {...confirmState} onCancel={() => setConfirmState({ open: false })} />
        </div>
    );
}
