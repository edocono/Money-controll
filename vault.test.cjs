const test = require('node:test');
const assert = require('node:assert/strict');
require('./vault.js');

const password = 'password di prova molto lunga';

test('cifra e riapre dati senza esporre il testo', async () => {
  const context = await SpeseVault.create(password);
  const envelope = await SpeseVault.seal({ note: 'spesa riservata', token: 'token-riservato' }, context);
  assert.doesNotMatch(JSON.stringify(envelope), /spesa riservata|token-riservato/);
  assert.deepEqual((await SpeseVault.open(envelope, password)).value, { note: 'spesa riservata', token: 'token-riservato' });
});

test('rifiuta password errate e dati alterati', async () => {
  const envelope = await SpeseVault.seal({ note: 'spesa' }, await SpeseVault.create(password));
  await assert.rejects(SpeseVault.open(envelope, 'una password errata'));
  const bytes = Buffer.from(envelope.data, 'base64');
  bytes[0] ^= 1;
  await assert.rejects(SpeseVault.open({ ...envelope, data: bytes.toString('base64') }, password));
  await assert.rejects(SpeseVault.open({ ...envelope, iterations: 1 }, password));
});

test('genera nonce diversi e rifiuta password troppo brevi', async () => {
  await assert.rejects(SpeseVault.create('corta'));
  const context = await SpeseVault.create(password);
  const first = await SpeseVault.seal({ value: 1 }, context);
  const second = await SpeseVault.seal({ value: 1 }, context);
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.data, second.data);
});

test('recupera un archivio privato solo tramite richieste di lettura', async () => {
  const envelope = await SpeseVault.seal({ state: { exp: [], cats: [{ n: 'Casa' }], budget: 120 } }, await SpeseVault.create(password));
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    calls.push({ url, method: options.method });
    return { status: 200, ok: true, json: async () => calls.length === 1 ? { private: true } : { sha: 'sha-test', content: Buffer.from(JSON.stringify(envelope)).toString('base64') } };
  };
  try {
    const result = await SpeseVault.recover('utente/dati', 'token-test', password, state => Array.isArray(state.exp));
    assert.equal(result.state.budget, 120);
    assert.equal(result.state.cats[0].n, 'Casa');
    assert.equal(result.sha, 'sha-test');
    assert.deepEqual(calls.map(call => call.method), ['GET', 'GET']);
  } finally { globalThis.fetch = originalFetch; }
});

test('il recupero rifiuta repository pubblici, file mancanti e password errate', async () => {
  const envelope = await SpeseVault.seal({ state: { exp: [] } }, await SpeseVault.create(password));
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ status: 200, ok: true, json: async () => ({ private: false }) });
    await assert.rejects(SpeseVault.recover('utente/dati', 'token-test', password, () => true), /pubblico/);
    let request = 0;
    globalThis.fetch = async () => ++request === 1 ? { status: 200, ok: true, json: async () => ({ private: true }) } : { status: 404, ok: false };
    await assert.rejects(SpeseVault.recover('utente/dati', 'token-test', password, () => true), /mancante/);
    request = 0;
    globalThis.fetch = async () => ++request === 1 ? { status: 200, ok: true, json: async () => ({ private: true }) } : { status: 200, ok: true, json: async () => ({ sha: 'sha-test', content: Buffer.from(JSON.stringify(envelope)).toString('base64') }) };
    await assert.rejects(SpeseVault.recover('utente/dati', 'token-test', 'password errata', () => true), /password/);
  } finally { globalThis.fetch = originalFetch; }
});