# Daily

Diario visual de diseño de Michu: https://daily-nu-six.vercel.app/. Se instala en el teléfono desde el navegador.

- `index.html`: la app completa.
- `datos/AAAA-MM-DD.json`: una edición por día. `datos/ultima.json` es copia de la más reciente, la que muestra la app.
- `publicar.py`: revisa una edición, avisa si repite contenido y actualiza `ultima.json`.

Las fotos se cargan desde el sitio de cada nota. Los guardados quedan en el teléfono.

## Racha y avisos

- La racha vive en el teléfono (`daily-vistas` en localStorage). Suma un día al entrar al feed o al scroll.
- `api/avisos.js` activa y apaga los avisos y anota el último día visto. `api/enviar.js` corre a las 10:00, 14:30, 18:30 y 21:00 y avisa solo si ese día no se abrió.
- Los horarios, la suscripción y las claves viven en Vercel Schedules. En este repo no hay datos personales ni secretos.
- Pruebas: `npm test`.
