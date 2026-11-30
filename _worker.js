/* DGTech DGTech Tienda en Cloudflare Pages (modo avanzado).
   Aplicacion independiente en su propio dominio. El backend de datos se reenvia
   al servicio de DGTech Store y el catalogo se ajusta igual que en el sistema. */

const ORIGEN = 'https://tienda-v33.domingoguerra688.workers.dev';

const FUERA = ['planmariposa', 'claseinteractiva'];

/* Fichas propias de esta capa. */
const PROPIAS = [
  {
    slug: 'pedipos',
    iconUrl: '/icons/pedipos.png',
    appUrl: 'https://pedipos.pages.dev/',
    installUrl: 'https://pedipos.pages.dev/?instalar=1',
    previewUrl: 'https://pedipos.pages.dev/',
    downloadUrl: 'https://pedipos.pages.dev/',
  },
  {
    slug: 'planapp',
    name: 'PlanApp',
    category: 'Educación',
    developer: 'DGTech',
    tagline: 'Panel docente: planificación, asistencia y boletines.',
    description: 'PlanApp reune la planificacion mensual, la asistencia, las calificaciones y los boletines del docente en un solo panel, alineado al curriculo oficial del Ministerio de Educacion. Se instala y funciona como aplicacion independiente.',
    iconUrl: '/icons/planapp.png',
    iconEmoji: '🎓',
    emoji: '🎓',
    appUrl: 'https://mingo20.github.io/colegio-reformado-esperanza/plan-docente-inicial.html',
    installUrl: 'https://mingo20.github.io/colegio-reformado-esperanza/plan-docente-inicial.html',
    previewUrl: 'https://mingo20.github.io/colegio-reformado-esperanza/plan-docente-inicial.html',
    downloadUrl: 'https://mingo20.github.io/colegio-reformado-esperanza/plan-docente-inicial.html',
    platforms: ['Android', 'iOS', 'PC'],
    verified: true,
    installs: 0,
    rating: 0,
    ratingCount: 0,
    featured: true,
    status: 'approved',
    available: true,
  },
  {
    slug: 'firmabal',
    name: 'FirmAbal',
    category: 'Gestión',
    developer: 'DGTech',
    tagline: 'Captura territorial de afiliaciones con lectura de cédula.',
    description: 'FirmAbal digitaliza la captura de afiliaciones en campo: lee la cedula, valida los datos y guarda cada registro aunque no haya internet, para sincronizarlo despues. Funciona como aplicacion instalable en el telefono o la tableta.',
    iconUrl: '/icons/firmabal.png',
    iconEmoji: '✍️',
    emoji: '✍️',
    appUrl: 'https://mingo20.github.io/firmabal-pwa/',
    installUrl: 'https://mingo20.github.io/firmabal-pwa/',
    previewUrl: 'https://mingo20.github.io/firmabal-pwa/',
    downloadUrl: 'https://mingo20.github.io/firmabal-pwa/',
    platforms: ['Android', 'iOS', 'PC'],
    verified: true,
    installs: 0,
    rating: 0,
    ratingCount: 0,
    featured: true,
    status: 'approved',
    available: true,
  },
  {
    slug: 'tienda',
    name: 'DGTech Tienda',
    category: 'Comercio',
    developer: 'DGTech',
    tagline: 'Toda la tienda de aplicaciones DGTech en su propia app.',
    description: 'Catalogo completo de aplicaciones DGTech: descubre, instala y actualiza las apps del ecosistema desde un solo lugar. Se instala en Android, iPhone y PC y funciona sin conexion.',
    iconUrl: '/icons/tienda.png',
    iconEmoji: '🛍',
    emoji: '🛍',
    appUrl: 'https://dgtech-tienda.pages.dev/',
    installUrl: 'https://dgtech-tienda.pages.dev/?instalar=1',
    previewUrl: 'https://dgtech-tienda.pages.dev/',
    downloadUrl: 'https://dgtech-tienda.pages.dev/',
    platforms: ['Android', 'iOS', 'PC'],
    verified: true,
    installs: 0,
    rating: 0,
    ratingCount: 0,
    featured: false,
    status: 'approved',
    available: true,
  },
  {
    slug: 'panel',
    name: 'DGTech Panel',
    category: 'Gestión',
    developer: 'DGTech',
    tagline: 'Administra apps, clientes y licencias desde el telefono.',
    description: 'Panel administrativo de DGTech Store: revisa apps publicadas, clientes, licencias y resumen del negocio. Se instala como aplicacion independiente y funciona sin conexion.',
    iconUrl: '/icons/panel.png',
    iconEmoji: '🎛',
    emoji: '🎛',
    appUrl: 'https://dgtech-panel.pages.dev/',
    installUrl: 'https://dgtech-panel.pages.dev/?instalar=1',
    previewUrl: 'https://dgtech-panel.pages.dev/',
    downloadUrl: 'https://dgtech-panel.pages.dev/',
    platforms: ['Android', 'iOS', 'PC'],
    verified: true,
    installs: 0,
    rating: 0,
    ratingCount: 0,
    featured: false,
    status: 'approved',
    available: true,
  },
];

function ficha(app) {
  return Object.assign({
    slug: app.slug,
    name: app.name,
    category: app.category || 'Aplicaciones',
    developer: 'DGTech',
    tagline: app.tagline || '',
    description: app.description || '',
    iconUrl: app.iconUrl || null,
    iconEmoji: app.iconEmoji || '📦',
    emoji: app.emoji || '📦',
    appUrl: app.appUrl,
    installUrl: app.installUrl || app.appUrl,
    previewUrl: app.previewUrl || app.appUrl,
    downloadUrl: app.downloadUrl || app.appUrl,
    platforms: app.platforms || ['Android', 'iOS', 'PC'],
    verified: app.verified !== false,
    installs: app.installs || 0,
    rating: app.rating || 0,
    ratingCount: app.ratingCount || 0,
    featured: !!app.featured,
    status: app.status || 'approved',
    available: true,
  }, {});
}

/* Mezcla el catalogo del backend con las fichas propias. */
function catalogo(base) {
  const lista = (Array.isArray(base) ? base : [])
    .filter((a) => a && a.slug && FUERA.indexOf(a.slug) === -1)
    .map((a) => {
      const p = PROPIAS.find((x) => x.slug === a.slug);
      return p ? Object.assign({}, a, p) : a;
    });
  const hay = new Set(lista.map((a) => a.slug));
  for (const app of PROPIAS) if (!hay.has(app.slug)) lista.push(ficha(app));
  return lista;
}



function json(datos, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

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
    const ruta = url.pathname;

    if (ruta.startsWith('/api/')) {
      const res = await pasar(request, ruta);
      if (request.method !== 'GET') return res;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return res;
      let datos;
      try { datos = await res.clone().json(); } catch (e) { return res; }

      if (ruta === '/api/apps') {
        return json(Object.assign({}, datos, { apps: catalogo(datos.apps) }));
      }
      return res;
    }

    return env.ASSETS.fetch(request);
  },
};
