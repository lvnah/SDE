import express, { Router } from 'express';
import Database from 'better-sqlite3';
import fs from 'fs';
import os from 'os';
import path from 'path';
import db, { migrerMotsDePasse } from '../config/database.js';
import { sessions } from '../middleware/auth.js';

const router = Router();

function getValidTableNames() {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name);
}


// GET /api/database/export/json : toutes les tables (mots de passe masqués)
router.get('/export/json', (req, res) => {
  try {
    const donnees = {};
    for (const name of getValidTableNames()) {
      const rows = db.prepare(`SELECT * FROM "${name}"`).all();
      donnees[name] = name === 'users' ? rows.map(({ password: _p, ...r }) => r) : rows;
    }
    res.json(donnees);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/database/export/sqlite : copie complète du fichier de base
router.get('/export/sqlite', async (req, res) => {
  const tmp = path.join(os.tmpdir(), `sde-backup-${Date.now()}.sqlite`);
  try {
    await db.backup(tmp);
    const date = new Date().toISOString().slice(0, 10);
    res.download(tmp, `sde-${date}.sqlite`, () => fs.unlink(tmp, () => {}));
  } catch (err) {
    fs.unlink(tmp, () => {});
    res.status(500).json({ error: err.message });
  }
});

// POST /api/database/import : remplace les données par celles d'un fichier .sqlite
// Une sauvegarde de la base actuelle est faite avant (data/backups/).
router.post(
  '/import',
  express.raw({ type: 'application/octet-stream', limit: '200mb' }),
  async (req, res) => {
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 100 || buf.subarray(0, 16).toString('latin1') !== 'SQLite format 3\u0000') {
      return res.status(400).json({ error: "Le fichier n'est pas une base SQLite valide." });
    }

    const tmp = path.join(os.tmpdir(), `sde-import-${Date.now()}.sqlite`);
    fs.writeFileSync(tmp, buf);
    try {
      // 1. Vérifier le fichier importé
      const src = new Database(tmp, { readonly: true });
      let tablesSrc;
      try {
        const integrite = src.prepare('PRAGMA integrity_check').get();
        if (Object.values(integrite)[0] !== 'ok') throw new Error('Fichier SQLite corrompu.');
        tablesSrc = src
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
          .all()
          .map((r) => r.name);
      } finally {
        src.close();
      }
      if (!tablesSrc.includes('users') || !tablesSrc.includes('personnel')) {
        throw new Error("Ce fichier ne ressemble pas à une base de l'application (tables users/personnel absentes).");
      }

      // 2. Sauvegarder la base actuelle
      const dossierBackups = path.resolve(path.dirname(db.name), 'backups');
      fs.mkdirSync(dossierBackups, { recursive: true });
      const horodatage = new Date().toISOString().replace(/[:.]/g, '-');
      const sauvegarde = path.join(dossierBackups, `avant-import-${horodatage}.sqlite`);
      await db.backup(sauvegarde);

      // 3. Remplacer les données table par table (colonnes communes uniquement)
      const tablesMain = getValidTableNames();
      const importees = [];
      db.pragma('foreign_keys = OFF');
      db.prepare('ATTACH DATABASE ? AS src').run(tmp);
      try {
        db.transaction(() => {
          for (const table of tablesMain) {
            if (!tablesSrc.includes(table)) continue;
            const colsMain = db.prepare(`PRAGMA main.table_info("${table}")`).all().map((c) => c.name);
            const colsSrc = new Set(db.prepare(`PRAGMA src.table_info("${table}")`).all().map((c) => c.name));
            const communes = colsMain.filter((c) => colsSrc.has(c)).map((c) => `"${c}"`).join(', ');
            db.prepare(`DELETE FROM main."${table}"`).run();
            if (communes) {
              db.prepare(`INSERT INTO main."${table}" (${communes}) SELECT ${communes} FROM src."${table}"`).run();
            }
            importees.push(table);
          }
        })();
      } finally {
        db.prepare('DETACH DATABASE src').run();
        db.pragma('foreign_keys = ON');
      }

      // 4. Hacher d'éventuels mots de passe en clair et déconnecter tout le monde
      migrerMotsDePasse();
      sessions.clear();

      res.json({ success: true, tables: importees, sauvegarde: path.basename(sauvegarde) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    } finally {
      fs.unlink(tmp, () => {});
    }
  }
);

router.get('/tables', (req, res) => {
  try {
    const names = getValidTableNames();
    const tables = names.map((name) => {
      const countRow = db.prepare(`SELECT COUNT(*) AS count FROM "${name}"`).get();
      return { name, count: countRow?.count ?? 0 };
    });
    res.json(tables);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/tables/:table', (req, res) => {
  try {
    const { table } = req.params;
    const validTables = getValidTableNames();
    if (!validTables.includes(table)) {
      return res.status(404).json({ error: 'Table introuvable.' });
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit || '200', 10), 1), 1000);
    const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

    const columns = db.prepare(`PRAGMA table_info("${table}")`).all();
    let rows = db.prepare(`SELECT rowid AS _rowid_, * FROM "${table}" LIMIT ? OFFSET ?`).all(limit, offset);
    if (table === 'users') rows = rows.map((r) => ({ ...r, password: '••••••' }));
    const total = db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get()?.count ?? 0;

    res.json({ table, columns, rows, total });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/tables/:table/:rowid', (req, res) => {
  try {
    const { table, rowid } = req.params;
    const validTables = getValidTableNames();
    if (!validTables.includes(table)) {
      return res.status(404).json({ error: 'Table introuvable.' });
    }

    const info = db.prepare(`DELETE FROM "${table}" WHERE rowid = ?`).run(rowid);
    res.json({ deleted: info.changes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/query', (req, res) => {
  try {
    const sql = String(req.body?.sql || '').trim();
    if (!sql) {
      return res.status(400).json({ error: 'Requête SQL vide.' });
    }

    const isSelect = /^\s*(SELECT|PRAGMA|EXPLAIN|WITH)\b/i.test(sql);
    if (isSelect) {
      const rows = db.prepare(sql).all();
      const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
      return res.json({ type: 'select', columns, rows });
    }

    const info = db.prepare(sql).run();
    res.json({
      type: 'run',
      changes: info.changes,
      lastInsertRowid: info.lastInsertRowid
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
