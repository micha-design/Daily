// Avisos de Daily. No hay base de datos: el estado de cada teléfono viaja
// como "payload" de sus horarios en Vercel Schedules.
import { createHash } from 'node:crypto';
import { Schedules } from '@vercel/schedules';
import { generateVAPIDKeys, sendNotification } from 'web-push';

export const APP = 'https://daily-nu-six.vercel.app/';
export const HORAS = ['1000', '1430', '1830', '2100'];
const NS = 'daily';
const MAX_TELEFONOS = 3;
const PUSH = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;

const noExiste = (e) => e?.code === 'not_found';
export const idDe = (endpoint) => createHash('sha256').update(endpoint).digest('hex').slice(0, 24);
export const hoyEn = (zona, d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(d);
export const ayerDe = (dia) => new Date(Date.parse(dia + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);

const leer = async (name) => {
  try { return (await Schedules.getPayload({ name, namespace: NS }))?.json() ?? null; }
  catch (e) { if (noExiste(e)) return null; throw e; }
};

// Claves para firmar los avisos: se generan una vez y quedan en un horario apagado.
export async function claves() {
  const ya = await leer('claves');
  if (ya) return ya;
  try {
    await Schedules.create({ name: 'claves', namespace: NS, target: { topic: 'avisos' }, expression: { type: 'cron', cron: '0 0 1 1 *' }, payload: generateVAPIDKeys() });
    await Schedules.disable({ name: 'claves', namespace: NS });
  } catch (e) { if (e?.code !== 'schedule_already_exists') throw e; }
  return leer('claves');
}

export function validar(b) {
  const s = b?.sub;
  if (!s || typeof s.endpoint !== 'string' || s.endpoint.length > 1000 || !PUSH.test(s.endpoint)) return null;
  if (typeof s.keys?.p256dh !== 'string' || typeof s.keys?.auth !== 'string' || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return null;
  try { hoyEn(b.zona); } catch { return null; }
  return { sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, zona: b.zona, ...vista(b) };
}
export const vista = (b) => ({
  visto: /^\d{4}-\d\d-\d\d$/.test(b?.visto) ? b.visto : '',
  racha: Number.isInteger(b?.racha) && b.racha >= 0 && b.racha < 1e5 ? b.racha : 0,
});

const estadoDe = (id) => `${id}-${HORAS[0]}`; // el horario de las 10 guarda el estado
export const estado = (id) => leer(estadoDe(id));

export async function activar(e) {
  const id = idDe(e.sub.endpoint);
  const { data } = await Schedules.list({ namespace: NS, limit: 100 });
  const nombres = new Set(data.map((s) => s.name));
  const otros = new Set([...nombres].filter((n) => n !== 'claves').map((n) => n.split('-')[0]));
  otros.delete(id);
  if (otros.size >= MAX_TELEFONOS) return false;
  for (const h of HORAS) {
    const name = `${id}-${h}`;
    const resto = { name, namespace: NS, timezone: e.zona, payload: h === HORAS[0] ? e : null };
    if (nombres.has(name)) await Schedules.update(resto);
    else await Schedules.create({ ...resto, payload: resto.payload ?? undefined, target: { topic: 'avisos' }, expression: { type: 'cron', cron: `${Number(h.slice(2))} ${Number(h.slice(0, 2))} * * *` } });
  }
  return true;
}

export async function marcarVisto(id, v) {
  const e = await estado(id);
  if (!e) return false;
  await Schedules.update({ name: estadoDe(id), namespace: NS, payload: { ...e, ...v } });
  return true;
}

export async function desactivar(id) {
  for (const h of [...HORAS].reverse()) {
    try { await Schedules.delete({ name: `${id}-${h}`, namespace: NS }); }
    catch (e) { if (!noExiste(e)) throw e; }
  }
}

export function texto(hora, e, hoy) {
  const viva = e.visto === ayerDe(hoy) && e.racha > 0;
  const n = e.racha === 1 ? '1 día' : `${e.racha} días`;
  return {
    1000: ['Ya está tu Daily de hoy', viva ? `Llevás ${n} de racha. Entrá y sumá otro.` : 'Entrá y empezá una racha nueva.'],
    1430: ['¿Un recreo de diseño?', 'Todavía no viste lo de hoy. Son unos minutos.'],
    1830: ['Te falta ver Daily', viva ? `Tu racha de ${n} te está esperando.` : 'Hay branding, tipografía y paleta nuevos.'],
    2100: viva ? [`No cortes tu racha de ${n}`, 'Último aviso de hoy.'] : ['Último aviso de hoy', 'Mirá una tarjeta y arrancá tu racha.'],
  }[hora];
}

// Devuelve false si el teléfono ya no acepta avisos.
export async function enviar(sub, [title, body]) {
  const k = await claves();
  try {
    await sendNotification(sub, JSON.stringify({ title, body }), { TTL: 7200, urgency: 'high', timeout: 8000, vapidDetails: { subject: APP, ...k } });
    return true;
  } catch (e) {
    if (e?.statusCode === 404 || e?.statusCode === 410) return false;
    throw e;
  }
}
