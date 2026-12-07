// Une fausse réponse HTTP, qui retient ce que le gestionnaire y écrit.
function fausseReponse() {
  const r = { statut: 200, entetes: {}, corps: undefined, fini: false };
  r.status = (code) => { r.statut = code; return r; };
  r.setHeader = (nom, valeur) => { r.entetes[String(nom).toLowerCase()] = valeur; return r; };
  r.json = (corps) => { r.corps = corps; r.fini = true; return r; };
  r.send = (corps) => { r.corps = corps; r.fini = true; return r; };
  r.end = (corps) => { if (corps !== undefined) r.corps = corps; r.fini = true; return r; };
  return r;
}

// Remplace un module par un faux (à poser avant le require du code essayé).
// « cle » est le chemin résolu par le fichier d'essai : require.resolve('../lib/notion').
function fauxModule(cle, exports) {
  require.cache[cle] = { id: cle, filename: cle, loaded: true, exports };
}

module.exports = { fausseReponse, fauxModule };
