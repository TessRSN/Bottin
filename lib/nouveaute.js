/**
 * Mention affichee sur les fiches du bottin pour mettre en avant les nouveaux
 * membres et les profils recemment mis a jour. Seule la mention est publiee,
 * jamais la date.
 *  - « nouveau » : pendant NOUVEAU_JOURS a partir de l'approbation (colonne
 *    « Approuvé le », remplie quand le courriel d'acceptation part). Pas a partir
 *    de la demande : une demande peut attendre plus d'un mois avant d'etre
 *    approuvee, et la mention etait alors deja echue le jour de la publication.
 *    Une fiche sans date d'approbation n'a pas la mention.
 *  - « maj » : pendant MAJ_JOURS a partir de la derniere modification du profil
 *    par le membre.
 * Durees choisies par Tess (15 jours chacune le 2026-11-21 ; 30 jours depuis
 * l'approbation pour « nouveau » le 2026-12-11).
 */
const NOUVEAU_JOURS = 30;
const MAJ_JOURS = 15;

function nouveauteOf(m) {
  const jours = d => { const t = d ? new Date(d).getTime() : NaN; return isNaN(t) ? Infinity : (Date.now() - t) / 86400000; };
  if (jours(m.approuveLe) <= NOUVEAU_JOURS) return 'nouveau';
  if (jours(m.profilModifie) <= MAJ_JOURS) return 'maj';
  return '';
}

module.exports = { nouveauteOf, NOUVEAU_JOURS, MAJ_JOURS };
