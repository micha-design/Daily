// Diagnóstico temporal: dice si los avisos pueden funcionar, sin datos privados.
export async function GET() {
  let paso = 'importar';
  try {
    const a = await import('./_avisos.js');
    paso = 'claves';
    const k = await a.claves();
    paso = 'cola'; await import('./enviar.js');
    return Response.json({ ok: true, clave: k?.publicKey?.length ?? 0 });
  } catch (e) {
    return Response.json({ ok: false, paso, codigo: e?.code ?? null, estado: e?.status ?? null, mensaje: String(e?.message).slice(0, 300) });
  }
}
