import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
const db = new Map(), envios = []; let codigo = 201, creados = 0;
const err = (code) => Object.assign(new Error(code), { code });
const S = {
  create: async (p) => { if (db.has(p.name)) throw err('schedule_already_exists'); creados++; db.set(p.name, structuredClone(p)); },
  disable: async (p) => { db.get(p.name).off = true; },
  update: async (p) => { if (!db.has(p.name)) throw err('not_found'); Object.assign(db.get(p.name), structuredClone(p)); },
  delete: async (p) => { if (!db.delete(p.name)) throw err('not_found'); },
  list: async () => ({ data: [...db.values()], cursor: null }),
  getPayload: async (p) => { const s = db.get(p.name); if (!s) throw err('not_found'); return s.payload ? { json: () => structuredClone(s.payload) } : null; },
};
mock.module('@vercel/schedules', { namedExports: { Schedules: S } });
mock.module('@vercel/queue', { namedExports: { handleCallback: (f) => f } });
const real = await import('web-push');
mock.module('web-push', { namedExports: { generateVAPIDKeys: real.generateVAPIDKeys, sendNotification: async (s, t, o) => { await real.generateRequestDetails(s, t, o); if (codigo > 299) throw Object.assign(new Error('push'), { statusCode: codigo }); envios.push(JSON.parse(t)); } } });
const { GET, POST } = await import('../api/avisos.js');
const { procesar } = await import('../api/enviar.js');
const { hoyEn, ayerDe, idDe } = await import('../api/_avisos.js');
const zona = 'America/Argentina/Buenos_Aires', endpoint = 'https://web.push.apple.com/abc', sub = { endpoint, keys: { p256dh: real.generateVAPIDKeys().publicKey, auth: 'AAAAAAAAAAAAAAAAAAAAAA' } };
const post = async (b) => { const r = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(b) })); return [r.status, await r.json()]; };
const hoy = hoyEn(zona), id = idDe(endpoint), run = (h, t = Date.now()) => procesar({ name: `${id}-${h}`, scheduledAt: new Date(t).toISOString() });

test('flujo completo', async () => {
  assert.equal(Buffer.from((await (await GET()).json()).clave, 'base64url').length, 65);
  assert.equal(db.get('claves').off, true);
  assert.equal((await post({ accion: 'activar', sub: { ...sub, endpoint: 'https://malo.com/a' }, zona }))[0], 400);
  assert.equal((await post({ accion: 'activar', sub, zona: 'Marte/X' }))[0], 400);
  assert.deepEqual(await post({ accion: 'activar', sub, zona, visto: hoy, racha: 3 }), [200, { ok: true }]);
  assert.deepEqual([...db.values()].filter((s) => s.name !== 'claves').map((s) => s.expression.cron), ['0 10 * * *', '30 14 * * *', '30 18 * * *', '0 21 * * *']);
  envios.length = 0;
  for (const h of ['1000', '1430', '1830', '2100']) assert.equal(await run(h), 'ya lo vio');
  assert.equal(envios.length, 0);
  await post({ accion: 'visto', endpoint, visto: ayerDe(hoy), racha: 3 });
  for (const h of ['1000', '1430', '1830', '2100']) assert.equal(await run(h), 'enviado');
  assert.equal(envios.at(-1).title, 'No cortes tu racha de 3 días');
  assert.equal(await run('1000', Date.now() - 2 * 3600e3), 'tarde');
  const n = creados; await post({ accion: 'activar', sub, zona, visto: hoy, racha: 4 }); assert.equal(creados, n);
  assert.equal(await run('2100'), 'ya lo vio');
  await post({ accion: 'visto', endpoint, visto: '2026-01-01', racha: 1 }); codigo = 410;
  assert.equal(await run('1430'), 'dado de baja'); assert.equal(db.size, 1);
  assert.equal(ayerDe('2027-01-01'), '2026-12-31');
});
