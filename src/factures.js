/* Factures émises (locations de salles…) et reçues : règlements pointés en banque, impayés,
   factures à recevoir / à payer au 31/12 (engagements de fin d'année). */
(function (root, factory) {
  const lib = factory(typeof module === 'object' && module.exports ? require('./logic.js') : root.Logic);
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.Factures = lib;
})(typeof self !== 'undefined' ? self : this, function (Logic) {
  'use strict';
  const cts = Logic.cts, deCts = Logic.deCts;
  const MOTS_VIDES = new Set(['ASSOCIATION', 'ASSO', 'ASS', 'DE', 'DES', 'DU', 'LA', 'LE', 'LES', 'ET', 'SAINT', 'ST', 'MEDARD', 'PARIS', 'VIR', 'VIREMENT', 'SEPA', 'INST', 'FACTURE', 'FACT', 'POUR', 'CHEZ', 'MME', 'MR', 'M', 'MLLE']);

  /** Mots qui identifient un tiers dans un libellé bancaire : « Afocal Île-de-France » → AFOCAL, ILE, FRANCE. */
  function motsTiers(tiers) {
    return Logic.norm(tiers || '').split(/[^A-Z0-9]+/).filter(m => m.length >= 3 && !MOTS_VIDES.has(m));
  }
  function texteOp(o) { return Logic.norm([o.libelle, ...(o.details || []), o.note || ''].join(' ')); }
  function citeTiers(o, tiers) { const t = texteOp(o); return motsTiers(tiers).some(m => Logic.contientMot(t, m)); }

  /** Montant déjà réglé (pointé en banque) à une date. */
  function regle(f, ops, jusquAu) {
    const parId = ops instanceof Map ? ops : new Map(ops.map(o => [o.id, o]));
    return deCts((f.reglements || []).reduce((t, r) => {
      const o = parId.get(r.op);
      if (!o || (jusquAu && o.date > jusquAu)) return t;
      return t + cts(r.montant);
    }, 0));
  }
  function reste(f, ops, jusquAu) { return deCts(cts(f.montant) - cts(regle(f, ops, jusquAu))); }

  /** Part déjà utilisée d'une opération bancaire par des factures (une opération peut régler plusieurs factures). */
  function utilise(factures, opId, sauf) {
    let t = 0;
    for (const f of factures) if (f !== sauf) for (const r of f.reglements || []) if (r.op === opId) t += cts(r.montant);
    return t;
  }

  /**
   * Propositions de pointage : pour chaque opération (crédit pour une facture émise, débit pour une facture reçue)
   * pas encore utilisée, la facture impayée de même montant (le tiers cité dans le libellé passe en premier), ou
   * l'ensemble des factures impayées d'un même tiers dont le total fait le montant (un virement pour plusieurs factures).
   */
  function proposer(data) {
    const factures = data.factures || [];
    const ops = data.operations || [];
    const parId = new Map(ops.map(o => [o.id, o]));
    const ouvertes = factures.filter(f => cts(reste(f, parId)) > 0);
    const prises = new Set();
    const out = [];
    const candidats = ops.filter(o => cts(utilise(factures, o.id)) === 0).sort((a, b) => a.date.localeCompare(b.date));
    for (const o of candidats) {
      const sens = o.credit ? 'recette' : 'depense';
      const montant = cts(o.credit || o.debit);
      const possibles = ouvertes.filter(f => !prises.has(f.id) && (f.sens || 'recette') === sens && f.date <= o.date
        && (Date.parse(o.date) - Date.parse(f.date)) / 864e5 <= 400);
      // une facture du même montant
      const memes = possibles.filter(f => cts(reste(f, parId)) === montant);
      const avecTiers = memes.find(f => citeTiers(o, f.tiers));
      const choix = avecTiers || (memes.length === 1 ? memes[0] : null);
      if (choix) { prises.add(choix.id); out.push({ op: o, factures: [choix], montant: deCts(montant), sur: avecTiers ? 'montant et tiers' : 'montant seul (à vérifier)', aVerifier: !avecTiers }); continue; }
      // plusieurs factures du même tiers
      const parTiers = new Map();
      for (const f of possibles) if (citeTiers(o, f.tiers)) { const k = Logic.norm(f.tiers); parTiers.set(k, (parTiers.get(k) || []).concat(f)); }
      for (const liste of parTiers.values()) {
        if (liste.length < 2) continue;
        const total = liste.reduce((t, f) => t + cts(reste(f, parId)), 0);
        if (total === montant) { liste.forEach(f => prises.add(f.id)); out.push({ op: o, factures: liste, montant: deCts(montant), sur: 'total des factures du tiers', aVerifier: false }); break; }
      }
    }
    return out;
  }

  /** Pointe une opération sur des factures (dans l'ordre, jusqu'à épuisement du montant). */
  function pointer(data, opId, factureIds) {
    const o = data.operations.find(x => x.id === opId);
    if (!o) return 0;
    const parId = new Map(data.operations.map(x => [x.id, x]));
    let dispo = cts(o.credit || o.debit) - utilise(data.factures, opId);
    let n = 0;
    for (const id of factureIds) {
      const f = data.factures.find(x => x.id === id);
      if (!f || dispo <= 0) continue;
      const m = Math.min(dispo, cts(reste(f, parId)));
      if (m <= 0) continue;
      (f.reglements = f.reglements || []).push({ op: opId, montant: deCts(m) });
      dispo -= m; n++;
    }
    return n;
  }
  function depointer(f, opId) { f.reglements = (f.reglements || []).filter(r => r.op !== opId); }

  /**
   * Factures de l'année encore dues au 31/12 : produits à recevoir (factures émises) et charges à payer (reçues).
   * Ce sont les écritures que le comptable ajoute à la banque pour arrêter les comptes.
   */
  function engagements(data, annee) {
    const y = String(annee), fin = `${y}-12-31`;
    const parId = new Map((data.operations || []).map(o => [o.id, o]));
    const res = { recette: [], depense: [], totalRecette: 0, totalDepense: 0 };
    for (const f of data.factures || []) {
      if (!f.date || !f.date.startsWith(y)) continue;
      const r = reste(f, parId, fin);
      if (cts(r) <= 0) continue;
      const s = f.sens || 'recette';
      res[s].push(Object.assign({}, f, { reste: r, regleApres: deCts(cts(r) - cts(reste(f, parId))) }));
      if (s === 'recette') res.totalRecette += cts(r); else res.totalDepense += cts(r);
    }
    res.totalRecette = deCts(res.totalRecette); res.totalDepense = deCts(res.totalDepense);
    return res;
  }

  /** Impayés à ce jour, avec leur ancienneté, regroupés par tiers (pour les relances). */
  function impayes(data, aujourdhui, sens = 'recette') {
    const parId = new Map((data.operations || []).map(o => [o.id, o]));
    const parTiers = new Map();
    for (const f of data.factures || []) {
      if ((f.sens || 'recette') !== sens) continue;
      const r = reste(f, parId);
      if (cts(r) <= 0) continue;
      const jours = Math.floor((Date.parse(aujourdhui) - Date.parse(f.date)) / 864e5);
      const k = f.tiers || '(sans tiers)';
      const x = parTiers.get(k) || { tiers: k, factures: [], total: 0, plusAncien: 0 };
      x.factures.push(Object.assign({}, f, { reste: r, jours }));
      x.total += cts(r); x.plusAncien = Math.max(x.plusAncien, jours);
      parTiers.set(k, x);
    }
    return [...parTiers.values()].map(x => Object.assign(x, { total: deCts(x.total) })).sort((a, b) => b.plusAncien - a.plusAncien);
  }

  /** Catégorie habituelle des paiements d'un tiers (pour ranger la facture dans le bon poste du budget). */
  function categorieDuTiers(data, tiers) {
    const mots = motsTiers(tiers);
    if (!mots.length) return null;
    const R = Logic.prepareRegles(data.regles);
    const n = new Map();
    for (const o of data.operations || []) {
      const t = texteOp(o);
      if (!mots.some(m => Logic.contientMot(t, m))) continue;
      const c = Logic.categorieDe(o, R);
      if (c && c !== Logic.A_CLASSER && !Logic.estN1(c, data.categories)) n.set(c, (n.get(c) || 0) + 1);
    }
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || null;
  }

  /**
   * Factures copiées depuis un tableur (planning des salles…) : une ligne par facture, colonnes séparées par des tabulations.
   * Les titres de colonnes sont reconnus (N°, Date, Association / Client / Tiers, Objet / Salle, Montant / Total) ;
   * sans titres, l'ordre attendu est N°, Date, Tiers, Objet, Montant.
   */
  function lireCollage(texte) {
    const lignes = String(texte || '').split(/\r?\n/).map(l => l.split('\t').map(c => c.trim())).filter(l => l.some(c => c));
    if (!lignes.length) return { factures: [], erreurs: ['Rien à lire.'] };
    const t = lignes[0].map(c => Logic.norm(c));
    const col = re => t.findIndex(c => re.test(c));
    let idx = { numero: col(/^(N|NO|NUM|NUMERO|N°|FACTURE|REF)/), date: col(/^DATE/), tiers: col(/(ASSOC|CLIENT|TIERS|NOM|LOCATAIRE|PAYEUR|FOURNISSEUR)/), objet: col(/(OBJET|SALLE|DESIGNATION|LIBELLE|DETAIL|PERIODE)/), montant: col(/(MONTANT|TOTAL|TTC|PRIX|A PAYER)/) };
    let debut = 1;
    if (idx.date < 0 || idx.montant < 0) { idx = { numero: 0, date: 1, tiers: 2, objet: 3, montant: 4 }; debut = 0; }
    const factures = [], erreurs = [];
    for (let i = debut; i < lignes.length; i++) {
      const l = lignes[i];
      const date = Logic.parseDate(l[idx.date] || '');
      const montant = Logic.parseMontant(l[idx.montant] || '');
      if (!date || montant == null) { if (l.join('').trim()) erreurs.push(`Ligne ${i + 1} ignorée : ${l.join(' | ').slice(0, 80)}`); continue; }
      if (montant <= 0) { erreurs.push(`Ligne ${i + 1} ignorée : montant ${montant < 0 ? 'négatif (avoir non géré)' : 'nul'} — ${l.join(' | ').slice(0, 60)}`); continue; }
      factures.push({ numero: idx.numero >= 0 ? (l[idx.numero] || '') : '', date, tiers: idx.tiers >= 0 ? (l[idx.tiers] || '') : '', objet: idx.objet >= 0 ? (l[idx.objet] || '') : '', montant });
    }
    return { factures, erreurs };
  }

  /** Ajoute des factures en ignorant celles déjà présentes (même n°, ou même date + tiers + montant). */
  function ajouter(data, nouvelles, sens, nouvelId) {
    data.factures = data.factures || [];
    const cle = f => f.numero ? 'n:' + Logic.norm(f.numero) : ['d', f.date, Logic.norm(f.tiers), cts(f.montant)].join('|');
    const deja = new Set(data.factures.filter(f => (f.sens || 'recette') === sens).map(cle));
    let n = 0, doublons = 0;
    for (const f of nouvelles) {
      if (deja.has(cle(f))) { doublons++; continue; }
      deja.add(cle(f));
      data.factures.push(Object.assign({ id: nouvelId(), sens, reglements: [], categorie: categorieDuTiers(data, f.tiers) || '' }, f));
      n++;
    }
    return { ajoutees: n, doublons };
  }

  return { motsTiers, citeTiers, regle, reste, utilise, proposer, pointer, depointer, engagements, impayes, categorieDuTiers, lireCollage, ajouter };
});
