const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, 'index.html'), 'utf8');
const deletionHandlers = source.slice(source.indexOf('$("del").onclick='), source.indexOf('document.querySelectorAll("[data-close]")'));
const recurrenceHandlers = source.slice(source.indexOf('function recScopeChanged()'), source.indexOf('$("del").onclick='));

function makeContext(state, entry, recurring, scope) {
  const elements = { del: {}, undoDeletion: {}, undoMessage: {}, recScope: { value: scope } };
  const context = {
    S: state, edit: entry, editRec: recurring, delArm: false, cur: 2026 * 12 + 1,
    $: id => elements[id],
    ms: index => Math.floor(index / 12) + '-' + String(index % 12 + 1).padStart(2, '0'),
    mi: value => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1,
    norm: item => { if (!item.m) item.m = item.d.slice(0, 7); if (!item.k) item.k = 1; },
    save() {}, closeF() {}, render() {},
  };
  vm.createContext(context);
  vm.runInContext(deletionHandlers, context);
  return { context, elements };
}

test('eliminazione e ripristino di un movimento singolo', () => {
  const entry = { id: 1, a: 10, c: 'Casa', d: '2026-02-01' };
  const state = { exp: [entry], rec: [], cats: [{ n: 'Casa' }] };
  const { elements } = makeContext(state, entry, false, 'month');
  elements.del.onclick();
  assert.equal(state.exp.length, 1);
  elements.del.onclick();
  assert.equal(state.exp.length, 0);
  elements.undoDeletion.onclick();
  assert.equal(state.exp[0].id, 1);
  assert.equal(state.undo, undefined);
});

test('salta e ripristina una sola occorrenza della ricorrenza', () => {
  const entry = { id: 2, a: 100, c: 'Casa', m: '2026-01', exceptions: { '2026-02': { a: 150, c: 'Casa', i: 0, n: '' } } };
  const state = { exp: [], rec: [entry], cats: [{ n: 'Casa' }] };
  const { elements } = makeContext(state, entry, true, 'month');
  elements.del.onclick(); elements.del.onclick();
  assert.equal(entry.exceptions['2026-02'], null);
  elements.undoDeletion.onclick();
  assert.equal(entry.exceptions['2026-02'].a, 150);
});

test('il ripristino non sovrascrive una modifica successiva alla serie', () => {
  const entry = { id: 2, a: 100, c: 'Casa', m: '2026-01' };
  const state = { exp: [], rec: [entry], cats: [{ n: 'Casa' }] };
  const { elements } = makeContext(state, entry, true, 'month');
  elements.del.onclick(); elements.del.onclick();
  entry.exceptions['2026-02'] = { a: 200, c: 'Casa', i: 0, n: '' };
  elements.undoDeletion.onclick();
  assert.equal(entry.exceptions['2026-02'].a, 200);
  assert.match(elements.undoMessage.textContent, /serie è cambiata/);
});

test('eliminazione e ripristino di una serie completa', () => {
  const entry = { id: 3, a: 100, c: 'Casa', m: '2026-01' };
  const state = { exp: [], rec: [entry], cats: [{ n: 'Casa' }] };
  const { elements } = makeContext(state, entry, true, 'series');
  elements.del.onclick(); elements.del.onclick();
  assert.equal(state.rec.length, 0);
  elements.undoDeletion.onclick();
  assert.equal(state.rec[0].id, 3);
});

test('salvare una modifica ricorrente cambia solo il mese selezionato', () => {
  require('./statistics.js');
  const entry = { id: 2, a: 100, c: 'Casa', m: '2026-01', i: 0, n: '' };
  const state = { exp: [], rec: [entry] };
  const elements = {};
  const element = id => elements[id] || (elements[id] = { value: '', style: {}, classList: { remove() {} } });
  const context = {
    S: state, edit: entry, editRec: true, cur: 2026 * 12 + 1, tab: 0, selCat: 'Casa', delArm: false,
    $: element, SpeseStatistics, openForm() {}, chips() {}, setRep() {}, hint() {}, save() {}, render() {}, norm() {},
    num: value => Number(String(value).replace(',', '.')),
    ms: index => Math.floor(index / 12) + '-' + String(index % 12 + 1).padStart(2, '0'),
    mi: value => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1,
    ml: () => 'febbraio 2026', today: () => '2026-02-01',
  };
  vm.createContext(context);
  vm.runInContext(recurrenceHandlers, context);
  element('recScope').value = 'month';
  context.recScopeChanged();
  element('amt').value = '150';
  element('save').onclick();
  assert.equal(SpeseStatistics.occurrence(entry, 2026 * 12).a, 100);
  assert.equal(SpeseStatistics.occurrence(entry, 2026 * 12 + 1).a, 150);
  assert.equal(SpeseStatistics.occurrence(entry, 2026 * 12 + 2).a, 100);
});

