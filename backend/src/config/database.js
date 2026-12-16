import Database from 'better-sqlite3';
import { estHache, hacherMotDePasse } from '../services/passwordService.js';
import { TOUS_LES_GRADES } from '../constants/grades.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(__dirname, '../../data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true, mode: 0o755 });
}

const dbPath = path.join(dbDir, 'sde.sqlite');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'LECTURE',
      nom_affiche TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS departements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      acronyme TEXT UNIQUE NOT NULL,
      actif INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS personnel (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nigend TEXT UNIQUE,
      nom TEXT NOT NULL,
      prenom TEXT NOT NULL,
      grade TEXT NOT NULL,
      bureau TEXT NOT NULL,
      email TEXT,
      date_entree_unite TEXT NOT NULL,
      istc_valide INTEGER DEFAULT 0,
      istc_epaule_debut TEXT,
      istc_epaule_fin TEXT,
      istc_poing_debut TEXT,
      istc_poing_fin TEXT,
      port_arme_valide INTEGER DEFAULT 0,
      vmp_valide INTEGER DEFAULT 0,
      port_arme_conclusion TEXT
    );

    CREATE TABLE IF NOT EXISTS indisponibilites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      personnel_id INTEGER NOT NULL,
      date_debut TEXT NOT NULL,
      date_fin TEXT NOT NULL,
      motif TEXT,
      FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS types_designation (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT UNIQUE NOT NULL,
      couleur TEXT NOT NULL DEFAULT '#93c5fd',
      poids_coef REAL NOT NULL DEFAULT 1.0,
      req_istc INTEGER DEFAULT 0,
      req_port_arme INTEGER DEFAULT 0,
      req_vmp INTEGER DEFAULT 0,
      regles_grades_aptitudes TEXT NOT NULL DEFAULT '{}',
      grades_autorises TEXT NOT NULL DEFAULT '${JSON.stringify(TOUS_LES_GRADES)}',
      actif INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS affectations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type_designation_id INTEGER NOT NULL,
      personnel_id INTEGER NOT NULL,
      date_debut TEXT NOT NULL,
      date_fin TEXT NOT NULL,
      statut TEXT NOT NULL DEFAULT 'BROUILLON',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (type_designation_id) REFERENCES types_designation(id),
      FOREIGN KEY (personnel_id) REFERENCES personnel(id)
    );
  `);

  try {
    db.exec(`ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'gris'`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE users ADD COLUMN preferences TEXT NOT NULL DEFAULT '{}'`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE types_designation ADD COLUMN couleur TEXT NOT NULL DEFAULT '#93c5fd'`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE types_designation ADD COLUMN grades_autorises TEXT NOT NULL DEFAULT '${JSON.stringify(TOUS_LES_GRADES)}'`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE personnel ADD COLUMN vmp_valide INTEGER DEFAULT 0`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE types_designation ADD COLUMN req_vmp INTEGER DEFAULT 0`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE types_designation ADD COLUMN regles_grades_aptitudes TEXT NOT NULL DEFAULT '{}'`);
  } catch { /* Déjà présente */ }

  // Plus de notion de personnel actif / inactif : colonne retirée (tous les personnels restent)
  const colsPersonnel = db.prepare('PRAGMA table_info(personnel)').all().map((c) => c.name);
  if (colsPersonnel.includes('actif')) db.exec('ALTER TABLE personnel DROP COLUMN actif');

  // Conclusion OCA du port d'arme (ex. « INAPTE TEMPORAIRE À SERVIR »)
  if (!db.prepare('PRAGMA table_info(personnel)').all().some((c) => c.name === 'port_arme_conclusion')) {
    db.exec('ALTER TABLE personnel ADD COLUMN port_arme_conclusion TEXT');
  }

  // Grade CMDT renommé en CDT
  db.exec(`UPDATE personnel SET grade = 'CDT' WHERE grade = 'CMDT'`);
  db.exec(`UPDATE types_designation
           SET grades_autorises = REPLACE(grades_autorises, '"CMDT"', '"CDT"'),
               regles_grades_aptitudes = REPLACE(regles_grades_aptitudes, '"CMDT"', '"CDT"')`);

  try {
    db.exec(`ALTER TABLE personnel ADD COLUMN istc_epaule_debut TEXT`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE personnel ADD COLUMN istc_epaule_fin TEXT`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE personnel ADD COLUMN istc_poing_debut TEXT`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE personnel ADD COLUMN istc_poing_fin TEXT`);
  } catch { /* Déjà présente */ }

  try {
    db.exec(`ALTER TABLE affectations ADD COLUMN commentaire TEXT`);
  } catch { /* Déjà présente */ }

  seedDefaultData();
  migrerMotsDePasse();
}

