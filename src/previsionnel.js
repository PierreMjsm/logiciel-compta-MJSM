/* Prévisionnel ACEL : budget par poste, réalisé calculé depuis les comptes 01 et 02, estimé de fin d'année. */
(function (root, factory) {
  const lib = factory(typeof module === 'object' && module.exports ? require('./logic.js') : root.Logic);
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.Previsionnel = lib;
})(typeof self !== 'undefined' ? self : this, function (Logic) {
  'use strict';

  const ESPACES_ACEL = ['acel-01', 'acel-02'];
  /** Valeur de rattachement « exclu du budget » (virements entre comptes…). */
  const EXCLU = '__exclu';

  /** Postes des tableaux « Budget / Atterrissage ». manuel = sans mouvement bancaire (saisi à la main). */
  const POSTES_ACEL = [
    { id: 'recettes', nom: 'Recettes ACEL (mises à disposition)', sens: 'produit' },
    { id: 'subventions', nom: 'Subvention Avenir Censier', sens: 'produit' },
    { id: 'frais-gestion', nom: 'Remboursement frais de gestion', sens: 'produit' },
    { id: 'camps-p', nom: 'Camps et ateliers', sens: 'produit' },
    { id: 'notre-dame', nom: 'Subvention camp Fondation Notre-Dame', sens: 'produit' },
    { id: 'aumonerie', nom: 'Participation aumônerie', sens: 'produit' },
    { id: 'sgdf', nom: 'Participation SGDF (scouts)', sens: 'produit' },
    { id: 'cotisations', nom: 'Cotisations', sens: 'produit' },
    { id: 'financier', nom: 'Produit financier', sens: 'produit' },
    { id: 'provisions', nom: 'Provisions', sens: 'produit', manuel: true },
    { id: 'salaires', nom: 'Salaires et charges', sens: 'charge' },
    { id: 'fonctionnement', nom: 'Charges de fonctionnement', sens: 'charge' },
    { id: 'camps-c', nom: 'Camps et ateliers', sens: 'charge' },
    { id: 'menage', nom: 'Ménage versé aux Jeunes de Saint-Médard', sens: 'charge' },
    { id: 'loyer', nom: 'Loyer', sens: 'charge' },
    { id: 'retraite', nom: 'Départ en retraite', sens: 'charge', manuel: true },
  ];

  /** Postes du tableau « Comptes 2025 » des Jeunes de Saint-Médard. */
  const POSTES_JSM = [
    { id: 'familles', nom: 'Participation des familles', sens: 'produit' },
    { id: 'subventions', nom: 'Subventions CAF et autres', sens: 'produit' },
    { id: 'apprentissage', nom: "Aide à l'apprentissage", sens: 'produit' },
    { id: 'autres', nom: 'Autres produits', sens: 'produit' },
    { id: 'acel', nom: "Participation de l'ACEL", sens: 'produit' },
    { id: 'dons', nom: 'Dons', sens: 'produit' },
    { id: 'provisions', nom: 'Provisions', sens: 'produit', manuel: true },
    { id: 'salaires', nom: 'Salaires et charges', sens: 'charge' },
    { id: 'fonctionnement', nom: 'Charges de fonctionnement', sens: 'charge' },
    { id: 'formation', nom: 'Formation professionnelle', sens: 'charge' },
    { id: 'dotation', nom: "Dotation aux provisions d'exploitation", sens: 'charge', manuel: true },
    { id: 'diverses', nom: 'Charges diverses', sens: 'charge' },
    { id: 'redevance', nom: 'Redevance ACEL', sens: 'charge' },
  ];
  const PROPOSITION_JSM = {
    jsm: {
      'Participations des familles': 'familles', 'Adhésions': 'familles', 'Remboursements aux familles': 'familles',
      'CAF (prestations, subventions)': 'subventions', 'Subventions (Ville, État…)': 'subventions',
      "Aide à l'apprentissage": 'apprentissage',
      'Autres recettes': 'autres', 'Produits financiers': 'autres',
      "Participation de l'ACEL": 'acel',
      'Dons': 'dons',
      'Salaires': 'salaires', 'Charges sociales': 'salaires', 'Impôts et taxes': 'salaires',
      'Alimentation et goûters': 'fonctionnement', "Matériel d'activités": 'fonctionnement', 'Bureautique et fournitures': 'fonctionnement',
      'Logiciels et abonnements': 'fonctionnement', 'Eau, énergie': 'fonctionnement', 'Entretien et réparations': 'fonctionnement',
      'Assurances': 'fonctionnement', 'Sorties et intervenants': 'fonctionnement', 'Transports et déplacements': 'fonctionnement',
      'Honoraires (comptable…)': 'fonctionnement', 'Impressions et communication': 'fonctionnement', 'Téléphone, internet, poste': 'fonctionnement',
      'Frais bancaires': 'fonctionnement', 'Cotisations versées': 'fonctionnement',
      'Formations (BAFA, BAFD…)': 'formation',
      'Loyer et charges locatives': 'redevance',
      'Virement entre comptes': EXCLU,
    },
  };

  /**
   * Rattachement d'une catégorie qui mélange dépenses et recettes : « charge|produit »
   * (ex. JSM/ACEL : ménage versé aux Jeunes au débit, participation des Jeunes au crédit).
   */
  const SEPARE_JSM = 'menage|frais-gestion';
  function posteDeFn(valeur, part) {
    if (!valeur || valeur.indexOf('|') < 0) return valeur;
    const [aDebit, aCredit] = valeur.split('|');
    return part.debit ? aDebit : aCredit;
  }
  const posteDe = posteDeFn;

  /** Premier rattachement proposé (catégorie → poste), à corriger dans l'écran si besoin. */
  const PROPOSITION = {
    'acel-01': {
      Afocal: 'recettes', Association: 'recettes', Copro: 'recettes', Famille: 'recettes', UFCV: 'recettes', Global: 'recettes', Autres: 'recettes',
      Scout: 'sgdf', Scouts: 'sgdf', SGDF: 'sgdf', 'Aumônerie': 'aumonerie', Aumonerie: 'aumonerie',
      Subvention: 'subventions', 'Service Civique': 'subventions',
      'JSM/ACEL': SEPARE_JSM,
      Salaire: 'salaires', Charge: 'salaires', 'Charge sociale': 'salaires',
      Fonctionnement: 'fonctionnement', BANQUE: 'fonctionnement',
      Loyer: 'loyer', SCI: 'loyer',
    },
    'acel-02': {
      Camp: 'camps-c|camps-p', Camps: 'camps-c|camps-p', Ateliers: 'camps-c|camps-p', Atelier: 'camps-c|camps-p',
      Banque: 'fonctionnement', BANQUE: 'fonctionnement', Frais: 'fonctionnement', Salaire: 'salaires', Autres: 'recettes',
    },
  };

  /** Un budget par association : ACEL (comptes 01 + 02 réunis) et Jeunes de Saint-Médard. */
  const GROUPES = {
    acel: { id: 'acel-budget', nom: 'ACEL – Prévisionnel (comptes 01 + 02)', titre: 'Prévisionnel ACEL', sousTitre: 'Comptes 01 + 02 réunis', espaces: ESPACES_ACEL, postes: () => POSTES_ACEL, proposition: () => PROPOSITION },
    jsm: { id: 'jsm-budget', nom: 'Les Jeunes de Saint-Médard – Budget et résultat', titre: 'Budget et résultat', sousTitre: 'Les Jeunes de Saint-Médard', espaces: ['jsm'], postes: () => POSTES_JSM, proposition: () => PROPOSITION_JSM },
  };
  const groupeDe = espaceId => String(espaceId).startsWith('acel-') ? 'acel' : 'jsm';

  function nouveauBudget(groupe) {
    const g = GROUPES[groupe || 'acel'];
    return {
      schema: 1, id: g.id, groupe: groupe || 'acel', espaces: g.espaces.slice(), nom: g.nom,
      postes: g.postes().map(p => Object.assign({}, p)),
      rattachements: JSON.parse(JSON.stringify(g.proposition())), versionPostes: 2,
      budgets: {},         // budget voté : { "2025": { posteId: montant } }
      budgetsRevises: {},  // budget réactualisé : { "2025": { posteId: montant, _date: "2025-09-30" } }
      arretes: {},         // comptes arrêtés (chiffres du comptable) : { "2024": { posteId: montant } }
      historique: [],
    };
  }

  /**
   * Budget enregistré avant l'ajout des postes ménage / aumônerie / SGDF : ajoute les postes manquants
   * à leur place et propose les rattachements (sans toucher à un choix fait à la main).
   */
  function migrerBudget(budget) {
    const g = GROUPES[budget.groupe || 'acel'];
    if (!g || g.id !== 'acel-budget') return false;
    let change = false;
    const modele = g.postes();
    for (let i = 0; i < modele.length; i++) {
      const p = modele[i];
      if (budget.postes.some(x => x.id === p.id)) continue;
      // inséré juste avant le poste qui le suit dans le modèle
      const suivant = modele.slice(i + 1).find(x => budget.postes.some(y => y.id === x.id));
      const pos = suivant ? budget.postes.findIndex(y => y.id === suivant.id) : budget.postes.length;
      budget.postes.splice(pos, 0, Object.assign({}, p));
      change = true;
    }
    // catégories connues pas encore rattachées : rattachement proposé (une seule fois, pour respecter « aucun poste » choisi ensuite)
    const prop = g.proposition();
    budget.rattachements = budget.rattachements || {};
    if ((budget.versionPostes || 0) < 2) for (const id of Object.keys(prop)) {
      const r = budget.rattachements[id] = budget.rattachements[id] || {};
      for (const [cat, poste] of Object.entries(prop[id])) if (r[cat] == null) { r[cat] = poste; change = true; }
    }
    const r01 = (budget.rattachements || {})['acel-01'];
    if (r01 && (budget.versionPostes || 0) < 2) {
      if (r01['JSM/ACEL'] === 'frais-gestion' || r01['JSM/ACEL'] === 'menage') { r01['JSM/ACEL'] = SEPARE_JSM; change = true; }   // ancien choix par défaut
      for (const c of ['Scout', 'Scouts']) if (r01[c] === 'recettes') { r01[c] = 'sgdf'; change = true; }
    }
    if ((budget.versionPostes || 0) < 2) { budget.versionPostes = 2; change = true; }
    return change;
  }

  /**
   * Subvention de la SCI (Avenir Censier) nécessaire pour finir l'année à l'équilibre, pour une colonne du tableau
   * (k = 'reference' budget, 'realisePrec' année précédente, 'estime' fin d'année) :
   * besoin = charges − produits hors subvention = subvention comptée − résultat.
   */
  function besoinSubvention(calc, k) {
    if (!calc || calc.charges[k] == null || calc.produits[k] == null) return null;
    const ligne = id => { const l = calc.lignes.find(x => x.poste.id === id); return l && l[k] != null ? l[k] : 0; };
    const subv = ligne('subventions');
    const produitsHors = deCts(cts(calc.produits[k]) - cts(subv));
    return {
      charges: calc.charges[k], produitsHors, subvention: subv,
      besoin: deCts(cts(calc.charges[k]) - cts(produitsHors)),
      detail: { loyer: ligne('loyer'), menage: ligne('menage'), salaires: ligne('salaires'), aumonerie: ligne('aumonerie'), sgdf: ligne('sgdf') },
    };
  }

  const cts = Logic.cts, deCts = Logic.deCts;
  const fin = y => `${y}-12-31`, debut = y => `${y}-01-01`;

  /**
   * Réalisé d'une année (civile) jusqu'à une date : par poste, en centimes, au sens du poste
   * (charges = débits − crédits, produits = crédits − débits). Les parts N-1 comptent dans l'année
   * qu'elles concernent (payées l'année suivante → ligne à part « N-1 »).
   */
  function realise(budget, espaces, annee, jusquAu) {
    const parPoste = {}, nonRattache = new Map();
    let n1Charges = 0, n1Produits = 0, nbOps = 0, engagements = 0;
    const mois = new Set();
    const du = debut(annee), au = jusquAu && jusquAu < fin(annee) ? jusquAu : fin(annee);
    const postes = new Map(budget.postes.map(p => [p.id, p]));
    for (const id of (budget.espaces || ESPACES_ACEL)) {
      const e = espaces[id];
      if (!e) continue;
      const R = Logic.prepareRegles(e.regles);
      const ratt = (budget.rattachements || {})[id] || {};
      for (const o of e.operations) {
        if (o.date < du || o.date > au) continue;
        nbOps++; mois.add(o.date.slice(5, 7));
        for (const p of Logic.partsDe(o, R)) {
          if (Logic.estN1(p.categorie, e.categories)) continue; // compte dans l'année précédente
          if (ratt[p.categorie] === EXCLU) continue;
          const poste = postes.get(posteDe(ratt[p.categorie], p));
          if (poste && !poste.manuel) {
            parPoste[poste.id] = (parPoste[poste.id] || 0) + (poste.sens === 'charge' ? cts(p.debit) - cts(p.credit) : cts(p.credit) - cts(p.debit));
          } else {
            const k = id + '|' + p.categorie;
            const x = nonRattache.get(k) || { espace: id, categorie: p.categorie, debit: 0, credit: 0 };
            x.debit += cts(p.debit); x.credit += cts(p.credit);
            nonRattache.set(k, x);
          }
        }
      }
      // Factures de l'année encore dues au 31/12 (à recevoir / à payer) : elles appartiennent à cette année
      if (!jusquAu || jusquAu >= fin(annee)) {
        const parId = new Map(e.operations.map(o => [o.id, o]));
        for (const f of e.factures || []) {
          if (!f.date || f.date < du || f.date > fin(annee)) continue;
          // réglée l'année suivante : le paiement est classé N-1 et déjà rattaché à cette année → seul le reste encore dû compte
          const paye = (f.reglements || []).reduce((t, r) => parId.get(r.op) ? t + cts(r.montant) : t, 0);
          const du31 = cts(f.montant) - paye;
          if (du31 <= 0) continue;
          const recette = (f.sens || 'recette') === 'recette';
          const part = { debit: recette ? 0 : du31 / 100, credit: recette ? du31 / 100 : 0 };
          const poste = postes.get(posteDe(ratt[f.categorie], part));
          if (poste && !poste.manuel) parPoste[poste.id] = (parPoste[poste.id] || 0) + (poste.sens === 'charge' ? (recette ? -du31 : du31) : (recette ? du31 : -du31));
          else { const k = id + '|' + (f.categorie || Logic.A_CLASSER); const x = nonRattache.get(k) || { espace: id, categorie: f.categorie || Logic.A_CLASSER, debit: 0, credit: 0 }; if (recette) x.credit += du31; else x.debit += du31; nonRattache.set(k, x); }
          engagements += recette ? du31 : -du31;
        }
      }
      // N-1 payés l'année suivante : appartiennent à cette année
      for (const { op, part } of Logic.n1RattachesA(e.operations, R, e.categories, du, fin(annee))) {
        if (jusquAu && jusquAu < fin(annee)) continue; // en cours d'année : pas encore connus
        n1Charges += cts(part.debit) - 0; n1Produits += cts(part.credit);
      }
    }
    return { parPoste, nonRattache: [...nonRattache.values()], n1Charges, n1Produits, nbOps, nbMois: mois.size, engagements };
  }

  function derniereDate(espaces, annee, liste) {
    let d = '';
    for (const id of (liste || ESPACES_ACEL)) for (const o of (espaces[id] ? espaces[id].operations : [])) if (o.date.startsWith(String(annee)) && o.date > d) d = o.date;
    return d;
  }

  /**
   * Tableau complet pour une année : budget voté et réactualisé, réalisé (comptes arrêtés s'ils sont saisis,
   * sinon banque à date), estimé de fin d'année, réalisé de l'année précédente.
   * Estimé : réalisé à date + ce qui a été fait l'an dernier sur le reste de l'année (rythme de l'année
   * précédente : mois chargés, loyers trimestriels…). Si l'année précédente n'est pas assez connue en
   * banque (moins de 10 mois importés) : réalisé à date + reste de l'année selon le budget.
   */
  function calculer(budget, espaces, annee, aujourdhui) {
    const y = +annee, prec = y - 1;
    const auj = aujourdhui || new Date().toISOString().slice(0, 10);
    const dRef = derniereDate(espaces, y, budget.espaces);
    const R = realise(budget, espaces, y);
    const Rprec = realise(budget, espaces, prec);
    const precConnue = Rprec.nbMois >= 10;
    const RprecADate = dRef ? realise(budget, espaces, prec, Logic.decalerAn(dRef, -1)) : null;
    const anneeFinie = auj > fin(y) && dRef >= `${y}-12-01`;
    const jours = dRef ? (Date.parse(dRef) - Date.parse(debut(y))) / 86400000 + 1 : 0;
    const joursAn = (Date.parse(fin(y)) - Date.parse(debut(y))) / 86400000 + 1;
    const get = (obj, an) => ((budget[obj] || {})[an]) || {};
    const bY = get('budgets', y), rY = get('budgetsRevises', y), aY = get('arretes', y), aP = get('arretes', prec);
    const arreteY = Object.keys(aY).some(k => !k.startsWith('_')), arreteP = Object.keys(aP).some(k => !k.startsWith('_'));
    const revise = Object.keys(rY).some(k => !k.startsWith('_'));
    const source = arreteY ? 'arretes' : R.nbOps ? 'banque' : 'aucune';
    const methode = source === 'arretes' ? 'arretes' : !dRef ? 'aucune' : anneeFinie ? 'finie' : precConnue ? 'rythme' : 'budget';
    const v = x => x == null ? null : deCts(x);

    const lignes = budget.postes.map(p => {
      const budgetC = bY[p.id] != null ? cts(bY[p.id]) : null;
      const reviseC = rY[p.id] != null ? cts(rY[p.id]) : null;
      const reference = reviseC != null ? reviseC : budgetC;
      let realC = null, estC = null;
      if (arreteY) { realC = aY[p.id] != null ? cts(aY[p.id]) : 0; estC = realC; }
      else if (p.manuel) { realC = null; estC = reference; }
      else if (R.nbOps) {
        realC = R.parPoste[p.id] || 0;
        if (methode === 'finie') estC = realC;
        else if (methode === 'rythme') estC = realC + ((Rprec.parPoste[p.id] || 0) - (RprecADate.parPoste[p.id] || 0));
        else if (reference != null) estC = realC + Math.round(reference * Math.max(0, 1 - jours / joursAn)); // reste de l'année selon le budget
        else estC = Math.round(realC * joursAn / jours);
      }
      const precC = arreteP ? (aP[p.id] != null ? cts(aP[p.id]) : 0) : (!p.manuel && precConnue ? (Rprec.parPoste[p.id] || 0) : null); // banque : seulement si l'année précédente est assez complète
      return {
        poste: p, budget: v(budgetC), revise: v(reviseC), reference: v(reference), realise: v(realC), estime: v(estC), realisePrec: v(precC),
        ecart: estC != null && reference != null ? v(estC - reference) : null,
        evol: reference != null && precC ? (reference - precC) / Math.abs(precC) : null,
        taux: realC != null && reference ? realC / reference : null,
      };
    });

    // Lignes techniques en banque : N-1 payés l'année suivante, catégories sans poste
    const nonR = { charge: 0, produit: 0 };
    if (source === 'banque') for (const x of R.nonRattache) { nonR.charge += x.debit; nonR.produit += x.credit; }
    const tot = sens => {
      const L = lignes.filter(l => l.poste.sens === sens);
      const s = k => L.some(l => l[k] != null) ? L.reduce((t, l) => t + cts(l[k] || 0), 0) : null;
      const extra = source === 'banque' ? (sens === 'charge' ? R.n1Charges : R.n1Produits) + nonR[sens] : 0;
      const r = { budget: s('budget'), revise: s('revise'), reference: s('reference'), realisePrec: s('realisePrec') };
      r.realise = s('realise') == null ? null : s('realise') + extra;
      r.estime = s('estime') == null ? null : s('estime') + extra;
      for (const k in r) r[k] = v(r[k]);
      return r;
    };
    const produits = tot('produit'), charges = tot('charge');
    const diff = (a, b) => a == null || b == null ? null : deCts(cts(a) - cts(b));
    const resultat = {};
    for (const k of ['budget', 'revise', 'reference', 'realise', 'estime', 'realisePrec']) resultat[k] = diff(produits[k], charges[k]);
    return {
      annee: y, dateRef: dRef, source, methode, precConnue, revise, dateRevise: rY._date || null, arretePrec: arreteP,
      aBudget: Object.keys(bY).some(k => !k.startsWith('_')) || revise,
      lignes, produits, charges, resultat,
      n1: source === 'banque' ? { charges: deCts(R.n1Charges), produits: deCts(R.n1Produits) } : { charges: 0, produits: 0 },
      nonRattache: source === 'banque' ? R.nonRattache.map(x => ({ espace: x.espace, categorie: x.categorie, debit: deCts(x.debit), credit: deCts(x.credit) }))
        .sort((a, b) => (b.debit + b.credit) - (a.debit + a.credit)) : [],
    };
  }

  /**
   * « Panier de la ménagère » : prévisionnel de trésorerie mois par mois, au fil des encaissements et décaissements.
   * Mois passés = banque ; mois à venir = prévision (même mois de l'an dernier si l'année précédente est connue,
   * sinon budget / 12, sinon moyenne des mois passés ; dépenses trimestrielles comme le loyer répétées tous les 3 mois),
   * corrigeable case par case. Les sommes N-1 payées dans l'année ont leur ligne (« facturés au 31/12 »).
   * opts : { espaces: [ids], aujourdhui, soldeDebut (si connu), versements: [{ mois: 1..12, montant }] pour la subvention,
   *          corrections: { ligne: { '01': montant } } }
   */
  function panier(budget, espaces, annee, opts = {}) {
    const y = +annee, ids = opts.espaces || budget.espaces || ESPACES_ACEL;
    const postes = budget.postes;
    const lignesDef = [
      ...postes.filter(p => p.sens === 'charge').map(p => ({ cle: p.id, nom: p.nom, sens: 'charge', manuel: !!p.manuel })),
      { cle: 'n1-charge', nom: `Facturés au 31/12/${y - 1} (payés en ${y})`, sens: 'charge', n1: true },
      { cle: 'autre-charge', nom: 'Autres dépenses (catégories sans poste)', sens: 'charge' },
      ...postes.filter(p => p.sens === 'produit').map(p => ({ cle: p.id, nom: p.nom, sens: 'produit', manuel: !!p.manuel })),
      { cle: 'n1-produit', nom: `Reliquat ${y - 1} (encaissé en ${y})`, sens: 'produit', n1: true },
      { cle: 'autre-produit', nom: 'Autres recettes (catégories sans poste)', sens: 'produit' },
    ];
    const zero = () => new Array(12).fill(0);
    const parMois = an => {
      const v = {}; for (const l of lignesDef) v[l.cle] = zero();
      let der = '';
      const posteDe = new Map(postes.map(p => [p.id, p]));
      const posteDeRatt = posteDeFn;
      for (const id of ids) {
        const e = espaces[id]; if (!e) continue;
        const R = Logic.prepareRegles(e.regles);
        const ratt = (budget.rattachements || {})[id] || {};
        for (const o of e.operations) {
          if (!o.date.startsWith(String(an))) continue;
          if (o.date > der) der = o.date;
          const m = +o.date.slice(5, 7) - 1;
          for (const p of Logic.partsDe(o, R)) {
            if (ratt[p.categorie] === EXCLU) continue;
            if (Logic.estN1(p.categorie, e.categories)) { v['n1-charge'][m] += cts(p.debit); v['n1-produit'][m] += cts(p.credit); continue; }
            const poste = posteDe.get(posteDeRatt(ratt[p.categorie], p));
            if (poste && !poste.manuel) v[poste.id][m] += poste.sens === 'charge' ? cts(p.debit) - cts(p.credit) : cts(p.credit) - cts(p.debit);
            else { v['autre-charge'][m] += cts(p.debit); v['autre-produit'][m] += cts(p.credit); }
          }
        }
      }
      return { v, der };
    };
    const cur = parMois(y), prec = parMois(y - 1);
    const moisPrec = new Set();
    for (const id of ids) for (const o of (espaces[id] ? espaces[id].operations : [])) if (o.date.startsWith(String(y - 1))) moisPrec.add(o.date.slice(5, 7));
    const precConnue = moisPrec.size >= 10;
    const dRef = cur.der;
    const mRef = dRef ? +dRef.slice(5, 7) : 0;                       // mois de la dernière opération
    const finDuMois = dRef && +dRef.slice(8, 10) >= new Date(Date.UTC(y, mRef, 0)).getUTCDate() - 3;
    const etat = m => (m + 1 < mRef || (m + 1 === mRef && finDuMois)) ? 'reel' : (m + 1 === mRef ? 'encours' : 'prev');
    const bY = (budget.budgets || {})[y] || {}, rY = (budget.budgetsRevises || {})[y] || {};
    const ref = id => rY[id] != null ? cts(rY[id]) : bY[id] != null ? cts(bY[id]) : null;
    const corr = opts.corrections || {};
    const lignes = lignesDef.map(l => {
      const reel = cur.v[l.cle];
      const passes = reel.slice(0, Math.max(0, finDuMois ? mRef : mRef - 1));
      // dépense ou recette trimestrielle (loyer…) : peu de mois non nuls, montants proches
      const nonNuls = passes.map((x, m) => ({ x, m })).filter(z => z.x);
      const trimestriel = nonNuls.length >= 1 && nonNuls.length <= Math.ceil(passes.length / 3) && passes.length >= 3
        && nonNuls.every(z => Math.abs(z.x - nonNuls[nonNuls.length - 1].x) <= Math.abs(nonNuls[nonNuls.length - 1].x) * 0.1);
      const dernierTri = trimestriel ? nonNuls[nonNuls.length - 1] : null;
      const moyenne = passes.length ? Math.round(passes.reduce((t, x) => t + x, 0) / passes.length) : 0;
      const defaut = m => {
        if (l.n1) return 0;                                          // les N-1 se paient en début d'année
        if (l.cle === 'subventions' && opts.versements) return Math.round((opts.versements.filter(v => v.mois === m + 1).reduce((t, v) => t + cts(v.montant), 0)));
        if (precConnue) return prec.v[l.cle][m];
        if (trimestriel) return (m - dernierTri.m) % 3 === 0 && m > dernierTri.m ? dernierTri.x : 0;
        const r = ref(l.cle);
        if (r != null) return Math.round(r / 12);
        return moyenne;
      };
      const valeurs = [], sources = [];
      for (let m = 0; m < 12; m++) {
        const k = String(m + 1).padStart(2, '0');
        const e = etat(m);
        const c = corr[l.cle] && corr[l.cle][k] != null ? cts(corr[l.cle][k]) : null;
        let val, src;
        if (e === 'reel') { val = reel[m]; src = 'reel'; }
        else if (c != null) { val = c; src = 'corrige'; }
        else if (e === 'encours') { val = Math.max(reel[m], Math.round(defaut(m) / 100) * 100); src = 'encours'; }
        else { val = Math.round(defaut(m) / 100) * 100; src = 'prev'; }   // prévision à l'euro près
        valeurs.push(val); sources.push(src);
      }
      const total = valeurs.reduce((t, x) => t + x, 0);
      return { cle: l.cle, nom: l.nom, sens: l.sens, n1: !!l.n1, valeurs: valeurs.map(deCts), sources, reelEnCours: deCts(reel[mRef - 1] || 0),
        total: deCts(total), budget: ref(l.cle) == null ? null : deCts(ref(l.cle)),
        precedent: moisPrec.size ? deCts(prec.v[l.cle].reduce((t, x) => t + x, 0)) : null };
    });
    const somme = sens => { const t = zero(); for (const l of lignes) if (l.sens === sens) l.valeurs.forEach((x, m) => { t[m] += cts(x); }); return t; };
    const dep = somme('charge'), rec = somme('produit');
    const debut = [], finS = [];
    let solde = opts.soldeDebut == null ? null : cts(opts.soldeDebut);
    for (let m = 0; m < 12; m++) {
      debut.push(solde == null ? null : deCts(solde));
      if (solde != null) solde += rec[m] - dep[m];
      finS.push(solde == null ? null : deCts(solde));
    }
    const garder = l => opts.toutes || l.valeurs.some(x => x) || l.budget || l.precedent;
    return {
      annee: y, espaces: ids, dRef, precConnue, mois: Array.from({ length: 12 }, (_, m) => ({ m: m + 1, etat: etat(m) })),
      charges: lignes.filter(l => l.sens === 'charge' && garder(l)), produits: lignes.filter(l => l.sens === 'produit' && garder(l)),
      depenses: dep.map(deCts), recettes: rec.map(deCts), soldeDebut: debut, soldeFin: finS,
      totalDepenses: deCts(dep.reduce((a, b) => a + b, 0)), totalRecettes: deCts(rec.reduce((a, b) => a + b, 0)),
    };
  }

  /** Catégories des deux comptes sans poste (pour l'écran des rattachements). */
  function categoriesSansPoste(budget, espaces) {
    const res = [];
    for (const id of (budget.espaces || ESPACES_ACEL)) {
      const e = espaces[id];
      if (!e) continue;
      const ratt = (budget.rattachements || {})[id] || {};
      for (const c of e.categories) if (c.type !== 'n-1' && !ratt[c.nom]) res.push({ espace: id, categorie: c.nom });
    }
    return res;
  }

  return { ESPACES_ACEL, EXCLU, SEPARE_JSM, posteDe: posteDeFn, GROUPES, groupeDe, POSTES: POSTES_ACEL, POSTES_JSM, nouveauBudget, migrerBudget, besoinSubvention, panier, calculer, realise, categoriesSansPoste };
});
