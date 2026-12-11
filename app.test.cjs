const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require('node:path').join(__dirname, 'index.html'), 'utf8');
const deletionHandlers = source.slice(source.indexOf('$("del").onclick='), source.indexOf('document.querySelectorAll("[data-close]")'));
const recurrenceHandlers = source.slice(source.indexOf('function recScopeChanged()'), source.indexOf('$("del").onclick='));

function makeContext(state, entry, recurring, scope) {
  const elements = { del: {}, delSeries: {}, undoDeletion: {}, undoMessage: {}, recScope: { value: scope } };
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

test('il comando esplicito elimina tutta la ricorrenza solo dopo conferma', () => {
  const entry = { id: 4, a: 100, c: 'Casa', m: '2026-01' };
  const state = { exp: [], rec: [entry], cats: [{ n: 'Casa' }] };
  const { context, elements } = makeContext(state, entry, true, 'month');
  context.confirm = () => false;
  elements.delSeries.onclick();
  assert.equal(state.rec.length, 1);
  context.confirm = () => true;
  elements.delSeries.onclick();
  assert.equal(state.rec.length, 0);
  elements.undoDeletion.onclick();
  assert.equal(state.rec[0].id, 4);
});

test('la ricerca apre la ricorrenza nel mese selezionato e il movimento originale', () => {
  require('./statistics.js');
  const expense = {id: 1, d: '2025-01-03', a: 12, c: 'Casa', n: 'Acqua'};
  const recurrence = {id: 2, m: '2026-01', t: '2026-02', a: 100, c: 'Casa', n: 'Affitto'};
  const elements = {};
  const element = id => elements[id] || (elements[id] = {value: '', style: {}, innerHTML: '', textContent: '', appendChild() {}, addEventListener() {}});
  const document = {createElement: () => ({}), querySelectorAll: () => []};
  let opened = null;
  const context = {
    S: {exp: [expense], rec: [recurrence], cats: [{n: 'Casa'}]}, SpeseStatistics, NOW: 2026 * 12 + 11, cur: 2026 * 12 + 11,
    $: element, document, window: {scrollTo() {}},
    ml: index => `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, '0')}`,
    eur: value => String(value), esc: value => String(value), md: () => ({tot: 0}), inc: () => 0, rHome() {},
    openRec: entry => { opened = entry; }, openForm: entry => { opened = entry; },
  };
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('var movementView='), source.indexOf('var statYear=')), context);
  context.searchOptions.fromYear = 2025;
  context.searchOptions.toYear = 2026;
  context.rMovementSearch();
  const occurrenceIndex = context.searchRows.findIndex(row => row.kind === 'recurring' && row.date === '2026-02');
  element('searchResults').onclick({target: {closest: () => ({getAttribute: () => String(occurrenceIndex)})}});
  assert.equal(opened, recurrence);
  assert.equal(context.cur, 2026 * 12 + 1);
  const expenseIndex = context.searchRows.findIndex(row => row.id === 1);
  element('searchResults').onclick({target: {closest: () => ({getAttribute: () => String(expenseIndex)})}});
  assert.equal(opened, expense);
});

test('salvare una modifica ricorrente cambia solo il mese selezionato', () => {
  require('./statistics.js');
  const entry = { id: 2, a: 100, c: 'Casa', m: '2026-01', i: 0, n: '' };
  const state = { exp: [], rec: [entry] };
  const elements = {};
  const element = id => elements[id] || (elements[id] = { value: '', style: {}, classList: { remove() {} } });
  const context = {
    S: state, edit: entry, editRec: true, cur: 2026 * 12 + 1, tab: 0, selCat: 'Casa', delArm: false, deferredFormSync: false,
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
    S: { exp: [], rec: [entry] }, edit: entry, editRec: true, cur: 2026 * 12 + 1, tab: 0, selCat: 'Casa', delArm: false, deferredFormSync: false,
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
  vm.runInContext(source.slice(source.indexOf('function validBackup(o)'), source.indexOf('function storageFailure()')), context);
  const state = { exp: [], rec: [{ id: 2, a: 100, c: 'Casa', m: '2026-01', exceptions: { '2026-02': null } }], undo: { kind: 'month', id: 2, month: '2026-02', had: false, previous: null } };
  assert.equal(context.validBackup(state), true);
  state.undo.month = 'non-valido';
  assert.equal(context.validBackup(state), false);
  state.undo.month = '2026-02';
  state.rec[0].exceptions['2026-02'] = { a: 120, c: 'Casa', i: 0, n: '', id: 999 };
  assert.equal(context.validBackup(state), false);
});

test('i backup validano obiettivi standard e mensili', () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('function validBackup(o)'), source.indexOf('function storageFailure()')), context);
  const account = {exp:[],planning:{rules:[{from:'0001-01',mode:'budget',value:1000},{from:'2026-03',mode:'target',value:500}],overrides:{'2026-04':800}}};
  assert.equal(context.validBackup(account),true);
  account.planning.overrides['2026-04']=-1;
  assert.equal(context.validBackup(account),false);
  account.planning.overrides['2026-04']=800;
  account.planning.rules[1].mode='sconosciuto';
  assert.equal(context.validBackup(account),false);
});

