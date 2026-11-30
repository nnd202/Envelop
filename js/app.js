// Interface d'Envelop (étape 1) : bases, mois en cours, enveloppes, opérations,
// charges fixes, revenus, plafonds et synthèse.
import * as C from './calc.js';
import * as S from './store.js';
import * as BA from './bascule.js';
import { vueStats, vueStatsEnveloppe } from './stats.js';

const app = document.getElementById('app');
const couche = document.getElementById('couche');

// --- Outils ----------------------------------------------------------------------

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euros = (c, opts) => C.formatMontant(c, opts);
const negClass = (c) => (c < 0 ? ' negatif' : '');
const enCorrection = (b, m) => { const c = S.correctionEnCours(); return !!c && c.baseId === b.id && c.mois === m; };
const estLecture = (b, m) => m !== S.moisCourant(b) && !enCorrection(b, m);
let reorganiser = false;
const enCentimesTexte = (c) => (c ? (c / 100).toFixed(2).replace('.', ',') : '');

function nomMois(m, { court = false } = {}) {
  const [a, n] = m.split('-').map(Number);
  const t = new Date(a, n - 1, 1).toLocaleDateString('fr-FR', { month: court ? 'short' : 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function jourCourt(date) {
  const d = new Date(`${date}T12:00:00`);
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
}

const ICONES = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  retour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  points: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  mois: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  plafonds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10M4 12h16M4 17h7"/><circle cx="17" cy="7" r="2"/><circle cx="14" cy="17" r="2"/></svg>',
  fixes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  bases: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/></svg>',
};

function fleche(t) {
  const d = { hausse: 'M4 16l6-6 4 4 6-7M14 7h6v6', baisse: 'M4 8l6 6 4-4 6 7M14 17h6v-6', stable: 'M4 12h15M15 8l4 4-4 4' }[t];
  const titre = { hausse: 'en hausse', baisse: 'en baisse', stable: 'stable' }[t];
  return `<svg class="fleche ${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${titre} par rapport au mois précédent"><path d="${d}"/></svg>`;
}

function alerteNegative(n) {
  if (n < 2) return '';
  return `<span class="alerte">négatif depuis ${n} mois</span>`;
}

// --- Navigation ------------------------------------------------------------------

function route() {
  if (S.statut() !== 'ouvert') return vueAcces();
  if (location.hash === '#/reglages') return vueReglages();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'b' && parts[1]) {
    const b = S.base(parts[1]);
    if (!b) return vueAccueil();
    if (parts[2] === 'e' && parts[3]) return vueEnveloppe(b, parts[3]);
    if (parts[2] === 'm' && parts[3] && b.mois.includes(parts[3])) {
      if (parts[4] === 'e' && parts[5]) return vueEnveloppe(b, parts[5], parts[3]);
      if (parts[4] === 'fixes') return vueFixes(b, parts[3]);
      return vueMois(b, parts[3]);
    }
    if (parts[2] === 'historique') return vueHistorique(b);
    if (parts[2] === 'stats') return parts[3] ? vueStatsEnveloppe(app, b, parts[3], barre(b, 'stats')) : vueStats(app, b, barre(b, 'stats'));
    if (parts[2] === 'fixes') return vueFixes(b);
    if (parts[2] === 'plafonds') return vuePlafonds(b);
    return vueMois(b);
  }
  return vueAccueil();
}

const aller = (h) => { if (location.hash === h) route(); else location.hash = h; };
window.addEventListener('hashchange', () => { fermer(); route(); window.scrollTo(0, 0); });

function barre(b, actif) {
  const lien = (cle, h, libelle) => `<a href="${h}" class="${actif === cle ? 'actif' : ''}">${ICONES[cle]}<span>${libelle}</span></a>`;
  return `<nav class="barre" aria-label="Navigation">
    ${lien('mois', `#/b/${b.id}`, 'Mois')}
    ${lien('plafonds', `#/b/${b.id}/plafonds`, 'Plafonds')}
    <button class="plus" data-action="nouvelle-op" aria-label="Ajouter une opération">${ICONES.plus}</button>
    ${lien('fixes', `#/b/${b.id}/fixes`, 'Fixes')}
    ${lien('stats', `#/b/${b.id}/stats`, 'Stats')}
  </nav>`;
}

// --- Vue : accueil -------------------------------------------------------------

function vueAccueil() {
  const liste = S.bases();
  const lignes = liste.map((b) => {
    const m = S.moisCourant(b);
    const n = C.enveloppesDuMois(b, m).length;
    return `<a class="ligne" href="#/b/${b.id}">
      <span class="pastille">${esc(b.icone)}</span>
      <span class="ligne-corps"><div class="ligne-nom">${esc(b.nom)}</div>
      <div class="ligne-detail">${nomMois(m)} · ${n} enveloppe${n > 1 ? 's' : ''}</div></span>
      <span class="chevron">${ICONES.chevron}</span></a>`;
  }).join('');
  const aDemo = liste.some((b) => b.nom === 'Démo');
  app.innerHTML = `
    <header class="entete"><h1><span class="sur-titre">Envelop</span>Mes budgets</h1>
      <button class="btn-icone" data-action="reglages" aria-label="Réglages">${ICONES.reglages}</button></header>
    ${rappelSauvegarde()}
    <section class="carte">
      <div class="liste">${lignes || '<div class="vide">Aucune base pour l\'instant.<br>Crée ta première base de budget.</div>'}
      <button class="ajouter" data-action="nouvelle-base">${ICONES.plus} Nouvelle base</button></div>
    </section>
    ${aDemo ? '' : '<button class="btn btn-second btn-large" data-action="demo">Essayer avec une base de démo</button>'}
    <p class="aide sur-fond" style="margin-top:16px;text-align:center">Tes données restent sur ce téléphone. Pense à les exporter chaque mois.</p>`;
}

// --- Vue : mois en cours --------------------------------------------------------

function vueMois(b, mois) {
  const courant = S.moisCourant(b);
  const m = mois || courant;
  const passe = m !== courant;
  const lecture = estLecture(b, m);
  const corr = enCorrection(b, m);
  const r = C.calculMois(b, m);
  const calendrier = C.moisDe(new Date());
  const lienEnv = (id) => (passe ? `#/b/${b.id}/m/${m}/e/${id}` : `#/b/${b.id}/e/${id}`);
  const lienFixes = passe ? (corr ? `#/b/${b.id}/m/${m}/fixes` : 'javascript:void 0') : `#/b/${b.id}/fixes`;
  const reorg = reorganiser && !passe;
  const nbEnv = r.enveloppes.length;

  const enveloppes = r.enveloppes.map((e, i) => `
    <${reorg ? 'div' : 'a'} class="ligne${C.estSurplus(e.env) ? ' ligne-surplus' : ''}" ${reorg ? '' : `href="${lienEnv(e.env.id)}"`}>
      ${reorg ? `<div class="ordre"><button data-action="monter" data-id="${e.env.id}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">▲</button><button data-action="descendre" data-id="${e.env.id}" ${i === nbEnv - 1 ? 'disabled' : ''} aria-label="Descendre">▼</button></div>` : ''}
      <span class="pastille">${esc(e.env.icone)}</span>
      <span class="ligne-corps">
        <div class="ligne-nom">${esc(e.env.nom)}${C.estSurplus(e.env) ? ' <span class="badge">auto</span>' : ''}${e.env.flechee ? '<span class="point-fleche" title="Épargne fléchée"></span>' : ''}</div>
        <div class="ligne-detail">
          <span class="reste${negClass(e.reste)}">${euros(e.reste)}</span>
          <span class="noisette${negClass(e.direct)}">🌰 ${euros(e.direct, { euro: false })} ${fleche(e.tendance)}</span>
          ${alerteNegative(e.moisNegatifs)}
          ${e.pointBas && e.direct >= 0 ? `<span class="badge sous-zero">sous zéro le ${Number(e.pointBas.date.slice(8))}</span>` : ''}
          ${passe ? `<span>plafond ${euros(e.plafond)}</span>` : ''}
        </div>
      </span>
      ${reorg ? '' : `<span class="chevron">${ICONES.chevron}</span>`}
    </${reorg ? 'div' : 'a'}>`).join('');

  let bandeau = rappelSauvegarde();
  if (corr) {
    bandeau += `<div class="bandeau bandeau-action bandeau-correction">Correction de ${nomMois(m)} en cours : les opérations de ce mois sont modifiables.
      <button class="btn btn-principal" data-action="fin-correction">Terminer la correction…</button></div>`;
  } else if (lecture) {
    bandeau += `<div class="bandeau bandeau-action">Mois terminé, en lecture seule. <a href="#/b/${b.id}">Revenir à ${nomMois(courant)}</a>
      <button class="btn btn-second" data-action="corriger" data-mois="${m}">Corriger ce mois…</button></div>`;
  } else if (calendrier > m) {
    bandeau += `<div class="bandeau bandeau-action">${nomMois(calendrier)} a commencé.
      <button class="btn btn-principal" data-action="bascule">Basculer vers ${nomMois(C.moisSuivant(m))}</button></div>`;
  }
  if (!passe && r.surplusPrevu < 0) {
    bandeau += `<div class="bandeau bandeau-alerte">Tes charges et tes plafonds dépassent tes revenus de ${euros(-r.surplusPrevu)}. Baisse un plafond ou ajoute un revenu.</div>`;
  }

  const ligneS = (libelle, valeur, { signe = '', classe = '' } = {}) => `<div class="synthese-ligne ${classe}"><span>${libelle}</span><span>${/^0,00/.test(valeur) ? '' : signe}${valeur}</span></div>`;
  app.innerHTML = `
    <header class="entete">
      <a class="btn-icone" href="#/" aria-label="Mes budgets">${ICONES.bases}</a>
      <h1><span class="sur-titre">${esc(b.icone)} ${esc(b.nom)}${corr ? ' · correction' : lecture ? ' · lecture seule' : ''}</span>${nomMois(m)}</h1>
      <button class="btn-icone" data-action="menu-mois" aria-label="Options">${ICONES.points}</button>
    </header>
    ${bandeau}
    <section class="carte">
      <h2 class="carte-titre titre-action">Enveloppes${passe || nbEnv < 2 ? '' : `<button class="mini" data-action="reorganiser">${reorg ? 'Terminé' : 'Réorganiser'}</button>`}</h2>
      <div class="liste">${enveloppes}
      ${passe ? '' : `<button class="ajouter" data-action="nouvelle-enveloppe">${ICONES.plus} Ajouter une enveloppe</button>`}</div>
    </section>

    <section class="carte">
      <div class="liste">
        <a class="ligne" href="${lienFixes}"><span class="pastille">🔒</span>
          <span class="ligne-corps"><div class="ligne-nom">Incompressibles</div><div class="ligne-detail">${r.chargesOps.length} charge${r.chargesOps.length > 1 ? 's' : ''} fixe${r.chargesOps.length > 1 ? 's' : ''}</div></span>
          <span class="ligne-montant">${euros(r.incompressible)}</span><span class="chevron">${ICONES.chevron}</span></a>
        <a class="ligne" href="${lienFixes}"><span class="pastille">💶</span>
          <span class="ligne-corps"><div class="ligne-nom">Revenus</div><div class="ligne-detail">${r.revenusOps.length} entrée${r.revenusOps.length > 1 ? 's' : ''}</div></span>
          <span class="ligne-montant">${euros(r.revenus)}</span><span class="chevron">${ICONES.chevron}</span></a>
      </div>
    </section>

    <section class="carte">
      <h2 class="carte-titre">Synthèse du mois</h2>
      <div class="synthese">
        <h3 class="bloc-titre">Prévisionnel</h3>
        ${ligneS('Revenus', euros(r.revenus))}
        ${ligneS('Incompressibles', euros(r.incompressible), { signe: '− ' })}
        ${ligneS('Enveloppes', euros(r.plafondsEnveloppes), { signe: '− ' })}
        ${ligneS('🫙 Surplus', `<b class="${negClass(r.surplusPrevu)}">${euros(r.surplusPrevu)}</b>`, { classe: 'forte' })}
        <h3 class="bloc-titre">Réel</h3>
        ${ligneS('Revenus', euros(r.revenus))}
        ${ligneS('Incompressibles', euros(r.incompressible), { signe: '− ' })}
        ${ligneS('Dépenses', euros(r.depenses), { signe: '− ' })}
        ${ligneS('Résultat', `<b class="${negClass(r.resultat)}">${euros(r.resultat, { signe: true })}</b>`, { classe: 'forte' })}
        <h3 class="bloc-titre">Stock</h3>
        ${ligneS(`Début du mois${origineDebut(b, m) ? `<small>${origineDebut(b, m)}</small>` : ''}`, euros(r.stockDebut))}
        ${ligneS('Résultat', euros(r.resultat, { signe: true }))}
        ${r.ecart ? ligneS('Écart avec la banque', euros(r.ecart, { signe: true })) : ''}
        ${ligneS(passe ? '🌰 Fin du mois' : '🌰 En direct', `<span class="noisette${negClass(r.stock)}">${euros(r.stock)} ${fleche(r.stockTendance)}</span>`, { classe: 'forte' })}
        ${recapControle(b, m)}
      </div>
    </section>
    ${barre(b, passe ? '' : 'mois')}`;
}

// --- Vue : historique des mois ----------------------------------------------------

function vueHistorique(b) {
  const courant = S.moisCourant(b);
  const lignes = [...b.mois].reverse().map((m) => {
    const r = C.calculMois(b, m);
    const enCours = m === courant;
    const ctrl = r.controle;
    return `<a class="ligne" href="${enCours ? `#/b/${b.id}` : `#/b/${b.id}/m/${m}`}">
      <span class="pastille" style="font-size:1rem">${enCours ? '●' : '○'}</span>
      <span class="ligne-corps"><div class="ligne-nom">${nomMois(m)} ${enCours ? '<span class="badge recurrente">En cours</span>' : '<span class="badge">Lecture seule</span>'}</div>
      <div class="ligne-detail"><span>résultat ${euros(r.resultat, { signe: true })}</span><span>🌰 ${euros(r.stock)}</span>${ctrl ? `<span>${ctrl.ecart ? `écart ${euros(ctrl.ecart, { signe: true })}` : 'contrôlé ✓'}</span>` : ''}</div></span>
      <span class="chevron">${ICONES.chevron}</span></a>`;
  }).join('');
  app.innerHTML = `
    <header class="entete">
      <a class="btn-icone" href="#/b/${b.id}" aria-label="Retour au mois">${ICONES.retour}</a>
      <h1><span class="sur-titre">${esc(b.icone)} ${esc(b.nom)}</span>Historique</h1>
    </header>
    <button class="btn btn-principal btn-large" data-action="bascule" style="margin-bottom:14px">Basculer vers ${nomMois(C.moisSuivant(courant))}</button>
    <section class="carte"><div class="liste">${lignes}</div></section>
    ${barre(b, '')}`;
}

// --- Vue : détail d'une enveloppe -------------------------------------------------

function nomEnveloppe(b, id) {
  const e = b.enveloppes.find((x) => x.id === id);
  return e ? `${e.icone} ${e.nom}` : '?';
}

function ligneOperation(b, o, modifiable) {
  let titre = o.libelle || jourCourt(o.date);
  let detail = o.libelle ? jourCourt(o.date) : '';
  let classe = o.montant >= 0 ? 'montant-plus' : 'montant-moins';
  if (o.virement) {
    const autre = o.montant < 0 ? `→ ${nomEnveloppe(b, o.vers)}` : `← ${nomEnveloppe(b, o.depuis)}`;
    titre = `Virement ${autre}`;
    detail = [jourCourt(o.date), o.libelle].filter(Boolean).join(' · ');
    classe += ' montant-virement';
  } else if (o.recalage) {
    titre = 'Recalage du stock';
    detail = `${jourCourt(o.date)} · comptes ${euros(o.recalage.reel)}${o.recalage.differe ? ` − en-cours ${euros(o.recalage.differe)}` : ''}`;
  } else if (o.ecart) {
    titre = 'Écart avec la banque';
    detail = `${jourCourt(o.date)} · stock réel − stock Envelop`;
  } else if (o.reprise) {
    detail = `${jourCourt(o.date)} · enveloppe supprimée`;
  }
  const badges = `${o.pause ? '<span class="badge pause">En pause</span>' : ''}${o.recurrente ? '<span class="badge recurrente">Récurrente</span>' : ''}`;
  const balise = modifiable && (o.recalage || (!o.ecart && !o.reprise)) ? 'button' : 'div';
  return `<${balise} class="ligne${o.pause ? ' en-pause' : ''}" ${balise === 'button' ? `data-action="${o.recalage ? 'recalage' : 'modifier-op'}" data-id="${o.id}"` : ''}>
      <span class="ligne-corps"><div class="ligne-nom">${esc(titre)}</div>
        <div class="ligne-detail">${detail ? `<span>${esc(detail)}</span>` : ''}${badges}</div></span>
      <span class="ligne-montant ${classe}">${euros(o.montant, { signe: true })}</span>
    </${balise}>`;
}

function vueEnveloppe(b, envId, mois) {
  const m = mois || S.moisCourant(b);
  const passe = m !== S.moisCourant(b);
  const lecture = estLecture(b, m);
  const r = C.calculMois(b, m);
  const e = r.enveloppes.find((x) => x.env.id === envId);
  if (!e) return aller(passe ? `#/b/${b.id}/m/${m}` : `#/b/${b.id}`);
  const surplus = C.estSurplus(e.env);
  const ops = [...e.ops].sort((x, y) => (x.date || '').localeCompare(y.date || ''));
  const bas = e.pointBas;
  app.innerHTML = `
    <header class="entete">
      <a class="btn-icone" href="${passe ? `#/b/${b.id}/m/${m}` : `#/b/${b.id}`}" aria-label="Retour au mois">${ICONES.retour}</a>
      <h1><span class="sur-titre">${nomMois(m)}${lecture ? ' · lecture seule' : passe ? ' · correction' : ''}</span>&nbsp;</h1>
      ${passe || surplus ? '' : `<button class="btn-icone" data-action="modifier-enveloppe" data-id="${e.env.id}" aria-label="Modifier l'enveloppe">${ICONES.points}</button>`}
    </header>
    <section class="carte heros">
      <span class="pastille">${esc(e.env.icone)}</span>
      <h2>${esc(e.env.nom)}</h2>
      <div class="grand${negClass(e.reste)}">${euros(e.reste)}</div>
      <div class="sous">reste ${passe ? 'en fin de mois' : 'ce mois-ci'} sur ${euros(e.plafond)} de plafond${surplus ? ' (calculé)' : ''}</div>
      <div class="heros-chiffres">
        <div>🌰 début du mois<b>${euros(e.acquise)}</b></div>
        <div>🌰 ${passe ? 'fin du mois' : 'en direct'}<b class="noisette${negClass(e.direct)}">${euros(e.direct)} ${fleche(e.tendance)}</b></div>
      </div>
      ${bas ? `<div class="sous-zero-info">Passée sous zéro le ${Number(bas.date.slice(8))} (${euros(bas.valeur)})${e.direct >= 0 ? ', renflouée depuis' : ''}.</div>` : ''}
      ${e.moisNegatifs >= 2 ? `<div style="margin-top:10px">${alerteNegative(e.moisNegatifs)}</div>` : ''}
      ${surplus ? '<p class="aide" style="margin:12px 0 0">Plafond = revenus − incompressibles − plafonds des autres enveloppes. Vire depuis le Surplus pour renflouer ou alimenter une enveloppe.</p>' : ''}
    </section>
    <section class="carte">
      <h2 class="carte-titre">Opérations</h2>
      <div class="liste">${ops.map((o) => ligneOperation(b, o, !lecture)).join('') || '<div class="vide">Aucune opération ce mois-ci.</div>'}
      ${lecture ? '' : `<button class="ajouter" data-action="nouvelle-op" data-cible="${e.env.id}" data-mois="${m}">${ICONES.plus} Ajouter une opération</button>`}</div>
    </section>
    ${barre(b, '')}`;
}

// --- Vue : charges fixes et revenus ---------------------------------------------

function vueFixes(b, mois) {
  const m = mois || S.moisCourant(b);
  if (estLecture(b, m)) return aller(`#/b/${b.id}/m/${m}`);
  const passe = m !== S.moisCourant(b);
  const r = C.calculMois(b, m);
  const ligne = (o) => `
    <button class="ligne${o.pause ? ' en-pause' : ''}" data-action="modifier-op" data-id="${o.id}">
      <span class="ligne-corps"><div class="ligne-nom">${esc(o.libelle || 'Sans nom')}</div>
        <div class="ligne-detail">${o.pause ? '<span class="badge pause">En pause</span>' : ''}${o.recurrente ? '<span class="badge recurrente">Récurrente</span>' : '<span class="badge">Ce mois-ci</span>'}</div></span>
      <span class="ligne-montant">${euros(o.montant)}</span>
    </button>`;
  app.innerHTML = `
    <header class="entete">${passe ? `<a class="btn-icone" href="#/b/${b.id}/m/${m}" aria-label="Retour au mois">${ICONES.retour}</a>` : ''}<h1><span class="sur-titre">${nomMois(m)}${passe ? ' · correction' : ''}</span>Fixes</h1></header>
    <section class="carte">
      <h2 class="carte-titre">🔒 Incompressible · ${euros(r.incompressible)}</h2>
      <div class="liste">${r.chargesOps.map(ligne).join('') || '<div class="vide">Aucune charge fixe.</div>'}
      <button class="ajouter" data-action="nouvelle-op" data-cible="charge" data-mois="${m}">${ICONES.plus} Ajouter une charge fixe</button></div>
    </section>
    <section class="carte">
      <h2 class="carte-titre">💶 Revenus · ${euros(r.revenus)}</h2>
      <div class="liste">${r.revenusOps.map(ligne).join('') || '<div class="vide">Aucun revenu.</div>'}
      <button class="ajouter" data-action="nouvelle-op" data-cible="revenu" data-mois="${m}">${ICONES.plus} Ajouter un revenu</button></div>
    </section>
    <p class="aide sur-fond" style="text-align:center">Les opérations récurrentes seront reportées automatiquement au mois suivant. Une opération en pause reste visible mais ne compte pas.</p>
    ${barre(b, passe ? '' : 'fixes')}`;
}

// --- Vue : plafonds --------------------------------------------------------------

function vuePlafonds(b) {
  const m = S.moisCourant(b);
  const envs = C.enveloppesDuMois(b, m).filter((e) => !C.estSurplus(e));
  const revenus = C.revenusDuMois(b, m);
  const fixes = C.incompressibleDuMois(b, m);
  const total = envs.reduce((t, e) => t + C.plafond(b, e.id, m), 0);
  const lignes = envs.map((e) => `
    <div class="plafond-ligne">
      <span class="pastille" style="width:36px;height:36px;font-size:1.1rem;border-radius:12px">${esc(e.icone)}</span>
      <span class="ligne-nom">${esc(e.nom)}</span>
      <input inputmode="decimal" data-plafond="${e.id}" value="${enCentimesTexte(C.plafond(b, e.id, m))}" placeholder="0,00" aria-label="Plafond de ${esc(e.nom)}">
    </div>`).join('');
  app.innerHTML = `
    <header class="entete"><h1><span class="sur-titre">${nomMois(m)}</span>Plafonds</h1></header>
    <section class="carte">
      ${lignes || '<div class="vide">Aucune enveloppe.</div>'}
      <div class="synthese" data-revenus="${revenus}" data-fixes="${fixes}">
        <div class="synthese-ligne"><span>Revenus</span><span>${euros(revenus)}</span></div>
        <div class="synthese-ligne"><span>Incompressibles</span><span>− ${euros(fixes)}</span></div>
        <div class="synthese-ligne"><span>Enveloppes</span><span id="total-plafonds">− ${euros(total)}</span></div>
        <div class="synthese-ligne forte"><span>🫙 Surplus</span><span id="surplus-plafonds" class="${negClass(revenus - fixes - total)}">${euros(revenus - fixes - total)}</span></div>
      </div>
      <p class="message-erreur" id="erreur-plafonds" style="padding:0 18px" hidden></p>
    </section>
    <p class="aide sur-fond" style="text-align:center">Un plafond modifié vaut pour ${nomMois(m)} et les mois suivants, jamais pour les mois passés. Le Surplus reçoit ce qui n'est pas réparti ; il ne peut pas passer sous zéro.</p>
    ${envs.length ? '<button class="btn btn-principal btn-large" data-action="enregistrer-plafonds">Enregistrer les plafonds</button>' : ''}
    ${barre(b, 'plafonds')}`;
}

// --- Fenêtres ---------------------------------------------------------------------

// Zone visible réelle : suit le repli des barres du navigateur et l'ouverture du clavier.
function majZoneVisible() {
  const vv = window.visualViewport;
  const racine = document.documentElement.style;
  racine.setProperty('--vv-h', `${vv ? vv.height : window.innerHeight}px`);
  racine.setProperty('--vv-top', `${vv ? vv.offsetTop : 0}px`);
}
window.visualViewport?.addEventListener('resize', majZoneVisible);
window.visualViewport?.addEventListener('scroll', majZoneVisible);
window.addEventListener('resize', majZoneVisible);
majZoneVisible();

function ouvrir(html, initialiser) {
  majZoneVisible();
  couche.innerHTML = `<div class="fenetre" role="dialog" aria-modal="true"><div class="poignee"></div>${html}</div>`;
  couche.hidden = false;
  document.body.classList.add('fige');
  initialiser?.(couche.firstElementChild);
}

function fermer() {
  couche.hidden = true;
  couche.innerHTML = '';
  document.body.classList.remove('fige');
}

couche.addEventListener('click', (ev) => { if (ev.target === couche) fermer(); });

function confirmer({ titre, texte, bouton = 'Confirmer', danger = true }) {
  return new Promise((ok) => {
    ouvrir(`<h2>${titre}</h2><p>${texte}</p>
      <div class="actions"><button class="btn btn-second" data-r="0">Annuler</button>
      <button class="btn ${danger ? 'btn-danger' : 'btn-principal'}" data-r="1">${bouton}</button></div>`, (f) => {
      f.addEventListener('click', (ev) => {
        const r = ev.target.closest('[data-r]');
        if (!r) return;
        fermer();
        ok(r.dataset.r === '1');
      });
    });
  });
}

function puce(nom, libelle, on) {
  return `<button type="button" class="puce${on ? ' on' : ''}" data-puce="${nom}" aria-pressed="${on}">${libelle}</button>`;
}

function basculerPuces(f, etat, apres) {
  f.querySelectorAll('[data-puce]').forEach((p) => p.addEventListener('click', () => {
    const k = p.dataset.puce;
    etat[k] = !etat[k];
    p.classList.toggle('on', etat[k]);
    p.setAttribute('aria-pressed', etat[k]);
    apres?.(k);
  }));
}

// Opération : enveloppe (montant signé), charge fixe ou revenu (montant positif).
function fenetreOperation(b, { cible, op, mois }) {
  const m = op?.mois || mois || S.moisCourant(b);
  const envs = C.enveloppesDuMois(b, m);
  const existante = !!op;
  cible = op?.cible || cible || envs.find((e) => !C.estSurplus(e))?.id || envs[0]?.id;
  if (!cible) return alerte('Ajoute d\'abord une enveloppe.');
  const estFixe = cible === 'charge' || cible === 'revenu';
  const aujourdHui = new Date().toISOString().slice(0, 10);
  const dateDefaut = aujourdHui.startsWith(m) ? aujourdHui : `${m}-01`;
  const surplusId = C.surplusDe(b)?.id;
  // Pour un virement existant : enveloppe de départ et d'arrivée.
  let depuis = cible;
  let vers = null;
  if (op?.virement) {
    depuis = op.montant < 0 ? op.cible : op.depuis;
    vers = op.montant < 0 ? op.vers : op.cible;
  }
  const etat = {
    type: op?.virement ? 'virement' : op && op.montant > 0 && !estFixe ? 'entree' : 'depense',
    recurrente: op ? op.recurrente : estFixe,
    pause: op ? op.pause : false,
  };
  const [an, mo] = m.split('-').map(Number);
  const dernier = new Date(an, mo, 0).getDate();
  const titre = existante ? 'Modifier' : cible === 'charge' ? 'Nouvelle charge fixe' : cible === 'revenu' ? 'Nouveau revenu' : 'Nouvelle opération';
  const options = (sel, sauf) => envs.filter((e) => e.id !== sauf).map((e) => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.icone)} ${esc(e.nom)}</option>`).join('');
  const versDefaut = vers || (depuis === surplusId ? envs.find((e) => e.id !== surplusId)?.id : surplusId);

  ouvrir(`
    <h2>${titre}</h2>
    ${estFixe ? '' : `<div class="types" role="radiogroup">
      <button type="button" class="type${etat.type === 'depense' ? ' on' : ''}" data-type="depense" ${op?.virement ? 'disabled' : ''}>− Dépense</button>
      <button type="button" class="type${etat.type === 'entree' ? ' on' : ''}" data-type="entree" ${op?.virement ? 'disabled' : ''}>+ Entrée</button>
      <button type="button" class="type${etat.type === 'virement' ? ' on' : ''}" data-type="virement" ${existante && !op?.virement ? 'disabled' : ''}>⇄ Virement</button>
    </div>`}
    ${estFixe ? '' : `<label class="champ"><span data-libelle-env>${etat.type === 'virement' ? 'Depuis l\'enveloppe' : 'Enveloppe'}</span><select name="cible" ${existante && !op?.virement ? 'disabled' : ''}>${options(depuis)}</select></label>`}
    ${estFixe ? '' : `<label class="champ" data-champ-vers ${etat.type === 'virement' ? '' : 'hidden'}><span>Vers l'enveloppe</span><select name="vers">${options(versDefaut, depuis)}</select></label>`}
    <label class="champ" data-champ="montant"><span>Montant</span>
      <div class="montant-ligne">
        ${estFixe ? '' : `<span class="signe ${etat.type === 'entree' ? 'positif' : etat.type === 'virement' ? 'virement' : ''}" data-signe>${etat.type === 'entree' ? '+' : etat.type === 'virement' ? '⇄' : '−'}</span>`}
        <input name="montant" inputmode="decimal" placeholder="0,00" value="${op ? enCentimesTexte(Math.abs(op.montant)) : ''}" autocomplete="off">
      </div></label>
    <label class="champ"><span>Libellé ${estFixe ? '' : '(facultatif)'}</span><input name="libelle" value="${esc(op?.libelle || '')}" placeholder="${estFixe ? (cible === 'charge' ? 'Loyer, assurance…' : 'Salaire…') : 'Carrefour, plein…'}" autocomplete="off"></label>
    ${estFixe ? '' : `<label class="champ"><span>Date</span><input name="date" type="date" min="${m}-01" max="${m}-${String(dernier).padStart(2, '0')}" value="${op?.date || dateDefaut}"></label>`}
    <div class="puces" data-puces ${etat.type === 'virement' ? 'hidden' : ''}>
      ${puce('recurrente', '↻ Récurrente', etat.recurrente)}
      ${puce('pause', 'Ⅱ En pause', etat.pause)}
    </div>
    <p class="aide" data-aide></p>
    <div class="actions">
      ${existante ? '<button class="btn btn-danger" data-action-f="supprimer">Supprimer</button>' : '<button class="btn btn-second" data-action-f="annuler">Annuler</button>'}
      <button class="btn btn-principal" data-action-f="enregistrer">Enregistrer</button>
    </div>`, (f) => {
    const aide = f.querySelector('[data-aide]');
    const selCible = f.querySelector('[name=cible]');
    const selVers = f.querySelector('[name=vers]');
    const majAide = () => {
      const t = [];
      if (etat.type === 'virement') t.push('Le virement déplace de la 🌰 d\'une enveloppe à l\'autre : ni dépense ni entrée, le stock ne change pas.');
      if (etat.type !== 'virement' && etat.pause) t.push('En pause : visible, mais exclue des calculs.');
      if (etat.type !== 'virement' && etat.recurrente) t.push('Récurrente : reportée au mois suivant.');
      aide.textContent = t.join(' ');
    };
    const majVers = () => {
      if (!selVers) return;
      const garde = selVers.value;
      const src = selCible.value;
      selVers.innerHTML = options(garde !== src ? garde : (src === surplusId ? envs.find((e) => e.id !== surplusId)?.id : surplusId), src);
    };
    const majType = () => {
      f.querySelectorAll('[data-type]').forEach((x) => x.classList.toggle('on', x.dataset.type === etat.type));
      const signe = f.querySelector('[data-signe]');
      if (signe) {
        signe.textContent = { depense: '−', entree: '+', virement: '⇄' }[etat.type];
        signe.className = `signe ${etat.type === 'entree' ? 'positif' : etat.type === 'virement' ? 'virement' : ''}`;
      }
      const v = etat.type === 'virement';
      f.querySelector('[data-champ-vers]')?.toggleAttribute('hidden', !v);
      f.querySelector('[data-puces]').toggleAttribute('hidden', v);
      const lib = f.querySelector('[data-libelle-env]');
      if (lib) lib.textContent = v ? 'Depuis l\'enveloppe' : 'Enveloppe';
      majAide();
    };
    f.querySelectorAll('[data-type]').forEach((x) => x.addEventListener('click', () => { etat.type = x.dataset.type; majType(); }));
    selCible?.addEventListener('change', majVers);
    basculerPuces(f, etat, majAide);
    majAide();
    if (!existante) setTimeout(() => f.querySelector('[name=montant]').focus(), 60);

    f.addEventListener('click', async (ev) => {
      const a = ev.target.closest('[data-action-f]')?.dataset.actionF;
      if (a === 'annuler') return fermer();
      if (a === 'supprimer') {
        const texte = op.virement ? 'Les deux côtés du virement seront supprimés.' : 'Elle disparaîtra de ce mois et les calculs seront mis à jour.';
        if (await confirmer({ titre: op.virement ? 'Supprimer ce virement ?' : 'Supprimer cette opération ?', texte, bouton: 'Supprimer' })) {
          S.supprimerOperation(b, op.id);
          route();
        }
        return;
      }
      if (a !== 'enregistrer') return;
      const brut = C.lireMontant(f.querySelector('[name=montant]').value);
      const champ = f.querySelector('[data-champ=montant]');
      if (brut == null || brut === 0) { champ.classList.add('erreur'); return; }
      const libelle = f.querySelector('[name=libelle]').value.trim();
      const date = f.querySelector('[name=date]')?.value || op?.date || `${m}-01`;
      if (etat.type === 'virement' && !estFixe) {
        const src = selCible.value;
        const dst = selVers.value;
        if (!dst || dst === src) return;
        S.enregistrerVirement(b, { groupe: op?.virement, depuis: src, vers: dst, montant: Math.abs(brut), date, mois: m, libelle });
      } else {
        const montant = estFixe ? Math.abs(brut) : (etat.type === 'entree' ? 1 : -1) * Math.abs(brut);
        S.enregistrerOperation(b, {
          id: op?.id, mois: m, cible: selCible?.value || cible, date, libelle, montant,
          recurrente: !!etat.recurrente, pause: !!etat.pause,
        });
      }
      fermer();
      route();
    });
  });
}

function fenetreEnveloppe(b, envId) {
  const m = S.moisCourant(b);
  const env = envId ? b.enveloppes.find((e) => e.id === envId) : null;
  if (env && C.estSurplus(env)) return;
  const etat = { flechee: env ? !!env.flechee : false };
  const nouvelle = !env;
  const max = C.plafondMaximum(b, null, m);
  const surplusActuel = C.calculMois(b, m).enveloppes.find((e) => C.estSurplus(e.env))?.direct ?? 0;
  ouvrir(`
    <h2>${nouvelle ? 'Nouvelle enveloppe' : 'Modifier l\'enveloppe'}</h2>
    <div class="deux">
      <label class="champ"><span>Icône</span><input name="icone" value="${esc(env?.icone || '')}" placeholder="🛒" maxlength="4" style="text-align:center;font-size:1.4rem;padding:9px 6px"></label>
      <label class="champ" data-champ="nom"><span>Nom</span><input name="nom" value="${esc(env?.nom || '')}" placeholder="Courses" autocomplete="off"></label>
    </div>
    ${nouvelle ? `<label class="champ" data-champ="plafond"><span>Plafond mensuel (maximum ${euros(Math.max(0, max))})</span><input name="plafond" inputmode="decimal" placeholder="0,00"></label>
      <label class="champ"><span>🌰 de départ, prise sur le Surplus (${euros(surplusActuel)} disponibles)</span><input name="depart" inputmode="decimal" placeholder="0,00"></label>
      <p class="aide">Par exemple l'argent déjà mis de côté pour la voiture. Le stock ne change pas : la somme passe du Surplus à cette enveloppe.</p>` : ''}
    <div class="puces">${puce('flechee', '● Épargne fléchée', etat.flechee)}</div>
    <p class="aide">Repère visuel pour une épargne à ne pas toucher (réparations, projet…).</p>
    <p class="message-erreur" data-erreur hidden></p>
    <div class="actions">
      ${nouvelle ? '<button class="btn btn-second" data-action-f="annuler">Annuler</button>' : '<button class="btn btn-danger" data-action-f="supprimer">Supprimer</button>'}
      <button class="btn btn-principal" data-action-f="enregistrer">Enregistrer</button>
    </div>`, (f) => {
    basculerPuces(f, etat);
    const erreur = f.querySelector('[data-erreur]');
    if (nouvelle) setTimeout(() => f.querySelector('[name=nom]').focus(), 60);
    f.addEventListener('click', async (ev) => {
      const a = ev.target.closest('[data-action-f]')?.dataset.actionF;
      if (a === 'annuler') return fermer();
      if (a === 'supprimer') {
        const reste = C.noisetteAcquise(b, env, m);
        const ok = await confirmer({
          titre: `Supprimer « ${esc(env.nom)} » ?`,
          texte: `Elle disparaîtra de ${nomMois(m)} et des mois suivants, avec ses opérations de ce mois-ci. Les mois passés la gardent.${reste ? ` Sa 🌰 de fin du mois dernier (${euros(reste)}) revient au Surplus.` : ''}`,
          bouton: 'Supprimer',
        });
        if (ok) { S.supprimerEnveloppe(b, env.id); aller(`#/b/${b.id}`); }
        return;
      }
      if (a !== 'enregistrer') return;
      const nom = f.querySelector('[name=nom]').value.trim();
      if (!nom) { f.querySelector('[data-champ=nom]').classList.add('erreur'); return; }
      const icone = f.querySelector('[name=icone]').value.trim() || '✉️';
      if (nouvelle) {
        const plafond = Math.abs(C.lireMontant(f.querySelector('[name=plafond]').value || '0') ?? 0);
        if (plafond > Math.max(0, max)) {
          f.querySelector('[data-champ=plafond]').classList.add('erreur');
          erreur.textContent = max > 0 ? `Le plafond ne peut pas dépasser ${euros(max)} : au-delà, tes plafonds dépasseraient tes revenus.` : 'Tes revenus sont déjà entièrement répartis. Ajoute tes revenus dans Fixes, ou baisse un autre plafond.';
          erreur.hidden = false;
          return;
        }
        const depart = Math.abs(C.lireMontant(f.querySelector('[name=depart]').value || '0') ?? 0);
        S.creerEnveloppe(b, { nom, icone, plafond, depart, flechee: etat.flechee });
      } else {
        S.modifierEnveloppe(b, env.id, { nom, icone, flechee: etat.flechee });
      }
      fermer();
      route();
    });
  });
}

