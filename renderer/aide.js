/* Bulles d'aide : en laissant la souris un instant sur un onglet, un titre de colonne, un chiffre ou une ligne,
   une bulle explique la notion (budget, réalisé, N-1, trésorerie…). Désactivables dans Paramètres. */
(function () {
  'use strict';

  /** Explication de chaque onglet du menu. */
  const PAGES = {
    operations: "Toutes les lignes de la banque. Donnez une catégorie à chaque opération : les règles le font toutes seules quand elles reconnaissent le libellé. Notez le n° de facture. En orange : ce qui reste à classer.",
    synthese: "Dépenses et recettes par catégorie et par mois. « Comparer deux années » met deux périodes côte à côte. Cliquez sur un montant pour voir les opérations qui le composent.",
    import: "Ajoutez le relevé PDF de la banque (ou un copier-coller depuis Excel). Le logiciel vérifie que les opérations retombent exactement sur le solde du relevé : rien n'est oublié, rien n'est en double.",
    categories: "Les catégories, avec leur n° du plan comptable (pour le comptable), et les règles : un mot du libellé bancaire → une catégorie, appliquée automatiquement à chaque import.",
    export: "Le fichier Excel pour le comptable : opérations, journal de banque, totaux par compte comptable et par mois, et la liste de ce qui reste à vérifier.",
    previsionnel: "Le budget de l'année par grands postes, comparé à ce qui est réellement passé en banque, avec une estimation de la fin d'année. Pour l'ACEL, c'est le seul écran (avec le panier) qui additionne les comptes 01 et 02.",
    panier: "Le « panier de la ménagère » : la trésorerie mois par mois. Ce qui est déjà passé en banque, puis ce qui devrait encore entrer et sortir. Il sert à voir si l'argent suffira chaque mois et combien il restera au 31 décembre.",
    tresorerie: "Ce qu'il reste à dépenser librement (matériel, achats…) une fois mises de côté les dépenses habituelles des mois à venir (salaires, charges, loyer).",
    subvention: "Combien demander à la SCI pour finir l'année à l'équilibre, puis les deux lettres de demande avec le plan de trésorerie à joindre.",
    factures: "Les factures émises (locations de salles…) et reçues. Le logiciel retrouve leurs paiements en banque, liste les impayés à relancer, et ce qui reste dû au 31 décembre compte dans le résultat de l'année.",
    cloture: "La liste des étapes à finir avant d'envoyer l'année au comptable : relevés complets, tout classé, N-1 confirmés, factures dues, export, clôture. Elle se met à jour toute seule.",
    parametres: "Dossier des données, utilisateur, clôture des années, ajout d'un historique (fichier de reprise) et remise à zéro.",
  };

  /**
   * Notions : le texte d'un élément (titre de colonne, carte, ligne…) qui commence par ce motif reçoit la bulle.
   * p : pages où la règle s'applique (toutes si absent).
   */
  const NOTIONS = [
    // budget et prévisionnel
    { re: /^Réalisé \d{4}/, t: "Ce qui s'est réellement passé : opérations en banque, ou chiffres définitifs du comptable (« comptes arrêtés ») quand ils sont saisis." },
    { re: /^Réalisé$/, t: "Ce qui s'est réellement passé en banque sur la période." },
    { re: /^Estimé/, t: "Projection de fin d'année : le réalisé à ce jour + ce qui s'était passé l'an dernier sur les mois restants (mêmes saisons, mêmes loyers trimestriels). Si l'an dernier n'est pas assez connu : le reste du budget." },
    { re: /^Évol/, t: "Variation en % par rapport à l'année précédente." },
    { re: /^Écart/, t: "Différence entre l'estimé (ou le réalisé) et le budget : positif sur une charge = dépassement." },
    { re: /^Budget \d{4}/, t: "Montant prévu pour l'année, voté en Assemblée générale. Le budget « réactualisé » est celui revu en cours d'année." },
    { re: /^Résultat/, t: "Recettes − dépenses. Positif : excédent (l'association gagne de l'argent sur l'année). Négatif : déficit. À ne pas confondre avec la trésorerie (l'argent sur le compte)." },
    { re: /comptes arrêtés/i, t: "Les chiffres définitifs du comptable (compte de résultat). Ils comptent chaque facture dans son année, même payée après le 31/12 : ils diffèrent donc un peu de la banque." },
    { re: /^Comptes \d{4}/, t: "Année terminée : chiffres du comptable s'ils sont saisis, sinon la banque sur l'année complète." },
    { re: /^Poste$/, t: "Les grandes lignes du budget (salaires, loyer, recettes…). Chaque catégorie de la banque est rangée dans un poste (onglet « Postes et rattachements »)." },
    { re: /^Postes et rattachements/, t: "Ici, on dit dans quel poste du budget va chaque catégorie de la banque. Une catégorie sans poste est signalée en rouge." },
    { re: /^Saisir les budgets/, t: "Saisie du budget voté, du budget réactualisé et des comptes arrêtés du comptable, poste par poste." },
    { re: /^Provisions/, t: "Argent mis de côté pour une dépense future connue (par exemple un départ en retraite). Pas de mouvement en banque : montant saisi à la main." },
    { re: /^Départ en retraite/, t: "Indemnité à prévoir lors d'un départ en retraite : saisie à la main, financée par une provision." },
    { re: /À classer ou sans poste/, t: "Opérations sans catégorie, ou dont la catégorie n'est rangée dans aucun poste du budget : cliquez sur « rattacher » pour les ranger." },
    { re: /^Total produits/, t: "Toutes les recettes de l'année." },
    { re: /^Total charges/, t: "Toutes les dépenses de l'année." },
    { re: /^Ménage versé aux Jeunes/, t: "Somme versée par l'ACEL aux Jeunes de Saint-Médard pour le ménage des locaux (catégorie « JSM/ACEL », au débit)." },
    { re: /^Remboursement frais de gestion/, t: "Ce que les Jeunes de Saint-Médard (et la SCI) versent à l'ACEL en participation aux frais (catégorie « JSM/ACEL », au crédit)." },
    { re: /^Participation aumônerie/, t: "Participation de l'aumônerie à l'ACEL pour l'usage des locaux. Créez une catégorie « Aumônerie » sur le compte 01 et classez-y ses chèques." },
    { re: /^Participation SGDF/, t: "Participation des Scouts et Guides de France à l'ACEL (catégorie « Scouts »)." },
    { re: /^Subvention Avenir Censier/, t: "La subvention de la SCI / Avenir Censier, demandée en deux fois chaque année pour équilibrer les comptes." },
    { re: /^Recettes ACEL/, t: "Les locations de salles aux associations (Afocal, UFCV, chorales…), à la copropriété et les participations des familles." },
    { re: /^Loyer/, t: "Le loyer payé chaque trimestre." },
    // subvention SCI
    { re: /^Subvention nécessaire/, t: "Ce qu'il faudrait demander à la SCI pour que les recettes égalent les dépenses (résultat à zéro) : charges − recettes hors subvention." },
    { re: /^Recettes hors subvention/, t: "Toutes les recettes sauf la subvention de la SCI : locations de salles, camps, participations des Jeunes, de l'aumônerie, des SGDF…" },
    { re: /^Charges$/, t: "Toutes les dépenses de l'année (comptes 01 et 02 réunis)." },
    { re: /^dont ménage/, t: "Somme versée par l'ACEL aux Jeunes de Saint-Médard pour le ménage." },
    { re: /^dont aumônerie/, t: "Participation de l'aumônerie : elle réduit d'autant la somme à demander à la SCI." },
    { re: /^dont SGDF/, t: "Participation des Scouts et Guides de France : elle réduit d'autant la somme à demander à la SCI." },
    { re: /^Subvention comptée/, t: "Subvention de la SCI déjà comptée dans cette colonne (reçue ou prévue)." },
    { re: /^À voter en AG/, t: "Montant proposé (arrondi au millier supérieur) à faire voter en Assemblée générale avant la 1re demande, en fin d'année." },
    { re: /^Réévaluation/, t: "En cours d'année, le besoin est recalculé avec les vraies recettes encaissées ; la 2e demande = besoin estimé − ce qui a déjà été reçu." },
    { re: /^Montant voté en AG/, t: "Le montant total de subvention voté en Assemblée générale pour l'année, réparti entre les deux demandes." },
    { re: /^Versements reçus/, t: "Les virements de la SCI / Avenir Censier retrouvés en banque grâce au mot-clé." },
    { re: /^Plan de trésorerie/, t: "Le justificatif joint à la demande : argent sur le compte au 31/12, puis entrées et sorties par trimestre jusqu'à la date de la lettre, puis prévisions jusqu'à la fin de l'année." },
    { re: /^Lignes à part/, t: "Ces catégories ont chacune leur propre ligne dans le plan (par exemple chaque loyer trimestriel, chaque versement de subvention)." },
    // trésorerie, panier
    { re: /^Trésorerie/, t: "L'argent disponible sur le compte à une date. Différent du résultat : une facture de décembre payée en janvier pèse sur le résultat de l'année mais sur la trésorerie de l'année suivante." },
    { re: /^Facturés au 31\/12/, t: "Dépenses de l'an dernier payées cette année (factures arrivées tard). Elles sortent du compte cette année, mais comptent dans le résultat de l'an dernier (catégorie N-1)." },
    { re: /^Reliquat/, t: "Recettes de l'an dernier encaissées cette année : elles entrent sur le compte cette année, mais comptent dans le résultat de l'an dernier (catégorie N-1)." },
    { re: /^Autres (dépenses|recettes) \(catégories sans poste\)/, t: "Opérations dont la catégorie n'est rangée dans aucun poste : rangez-la dans Prévisionnel › Postes et rattachements." },
    { re: /^Solde en début de mois/, t: "Argent sur le compte au premier jour du mois (fin du mois précédent)." },
    { re: /^Solde en fin de mois/, t: "Argent prévu sur le compte à la fin du mois = début + recettes − dépenses. S'il devient négatif, il faudra avancer une demande de subvention ou décaler une dépense." },
    { re: /^Solde bancaire réel/, t: "Le solde réellement lu en banque, pour contrôler le calcul. Un écart signale une opération manquante ou mal importée." },
    { re: /^(janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)\.?\s*(réalisé|en cours|prévu)/, t: "« réalisé » : chiffres de la banque. « en cours » : le mois commence, la prévision s'ajoute au réel. « prévu » : prévision, chaque case se corrige à la main (en orange ; ↺ revient au calcul automatique)." },
    { re: /^Total \d{4}/, t: "Total de l'année : réalisé + prévu." },
    { re: /^Reste disponible/, t: "Solde du compte − réserve : l'argent qu'on peut utiliser pour du matériel ou d'autres achats sans gêner les salaires, les charges et le loyer des mois à venir." },
    { re: /^Réserve/, t: "Somme mise de côté : un ou plusieurs mois de dépenses habituelles (moyenne des 6 derniers mois, pour lisser le loyer trimestriel), plus une marge de sécurité." },
    { re: /^Dépenses habituelles/, t: "Les dépenses qui reviennent chaque mois ou chaque trimestre : salaires, charges sociales, loyer, assurances… Cochez-les en bas de la page « Reste disponible »." },
    { re: /^Autres dépenses$/, t: "Les dépenses ponctuelles (achats, sorties…), hors dépenses habituelles." },
    { re: /^Solde (début|fin)$/, t: "Argent sur le compte au début / à la fin du mois, d'après la banque." },
    { re: /^Solde au /, t: "Argent sur le compte à cette date, d'après le dernier relevé importé." },
    // factures, fin d'année
    { re: /^Reste à (encaisser|payer)/, t: "Ce qui n'est pas encore passé en banque sur ces factures." },
    { re: /^(Encaissé|Payé)$/, t: "La part des factures déjà retrouvée en banque (pointée)." },
    { re: /^Impayés/, t: "Factures émises dont le paiement n'est pas encore arrivé en banque. Au-delà de 30 jours, il est temps de relancer." },
    { re: /^Plus ancienne/, t: "Nombre de jours depuis la facture impayée la plus ancienne de ce tiers." },
    { re: /^Rapprochement$/, t: "Pourquoi le logiciel associe ce paiement à cette facture : même montant et nom du tiers dans le libellé bancaire, ou total de plusieurs factures du même tiers. « À vérifier » : seul le montant correspond." },
    { re: /paiement\(s\) trouvé\(s\) en banque/, t: "Paiements de la banque qui correspondent à des factures encore dues : vérifiez, puis « Pointer » marque la facture réglée." },
    { re: /^Factures non réglées au 31\/12/, t: "Ce qui reste dû au 31 décembre : à encaisser (produits à recevoir) et à payer (charges à payer). Le comptable les ajoute à la banque pour arrêter les comptes ; le logiciel les compte dans le résultat de l'année." },
    { re: /^Relevés de banque importés/, t: "Un relevé PDF pour chaque mois, qui retombe sur son solde : la preuve qu'aucune opération ne manque." },
    { re: /^Remises de chèques détaillées/, t: "Pour chaque remise, noter qui a payé chaque chèque (bouton « Chèques » sur l'opération) : on sait alors ce que versent les familles, l'aumônerie, les associations…" },
    { re: /^Export Excel envoyé/, t: "Le fichier pour le comptable, couvrant toute l'année (onglet Export comptable)." },
    { re: /^Chèque de$/, t: "Le nom écrit sur le chèque. Un nom déjà saisi retrouve sa catégorie tout seul." },
    // opérations, import, synthèse
    { re: /^N-1/, t: "Une facture d'une année payée l'année suivante : elle compte dans le résultat de l'année qu'elle concerne, pas dans celle où elle est payée. Surlignée en jaune." },
    { re: /^À classer/, t: "Opérations sans catégorie : elles n'entrent dans aucun total par catégorie tant qu'elles ne sont pas classées." },
    { re: /^Dépenses sans n° de facture/, t: "Dépenses pour lesquelles aucun n° de facture n'a été noté : le comptable demandera les justificatifs." },
    { re: /^Moy\.\/mois/, t: "Moyenne par mois sur la période affichée." },
    { re: /^Relevés importés/, t: "Chaque relevé doit retomber sur son solde de fin et reprendre le solde de fin du précédent : c'est la preuve qu'aucune opération ne manque." },
    { re: /^Contrôle$/, t: "« soldes concordants » : solde de début + opérations = solde de fin du relevé." },
    { re: /^Exercices/, t: "Une année clôturée ne peut plus être modifiée : à faire une fois les comptes validés par le comptable." },
    { re: /^Catégorie$/, t: "Le classement de l'opération. « Auto : … » = proposé par une règle ; choisissez une autre catégorie pour la corriger." },
    { re: /^N° facture$/, t: "Le numéro de la facture correspondante, pour que le comptable retrouve le justificatif." },
  ];

  let actif = true, minuteur = null, bulle = null, cible = null;

  function texteDe(el) {
    if (el.dataset.aide) return el.dataset.aide;
    const page = el.closest('#nav') && el.dataset.page;
    if (page) return PAGES[page] || null;
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!t || t.length > 90) return null;
    const n = NOTIONS.find(x => x.re.test(t));
    return n ? n.t : null;
  }

  /** Repère, après chaque affichage, les éléments qui ont une explication (curseur « aide » + soulignement discret). */
  function annoter(racine) {
    if (!actif) return;
    const sel = '#nav button[data-page], th, .chiffre > span, h2, label.champ > span, td.nom, .besoin-sci td:first-child, .propositions strong, tr.section td, .segment button, .filtres label > span';
    for (const el of (racine || document).querySelectorAll(sel)) {
      if (el.dataset.aideVu) continue;
      el.dataset.aideVu = '1';
      const t = texteDe(el);
      if (t) { el.classList.add('a-aide'); el.dataset.aideTexte = t; }
    }
  }

  function montrer(el) {
    const t = el.dataset.aideTexte;
    if (!t) return;
    bulle = bulle || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'bulle-aide', role: 'tooltip' }));
    bulle.textContent = t;
    bulle.style.display = 'block';
    const r = el.getBoundingClientRect(), b = bulle.getBoundingClientRect();
    let x = Math.min(Math.max(8, r.left + r.width / 2 - b.width / 2), innerWidth - b.width - 8);
    let y = r.bottom + 8;
    if (y + b.height > innerHeight - 8) y = r.top - b.height - 8;
    bulle.style.left = x + 'px'; bulle.style.top = Math.max(8, y) + 'px';
    bulle.classList.add('visible');
  }
  function cacher() {
    clearTimeout(minuteur); minuteur = null; cible = null;
    if (bulle) { bulle.classList.remove('visible'); bulle.style.display = 'none'; }
  }

  document.addEventListener('mouseover', e => {
    if (!actif) return;
    const el = e.target.closest('.a-aide');
    if (el === cible) return;
    cacher();
    if (!el) return;
    cible = el;
    minuteur = setTimeout(() => montrer(el), 650);   // la bulle vient quand la souris reste un instant
  });
  document.addEventListener('mouseout', e => { if (cible && !cible.contains(e.relatedTarget)) cacher(); });
  document.addEventListener('mousedown', cacher, true);
  document.addEventListener('scroll', cacher, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cacher(); });

  window.Aide = {
    annoter,
    activer(v) { actif = v !== false; if (!actif) { cacher(); document.querySelectorAll('.a-aide').forEach(el => el.classList.remove('a-aide')); document.querySelectorAll('[data-aide-vu]').forEach(el => { delete el.dataset.aideVu; }); } },
    PAGES, NOTIONS,
  };
})();