// Convertit les mots de passe encore stockés en clair vers un hash scrypt
export function migrerMotsDePasse() {
  const users = db.prepare('SELECT id, password FROM users').all();
  const maj = db.prepare('UPDATE users SET password = ? WHERE id = ?');
  for (const u of users) {
    if (!estHache(u.password)) maj.run(hacherMotDePasse(u.password), u.id);
  }
}

function seedDefaultData() {
  const userCount = db.prepare('SELECT COUNT(*) as total FROM users').get().total;
  if (userCount === 0) {
    const insertUser = db.prepare('INSERT INTO users (username, password, role, nom_affiche) VALUES (?, ?, ?, ?)');
    insertUser.run('admin', hacherMotDePasse('admin123'), 'ADMIN', 'Cellule Désignation');
    insertUser.run('consultation', hacherMotDePasse('ba118'), 'LECTURE', 'Consultation Unité');
  }

  const deptCount = db.prepare('SELECT COUNT(*) as total FROM departements').get().total;
  if (deptCount === 0) {
    const insertDept = db.prepare('INSERT INTO departements (acronyme) VALUES (?)');
    for (const acro of ['DIL', 'DPO', 'CND', 'CYBER']) {
      insertDept.run(acro);
    }
  }

  const count = db.prepare('SELECT COUNT(*) as total FROM types_designation').get().total;
  if (count > 0) return;

  const insertType = db.prepare(`
    INSERT INTO types_designation (nom, couleur, poids_coef, req_istc, req_port_arme, req_vmp, regles_grades_aptitudes, grades_autorises)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const mdrToSch = JSON.stringify(['AVT', 'AV1', 'CAL', 'CCH', 'SGT', 'SCH']);
  const tousGrades = JSON.stringify(TOUS_LES_GRADES);
  const aucuneRegleGrade = JSON.stringify({});

  const defaults = [
    { nom: 'Semaine base', couleur: '#93c5fd', poids: 0.25, istc: 1, portArme: 1, vmp: 1, regles: aucuneRegleGrade, grades: tousGrades },
    { nom: 'GPI', couleur: '#86efac', poids: 0.25, istc: 1, portArme: 0, vmp: 0, regles: aucuneRegleGrade, grades: mdrToSch },
    { nom: 'GPA', couleur: '#fde047', poids: 0.25, istc: 0, portArme: 1, vmp: 0, regles: aucuneRegleGrade, grades: tousGrades },
    { nom: 'SOP', couleur: '#d8b4fe', poids: 0.0833, istc: 0, portArme: 0, vmp: 0, regles: aucuneRegleGrade, grades: mdrToSch },
    { nom: 'ERB', couleur: '#fda4af', poids: 0.0833, istc: 0, portArme: 0, vmp: 0, regles: aucuneRegleGrade, grades: mdrToSch },
    { nom: 'Cérémonie', couleur: '#67e8f9', poids: 0.0833, istc: 0, portArme: 0, vmp: 0, regles: aucuneRegleGrade, grades: tousGrades }
  ];

  const tx = db.transaction(() => {
    for (const d of defaults) {
      insertType.run(d.nom, d.couleur, d.poids, d.istc, d.portArme, d.vmp, d.regles, d.grades);
    }
  });
  tx();
}

export default db;