function fenetreBase(b) {
  const nouvelle = !b;
  const m = C.moisDe(new Date());
  ouvrir(`
    <h2>${nouvelle ? 'Nouvelle base' : 'Modifier la base'}</h2>
    <div class="deux">
      <label class="champ"><span>Icône</span><input name="icone" value="${esc(b?.icone || '')}" placeholder="💶" maxlength="4" style="text-align:center;font-size:1.4rem;padding:9px 6px"></label>
      <label class="champ" data-champ="nom"><span>Nom</span><input name="nom" value="${esc(b?.nom || '')}" placeholder="Perso, Couple…" autocomplete="off"></label>
    </div>
    ${nouvelle ? `<label class="champ"><span>Premier mois</span><input name="mois" type="month" value="${m}"></label>
      <label class="champ" data-champ="stock"><span>Combien as-tu en tout ? (tous comptes confondus)</span><input name="stock" inputmode="decimal" placeholder="0,00"></label>
      <label class="coche"><input type="checkbox" name="dd"> J'ai une carte à débit différé</label>
      <div data-bloc-dd hidden><label class="champ" data-champ="differe"><span>${LIBELLE_DIFFERE}</span><input name="differe" inputmode="decimal" placeholder="0,00"></label>
      <p class="aide">${AIDE_DIFFERE}</p></div>
      <p class="aide">Ton stock de départ (comptes − débit différé à venir) commence dans l'enveloppe Surplus ; tu en donneras une part à tes enveloppes en les créant.</p>`
    : `<label class="coche"><input type="checkbox" name="dd" ${b.debitDiffere !== false ? 'checked' : ''}> J'ai une carte à débit différé</label>
      <p class="aide">${b.differeFinal ? 'Désactivé : le débit différé te sera demandé une dernière fois à la prochaine bascule.' : 'Activé, la bascule demande le débit différé à venir.'}</p>`}
    <div class="actions">
      ${nouvelle ? '<button class="btn btn-second" data-action-f="annuler">Annuler</button>' : '<button class="btn btn-danger" data-action-f="supprimer">Supprimer</button>'}
      <button class="btn btn-principal" data-action-f="enregistrer">Enregistrer</button>
    </div>`, (f) => {
    const caseDd = f.querySelector('[name=dd]');
    caseDd.addEventListener('change', () => f.querySelector('[data-bloc-dd]')?.toggleAttribute('hidden', !caseDd.checked));
    f.addEventListener('click', async (ev) => {
      const a = ev.target.closest('[data-action-f]')?.dataset.actionF;
      if (a === 'annuler') return fermer();
      if (a === 'supprimer') {
        const ok = await confirmer({
          titre: `Supprimer la base « ${esc(b.nom)} » ?`,
          texte: 'Tous ses mois, enveloppes et opérations seront effacés de cet appareil. Une copie est faite avant.',
          bouton: 'Supprimer définitivement',
        });
        if (ok) { await S.prendreCopie(`Avant suppression de la base ${b.nom}`); S.supprimerBase(b.id); aller('#/'); }
        return;
      }
      if (a !== 'enregistrer') return;
      const nom = f.querySelector('[name=nom]').value.trim();
      if (!nom) { f.querySelector('[data-champ=nom]').classList.add('erreur'); return; }
      const icone = f.querySelector('[name=icone]').value.trim() || '💶';
      if (nouvelle) {
        const stock = C.lireMontant(f.querySelector('[name=stock]').value || '0');
        if (stock == null) { f.querySelector('[data-champ=stock]').classList.add('erreur'); return; }
        const differe = caseDd.checked ? C.lireMontant(f.querySelector('[name=differe]').value || '0') : 0;
        if (differe == null) { f.querySelector('[data-champ=differe]').classList.add('erreur'); return; }
        const nb = S.creerBase({ nom, icone, mois: f.querySelector('[name=mois]').value || m, stock, differe: Math.abs(differe), debitDiffere: caseDd.checked });
        fermer();
        aller(`#/b/${nb.id}`);
      } else {
        S.modifier(() => Object.assign(b, { nom, icone }));
        if (caseDd.checked !== (b.debitDiffere !== false)) S.reglerDebitDiffere(b, caseDd.checked);
        fermer();
        route();
      }
    });
  });
}

