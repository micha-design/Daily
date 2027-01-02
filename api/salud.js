// Diagnóstico temporal con un teléfono falso. Sin datos privados.
import { Schedules } from '@vercel/schedules';
import { generateVAPIDKeys } from 'web-push';
import { activar, desactivar, estado, hoyEn, idDe, marcarVisto } from './_avisos.js';
import * as avisos from './avisos.js';
const endpoint = 'https://fcm.googleapis.com/fcm/send/prueba-daily', id = idDe(endpoint), zona = 'America/Argentina/Buenos_Aires';
export async function GET(req) {
  const r = {};
  try {
    const g = await avisos.GET(); r.ruta = [g.status, Object.keys(await g.json())];
    if (req.url.includes('crear')) {
      r.activar = await activar({ sub: { endpoint, keys: { p256dh: generateVAPIDKeys().publicKey, auth: 'AAAAAAAAAAAAAAAAAAAAAA' } }, zona, visto: '2026-12-30', racha: 2 });
      r.visto = await marcarVisto(id, { visto: '2026-12-31', racha: 3 });
      const e = await estado(id); r.leido = [e.visto, e.racha];
      const l = (await Schedules.list({ namespace: 'daily', limit: 100 })).data.filter((s) => s.name.startsWith(id));
      r.horarios = l.map((s) => [s.expression, s.timezone, s.state, s.nextRunAt ?? null]);
      await Schedules.invoke({ name: `${id}-1430`, namespace: 'daily' }); r.disparado = hoyEn(zona);
    } else if (req.url.includes('ver')) {
      r.sigue = !!(await estado(id)); if (r.sigue) await desactivar(id);
      const d = (await Schedules.list({ namespace: 'daily', limit: 100 })).data;
      r.quedan = []; for (const x of d) { let g, pl; try { g = (await Schedules.get({ name: x.name, namespace: 'daily' })).state; } catch (e) { g = e.code; } try { pl = !!(await Schedules.getPayload({ name: x.name, namespace: 'daily' })); } catch (e) { pl = e.code; } r.quedan.push([x.name.slice(-6), x.name.startsWith(id), x.state, g, pl, Object.keys(x).join()]); }
    }
  } catch (e) { r.error = [e?.code ?? null, e?.status ?? null, String(e?.message).slice(0, 300)]; }
  return Response.json(r);
}
