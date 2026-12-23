// Prueba integral del Worker compilado. Solo utiliza una base temporal local.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeEnv } from './local.mjs';
import worker from './dist/server/index.js';

const base = fileURLToPath(new URL('./.local/', import.meta.url));
mkdirSync(base, { recursive: true });
const folder = mkdtempSync(join(base, 'test-'));
const filename = join(folder, 'prueba.sqlite');
const origin = 'https://richy.example';
const path = '/api/trees/richy-da-freitas';
const owner = 'WXYZ-QUER-6789';
const opening = Date.parse('2026-12-25T05:00:00Z');
const originalNow = Date.now;
const gift = {
  name: 'Invitada 🎄', message: '¡Feliz Navidad, Richy!\nUn abrazo. 💙',
  shape: 'corazon', tint: 'azul', website: '',
};
let env;

async function request(method, suffix = '', { key, body, reject = false, from = origin } = {}) {
  const headers = new Headers();
  if (key) headers.set('x-key', key);
  if (method !== 'GET') {
    headers.set('origin', from);
    headers.set('content-type', 'application/json');
  }
  const req = new Request(origin + path + suffix, {
    method, headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const tasks = [];
  const response = await worker.fetch(req, env, { waitUntil(p) { tasks.push(p); } });
  await Promise.all(tasks);
  const text = await response.text();
  if (reject) {
    assert.ok(response.status >= 400 && response.status < 500,
      method + ' ' + suffix + ' debía rechazarse, devolvió ' + response.status);
    return;
  }
  assert.ok(response.ok, method + ' ' + suffix + ' devolvió ' + response.status + ' ' + text.slice(0, 180));
  assert.ok(!text.includes(owner) && !text.includes(env.OWNER_HASH), 'La respuesta contiene credenciales.');
  return JSON.parse(text);
}

const tree = key => request('GET', '', { key });

function sealed(data) {
  assert.equal(data.gifts.length, 1);
  assert.equal(data.gifts[0].message, null);
  assert.ok(!JSON.stringify(data).includes('Un abrazo.'), 'Se devolvió un mensaje privado.');
}

try {
  Date.now = () => opening - 3600000;
  env = makeEnv(filename, owner);
  const empty = await tree();
  assert.equal(empty.name, 'Richy Da Freitas');
  assert.equal(empty.slug, 'richy-da-freitas');
  assert.equal(empty.mine, false);
  assert.equal(empty.open, false);
  assert.equal(Date.parse(empty.opens), opening);
  assert.deepEqual(empty.gifts, []);
  assert.equal((await tree(owner)).mine, true);

  await request('POST', '/gifts', { body: gift, from: 'https://otro.example', reject: true });
  await request('POST', '/gifts', { body: { ...gift, name: '   ' }, reject: true });
  const created = await request('POST', '/gifts', { body: gift });
  assert.ok(created.id);
  assert.equal(created.name, gift.name);
  assert.equal(created.shape, gift.shape);
  assert.equal(created.tint, gift.tint);
  assert.ok(Number.isInteger(created.seat) && created.seat >= 0 && created.seat < 120);
  assert.equal(created.opened, false);
  assert.equal(created.message, null);
  const item = '/gifts/' + encodeURIComponent(created.id);
  sealed(await tree());
  sealed(await tree(owner));
  await request('POST', item, { key: owner, body: {}, reject: true });
  await request('DELETE', item, { reject: true });
  await request('PATCH', '', { body: { music: 'caja' }, reject: true });
  await request('PATCH', '', { key: owner, body: { music: 'caja' } });
  await request('PATCH', '', { key: owner, body: { look: { ...empty.look, snow: 2 } } });

  env.DB.close();
  env = undefined;
  env = makeEnv(filename, owner);
  const restored = await tree();
  sealed(restored);
  assert.equal(restored.gifts[0].id, created.id);
  assert.equal(restored.look.snow, 2);
  assert.equal(restored.music, 'caja');
  assert.equal(restored.gifts[0].opened, false);
  console.log('Correcto: envío, privacidad, autorización y persistencia tras reabrir SQLite.');

  Date.now = () => opening + 60000;
  const publicTree = await tree();
  sealed(publicTree);
  assert.equal(publicTree.open, true);
  const mine = await tree(owner);
  assert.equal(mine.mine, true);
  assert.equal(mine.gifts[0].message, gift.message);
  assert.equal(mine.gifts[0].opened, false);
  await request('POST', item, { body: {}, reject: true });
  await request('POST', item, { key: owner, body: {} });
  assert.equal((await tree(owner)).gifts[0].opened, true);
  sealed(await tree());
  await request('DELETE', item, { key: owner });
  assert.deepEqual((await tree()).gifts, []);
  assert.deepEqual((await tree(owner)).gifts, []);
  console.log('Correcto: apertura del 25, contenido privado y eliminación del regalo.');
  const receipt = crypto.randomUUID()
  const again = await request("POST","/gifts",{body:{...gift,receipt}})
  const retry = await request("POST","/gifts",{body:{...gift,receipt}})
  assert.equal(again.id,retry.id)
  assert.equal((await tree()).gifts.length,1)
  for (let i=1;i<120;i++) {
    const row = await request("POST","/gifts",{body:{...gift,name:"Prueba "+i}})
    assert.equal(row.seat,i)
  }
  await request("POST","/gifts",{body:gift,reject:true})
  await request("DELETE","/gifts/"+again.id,{key:owner})
  const last = await request("POST","/gifts",{body:gift})
  assert.equal(last.seat,0)
  const filled = await tree()
  assert.equal(new Set(filled.gifts.map(g=>g.seat)).size,120)
  assert.ok(filled.gifts.every(g=>g.message===null))
  console.log("Correcto: reintentos, 120 ramas únicas, límite y reutilización de la rama libre.")
} finally {
  Date.now = originalNow;
  env?.DB.close();
  rmSync(folder, { recursive: true, force: true });
}