function fenetreMenu(b) {
  const courant = S.moisCourant(b);
  const annulable = BA.annulable(b);
  ouvrir(`
    <h2>${esc(b.icone)} ${esc(b.nom)}</h2>
    <div class="liste menu">
      <button class="ligne" data-m="historique"><span class="ligne-corps"><div class="ligne-nom">Historique des mois</div><div class="ligne-detail">${b.mois.length} mois</div></span><span class="chevron">${ICONES.chevron}</span></button>
      <button class="ligne" data-m="bascule"><span class="ligne-corps"><div class="ligne-nom">Basculer vers ${nomMois(C.moisSuivant(courant))}</div><div class="ligne-detail">Clôture ${nomMois(courant).toLowerCase()} et vérifie ton stock</div></span><span class="chevron">${ICONES.chevron}</span></button>
      ${annulable ? `<button class="ligne" data-m="annuler"><span class="ligne-corps"><div class="ligne-nom">Annuler la bascule vers ${nomMois(courant)}</div><div class="ligne-detail">Possible tant que rien n'a été saisi dans ce mois</div></span></button>` : ''}
      <button class="ligne" data-m="base"><span class="ligne-corps"><div class="ligne-nom">Modifier ou supprimer la base</div></span><span class="chevron">${ICONES.chevron}</span></button>
    </div>`, (f) => {
    f.addEventListener('click', async (ev) => {
      const a = ev.target.closest('[data-m]')?.dataset.m;
      if (a === 'historique') { fermer(); return aller(`#/b/${b.id}/historique`); }
      if (a === 'bascule') return fenetreBascule(b);
      if (a === 'base') return fenetreBase(b);
      if (a === 'annuler') {
        const ok = await confirmer({
          titre: `Annuler la bascule vers ${nomMois(courant)} ?`,
          texte: `${nomMois(courant)} sera retiré, avec les opérations reportées et la répartition de la marge. ${nomMois(C.moisPrecedent(courant))} redevient le mois en cours.`,
          bouton: 'Annuler la bascule',
        });
        if (ok) { S.annulerBascule(b); aller(`#/b/${b.id}`); route(); }
      }
    });
  });
}

