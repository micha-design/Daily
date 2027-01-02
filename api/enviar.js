import { handleCallback } from '@vercel/queue';
import { desactivar, enviar, estado, hoyEn, texto } from './_avisos.js';

export async function procesar(m) {
  const [id, hora] = String(m.name).split('-');
  if (!hora) return 'ignorado';
  if (Date.now() - Date.parse(m.scheduledAt) > 90 * 60e3) return 'tarde';
  const e = await estado(id);
  if (!e) return 'sin estado';
  const hoy = hoyEn(e.zona);
  if (e.visto === hoy) return 'ya lo vio';
  if (await enviar(e.sub, texto(hora, e, hoy))) return 'enviado';
  await desactivar(id);
  return 'dado de baja';
}

export const POST = handleCallback(async (m) => { console.log(m.name?.split('-')[1], await procesar(m)); });
