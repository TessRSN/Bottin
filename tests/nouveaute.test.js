const test = require('node:test');
const assert = require('node:assert');
const { fauxModule } = require('./aides/reponse');

const ilYA = (jours) => new Date(Date.now() - jours * 86400000).toISOString();
const jourIlYA = (jours) => ilYA(jours).slice(0, 10);

test('« nouveau » : 30 jours à partir de l\'approbation, jamais à partir de la demande', () => {
  const { nouveauteOf } = require('../lib/nouveaute');
  // Demande ancienne, approuvée hier : nouveau.
  assert.strictEqual(nouveauteOf({ creeLe: ilYA(45), approuveLe: jourIlYA(1) }), 'nouveau');
  assert.strictEqual(nouveauteOf({ creeLe: ilYA(45), approuveLe: jourIlYA(29) }), 'nouveau');
  assert.strictEqual(nouveauteOf({ creeLe: ilYA(45), approuveLe: jourIlYA(31) }), '');
  // Demande récente mais sans date d'approbation : pas de mention.
  assert.strictEqual(nouveauteOf({ creeLe: ilYA(2), approuveLe: null }), '');
  assert.strictEqual(nouveauteOf({ creeLe: ilYA(2) }), '');
  assert.strictEqual(nouveauteOf({ approuveLe: 'pas une date' }), '');
});

test('« maj » : 15 jours à partir de la modification, et « nouveau » passe avant', () => {
  const { nouveauteOf } = require('../lib/nouveaute');
  assert.strictEqual(nouveauteOf({ profilModifie: ilYA(14) }), 'maj');
  assert.strictEqual(nouveauteOf({ profilModifie: ilYA(16) }), '');
  assert.strictEqual(nouveauteOf({ approuveLe: jourIlYA(20), profilModifie: ilYA(1) }), 'nouveau');
  assert.strictEqual(nouveauteOf({ approuveLe: jourIlYA(40), profilModifie: ilYA(1) }), 'maj');
});

test('le courriel d\'acceptation marqué envoyé note aussi la date d\'approbation, lue ensuite dans la fiche', async () => {
  const ecritures = [];
  fauxModule(require.resolve('@notionhq/client'), { Client: class { constructor() { this.pages = { update: async (a) => { ecritures.push(a); } }; } } });
  delete require.cache[require.resolve('../lib/notion')];
  const notion = require('../lib/notion');
  await notion.markAcceptanceEmailSent('fiche-1');
  assert.strictEqual(ecritures.length, 1);
  assert.strictEqual(ecritures[0].page_id, 'fiche-1');
  const jour = new Date().toISOString().slice(0, 10);
  assert.strictEqual(ecritures[0].properties["Email d'acceptation envoyé"].checkbox, true);
  assert.strictEqual(ecritures[0].properties['Approuvé le'].date.start, jour);
  // Les deux ans d'adhésion partent de l'approbation.
  assert.strictEqual(ecritures[0].properties["Date de début d'adhésion"].date.start, jour);
  assert.strictEqual(ecritures[0].properties['Date de renouvellement'].date.start, (Number(jour.slice(0, 4)) + 2) + jour.slice(4).replace('02-29', '02-28'));
  // Première adhésion : écrite à la première approbation, jamais par-dessus une date existante.
  assert.strictEqual(ecritures[0].properties['Membre depuis'].date.start, jour);
  assert.strictEqual(Object.keys(ecritures[0].properties).length, 5);
  await notion.markAcceptanceEmailSent('fiche-c', '2027-01-05', { dejaMembreDepuis: true });
  assert.strictEqual(ecritures[1].properties['Membre depuis'], undefined);
  assert.strictEqual(ecritures[1].properties['Approuvé le'].date.start, '2027-01-05');
  assert.strictEqual(notion.memberFromPage({ id: 'z', properties: { 'Membre depuis': { date: { start: '2024-11-24' } } } }).membreDepuis, '2024-11-24');
  await notion.markAcceptanceEmailSent('fiche-b', '2028-02-29');
  assert.strictEqual(ecritures[2].properties['Date de renouvellement'].date.start, '2030-02-28');
  const m = notion.memberFromPage({ id: 'x', created_time: '2026-11-01T00:00:00.000Z', properties: { 'Approuvé le': { date: { start: '2026-12-10' } } } });
  assert.strictEqual(m.approuveLe, '2026-12-10');
  assert.strictEqual(notion.memberFromPage({ id: 'y', properties: {} }).approuveLe, null);
  delete require.cache[require.resolve('../lib/notion')];
});

test('si la date d\'approbation ne peut pas s\'écrire, la case est cochée quand même', async () => {
  const ecritures = [];
  fauxModule(require.resolve('@notionhq/client'), { Client: class { constructor() { this.pages = { update: async (a) => { ecritures.push(a); if (a.properties['Approuvé le']) throw new Error('colonne absente'); } }; } } });
  delete require.cache[require.resolve('../lib/notion')];
  const notion = require('../lib/notion');
  const erreur = console.error; console.error = () => {};
  try { await notion.markAcceptanceEmailSent('fiche-2'); } finally { console.error = erreur; }
  assert.deepStrictEqual(ecritures[1], { page_id: 'fiche-2', properties: { "Email d'acceptation envoyé": { checkbox: true } } });
  delete require.cache[require.resolve('../lib/notion')];
});

test('« Membre depuis » : la page de profil montre le mois et l\'année, jamais le jour', () => {
  const { modalHtml } = require('../lib/public-page');
  const base = { id: 'a', prenom: 'Essai', nom: 'Personne', type: 'Régulier' };
  const avec = modalHtml({ ...base, membreDepuis: '2024-11-24' });
  assert.match(avec, /Membre depuis<\/span><span>novembre 2024</);
  assert.ok(!avec.includes('2024-11-24') && !avec.includes('24 novembre'));
  assert.ok(!modalHtml(base).includes('Membre depuis'));
  assert.ok(!modalHtml({ ...base, membreDepuis: 'n\'importe quoi' }).includes('Membre depuis'));
});