// Débit différé à venir : ce que la banque prélèvera encore pour des achats carte déjà faits.
const LIBELLE_DIFFERE = 'Débit différé à venir';
const AIDE_DIFFERE = 'Achats carte déjà faits que ta banque n\'a pas encore prélevés : regarde « en-cours carte » ou « opérations à venir » dans ton appli bancaire. Ce montant change chaque mois.';
const AIDE_DIFFERE_FINAL = 'Tu as désactivé le débit différé : indique une dernière fois ce que ta carte doit encore prélever (0 si c\'est déjà passé). Ensuite, cette case disparaîtra.';

function verdictEcart(verdict, ecart, { apres }) {
  verdict.hidden = false;
  if (ecart === 0) {
    verdict.className = 'verdict ok';
    verdict.innerHTML = '<b>Parfait.</b> Stock réel et stock Envelop sont identiques.';
  } else if (ecart > 0) {
    verdict.className = 'verdict plus';
    verdict.innerHTML = `<b>Ton stock réel dépasse le stock Envelop de ${euros(ecart)}.</b> Un revenu ou un remboursement non saisi ? Ou un débit différé à venir oublié ? ${apres}`;
  } else {
    verdict.className = 'verdict moins';
    verdict.innerHTML = `<b>Il manque ${euros(-ecart)} : ton stock réel est sous le stock Envelop.</b> Une dépense non saisie ? ${apres}`;
  }
}