test('i comandi salvano obiettivo del mese e standard senza alterare lo storico', () => {
  require('./statistics.js');
  const elements = {goalSave:{},goalReset:{},tgtSave:{},goalMonthError:{},goalStandardError:{},bud:{value:'800'},tgt:{value:'600'}};
  const account = {budget:1200,target:0};
  const context = {S:account,NOW:2026*12+2,cur:2026*12+1,SpeseStatistics,$:id=>elements[id],wizardValue:id=>elements[id].value===''?null:Number(elements[id].value),save(){},render(){}};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('$("goalSave").onclick='),source.indexOf('$("cadd").onclick=')),context);
  elements.goalSave.onclick();
  elements.tgtSave.onclick();
  assert.equal(SpeseStatistics.plan(account,2026*12).mode,'budget');
  assert.equal(SpeseStatistics.plan(account,2026*12+1).value,800);
  assert.equal(SpeseStatistics.plan(account,2026*12+2).value,600);
  elements.goalReset.onclick();
  assert.equal(SpeseStatistics.plan(account,2026*12+1).mode,'budget');
});

test('il grafico disegna un indicatore per ogni obiettivo mensile', () => {
  require('./statistics.js');
  const account = {target:500,planning:{rules:[{from:'0001-01',mode:'target',value:500}],overrides:{'2026-02':800}}};
  const context = {S:account,NOW:2026*12+2,statMode:'competenza',statSelectedMonth:2026*12+1,SpeseStatistics,today:()=> '2026-03-15',ml:index=>String(index),esc:value=>String(value)};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('function statBar('),source.indexOf('function statDetail(')),context);
  const html = context.statPlot({months:[{index:2026*12,hasData:true,saving:300},{index:2026*12+1,hasData:true,saving:400}]},'saving','',false,true);
  const markers = [...html.matchAll(/class="plotTarget" style="bottom:([^\"]+)/g)].map(match=>match[1]);
  assert.equal(markers.length,2);
  assert.notEqual(markers[0],markers[1]);
});

function visibilityContext(queue = Promise.resolve()) {
  let now = 100000;
  const callbacks = new Map();
  let nextTimer = 0;
  const error = { style: { display: 'none' } };
  const context = {
    document: { hidden: false, body: { style: { visibility: '' } } },
    Date: { now: () => now }, storageQueue: queue, VAULT_PASSWORD: 'password', VAULT_CONTEXT: {},
    location: { reload() { context.reloads++; } }, reloads: 0, syncs: 0,
    sync() { context.syncs++; }, $: () => error,
    setTimeout(callback) { const id = ++nextTimer; callbacks.set(id, callback); return id; },
    clearTimeout(id) { callbacks.delete(id); },
  };
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('var LOCK_DELAY_MS='), source.indexOf('sync();document.addEventListener("visibilitychange",handleVisibility)')), context);
  return { context, error, callbacks, advance: amount => { now += amount; } };
}

test('un ritorno entro un minuto conserva la sessione e nasconde i dati in secondo piano', () => {
  const { context, callbacks, advance } = visibilityContext();
  context.document.hidden = true;
  context.handleVisibility();
  assert.equal(context.document.body.style.visibility, 'hidden');
  advance(59000);
  context.document.hidden = false;
  context.handleVisibility();
  assert.equal(context.document.body.style.visibility, '');
  assert.equal(context.reloads, 0);
  assert.equal(context.syncs, 1);
  assert.equal(callbacks.size, 0);
  assert.equal(context.VAULT_PASSWORD, 'password');
});

test('il ritorno dopo un minuto blocca anche se il timer era sospeso', async () => {
  const { context, advance } = visibilityContext();
  context.document.hidden = true;
  context.handleVisibility();
  advance(60000);
  context.document.hidden = false;
  context.handleVisibility();
  assert.equal(context.document.body.style.visibility, 'hidden');
  await Promise.resolve();
  assert.equal(context.reloads, 1);
  assert.equal(context.VAULT_PASSWORD, '');
  assert.equal(context.VAULT_CONTEXT, null);
  assert.equal(context.syncs, 0);
});

test('il timer blocca la sessione anche mentre resta in secondo piano', async () => {
  const { context, callbacks } = visibilityContext();
  context.document.hidden = true;
  context.handleVisibility();
  [...callbacks.values()][0]();
  await Promise.resolve();
  assert.equal(context.reloads, 1);
  assert.equal(context.VAULT_PASSWORD, '');
});