test('un mese gia saltato puo essere riattivato senza una seconda eliminazione', () => {
  require('./statistics.js');
  const entry = { id: 2, a: 100, c: 'Casa', m: '2026-01', exceptions: { '2026-02': null } };
  const elements = {};
  const element = id => elements[id] || (elements[id] = { value: '', style: {}, classList: { remove() {} } });
  const context = {
    S: { exp: [], rec: [entry] }, edit: entry, editRec: true, cur: 2026 * 12 + 1, tab: 0, selCat: 'Casa', delArm: false,
    $: element, SpeseStatistics, openForm() {}, chips() {}, setRep() {}, hint() {}, save() {}, render() {}, norm() {},
    num: value => Number(String(value).replace(',', '.')),
    ms: index => Math.floor(index / 12) + '-' + String(index % 12 + 1).padStart(2, '0'),
    mi: value => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1,
    ml: () => 'febbraio 2026', today: () => '2026-02-01',
  };
  vm.createContext(context);
  vm.runInContext(recurrenceHandlers, context);
  element('recScope').value = 'month';
  context.recScopeChanged();
  assert.equal(element('del').style.display, 'none');
  element('save').onclick();
  assert.equal(SpeseStatistics.occurrence(entry, 2026 * 12 + 1).a, 100);
});

test('i vecchi saldi sono migrati senza cambiare il valore iniziale', () => {
  require('./statistics.js');
  const account = { setup: { bal: 1000, dt: '2026-02-01' }, exp: [{ id: 1, d: '2026-02-01', a: 20 }], rec: [] };
  const before = SpeseStatistics.balance(account, '2026-02-01');
  const context = { S: account };
  vm.createContext(context);
  vm.runInContext(source.match(/function ensureBaseline\(\)\{[^\n]+/)[0], context);
  context.ensureBaseline();
  assert.equal(SpeseStatistics.balance(account, '2026-02-01'), before);
  account.exp.push({ id: 2, d: '2026-02-01', a: 30 });
  assert.equal(SpeseStatistics.balance(account, '2026-02-01'), 970);
});

test('GitHub 401 mostra avviso token; 404 indica anche i permessi', async () => {
  const code = source.match(/async function privateRepo\(\)\{[^\n]+/)[0] + '\n' + source.match(/function syncError\(e\)\{[^\n]+/)[0];
  for (const [status, expected] of [[401, /scaduto o revocato/], [404, /permessi/]]) {
    const display = { textContent: '' };
    const context = { gh: async () => ({ status, ok: false }), $: () => display };
    vm.createContext(context);
    vm.runInContext(code, context);
    try { await context.privateRepo(); } catch (error) { context.syncError(error); }
    assert.match(display.textContent, expected);
  }
});

test('i backup accettano eccezioni e annullamento validi ma rifiutano dati alterati', () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('function validBackup(o)'), source.indexOf('async function restore(t)')), context);
  const state = { exp: [], rec: [{ id: 2, a: 100, c: 'Casa', m: '2026-01', exceptions: { '2026-02': null } }], undo: { kind: 'month', id: 2, month: '2026-02', had: false, previous: null } };
  assert.equal(context.validBackup(state), true);
  state.undo.month = 'non-valido';
  assert.equal(context.validBackup(state), false);
  state.undo.month = '2026-02';
  state.rec[0].exceptions['2026-02'] = { a: 120, c: 'Casa', i: 0, n: '', id: 999 };
  assert.equal(context.validBackup(state), false);
});