// Nom du mois sans l'année, pour les précisions.
const moisCourt = (m) => nomMois(m).toLowerCase().replace(/ \d{4}$/, '');

// Récapitulatif de la vérification faite à la bascule du mois précédent.
function recapControle(b, m) {
  const prec = C.moisPrecedent(m);
  const c = b.controles?.[prec];
  if (!c) return '';
  const ligne = (l, v, cl = '') => `<div class="synthese-ligne ${cl}"><span>${l}</span><span>${v}</span></div>`;
  return `<div class="recap"><div class="recap-titre">Vérification de fin ${/^[aeiouy]/i.test(moisCourt(prec)) ? 'd\'' : 'de '}${moisCourt(prec)}</div>
    ${ligne('Stock Envelop', euros(c.calcule))}
    ${ligne(`Stock réel${c.differe ? `<small>comptes ${euros(c.reel)} − débit différé</small>` : ''}`, euros(c.reel - c.differe))}
    ${ligne('Écart', c.ecart ? euros(c.ecart, { signe: true }) : '0,00 € ✓', 'forte')}
    ${c.differe ? ligne('Débit différé à venir', euros(c.differe)) : ''}
  </div>`;
}

// Précision sous « Début du mois » : d'où vient ce stock.
function origineDebut(b, m) {
  const prec = C.moisPrecedent(m);
  const c = b.controles?.[prec];
  if (c) return c.differe ? `débit différé de ${moisCourt(prec)} (${euros(c.differe)}) déjà retiré` : `vérifié avec ta banque fin ${moisCourt(prec)}`;
  if (m === b.mois[0]) return b.departDiffere ? `débit différé à venir (${euros(b.departDiffere)}) déjà retiré` : '';
  return `non vérifié avec ta banque fin ${moisCourt(prec)}`;
}

async function supprimerRecalage(b, o) {
  const r = o.recalage;
  const ok = await confirmer({
    titre: 'Supprimer ce recalage ?',
    texte: `Le ${jourCourt(o.date)} : comptes ${euros(r.reel)}${r.differe ? `, en-cours carte ${euros(r.differe)}` : ''}, stock calculé ${euros(r.calcule)} → écart ${euros(o.montant, { signe: true })}. En le supprimant, le stock revient au calcul de tes seules saisies.`,
    bouton: 'Supprimer',
  });
  if (ok) { S.supprimerOperation(b, o.id); route(); }
}

