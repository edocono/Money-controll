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

test('la ricerca usa le date di pagamento e non duplica le spese spalmate', () => {
  const options = {fromYear:2026,toYear:2026,category:'',type:'',min:null,max:null,query:''};
  const rows = SpeseStatistics.movements(state, options);
  assert.equal(rows.filter(row => row.kind === 'movement' && row.category === 'Auto').length, 1);
  assert.equal(rows.filter(row => row.kind === 'recurring').length, 2);
  assert.equal(rows.filter(row => row.category === 'Auto')[0].amount, 300);
  assert.equal(rows.some(row => row.date.startsWith('2025')), false);
});

test('la ricerca filtra anni, categorie, importi e testo sulle ricorrenze effettive', () => {
  const account = {exp:[{id:1,d:'2025-01-02',a:20,c:'Casa',n:'Acqua'}],rec:[{id:2,m:'2025-01',t:'2026-03',a:100,c:'Casa',n:'Affitto',exceptions:{'2025-02':null,'2026-01':{a:150,c:'Auto',i:0,n:'Garage'}}}]};
  const options = {fromYear:2025,toYear:2026,category:'Auto',type:'expense',min:120,max:160,query:'gara'};
  const rows = SpeseStatistics.movements(account, options);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].date, '2026-01');
  assert.equal(rows[0].amount, 150);
  assert.equal(SpeseStatistics.movements(account,{...options,category:'',min:null,max:null,query:''}).some(row=>row.date==='2025-02'),false);
});

test('il filtro mese si applica a tutti gli anni selezionati', () => {
  const options = {fromYear:2025,toYear:2026,month:1,category:'',type:'',min:null,max:null,query:''};
  const rows = SpeseStatistics.movements(state, options);
  assert.equal(rows.length, 4);
  assert.ok(rows.every(row => row.date.slice(5, 7) === '01'));
});

test('il filtro importo e tipo usa il valore effettivo della singola spesa', () => {
  const options = {fromYear:2026,toYear:2026,category:'Auto',type:'expense',min:250,max:350,query:''};
  const rows = SpeseStatistics.movements(state, options);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].amount, 300);
  assert.equal(rows[0].months, 3);
});

test('la ricerca per competenza trova le quote nei mesi successivi al pagamento', () => {
  const options = {fromYear:2026,toYear:2026,month:2,basis:'competence',category:'Auto',type:'expense',min:null,max:null,query:''};
  const rows = SpeseStatistics.movements(state, options);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].amount, 100);
  assert.equal(rows[0].date, '2026-01-05');
  assert.equal(rows[0].index, 2026 * 12 + 1);
  assert.equal(SpeseStatistics.movements(state, {...options,basis:'payment'}).length, 0);
});

test('il filtro per importo considera i centesimi visualizzati delle quote', () => {
  const account = {exp:[{id:1,d:'2026-01-01',m:'2026-01',k:3,a:10,c:'Casa'}],rec:[]};
  const options = {fromYear:2026,toYear:2026,month:1,basis:'competence',category:'',type:'',min:3.33,max:3.33,query:''};
  assert.equal(SpeseStatistics.movements(account, options).length, 1);
  assert.equal(SpeseStatistics.movements(account, {...options,min:3.34,max:3.34}).length, 0);
});