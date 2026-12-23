/* Sauvegardes du dossier des données : copie quotidienne de chaque fichier, 30 gardées,
   et copies spéciales (« conflit », « avant remise à zéro », « illisible ») jamais comptées dans les 30. */
'use strict';
const fs = require('fs');
const path = require('path');

const GARDER = 30;
const echapper = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Copie du jour (une seule par jour), puis on ne garde que les 30 copies quotidiennes les plus récentes. */
function sauvegarde(p) {
  if (!fs.existsSync(p)) return;
  const dossier = path.join(path.dirname(p), 'Sauvegardes');
  fs.mkdirSync(dossier, { recursive: true });
  const jour = new Date().toISOString().slice(0, 10);
  const base = path.basename(p, '.compta.json');
  const cible = path.join(dossier, `${base} ${jour}.json`);
  if (!fs.existsSync(cible)) fs.copyFileSync(p, cible);
  const quotidienne = new RegExp('^' + echapper(base) + ' \\d{4}-\\d{2}-\\d{2}\\.json$');
  const anciens = fs.readdirSync(dossier).filter(f => quotidienne.test(f)).sort();
  while (anciens.length > GARDER) fs.unlinkSync(path.join(dossier, anciens.shift()));
}

/** Copies disponibles pour un fichier de données (les plus récentes d'abord) : quotidiennes et spéciales. */
function lister(p) {
  const dossier = path.join(path.dirname(p), 'Sauvegardes');
  if (!fs.existsSync(dossier)) return [];
  const base = path.basename(p, '.compta.json');
  return fs.readdirSync(dossier)
    .filter(f => f.startsWith(base + ' ') && f.endsWith('.json') && !/ illisible /.test(f))
    .map(f => ({ nom: f, mtime: fs.statSync(path.join(dossier, f)).mtimeMs, taille: fs.statSync(path.join(dossier, f)).size }))
    .sort((a, b) => b.mtime - a.mtime);
}

/**
 * Remet une copie à la place d'un fichier de données. Le fichier actuel (illisible ou non) est d'abord
 * mis de côté dans Sauvegardes (« … illisible <date>.json ») : rien n'est jamais effacé.
 */
function restaurer(p, nomCopie) {
  const dossier = path.join(path.dirname(p), 'Sauvegardes');
  const nom = path.basename(String(nomCopie));                     // pas de chemin venu de la page
  const src = path.join(dossier, nom);
  if (!fs.existsSync(src)) throw new Error('Sauvegarde introuvable : ' + nom);
  JSON.parse(fs.readFileSync(src, 'utf8'));                         // la copie doit être lisible
  if (fs.existsSync(p)) {
    const base = path.basename(p, '.compta.json');
    fs.renameSync(p, path.join(dossier, `${base} illisible ${new Date().toISOString().replace(/[:.]/g, '-')}.json`));
  }
  fs.copyFileSync(src, p);
  return true;
}

module.exports = { sauvegarde, lister, restaurer, GARDER };