function fenetreBascule(b) {
  const p = BA.preparer(b);
  const nbRec = p.recurrentes.length;
  const dd = S.avecDiffere(b);
  const ligne = (l, attr, v = '—', cl = '') => `<div class="synthese-ligne ${cl}"><span>${l}</span><span ${attr}>${v}</span></div>`;
  ouvrir(`
    <h2>Basculer vers ${nomMois(p.suivant)}</h2>
    <p class="aide" style="margin:0 0 14px">Avant de passer au mois suivant, compare le stock Envelop avec ta banque.</p>
    <label class="champ" data-champ="reel"><span>Sur tes comptes aujourd'hui (courant + épargne)</span><input name="reel" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
    ${dd ? `<label class="champ" data-champ="differe"><span>${b.debitDiffere === false ? 'Dernier débit différé à venir' : LIBELLE_DIFFERE}</span><input name="differe" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
    <p class="aide">${b.debitDiffere === false ? AIDE_DIFFERE_FINAL : AIDE_DIFFERE}</p>` : ''}
    <div class="synthese calcul-stock">
      ${ligne('Sur tes comptes', 'data-v="comptes"')}
      ${dd ? ligne('− Débit différé à venir', 'data-v="dd"') : ''}
      ${ligne('Stock réel', 'data-v="reel"', '—', 'forte')}
      ${ligne(`Stock Envelop<small>début ${euros(p.stockDebut)} ${p.resultat < 0 ? '−' : '+'} résultat ${euros(Math.abs(p.resultat))}</small>`, '', euros(p.stockCalcule))}
      ${ligne('Écart', 'data-v="ecart"', '—', 'forte')}
    </div>
    <label class="coche"><input type="checkbox" name="passer"> Je ne vérifie pas ce mois-ci</label>
    <div class="verdict" data-verdict hidden></div>
    <p class="aide">${nomMois(p.mois)} passera en lecture seule. ${nbRec} opération${nbRec > 1 ? 's' : ''} récurrente${nbRec > 1 ? 's' : ''} ${nbRec > 1 ? 'seront reportées' : 'sera reportée'}, et chaque enveloppe garde sa 🌰.</p>
    <div class="actions">
      <button class="btn btn-second" data-b="annuler">Annuler</button>
      <button class="btn btn-principal" data-b="valider" disabled>Basculer</button>
    </div>`, (f) => {
    const valider = f.querySelector('[data-b=valider]');
    const annuler = f.querySelector('[data-b=annuler]');
    const verdict = f.querySelector('[data-verdict]');
    const reel = f.querySelector('[name=reel]');
    const differeInput = f.querySelector('[name=differe]');
    const passer = f.querySelector('[name=passer]');
    const calcul = f.querySelector('.calcul-stock');
    const afficher = (cle, v, opts) => { const el = f.querySelector(`[data-v="${cle}"]`); if (el) el.textContent = v == null ? '—' : euros(v, opts); };
    let stockReel = null;
    let differe = 0;
    const maj = () => {
      reel.disabled = passer.checked;
      if (differeInput) differeInput.disabled = passer.checked;
      calcul.hidden = passer.checked;
      valider.textContent = 'Basculer';
      annuler.textContent = 'Annuler';
      if (passer.checked) {
        stockReel = null;
        verdict.hidden = true;
        valider.disabled = false;
        return;
      }
      const v = reel.value.trim() === '' ? null : C.lireMontant(reel.value);
      // Le débit différé n'est jamais prérempli : il doit être saisi (0 accepté).
      const d = !differeInput ? 0 : differeInput.value.trim() === '' ? null : C.lireMontant(differeInput.value);
      differeInput?.closest('.champ').classList.toggle('erreur', differeInput.value.trim() !== '' && d == null);
      stockReel = v;
      differe = Math.abs(d ?? 0);
      afficher('comptes', v);
      afficher('dd', d == null ? null : -differe);
      const pret = v != null && d != null;
      afficher('reel', pret ? v - differe : null);
      valider.disabled = !pret;
      if (!pret) { afficher('ecart', null); verdict.hidden = true; return; }
      const ecart = v - differe - p.stockCalcule;
      afficher('ecart', ecart, { signe: true });
      verdictEcart(verdict, ecart, { apres: `Si tu bascules quand même, l'écart va dans le Surplus : ${nomMois(p.suivant).toLowerCase()} partira de ton stock réel.` });
      if (ecart) { valider.textContent = 'Basculer quand même'; annuler.textContent = 'Corriger d\'abord'; }
    };
    reel.addEventListener('input', maj);
    differeInput?.addEventListener('input', maj);
    passer.addEventListener('change', maj);
    setTimeout(() => reel.focus(), 60);
    f.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-b]')?.dataset.b;
      if (a === 'annuler') return fermer();
      if (a !== 'valider' || valider.disabled) return;
      S.basculer(b, { stockReel: passer.checked ? null : stockReel, differe: passer.checked ? 0 : differe });
      fermer();
      aller(`#/b/${b.id}`);
      route();
      proposerExportMensuel(p.suivant);
    });
  });
}

function alerte(texte) {
  ouvrir(`<h2>Envelop</h2><p>${texte}</p><div class="actions"><button class="btn btn-principal" data-r>OK</button></div>`, (f) => {
    f.querySelector('[data-r]').addEventListener('click', fermer);
  });
}

// --- Accès : code de verrouillage, migration de l'ancien format ------------------

function vueAcces() {
  const st = S.statut();
  document.querySelector('.toast')?.remove();
  document.body.classList.remove('fige');
  couche.hidden = true;
  if (st === 'migration') return vueMigration();
  if (st === 'verrouille') return vueCode();
  return vueNouveauCode();
}

// --- Code à 6 chiffres : pavé numérique mélangé ------------------------------------

const melanger = (t) => {
  const a = [...t];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Affiche un pavé numérique dans `cible` ; les chiffres changent de place à chaque affichage.
function pave(cible, { titre, texte = '', surComplet, bas = '' }) {
  let saisie = '';
  const dessiner = (message = texte, erreur = false) => {
    const ch = melanger(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    const touches = [...ch.slice(0, 9), '', ch[9], '⌫'];
    cible.innerHTML = `
      <div class="pave-tete"><div class="cadenas">🔒</div><h2>${titre}</h2>
        <p class="${erreur ? 'message-erreur' : 'pave-texte'}">${message}</p>
        <div class="points">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < saisie.length ? 'plein' : ''}"></i>`).join('')}</div></div>
      <div class="pave">${touches.map((t) => (t === '' ? '<span></span>' : `<button type="button" class="touche${t === '⌫' ? ' effacer' : ''}" data-t="${t}" aria-label="${t === '⌫' ? 'Effacer' : t}">${t}</button>`)).join('')}</div>
      ${bas}`;
  };
  const majPoints = () => cible.querySelectorAll('.points i').forEach((p, i) => p.classList.toggle('plein', i < saisie.length));
  cible.onclick = async (ev) => {
    const t = ev.target.closest('[data-t]')?.dataset.t;
    if (!t || saisie.length >= 6 && t !== '⌫') return;
    if (t === '⌫') { saisie = saisie.slice(0, -1); return majPoints(); }
    saisie += t;
    majPoints();
    if (saisie.length === 6) {
      const code = saisie;
      cible.querySelector('.pave').classList.add('attente');
      const res = await surComplet(code);
      saisie = '';
      if (res) dessiner(res.message, res.erreur);
    }
  };
  dessiner();
  return { redessiner: dessiner };
}

const codeTropSimple = (c) => /^(\d)\1{5}$/.test(c) || '0123456789'.includes(c) || '9876543210'.includes(c);

function lienOubli() {
  return '<button type="button" class="lien" data-action-acces="oubli">Code oublié ?</button>';
}

function vueCode() {
  app.innerHTML = `<header class="entete"><h1><span class="sur-titre">Envelop</span>Déverrouiller</h1></header>
    <section class="carte acces" data-pave></section>`;
  pave(app.querySelector('[data-pave]'), {
    titre: 'Ton code',
    texte: 'Les chiffres changent de place à chaque fois.',
    bas: lienOubli(),
    surComplet: async (c) => {
      const r = await S.deverrouillerCode(c);
      if (r.ok) { route(); return null; }
      if (r.pause) return { message: `Trop d'essais. Réessaie dans ${r.pause} s.`, erreur: true };
      return { message: r.restants ? `Code incorrect. Encore ${r.restants} essai${r.restants > 1 ? 's' : ''} avant une pause.` : 'Code incorrect.', erreur: true };
    },
  });
}

// Choix du code en deux saisies : premier lancement, ou changement depuis les Réglages.
function choisirCode(cible, { titre = 'Choisis ton code', texte, bas = '', fin }) {
  let premier = null;
  pave(cible, {
    titre,
    texte,
    bas,
    surComplet: async (c) => {
      if (!premier) {
        if (codeTropSimple(c)) return { message: 'Trop simple : évite les suites et les chiffres répétés.', erreur: true };
        premier = c;
        cible.querySelector('h2').textContent = 'Confirme ton code';
        return { message: 'Tape-le une seconde fois.' };
      }
      if (c !== premier) {
        premier = null;
        cible.querySelector('h2').textContent = titre;
        return { message: 'Les deux codes diffèrent. Recommence.', erreur: true };
      }
      await S.definirCode(c);
      fin();
      return null;
    },
  });
}

function vueNouveauCode() {
  app.innerHTML = `<header class="entete"><h1><span class="sur-titre">Envelop</span>Bienvenue</h1></header>
    <section class="carte acces" data-pave></section>`;
  choisirCode(app.querySelector('[data-pave]'), {
    texte: '6 chiffres pour ouvrir Envelop sur ce téléphone. Il te sera demandé à chaque ouverture.',
    fin: () => route(),
  });
}

function fenetreCode() {
  ouvrir('<div data-pave></div><button class="btn btn-large lien" data-r="annuler">Annuler</button>', (f) => {
    f.querySelector('[data-r=annuler]').addEventListener('click', fermer);
    choisirCode(f.querySelector('[data-pave]'), {
      titre: 'Nouveau code',
      texte: '6 chiffres, à la place de l\'ancien.',
      fin: () => { fermer(); toast('Code changé.'); },
    });
  });
}

// Ancien format chiffré : une dernière ouverture, puis tout passe en clair.
let migrationParMotDePasse = false;
function vueMigration() {
  if (S.migrationParCode() && !migrationParMotDePasse) {
    app.innerHTML = `<header class="entete"><h1><span class="sur-titre">Envelop</span>Déverrouiller</h1></header>
      <section class="carte acces" data-pave></section>`;
    pave(app.querySelector('[data-pave]'), {
      titre: 'Ton code',
      texte: 'Une dernière fois avec ton code actuel : ensuite, plus aucun mot de passe.',
      bas: '<button type="button" class="lien" data-action-acces="ancien-mdp">Utiliser mon ancien mot de passe</button>' + lienOubli(),
      surComplet: async (c) => {
        if (await S.migrerAvecCode(c)) { route(); toast('C\'est fait : plus de chiffrement, seulement ton code.'); return null; }
        return { message: 'Code incorrect.', erreur: true };
      },
    });
    return;
  }
  app.innerHTML = `
    <header class="entete"><h1><span class="sur-titre">Envelop</span>Déverrouiller</h1></header>
    <form class="carte acces" data-form="migration">
      <div class="cadenas">🔒</div>
      <p>Une dernière fois avec ton ancien mot de passe : ensuite, plus aucun mot de passe, seulement un code à 6 chiffres.</p>
      <label class="champ"><span>Ancien mot de passe</span><input name="mdp" type="password" autocomplete="current-password" required></label>
      <p class="message-erreur" data-erreur hidden>Mot de passe incorrect.</p>
      <button class="btn btn-principal btn-large">Déverrouiller</button>
      ${lienOubli()}
    </form>`;
}

