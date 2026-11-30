/* DGTech DGTech Tienda en Cloudflare Pages (modo avanzado).
   La aplicacion vive en su propio dominio; el backend de datos se reenvia
   al servicio de DGTech Store para no duplicar informacion. */

const ORIGEN = 'https://tienda-v33.domingoguerra688.workers.dev';

async function pasar(request, ruta) {
  const url = new URL(request.url);
  const cabeceras = new Headers();
  const ct = request.headers.get('content-type');
  if (ct) cabeceras.set('content-type', ct);
  cabeceras.set('accept', request.headers.get('accept') || '*/*');
  const init = { method: request.method, headers: cabeceras, redirect: 'manual' };
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body;
  return fetch(ORIGEN + ruta + url.search, init);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const res = await pasar(request, url.pathname);
      const cabeceras = new Headers(res.headers);
      cabeceras.delete('content-security-policy');
      return new Response(res.body, { status: res.status, headers: cabeceras });
    }
    return env.ASSETS.fetch(request);
  },
};
