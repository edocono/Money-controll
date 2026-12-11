const test = require('node:test');
const assert = require('node:assert/strict');
require('./statistics.js');

const today = '2026-03-15';
const state = {
  exp: [
    { d: '2026-01-05', m: '2026-01', k: 3, a: 300, c: 'Auto' },
    { d: '2026-01-10', m: '2026-01', k: 1, a: 1000, c: 'Entrate', i: 1 },
    { d: '2026-03-20', m: '2026-03', k: 1, a: 70, c: 'Casa' },
    { d: '2025-01-05', m: '2025-01', k: 1, a: 200, c: 'Auto' },
    { d: '2025-01-10', m: '2025-01', k: 1, a: 900, c: 'Entrate', i: 1 }
  ],
  rec: [{ m: '2026-02', t: '2026-03', a: 50, c: 'Casa' }]
};

test('competenza ripartisce le spese e include le ricorrenze', () => {
  const january = SpeseStatistics.month(state, 2026 * 12, 'competenza', today);
  const february = SpeseStatistics.month(state, 2026 * 12 + 1, 'competenza', today);
  assert.equal(january.saving, 900);
  assert.equal(february.expense, 150);
});

test('cassa usa la data e separa ricorrenze e pagamenti futuri', () => {
  const january = SpeseStatistics.month(state, 2026 * 12, 'cassa', today);
  const march = SpeseStatistics.month(state, 2026 * 12 + 2, 'cassa', today);
  assert.equal(january.saving, 700);
  assert.equal(march.expense, 0);
  assert.equal(march.plannedExpense, 50);
  assert.equal(march.hasData, false);
});

test('la media esclude il mese corrente e i mesi senza dati', () => {
  const annual = SpeseStatistics.year(state, 2026, 'competenza', today);
  assert.equal(annual.completedCount, 2);
  assert.equal(annual.average, 375);
  assert.equal(annual.months.length, 3);
  assert.equal(SpeseStatistics.year({ exp: [], rec: [] }, 2026, 'cassa', today).average, null);
});

test('confronta solo mesi conclusi presenti in entrambi gli anni', () => {
  const comparison = SpeseStatistics.compare(state, 2026, 'competenza', today);
  assert.equal(comparison.count, 1);
  assert.equal(comparison.currentSaving, 900);
  assert.equal(comparison.previousSaving, 700);
});

test('le eccezioni modificano o eliminano solo il mese indicato', () => {
  const recurring = { m: '2026-01', a: 100, c: 'Casa', exceptions: { '2026-02': { a: 150, c: 'Auto', i: 0 }, '2026-03': null } };
  assert.equal(SpeseStatistics.month({rec:[recurring]}, 2026 * 12, 'competenza', today).expense, 100);
  assert.equal(SpeseStatistics.month({rec:[recurring]}, 2026 * 12 + 1, 'competenza', today).categories.Auto, 150);
  assert.equal(SpeseStatistics.month({rec:[recurring]}, 2026 * 12 + 2, 'competenza', today).hasData, false);
  assert.equal(SpeseStatistics.month({rec:[recurring]}, 2026 * 12 + 1, 'cassa', today).plannedExpense, 150);
});

test('il saldo iniziale contabilizza modifiche del giorno senza duplicare quelle gia incluse', () => {
  const expenses = [{id:1,d:'2026-03-15',a:20,i:0},{id:2,d:'2026-03-15',a:30,i:0}];
  const account = {setup:{bal:1000,dt:'2026-03-15',baseline:[{id:1,value:-20}]},exp:expenses,rec:[]};
  assert.equal(SpeseStatistics.balance(account,today),970);
  account.exp[0].a=25;
  assert.equal(SpeseStatistics.balance(account,today),965);
  account.exp.shift();
  assert.equal(SpeseStatistics.balance(account,today),990);
  delete account.setup.baseline;
  assert.equal(SpeseStatistics.balance(account,today),1000);
});

test('il saldo applica le eccezioni delle ricorrenze dopo il mese iniziale', () => {
  const account = {setup:{bal:1000,dt:'2026-01-31',baseline:[]},exp:[],rec:[{m:'2026-02',a:100,c:'Casa',exceptions:{'2026-02':{a:150},'2026-03':null}}]};
  assert.equal(SpeseStatistics.balance(account,today),850);
});