app.addEventListener('submit', async (ev) => {
  const form = ev.target.closest('[data-form=migration]');
  if (!form) return;
  ev.preventDefault();
  const bouton = form.querySelector('.btn-principal');
  bouton.disabled = true;
  bouton.textContent = 'Vérification…';
  if (await S.migrerAvecMotDePasse(form.querySelector('[name=mdp]').value)) {
    // Données ouvertes et passées en clair : reste à choisir le code de verrouillage.
    app.innerHTML = `<header class="entete"><h1><span class="sur-titre">Envelop</span>Ton code</h1></header>
      <section class="carte acces" data-pave></section>`;
    choisirCode(app.querySelector('[data-pave]'), {
      texte: 'Dernière étape : 6 chiffres pour ouvrir Envelop sur ce téléphone.',
      fin: () => { route(); toast('C\'est fait : plus de chiffrement, seulement ton code.'); },
    });
    return;
  }
  form.querySelector('[data-erreur]').hidden = false;
  bouton.disabled = false;
  bouton.textContent = 'Déverrouiller';
});

app.addEventListener('click', async (ev) => {
  const acces = ev.target.closest('[data-action-acces]')?.dataset.actionAcces;
  if (acces === 'ancien-mdp') { migrationParMotDePasse = true; return route(); }
  if (acces !== 'oubli') return;
  ouvrir(`<h2>Code oublié</h2>
    <p>Le code ne peut pas être retrouvé. Tu peux tout effacer sur ce téléphone, choisir un nouveau code, puis restaurer ton dernier export (Réglages, « Restaurer depuis un export »).</p>
    <label class="champ"><span>Pour confirmer, tape EFFACER</span><input name="conf" autocomplete="off"></label>
    <div class="actions"><button class="btn btn-second" data-r="0">Annuler</button><button class="btn btn-danger" data-r="1">Tout effacer</button></div>`, (f) => {
    f.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (r === '0') return fermer();
      if (r === '1' && f.querySelector('[name=conf]').value.trim().toUpperCase() === 'EFFACER') {
        S.toutEffacer();
        fermer();
        route();
      }
    });
  });
});

// Verrouillage automatique après 5 minutes en arrière-plan.
let cacheLe = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cacheLe = Date.now(); return; }
  if (cacheLe && Date.now() - cacheLe > 5 * 60 * 1000 && S.statut() === 'ouvert' && !S.correctionEnCours()) {
    S.verrouiller();
    route();
  }
});

// --- Sauvegarde ------------------------------------------------------------------

function joursDepuis(iso) {
  return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 864e5) : null;
}

const ilYA = (j) => (j === 0 ? 'aujourd\'hui' : j === 1 ? 'hier' : `il y a ${j} jours`);

function rappelSauvegarde() {
  const r = S.reglages();
  if (!r.rappelJours || !S.bases().length) return '';
  if (r.rappelApres && new Date(r.rappelApres) > new Date()) return '';
  const j = joursDepuis(r.derniereSauvegarde);
  if (j !== null && j < r.rappelJours) return '';
  const texte = j === null ? 'Aucun export de tes données pour l\'instant.' : `Dernier export de tes données ${ilYA(j)}.`;
  return `<div class="bandeau bandeau-action">${texte}
    <div class="actions" style="margin:0"><button class="btn btn-second" data-action="plus-tard">Plus tard</button><button class="btn btn-principal" data-action="sauvegarder">📦 Exporter</button></div></div>`;
}

// Menu de partage du téléphone (Proton Drive, Drive…) ; téléchargement si refusé ou indisponible.
// Renvoie false si l'utilisateur a fermé le partage sans choisir.
async function partager(fichiers, titre) {
  const telecharger = () => fichiers.forEach((f, i) => setTimeout(() => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }, i * 400));
  if (navigator.canShare?.({ files: fichiers })) {
    try {
      await navigator.share({ files: fichiers, title: titre });
      return true;
    } catch (e) {
      if (e?.name === 'AbortError') return false;
    }
  }
  telecharger();
  return true;
}

async function sauvegarder() {
  try {
    const fichier = new File([S.texteExport()], S.nomSauvegarde(), { type: 'text/plain' });
    if (!(await partager([fichier], 'Export Envelop'))) return;
    S.noterSauvegarde();
    toast('Export créé : toutes tes données, dans un seul fichier.');
    route();
  } catch (e) {
    alerte(`L'export n'a pas pu être fait : ${esc(e?.message || e)}`);
  }
}

function choisirFichier(accept = '.txt,.json,text/plain,application/json') {
  return new Promise((ok) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => ok(input.files[0] || null));
    input.click();
  });
}

function demanderMotDePasse(titre, texte) {
  return new Promise((ok) => {
    ouvrir(`<h2>${titre}</h2><p>${texte}</p>
      <label class="champ"><span>Mot de passe</span><input name="mdp" type="password" autocomplete="off"></label>
      <div class="actions"><button class="btn btn-second" data-r="0">Annuler</button><button class="btn btn-principal" data-r="1">Valider</button></div>`, (f) => {
      setTimeout(() => f.querySelector('[name=mdp]').focus(), 60);
      f.addEventListener('click', (e) => {
        const r = e.target.closest('[data-r]')?.dataset.r;
        if (!r) return;
        const v = f.querySelector('[name=mdp]').value;
        fermer();
        ok(r === '1' ? v : null);
      });
    });
  });
}

async function restaurerDepuisFichier() {
  const fichier = await choisirFichier();
  if (!fichier) return;
  const texte = await fichier.text();
  let lu;
  try {
    lu = await S.lireSauvegarde(texte);
  } catch (e) {
    if (!(e instanceof S.MotDePasseRequis)) return alerte(esc(e.message));
    const mdp = await demanderMotDePasse('Mot de passe du fichier', 'Cette ancienne sauvegarde est chiffrée : saisis le mot de passe qui la protégeait à l\'époque.');
    if (mdp == null) return;
    try { lu = await S.lireSauvegarde(texte, mdp); } catch (e2) { return alerte(esc(e2.message)); }
  }
  const actuelles = new Set(S.bases().map((b) => b.id));
  const liste = lu.contenu.bases.map((b) => `<li>${esc(b.icone)} ${esc(b.nom)} · ${b.mois.length} mois${actuelles.has(b.id) ? ' <span class="badge">déjà sur l\'appareil</span>' : ''}</li>`).join('');
  const date = lu.le ? new Date(lu.le).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }) : 'date inconnue';
  ouvrir(`<h2>Restaurer depuis un export</h2>
    <p>Sauvegarde du ${date}, ${lu.contenu.bases.length} base${lu.contenu.bases.length > 1 ? 's' : ''} :</p>
    <ul class="liste-simple">${liste || '<li>Aucune base</li>'}</ul>
    <p class="aide">Une copie de tes données actuelles est faite avant, pour pouvoir revenir en arrière.</p>
    <button class="btn btn-second btn-large" data-r="ajouter">Ajouter seulement les bases absentes</button>
    <button class="btn btn-danger btn-large" data-r="remplacer" style="margin-top:10px">Remplacer toutes mes données</button>
    <button class="btn btn-large lien" data-r="annuler" style="margin-top:6px">Annuler</button>`, (f) => {
    f.addEventListener('click', async (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (!r) return;
      if (r === 'annuler') return fermer();
      if (r === 'remplacer' && !(await confirmer({ titre: 'Remplacer toutes tes données ?', texte: 'Les bases actuelles seront remplacées par celles du fichier. Une copie est faite avant.', bouton: 'Remplacer' }))) return;
      const res = await S.restaurer(lu.contenu, r);
      fermer();
      aller('#/');
      route();
      toast(r === 'remplacer' ? 'Données remplacées par celles de l\'export.' : `${res.ajoutees.length} base(s) ajoutée(s), ${res.ignorees.length} déjà présente(s).`, () => S.restaurerCopie(0).then(route));
    });
  });
}

// --- Réglages ---------------------------------------------------------------------

async function vueReglages() {
  const r = S.reglages();
  const j = joursDepuis(r.derniereSauvegarde);
  const dossier = await S.etatDossier().catch(() => ({ etat: 'impossible' }));
  const copies = S.copies();
  const ligneDossier = {
    impossible: '',
    aucun: `<button class="ligne" data-reg="dossier"><span class="ligne-corps"><div class="ligne-nom">Sauvegarde automatique dans un dossier</div><div class="ligne-detail">Sur PC : un dossier synchronisé par Proton Drive ou Drive</div></span><span class="chevron">${ICONES.chevron}</span></button>`,
    granted: `<button class="ligne" data-reg="oublier-dossier"><span class="ligne-corps"><div class="ligne-nom">Dossier : ${esc(dossier.nom || '')}</div><div class="ligne-detail">Sauvegarde automatique active · toucher pour l'arrêter</div></span></button>`,
    prompt: `<button class="ligne" data-reg="reautoriser"><span class="ligne-corps"><div class="ligne-nom">Dossier : ${esc(dossier.nom || '')}</div><div class="ligne-detail negatif">En pause · toucher pour réautoriser</div></span></button>`,
    denied: `<button class="ligne" data-reg="dossier"><span class="ligne-corps"><div class="ligne-nom">Dossier refusé</div><div class="ligne-detail">Toucher pour en choisir un autre</div></span></button>`,
  }[dossier.etat] || '';
  app.innerHTML = `
    <header class="entete"><a class="btn-icone" href="#/" aria-label="Retour">${ICONES.retour}</a><h1><span class="sur-titre">Envelop</span>Réglages</h1></header>
    <section class="carte"><h2 class="carte-titre">Export</h2><div class="liste">
      <button class="ligne" data-action="sauvegarder"><span class="ligne-corps"><div class="ligne-nom">📦 Exporter toutes mes données</div><div class="ligne-detail">${j === null ? 'Jamais exporté' : `Dernier export : ${ilYA(j)}`} · un seul fichier, complet et lisible</div></span><span class="chevron">${ICONES.chevron}</span></button>
      <button class="ligne" data-reg="restaurer"><span class="ligne-corps"><div class="ligne-nom">Restaurer depuis un export</div><div class="ligne-detail">Ajouter des bases ou tout remplacer</div></span><span class="chevron">${ICONES.chevron}</span></button>
      ${ligneDossier}
      <label class="ligne"><span class="ligne-corps"><div class="ligne-nom">Rappel</div></span>
        <select data-reg-rappel class="select-court">${[0, 3, 7, 14, 30].map((n) => `<option value="${n}" ${n === r.rappelJours ? 'selected' : ''}>${n ? `tous les ${n} jours` : 'jamais'}</option>`).join('')}</select></label>
    </div></section>
    <section class="carte"><h2 class="carte-titre">Copies automatiques</h2><div class="liste">
      ${copies.map((c, i) => `<button class="ligne" data-reg="copie" data-i="${i}"><span class="ligne-corps"><div class="ligne-nom">${esc(c.raison)}</div><div class="ligne-detail">${new Date(c.le).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</div></span><span class="badge">Restaurer</span></button>`).join('') || '<div class="vide">Aucune copie. Une copie est faite avant chaque import, correction ou suppression de base.</div>'}
    </div></section>
    <section class="carte"><h2 class="carte-titre">Sécurité</h2><div class="liste">
      <button class="ligne" data-reg="code"><span class="ligne-corps"><div class="ligne-nom">Changer le code à 6 chiffres</div><div class="ligne-detail">Pavé numérique mélangé, demandé à chaque ouverture</div></span><span class="chevron">${ICONES.chevron}</span></button>
      <button class="ligne" data-reg="verrouiller"><span class="ligne-corps"><div class="ligne-nom">Verrouiller maintenant</div><div class="ligne-detail">Verrouillage automatique après 5 minutes en arrière-plan</div></span></button>
    </div></section>`;
}

app.addEventListener('change', (ev) => {
  if (!ev.target.matches('[data-reg-rappel]')) return;
  const n = Number(ev.target.value);
  S.modifier((e) => { e.reglages.rappelJours = n; });
});

app.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-reg]');
  if (!el) return;
  const a = el.dataset.reg;
  try {
    if (a === 'restaurer') return restaurerDepuisFichier();
    if (a === 'dossier') { await S.choisirDossier(); toast('Sauvegarde automatique activée.'); return route(); }
    if (a === 'reautoriser') { await S.reautoriserDossier(); return route(); }
    if (a === 'oublier-dossier') {
      if (await confirmer({ titre: 'Arrêter la sauvegarde automatique ?', texte: 'Les fichiers déjà enregistrés dans le dossier restent en place.', bouton: 'Arrêter', danger: false })) { await S.oublierDossier(); route(); }
      return;
    }
    if (a === 'verrouiller') { S.verrouiller(); return route(); }
    if (a === 'copie') {
      const c = S.copies()[Number(el.dataset.i)];
      const ok = await confirmer({ titre: 'Restaurer cette copie ?', texte: `Tes données reviendront à leur état du ${new Date(c.le).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })} (${esc(c.raison.toLowerCase())}). Une copie de l'état actuel est faite avant.`, bouton: 'Restaurer', danger: false });
      if (ok) { await S.restaurerCopie(Number(el.dataset.i)); toast('Copie restaurée.'); route(); }
      return;
    }
    if (a === 'code') return fenetreCode();
  } catch (e) {
    if (e?.name !== 'AbortError') alerte(esc(e?.message || e));
  }
});

