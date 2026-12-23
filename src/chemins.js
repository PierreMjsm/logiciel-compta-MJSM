/* Chemins que le logiciel accepte d'ouvrir avec Windows : des dossiers ou des documents existants, jamais un programme ni une adresse internet. */
'use strict';
const fs = require('fs');
const path = require('path');

const EXT_INTERDITES = /\.(exe|com|bat|cmd|msi|msp|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|scr|pif|lnk|url|reg|cpl|jar|dll|sys|appref-ms)$/i;

function cheminOuvrable(p) {
  if (typeof p !== 'string' || !p || !path.isAbsolute(p) || /^[a-z][a-z0-9+.-]+:\/\//i.test(p)) return false;
  if (!fs.existsSync(p)) return false;
  return fs.statSync(p).isDirectory() || !EXT_INTERDITES.test(p);
}

module.exports = { cheminOuvrable };
