import { activar, claves, desactivar, enviar, idDe, marcarVisto, validar, vista } from './_avisos.js';

const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const falla = (e) => { console.error(e); return json({ error: e?.code || 'error' }, 500); };

export async function GET() {
  try { return json({ clave: (await claves()).publicKey }); } catch (e) { return falla(e); }
}

export async function POST(req) {
  try {
    const t = await req.text();
    if (t.length > 4000) return json({ error: 'muy largo' }, 413);
    let b; try { b = JSON.parse(t); } catch { return json({ error: 'formato' }, 400); }
    if (b.accion === 'activar') {
      const e = validar(b);
      if (!e) return json({ error: 'suscripción inválida' }, 400);
      // Primero la prueba: si el teléfono no la acepta, no se programa nada.
      if (!(await enviar(e.sub, ['Avisos activados', 'Te escribo solo los días que no entres.']))) return json({ error: 'suscripción vencida' }, 410);
      return (await activar(e)) ? json({ ok: true }) : json({ error: 'lleno' }, 409);
    }
    if (typeof b.endpoint !== 'string') return json({ error: 'formato' }, 400);
    if (b.accion === 'visto') return json({ ok: await marcarVisto(idDe(b.endpoint), vista(b)) });
    if (b.accion === 'desactivar') { await desactivar(idDe(b.endpoint)); return json({ ok: true }); }
    return json({ error: 'acción' }, 400);
  } catch (e) { return falla(e); }
}
