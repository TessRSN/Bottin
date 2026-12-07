const test = require('node:test');
const assert = require('node:assert');
const { fausseReponse, fauxModule } = require('./aides/reponse');

process.env.JWT_SECRET = 'secret-des-essais';
const lectures = [];
const ecritures = [];
fauxModule(require.resolve('../lib/notion'), {
  getProfile: async (id) => { lectures.push(id); return { prenom: 'Camille', workflow: 'Nouveau' }; },
  updateProfile: async (id, data) => { ecritures.push([id, data]); },
});
const { signToken, signRenewalToken, signCampaignToken, signEmailChangeToken } = require('../lib/token');
const profile = require('../api/profile');
const jwt = require('jsonwebtoken');

const appeler = async (token, method = 'GET', body) => { const res = fausseReponse(); await profile({ method, query: { token }, headers: {}, body }, res); return res; };

test('un lien de modification ou de campagne ouvre la fiche', async () => {
  for (const token of [signToken('fiche-1', 'a@exemple.invalid'), signCampaignToken('fiche-1', 'a@exemple.invalid')]) {
    const res = await appeler(token);
    assert.strictEqual(res.statut, 200);
    assert.strictEqual(res.corps.prenom, 'Camille');
  }
  assert.strictEqual((await appeler(signToken('fiche-1', 'a@exemple.invalid'), 'POST', { themes: 'essai' })).statut, 200);
  assert.deepStrictEqual(ecritures, [['fiche-1', { themes: 'essai' }]]);
});

test('un lien d\'une autre sorte n\'ouvre pas la fiche, ni en lecture ni en écriture', async () => {
  const autres = {
    renouvellement: signRenewalToken('fiche-1', 'a@exemple.invalid'),
    'changement de courriel': signEmailChangeToken('fiche-1', 'a@exemple.invalid', 'b@exemple.invalid'),
    'sans sorte': jwt.sign({ pageId: 'fiche-1' }, process.env.JWT_SECRET, { expiresIn: '1h' }),
    'sorte inconnue': jwt.sign({ pageId: 'fiche-1', kind: 'autre' }, process.env.JWT_SECRET, { expiresIn: '1h' }),
    'sans fiche': jwt.sign({ kind: 'edit' }, process.env.JWT_SECRET, { expiresIn: '1h' }),
  };
  const avant = [lectures.length, ecritures.length];
  for (const [nom, token] of Object.entries(autres)) {
    for (const method of ['GET', 'POST']) {
      const res = await appeler(token, method, { themes: 'pirate' });
      assert.strictEqual(res.statut, 401, `${nom} ${method}`);
    }
  }
  assert.deepStrictEqual([lectures.length, ecritures.length], avant);
});