test('ogni ritorno breve azzera il conto alla successiva uscita', () => {
  const { context, advance } = visibilityContext();
  context.document.hidden = true;
  context.handleVisibility();
  advance(59000);
  context.document.hidden = false;
  context.handleVisibility();
  context.document.hidden = true;
  context.handleVisibility();
  advance(59000);
  context.document.hidden = false;
  context.handleVisibility();
  assert.equal(context.reloads, 0);
  assert.equal(context.syncs, 2);
});

test('un orologio riportato indietro richiede nuovamente lo sblocco', async () => {
  const { context, advance } = visibilityContext();
  context.document.hidden = true;
  context.handleVisibility();
  advance(-1000);
  context.document.hidden = false;
  context.handleVisibility();
  await Promise.resolve();
  assert.equal(context.reloads, 1);
  assert.equal(context.VAULT_PASSWORD, '');
});

test('se il salvataggio fallisce il blocco non scarta i dati e mostra un errore al ritorno', async () => {
  const { context, error, callbacks } = visibilityContext(Promise.reject(new Error('quota')));
  context.document.hidden = true;
  context.handleVisibility();
  [...callbacks.values()][0]();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(context.reloads, 0);
  assert.equal(context.VAULT_PASSWORD, 'password');
  assert.equal(context.document.body.style.visibility, 'hidden');
  context.document.hidden = false;
  context.handleVisibility();
  assert.equal(context.document.body.style.visibility, '');
  assert.equal(error.style.display, '');
});

test('una sincronizzazione gia iniziata non sostituisce un movimento aperto', async () => {
  let releaseRead, signalRead;
  const reading = new Promise(resolve => { signalRead = resolve; });
  const pendingRead = new Promise(resolve => { releaseRead = resolve; });
  const form = { open: false, classList: { contains() { return form.open; } } };
  const message = { textContent: '' };
  let applied = false;
  const context = {
    CFG: { repo: 'utente/dati', token: 'test', rev: 0, syncedRev: 0, sha: 'vecchio' },
    syncing: false, syncAgain: false, deferredFormSync: false, storageQueue: Promise.resolve(),
    navigator: { onLine: true }, privateRepo: async () => {},
    remoteRead: async () => { signalRead(); return pendingRead; },
    acceptRemote: async () => { applied = true; },
    $: id => id === 'sh' ? form : message,
    syncError: error => { throw error; },
  };
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('async function sync(){'), source.indexOf('$("sySave").onclick=')), context);
  const sync = context.sync();
  await reading;
  form.open = true;
  releaseRead({ sha: 'nuovo', state: {} });
  await sync;
  assert.equal(applied, false);
  assert.equal(context.deferredFormSync, true);
  assert.match(message.textContent, /attesa della chiusura/);
});

test('la sincronizzazione rinviata riparte quando il modulo viene chiuso', () => {
  let syncs = 0;
  const context = { deferredFormSync: true, $: () => ({ classList: { remove() {} } }), sync() { syncs++; } };
  vm.createContext(context);
  vm.runInContext(source.match(/function closeF\(\)\{[^\n]+/)[0], context);
  context.closeF();
  assert.equal(syncs, 1);
  assert.equal(context.deferredFormSync, false);
});

function recoveryContext(legacy, allow = true, collision = false) {
  require('./vault.js');
  const elements = {};
  const element = id => elements[id] || (elements[id] = { value: '', style: {}, textContent: '', disabled: false });
  const readVault = { result: undefined };
  const readLegacy = { result: legacy };
  const transaction = { objectStore() { return { get(key) { return key === 'vault' ? readVault : readLegacy; } }; } };
  const openRequest = { result: { transaction() { return transaction; } } };
  const context = {
    KEY: 'legacy', VAULT_KEY: 'vault', S: { exp: [], rec: [], budget: 0, cats: null }, DB: null,
    VAULT_CONTEXT: null, VAULT_PASSWORD: '', VAULT_CONFIG: {}, LEGACY: false,
    window: { indexedDB: {}, crypto: globalThis.crypto, SpeseVault }, indexedDB: { open() { return openRequest; } },
    crypto: globalThis.crypto, SpeseVault, document: { getElementById: element },
    localStorage: { getItem() { return null; } }, confirm: () => allow,
    writes: [], starts: 0, startApp() { context.starts++; }, storageFailure() { throw new Error('storage'); },
    async dbAdd(key, value) { if (collision) throw new Error('ConstraintError'); context.writes.push({ key, value }); },
  };
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('function validBackup(o)'), source.indexOf('function storageFailure()')), context);
  vm.runInContext(source.slice(source.indexOf('function openStorage(){'), source.indexOf('function startApp(){')), context);
  context.openStorage();
  openRequest.onsuccess();
  transaction.oncomplete();
  return { context, element };
}