// --- Message temporaire avec « Annuler » ----------------------------------------

let minuterieToast = null;
function toast(texte, annuler) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${esc(texte)}</span>${annuler ? '<button>Annuler</button>' : ''}`;
  t.querySelector('button')?.addEventListener('click', async () => { t.remove(); await annuler(); });
  document.body.append(t);
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => t.remove(), annuler ? 9000 : 4000);
}

// --- Mode correction d'un mois passé ---------------------------------------------

async function demarrerCorrection(b, m) {
  const ok = await confirmer({
    titre: `Corriger ${nomMois(m)} ?`,
    texte: 'Les opérations de ce mois, ses charges fixes et ses revenus deviennent modifiables. Les saisies des mois suivants ne sont jamais touchées ; seules les 🌰 qui en découlent seront recalculées. Une copie est faite avant, et tu verras l\'effet avant de valider.',
    bouton: 'Commencer la correction',
    danger: false,
  });
  if (!ok) return;
  await S.commencerCorrection(b, m, `Avant correction de ${nomMois(m).toLowerCase()}`);
  route();
}

// Juste après la bascule : un export complet, pour démarrer chaque mois avec une sauvegarde.
// (Le partage doit partir d'un toucher : d'où cette fenêtre avec son bouton.)
function proposerExportMensuel(mois) {
  ouvrir(`<h2>Bienvenue en ${nomMois(mois).toLowerCase()} !</h2>
    <p>C'est le bon moment pour exporter toutes tes données. Choisis Proton Drive dans le menu de partage, et ton début de mois est sauvegardé.</p>
    <div class="actions"><button class="btn btn-second" data-r="0">Plus tard</button><button class="btn btn-principal" data-r="1">📦 Exporter</button></div>`, (f) => {
    f.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (r === '0') fermer();
      if (r === '1') { fermer(); sauvegarder(); }
    });
  });
}

function fenetreFinCorrection(b) {
  const c = S.correctionEnCours();
  const courant = S.moisCourant(b);
  const avant = C.calculMois(c.avant, courant);
  const apres = C.calculMois(b, courant);
  const nbMois = b.mois.filter((x) => x > c.mois).length;
  const diffs = apres.enveloppes.map((e) => {
    const a = avant.enveloppes.find((x) => x.env.id === e.env.id);
    return { env: e.env, d: e.direct - (a ? a.direct : 0) };
  }).filter((x) => x.d !== 0);
  const resAvant = C.calculMois(c.avant, c.mois).resultat;
  const resApres = C.calculMois(b, c.mois).resultat;
  const lignes = diffs.map((x) => `<li>${esc(x.env.icone)} ${esc(x.env.nom)} : 🌰 <b class="${x.d < 0 ? 'negatif' : ''}">${euros(x.d, { signe: true })}</b>${nbMois ? ` sur ${nbMois + 1} mois` : ''}</li>`).join('');
  ouvrir(`<h2>Terminer la correction de ${nomMois(c.mois)}</h2>
    ${lignes ? `<p>Effet sur les 🌰, jusqu'à ${nomMois(courant)} :</p><ul class="liste-simple">${lignes}</ul>` : '<p>Aucun effet sur les 🌰.</p>'}
    ${resAvant !== resApres ? `<p>Résultat de ${nomMois(c.mois)} : ${euros(resAvant, { signe: true })} → <b>${euros(resApres, { signe: true })}</b>.</p>` : ''}
    <div class="actions"><button class="btn btn-danger" data-r="annuler">Annuler mes modifications</button><button class="btn btn-principal" data-r="valider">Valider</button></div>
    <button class="btn btn-large lien" data-r="continuer" style="margin-top:6px">Continuer à corriger</button>`, (f) => {
    f.addEventListener('click', (e) => {
      const r = e.target.closest('[data-r]')?.dataset.r;
      if (!r) return;
      if (r === 'continuer') return fermer();
      S.terminerCorrection(r === 'valider');
      fermer();
      route();
      toast(r === 'valider' ? 'Correction validée.' : 'Modifications annulées.');
    });
  });
}

// --- Actions -----------------------------------------------------------------------

function baseCourante() {
  const id = location.hash.split('/')[2];
  return id ? S.base(id) : null;
}

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const b = baseCourante();
  const { action, id, cible } = el.dataset;
  switch (action) {
    case 'nouvelle-base': return fenetreBase(null);
    case 'reglages': return aller('#/reglages');
    case 'sauvegarder': return sauvegarder();
    case 'plus-tard': S.modifier((e) => { e.reglages.rappelApres = new Date(Date.now() + 864e5).toISOString(); }); return route();
    case 'corriger': return demarrerCorrection(b, el.dataset.mois);
    case 'fin-correction': return fenetreFinCorrection(b);
    case 'demo': { const d = S.creerDemo(); return aller(`#/b/${d.id}`); }
    case 'menu-base': return fenetreBase(b);
    case 'menu-mois': return fenetreMenu(b);
    case 'bascule': return fenetreBascule(b);
    case 'recalage': return supprimerRecalage(b, b.operations.find((o) => o.id === id));
    case 'nouvelle-enveloppe': return fenetreEnveloppe(b, null);
    case 'modifier-enveloppe': return fenetreEnveloppe(b, id);
    case 'nouvelle-op': return fenetreOperation(b, { cible, mois: el.dataset.mois });
    case 'modifier-op': return fenetreOperation(b, { op: b.operations.find((o) => o.id === id) });
    case 'reorganiser': reorganiser = !reorganiser; return route();
    case 'monter': S.deplacerEnveloppe(b, id, -1); return route();
    case 'descendre': S.deplacerEnveloppe(b, id, 1); return route();
    case 'enregistrer-plafonds': {
      let erreur = false;
      let total = 0;
      app.querySelectorAll('[data-plafond]').forEach((input) => {
        const v = input.value.trim() === '' ? 0 : C.lireMontant(input.value);
        input.style.borderColor = v == null ? 'var(--baisse)' : '';
        if (v == null) erreur = true;
        else total += Math.abs(v);
      });
      if (erreur) return;
      const mc = S.moisCourant(b);
      const surplus = C.revenusDuMois(b, mc) - C.incompressibleDuMois(b, mc) - total;
      if (surplus < 0) {
        const msg = document.getElementById('erreur-plafonds');
        msg.textContent = `Ces plafonds dépassent tes revenus de ${euros(-surplus)}. Baisse-en un, ou ajoute un revenu dans Fixes.`;
        msg.hidden = false;
        return;
      }
      app.querySelectorAll('[data-plafond]').forEach((input) => {
        const v = Math.abs(input.value.trim() === '' ? 0 : C.lireMontant(input.value));
        if (v !== C.plafond(b, input.dataset.plafond, S.moisCourant(b))) S.definirPlafond(b, input.dataset.plafond, v);
      });
      return aller(`#/b/${b.id}`);
    }
    default:
  }
});

app.addEventListener('input', (ev) => {
  if (!ev.target.matches('[data-plafond]')) return;
  let total = 0;
  app.querySelectorAll('[data-plafond]').forEach((i) => { total += Math.abs(C.lireMontant(i.value) ?? 0); });
  const t = document.getElementById('total-plafonds');
  if (t) t.textContent = `− ${euros(total)}`;
  const bloc = app.querySelector('[data-revenus]');
  const sp = document.getElementById('surplus-plafonds');
  if (bloc && sp) {
    const v = Number(bloc.dataset.revenus) - Number(bloc.dataset.fixes) - total;
    sp.textContent = euros(v);
    sp.classList.toggle('negatif', v < 0);
  }
  document.getElementById('erreur-plafonds')?.setAttribute('hidden', '');
});

// --- Démarrage ---------------------------------------------------------------------

route();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
