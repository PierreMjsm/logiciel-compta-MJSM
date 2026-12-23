'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  lireConfig: () => ipcRenderer.invoke('config:lire'),
  ecrireConfig: (c) => ipcRenderer.invoke('config:ecrire', c),
  choisirDossier: () => ipcRenderer.invoke('config:choisirDossier'),
  chargerAsso: (id) => ipcRenderer.invoke('asso:charger', id),
  mtimeAsso: (id) => ipcRenderer.invoke('asso:mtime', id),
  sauverAsso: (id, data, revision) => ipcRenderer.invoke('asso:sauver', id, data, revision),
  restaurerAsso: (id, nom) => ipcRenderer.invoke('asso:restaurer', id, nom),
  copieConflit: (id, data, motif) => ipcRenderer.invoke('asso:copieConflit', id, data, motif),
  revisionAsso: (id) => ipcRenderer.invoke('asso:revision', id),
  avantFermeture: (fn) => ipcRenderer.on('avant-fermeture', fn),
  fermer: () => ipcRenderer.invoke('app:fermer'),
  importerFichier: (id) => ipcRenderer.invoke('asso:importerFichier', id),
  ouvrirPdf: () => ipcRenderer.invoke('pdf:ouvrir'),
  lirePdfFichier: (file) => ipcRenderer.invoke('pdf:lireChemin', webUtils.getPathForFile(file)),
  archiverReleve: (source, espace, annee, nom) => ipcRenderer.invoke('releve:archiver', source, espace, annee, nom),
  ouvrirReleve: (rel) => ipcRenderer.invoke('releve:ouvrir', rel),
  retirerReleve: (rel) => ipcRenderer.invoke('releve:retirer', rel),
  enregistrerPdf: (nom, options) => ipcRenderer.invoke('pdf:enregistrerPage', nom, options || {}),
  exporterExcel: (feuilles, nom) => ipcRenderer.invoke('excel:exporter', feuilles, nom),
  ouvrir: (p) => ipcRenderer.invoke('shell:ouvrir', p),
  montrer: (p) => ipcRenderer.invoke('shell:montrer', p),
  version: () => ipcRenderer.invoke('app:version'),
  surFocus: (fn) => ipcRenderer.on('focus', fn),
});