test('accesso diretto recupera profilo e categorie, salvando il token solo cifrato', async () => {
  require('./vault.js');
  const password = 'password di prova molto lunga';
  const state = { exp: [{ id: 1, d: '2026-02-01', m: '2026-02', k: 1, a: 10, c: 'Casa' }], rec: [], cats: [{ n: 'Casa', e: 'H', c: '#123' }], budget: 400, target: 200, setup: { bal: 500, dt: '2026-02-01' } };
  const envelope = await SpeseVault.seal({ state }, await SpeseVault.create(password));
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    calls.push(options.method);
    return { status: 200, ok: true, json: async () => url.endsWith('/contents/spese.cifrato.json') ? { sha: 'versione-remota', content: Buffer.from(JSON.stringify(envelope)).toString('base64') } : { private: true } };
  };
  try {
    const { context, element } = recoveryContext();
    element('vaultExisting').onclick();
    element('vaultRepo').value = 'utente/dati';
    element('vaultToken').value = 'token-privato-test';
    element('vaultPassword').value = password;
    await element('vaultOpen').onclick();
    assert.equal(context.starts, 1);
    assert.equal(context.S.cats[0].n, 'Casa');
    assert.equal(context.S.budget, 400);
    assert.equal(context.S.target, 200);
    assert.equal(context.S.setup.bal, 500);
    assert.deepEqual(calls, ['GET', 'GET']);
    assert.equal(context.writes.length, 1);
    assert.doesNotMatch(JSON.stringify(context.writes[0]), /token-privato-test/);
    const saved = await SpeseVault.open(context.writes[0].value, password);
    assert.equal(saved.value.config.sha, 'versione-remota');
    assert.equal(saved.value.config.token, 'token-privato-test');
    assert.equal(element('vaultToken').value, '');
  } finally { globalThis.fetch = originalFetch; }
});

test('accesso errato o conferma negata non sostituiscono dati locali', async () => {
  require('./vault.js');
  const password = 'password di prova molto lunga';
  const envelope = await SpeseVault.seal({ state: { exp: [], rec: [], cats: null, budget: 0 } }, await SpeseVault.create(password));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => ({ status: 200, ok: true, json: async () => url.endsWith('/contents/spese.cifrato.json') ? { sha: 'versione-remota', content: Buffer.from(JSON.stringify(envelope)).toString('base64') } : { private: true } });
  try {
    for (const scenario of [{ password: 'password sbagliata', allow: true }, { password, allow: false }, { password, allow: true, collision: true }]) {
      const { context, element } = recoveryContext({ exp: [], rec: [], budget: 5 }, scenario.allow, scenario.collision);
      element('vaultExisting').onclick();
      element('vaultRepo').value = 'utente/dati';
      element('vaultToken').value = 'token-test';
      element('vaultPassword').value = scenario.password;
      await element('vaultOpen').onclick();
      assert.equal(context.writes.length, 0);
      assert.equal(context.starts, 0);
      assert.equal(context.S.budget, 0);
    }
  } finally { globalThis.fetch = originalFetch; }
});

test('la creazione di un nuovo archivio mantiene i dati locali precedenti', async () => {
  require('./vault.js');
  const password = 'password di prova molto lunga';
  const { context, element } = recoveryContext({ exp: [], rec: [], budget: 75 });
  element('vaultNew').onclick();
  element('vaultPassword').value = password;
  element('vaultConfirm').value = password;
  await element('vaultOpen').onclick();
  assert.equal(context.starts, 1);
  assert.equal(context.S.budget, 75);
  const saved = await SpeseVault.open(context.writes[0].value, password);
  assert.equal(saved.value.state.budget, 75);
  assert.equal(saved.value.config.rev, 1);
});

test('il riporto usa l’obiettivo effettivo di ciascun mese', () => {
  require('./statistics.js');
  const account = {setup:{dt:'2026-01-01'},planning:{rules:[{from:'0001-01',mode:'target',value:500}],overrides:{'2026-02':800}},exp:[],rec:[]};
  const context = {S:account,NOW:2026*12,SpeseStatistics,mi:value=>Number(value.slice(0,4))*12+Number(value.slice(5,7))-1,inc:()=>2000,md:()=>({tot:1000})};
  vm.createContext(context);
  vm.runInContext(source.slice(source.indexOf('function hasB('), source.indexOf('function inc(')),context);
  assert.equal(context.bud(2026*12+1).c,500);
  assert.equal(context.bud(2026*12+2).c,700);
  assert.equal(context.bs(2026*12+2),1500);
});