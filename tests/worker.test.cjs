const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function worker() {
  const events = {};
  const removed = [];
  let shell, current;
  const cache = {
    addAll: async files => { shell = files; },
    match: async req => req === 'index.html' ? 'page' : undefined,
  };
  const caches = {
    open: async name => { current = name; return cache; },
    keys: async () => ['cn-trainer-old', current, 'other-project'],
    delete: async key => removed.push(key),
  };
  const self = {
    addEventListener(name, handler) { events[name] = handler; },
    location: { origin: 'https://example.test' },
    skipWaiting() {}, clients: { claim() {} },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8'), {
    self, caches, URL, Response, fetch: async () => { throw new Error('offline'); },
  });
  const call = (name, request) => {
    let promise;
    const wait = p => { promise = p; };
    events[name]({ request, waitUntil: wait, respondWith: wait });
    return promise;
  };
  return { call, removed, files: () => shell };
}

test('офлайн-словарь входит в комплект, все файлы существуют', async () => {
  const app = worker();
  await app.call('install');
  assert.ok(app.files().includes('js/core/search.js'));
  assert.ok(app.files().includes('js/core/toneDictation.js'));
  assert.ok(app.files().includes('js/views/toneDictation.js'));
  assert.ok(app.files().includes('css/tone-dictation.css'));
  for (const file of app.files()) assert.ok(fs.existsSync(path.join(__dirname, '..', file)), file);
});
test('при обновлении остаются текущая версия и файлы соседних приложений', async () => {
  const app = worker();
  await app.call('install');
  await app.call('activate');
  assert.deepEqual(app.removed, ['cn-trainer-old']);
});
test('страницу по умолчанию получит только навигация, не скрипты', async () => {
  const app = worker();
  const req = { method: 'GET', url: 'https://example.test/app.js' };
  assert.equal(await app.call('fetch', { ...req, mode: 'navigate' }), 'page');
  assert.equal((await app.call('fetch', req)).type, 'error');
});
