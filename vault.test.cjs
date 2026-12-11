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