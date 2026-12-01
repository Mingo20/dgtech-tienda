/* ============================================================
   DGTech Store — aplicación cliente
   Navegación sin recargas, vista previa embebida y descarga
   como única acción posible.
   ============================================================ */

const $ = (sel, root = document) => root.querySelector(sel);
const views = $('#views');
const toastEl = $('#toast');

const state = {
  apps: [],
  filter: 'Todas',
  query: '',
  current: null
};

/* ---------------- Utilidades ---------------- */

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

const num = (n) => new Intl.NumberFormat('es-DO').format(n || 0);

function stars(avg) {
  if (!avg) return '<span class="rating"><i>★</i>Nueva</span>';
  return `<span class="rating"><i>★</i>${avg.toFixed(1)}</span>`;
}

function platform() {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  requestAnimationFrame(() => toastEl.classList.add('show'));
  clearTimeout(toast._t);
  toast._t = setTimeout(() => {
    toastEl.classList.remove('show');
    setTimeout(() => { toastEl.hidden = true; }, 400);
  }, 2600);
}


/* Si el escritorio quita o agrega una app en otra pestaña, el boton de la ficha se ajusta solo. */
window.addEventListener('storage', function (e) {
  if (e.key !== 'dgtech.installed' && e.key !== 'dg.desk.v2') return;
  try {
    var b = document.getElementById('install-btn');
    if (!b || !b.dataset || !b.dataset.slug) return;
    var dentro = lib.has(b.dataset.slug);
    b.classList.toggle('done', dentro);
    var l = b.querySelector('.bi-label');
    if (l) l.textContent = dentro ? 'Abrir en mi escritorio' : 'Instalar'; /* instalar-etiqueta */
  } catch (err) {}
});

/* Biblioteca local */
const lib = {
  key: 'dgtech.library',
  all() {
    try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch { return []; }
  },
  add(app) {
    const list = this.all().filter((a) => a.slug !== app.slug);
    list.unshift({ slug: app.slug, name: app.name, emoji: app.emoji, date: new Date().toISOString() });
    localStorage.setItem(this.key, JSON.stringify(list.slice(0, 60)));
  },
  has(slug) { return this.all().some((a) => a.slug === slug); },
  remove(slug) {
    localStorage.setItem(this.key, JSON.stringify(this.all().filter((a) => a.slug !== slug)));
  }
};

/* ---------------- Transiciones suaves ---------------- */

let vtBusy = false;

function render(html, { animate = true, after = null } = {}) {
  const paint = () => {
    views.innerHTML = `<div class="view">${html}</div>`;
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (after) after();
  };
  if (animate && document.startViewTransition && !vtBusy) {
    vtBusy = true;
    const t = document.startViewTransition(paint);
    const done = () => { vtBusy = false; };
    if (t.finished) t.finished.then(done, done); else setTimeout(done, 600);
  } else {
    paint();
  }
}

/* ---------------- Datos ---------------- */

async function loadCatalog(force = false) {
  if (state.apps.length && !force) return state.apps;
  try {
    const res = await fetch('/api/apps?limit=60');
    const data = await res.json();
    state.apps = (data.apps || []).map((a) => ({
      ...a,
      emoji: a.emoji || '📦'
    }));
  } catch {
    state.apps = [];
  }
  try { installed.ensure(); } catch (e) {}
  return state.apps;
}

const CATS_FIJAS = ['Comercio', 'Educación', 'Gestión', 'Diversión', 'Finanzas', 'Salud', 'Legal', 'Gobierno'];
const categories = () => {
  const set = new Set(state.apps.map((a) => a.category).filter(Boolean));
  CATS_FIJAS.forEach((c) => set.add(c));
  return ['Todas', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
};

/* ---------------- Tarjetas ---------------- */

/* Icono oficial: se toma del paquete de cada aplicacion. */
function iconOf(app, extra = '') {
  const slug = esc(app.slug);
  const emoji = esc(app.emoji || '\u{1F4E6}');
  return '<span class="appicon ' + extra + '" data-emoji="' + emoji + '">' +
    '<img src="' + esc(app.iconUrl || ('/icons/' + slug + '.png')) + '" alt="' + esc(app.name) + '" loading="lazy"' +
    ' onerror="if(!this.dataset.n){this.dataset.n=1;this.src=\'/apps/' + slug + '/img/logo-192.png\';}' +
    'else{this.remove();if(this.parentNode)this.parentNode.classList.add(\'sin-icono\');}">' +
    '</span>';
}

function nota(app) {
  const p = ratings.promedio(app.slug);
  return p || app.rating || 0;
}

/* Apps instaladas en el Escritorio DGTech. Clave compartida con el Escritorio. */
const installed = {
  key: 'dgtech.installed',
  all() {
    try { const raw = localStorage.getItem(this.key); return raw === null ? null : JSON.parse(raw); }
    catch { return null; }
  },
  save(list) { try { localStorage.setItem(this.key, JSON.stringify([...new Set(list)])); } catch (e) {} },
  ensure() {
    let l = this.all();
    if (l === null) {
      /* Lo instalado es exactamente lo que hay en el escritorio. Si aun no hay
         escritorio guardado, entran todas menos Tienda y Panel, que viven aparte. */
      let enEscritorio = null;
      try {
        const d = JSON.parse(localStorage.getItem('dg.desk.v2') || 'null');
        if (d && Array.isArray(d.items)) {
          enEscritorio = [];
          d.items.forEach((it) => {
            if (it.t === 'app' && it.s) enEscritorio.push(it.s);
            else if (it.t === 'folder') (it.apps || []).forEach((s) => enEscritorio.push(s));
          });
        }
      } catch (e) {}
      if (!enEscritorio) {
        enEscritorio = (state.apps || []).map((a) => a.slug);
      }
      l = enEscritorio;
      this.save(l);
    }
    return l;
  },
  has(slug) { return this.ensure().includes(slug); },
  add(slug) { const l = this.ensure(); if (!l.includes(slug)) l.push(slug); this.save(l); },
  remove(slug) { this.save(this.ensure().filter((x) => x !== slug)); }
};
window.DGInstalled = installed;

function scoreHTML(app) {
  const n = nota(app);
  if (!n) return '<span class="score"><i>★</i><b>0</b></span>';
  return '<span class="score"><i>★</i><b>' + n.toFixed(1) + '</b></span>';
}


const CAT_ICON = {
  'Todas': '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  'Comercio': '<path d="M5 7h14l-1.2 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  'Diversión': '<rect x="3" y="8" width="18" height="10" rx="5"/><path d="M8 13h3M9.5 11.5v3"/><circle cx="15.5" cy="12.4" r=".7"/><circle cx="17.2" cy="14" r=".7"/>',
  'Educación': '<path d="M3 9l9-4.5L21 9l-9 4.5z"/><path d="M7 11.5V16c0 1.2 2.2 2.5 5 2.5s5-1.3 5-2.5v-4.5"/>',
  'Finanzas': '<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
  'Gestión': '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  'Gobierno': '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>',
  'Legal': '<path d="M12 4v16M6 20h12"/><path d="M5 7h14"/><path d="M5 7l-2.5 6a3 3 0 0 0 5 0zM19 7l-2.5 6a3 3 0 0 0 5 0z"/>',
  'Salud': '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M12 9.5v4M10 11.5h4"/>',
  'Productividad': '<path d="M5 12l4.5 4.5L19 7"/>',
  'Utilidades': '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2-2z"/>'
};
function catIcon(c) {
  const p = CAT_ICON[c] || '<circle cx="12" cy="12" r="7"/><path d="M12 8v8M8 12h8"/>';
  return '<svg class="chip-ic" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
}

function card(app) {
  const soon = app.status === 'soon';
  const inLib = installed.has(app.slug);
  return `
  <a class="card play" href="#/app/${esc(app.slug)}" data-nav>
    ${iconOf(app, 'xl')}
    <div class="play-info">
      <h3>${esc(app.name)}</h3>
      <p class="play-dev">DGTech</p>
      <div class="play-meta">
        ${scoreHTML(app)}
        <span class="play-dot">·</span>
        <span>${esc(app.category || 'Aplicación')}</span>
        <span class="play-dot">·</span>
        <span class="dl-count"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:3px"><path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/></svg>${num(app.installs)}</span>
      </div>
      ${soon ? '<span class="badge soon">Pronto</span>' : (inLib ? '<span class="badge own">En tu escritorio</span>' : '')}
    </div>
    <span class="play-go" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></span>
  </a>`;
}

function featureCard(app) {
  const soon = app.status === 'soon';
  return `
  <a class="feature" href="#/app/${esc(app.slug)}" data-nav>
    <div class="f-top">
      ${iconOf(app, 'lg')}
      <div>
        <h3>${esc(app.name)}</h3>
        <p class="f-sub">${esc(app.category)} · DGTech</p>
      </div>
    </div>
    <p>${esc(app.tagline || '')}</p>
    <div class="f-foot">
      ${scoreHTML(app)}
      <span class="f-dl"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:3px"><path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/></svg>${num(app.installs)}</span>
      <span class="f-cta">${soon ? 'Ver detalles' : 'Ver y descargar'}</span>
    </div>
  </a>`;
}

/* ---------------- Vistas ---------------- */

function viewHome() {
  const list = state.apps.filter((a) => {
    const byCat = state.filter === 'Todas' || a.category === state.filter;
    const q = state.query.trim().toLowerCase();
    const byQ = !q || (a.name + ' ' + a.category + ' ' + (a.tagline || '')).toLowerCase().includes(q);
    return byCat && byQ;
  });

  const destacadas = list.filter((a) => a.featured && a.status !== 'soon');
  // Todas las aplicaciones incluye también las destacadas (aparecen en ambos lados).
  const resto = list.slice();

  return `
    <section class="hero">
      <div class="ocultar-movil"><span class="eyebrow">Aplicaciones DGTech</span>
      <h1 class="display">Software que se instala, no que se visita.</h1>
      <p class="lede">Descubre las aplicaciones de DGTech y llévalas a tu pantalla de inicio. Sin tiendas intermedias, sin enlaces sueltos.</p></div>
      

      <label class="searchwrap" for="q">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.4"/><path d="M16 16l4.2 4.2"/></svg>
        <input id="q" type="search" placeholder="Buscar en DGTech" autocomplete="off" value="${esc(state.query)}">
      </label>
    </section>

    <div class="railchips" id="chips">
      ${categories().map((c) => `<button class="chip ${c === state.filter ? 'active' : ''}" data-cat="${esc(c)}">${catIcon(c)}<span>${esc(c)}</span></button>`).join('')}
    </div>

    ${destacadas.length ? `
      <div class="featured-row" id="featrow">${destacadas.map(featureCard).join('')}</div>
    ` : ''}

    <div class="section-head">
      <h2>${state.query ? 'Resultados' : 'Todas las aplicaciones'}</h2>
      <span>${resto.length} ${resto.length === 1 ? 'aplicación' : 'aplicaciones'}</span>
    </div>

    <div class="grid stagger">
      ${resto.length ? resto.map(card).join('') : `<div class="empty" style="grid-column:1/-1"><div class="em">◌</div><h3>Sin coincidencias</h3><p>Prueba con otra palabra o categoría.</p></div>`}
    </div>
    <div style="height:26px"></div>
  `;
}

function mountDock(html) {
  unmountDock();
  const dock = document.createElement('div');
  dock.className = 'cta-dock';
  dock.id = 'cta-dock';
  dock.innerHTML = html;
  document.body.appendChild(dock);
}

function unmountDock() {
  const old = document.getElementById('cta-dock');
  if (old) old.remove();
}

/* Contenido persuasivo por aplicacion: lo que hace, para quien y por que instalarla. */
const FICHAS = {
  pedipos: {
    para: 'Colmados, minimarkets, almacenes y ventorrillos',
    puntos: [
      'Vende hablando: dicta el pedido y el talonario se arma solo.',
      'Cobra en efectivo, tarjeta o a crédito con seguimiento por cliente.',
      'Emite comprobante fiscal electrónico (e-CF) sin salir de la venta.',
      'Funciona con el modo avión activado y sincroniza cuando vuelve la señal.'
    ],
    porque: 'Es el punto de venta más rápido del país: cobra al ritmo del cliente sin detener la fila.'
  },
  planmariposa: {
    para: 'Docentes y centros educativos del nivel inicial',
    puntos: [
      'Planificación mensual completa lista para entregar.',
      'Cuatro semanas desarrolladas y veinte planes diarios.',
      'Alineada al currículo oficial dominicano.',
      'Se abre en el celular, sin instalar nada más.'
    ],
    porque: 'Te ahorra las horas de planificar: abres, revisas y entregas.'
  },
  claseinteractiva: {
    para: 'Docentes que quieren clases más dinámicas',
    puntos: [
      'Actividades interactivas listas para proyectar.',
      'Funciona sin conexión en el aula.',
      'Compatible con celular, tableta y computadora.'
    ],
    porque: 'Convierte una clase plana en una experiencia que los estudiantes siguen.'
  }
};

function ficha(app) {
  return FICHAS[app.slug] || {
    para: 'Comercios y personas que necesitan trabajar mejor',
    puntos: [
      'Instalación directa, sin tiendas de aplicaciones.',
      'Funciona aunque la conexión falle.',
      'Actualizaciones automáticas.'
    ],
    porque: app.tagline || 'Hecha por DGTech para resolver un problema real.'
  };
}

/* Calificaciones guardadas en el dispositivo */
const ratings = {
  key: 'dgtech.ratings',
  all() { try { return JSON.parse(localStorage.getItem(this.key) || '{}'); } catch { return {}; } },
  for(slug) { return this.all()[slug] || []; },
  add(slug, estrellas, comentario) {
    const a = this.all();
    (a[slug] = a[slug] || []).unshift({ estrellas, comentario, fecha: new Date().toISOString() });
    localStorage.setItem(this.key, JSON.stringify(a));
  },
  promedio(slug) {
    const r = this.for(slug);
    if (!r.length) return 0;
    return r.reduce((x, y) => x + y.estrellas, 0) / r.length;
  }
};

/* Plan actual del usuario */
const plan = {
  key: 'dgtech.plan',
  get() { try { return JSON.parse(localStorage.getItem(this.key) || 'null'); } catch { return null; } },
  set(p) { localStorage.setItem(this.key, JSON.stringify(p)); }
};

const DEV = { movil: [390, 844], tablet: [834, 1112], pc: [1440, 900] };

function fitFrame() {
  const frame = $('#frame');
  const stage = $('#devstage');
  if (!frame || !stage) return;
  const ifr = stage.querySelector('iframe');
  if (!ifr) return;
  const dev = frame.dataset.dev || 'movil';
  const [w, h] = DEV[dev] || DEV.movil;
  const cw = stage.clientWidth;
  const ch = stage.clientHeight;
  if (!cw || !ch) return;
  const esc = Math.min(cw / w, ch / h);
  ifr.style.position = 'absolute';
  ifr.style.width = w + 'px';
  ifr.style.height = h + 'px';
  ifr.style.transformOrigin = 'top left';
  ifr.style.transform = 'scale(' + esc + ')';
  ifr.style.left = Math.max(0, (cw - w * esc) / 2) + 'px';
  ifr.style.top = Math.max(0, (ch - h * esc) / 2) + 'px';
}

window.setDevice = function setDevice(dev) {
  const frame = $('#frame');
  const sw = $('#devswitch');
  if (!frame) return;
  frame.dataset.dev = dev;
  frame.classList.remove('dev-movil', 'dev-tablet', 'dev-pc');
  frame.classList.add('dev-' + dev);
  if (sw) {
    sw.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.dev === dev;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  fitFrame();
};

function viewDetail(slug) {
  const app = state.apps.find((a) => a.slug === slug);
  if (!app) {
    return `<div class="detail">
      <div class="empty" style="margin-top:20px"><div class="em">◌</div><h3>No encontrada</h3><p>Esta aplicación ya no está en el catálogo.</p></div>
    </div>`;
  }
  state.current = app;
  const soon = app.status === 'soon';
  const inLib = installed.has(app.slug);
  const f = ficha(app);
  const mias = ratings.for(app.slug);
  const prom = ratings.promedio(app.slug);
  const nota = prom || app.rating || 0;

  return `
  <div class="detail detail-play">

    <header class="dp-head">
      ${iconOf(app, 'xxl')}
      <div class="dp-title">
        <h1>${esc(app.name)}</h1>
        <p class="dp-dev">DGTech</p>
        <p class="dp-cat">${esc(app.category)}</p>
      </div>
    </header>

    <div class="dp-stats">
      <div><b>${nota ? nota.toFixed(1) : 'Nueva'}<i>★</i></b><span>${mias.length || app.ratingCount || 0} opiniones</span></div>
      <div><b>${num(app.installs)}</b><span>Descargas</span></div>
      <div><b>${app.verified ? 'PWA' : 'Web'}</b><span>${app.verified ? 'Verificada' : 'Aplicación'}</span></div>
    </div>

    <div class="dp-install">
      <button class="btn-install ${inLib ? 'done' : ''}" id="install-btn" type="button" data-slug="${esc(app.slug)}" ${soon ? 'disabled' : ''}>
        <span class="bi-label">${soon ? 'Aún no disponible' : (inLib ? 'Abrir en mi escritorio' : 'Instalar')}</span>
        <span class="bi-prog"><i></i></span>
      </button>
    </div>

    <section class="dp-block pv-collapsible" id="pvBlock">
      <button class="pv-toggle" id="pvToggle" type="button" aria-expanded="false" aria-controls="frame">
        <span class="pv-txt">Ver vista previa</span>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <div class="frame-wrap">
        <div class="frame-bar">
          <i></i><i></i><i></i>
          <span class="live"><b></b>${soon ? 'Vista previa' : 'Vista previa en vivo'}</span>
        </div>
        <div class="devswitch" id="devswitch" role="tablist" aria-label="Tamaño de la vista previa">
          <button type="button" data-dev="movil" class="on" aria-pressed="true" onclick="setDevice('movil')">Móvil</button>
          <button type="button" data-dev="tablet" aria-pressed="false" onclick="setDevice('tablet')">Tablet</button>
          <button type="button" data-dev="pc" aria-pressed="false" onclick="setDevice('pc')">PC</button>
        </div>
        <div class="frame dev-movil" id="frame" data-dev="movil">
          <div class="skeleton"><div class="spin"></div>Preparando la vista previa…</div>
          ${soon ? `
            <div class="fallback">
              ${iconOf(app, 'lg')}
              <h4>Muy pronto</h4>
              <p>${esc(app.name)} está en preparación. Te avisaremos cuando esté disponible.</p>
            </div>` : `
            <div class="devstage" id="devstage"><iframe id="pv" src="${esc(app.previewUrl)}" title="Vista previa de ${esc(app.name)}" referrerpolicy="no-referrer" allow="fullscreen; clipboard-write"></iframe></div>`}
        </div>
      </div>
    </section>

    <section class="dp-block dp-info">
      <h2>Acerca de esta app</h2>
      <p class="desc">${esc(app.description || app.tagline || '')}</p>

      <div class="why-box">
        <span class="why-tag">Por qué instalarla</span>
        <p>${esc(f.porque)}</p>
      </div>

      <div class="bloque">
        <h4>Qué puedes hacer con ${esc(app.name)}</h4>
        <ul class="puntos">
          ${f.puntos.map((p) => `<li>${esc(p)}</li>`).join('')}
        </ul>
      </div>

      <div class="bloque">
        <h4>Para quién es</h4>
        <p class="para">${esc(f.para)}</p>
      </div>

      <div class="spec">
        <div class="spec-row"><span>Desarrollador</span><span>DGTech</span></div>
        <div class="spec-row"><span>Categoría</span><span>${esc(app.category)}</span></div>
        <div class="spec-row"><span>Disponible en</span><span>Android · iPhone · PC</span></div>
        <div class="spec-row"><span>Instalación</span><span>${soon ? 'Próximamente' : 'Directa a tu escritorio DGTech'}</span></div>
        <div class="spec-row"><span>Sin conexión</span><span>Sí, después de la primera apertura</span></div>
        <div class="spec-row"><span>Actualizaciones</span><span>Automáticas</span></div>
      </div>
    </section>

    <section class="dp-block rate-card" id="rate">
      <h3>¿Ya la probaste? Califícala</h3>
      <p class="rate-sub">Tu calificación ayuda a otros a decidir.</p>
      <div class="stars-pick" id="stars-pick" role="radiogroup" aria-label="Calificación">
        ${[1,2,3,4,5].map((n) => `<button type="button" data-v="${n}" aria-label="${n} estrellas">★</button>`).join('')}
      </div>
      <textarea id="rate-comment" rows="2" placeholder="¿Qué te pareció? (opcional)"></textarea>
      <button class="btn-primary" id="rate-send">Enviar calificación</button>
      ${mias.length ? `<div class="rate-list">
        <span class="rate-titulo">Tus calificaciones (${mias.length})</span>
        ${mias.slice(0,3).map((r) => `<div class="rate-item"><span class="rate-stars">${'★'.repeat(r.estrellas)}${'☆'.repeat(5-r.estrellas)}</span><span>${esc(r.comentario || 'Sin comentario')}</span></div>`).join('')}
      </div>` : ''}
    </section>
  </div>`;
}

/* Planes disponibles. El cobro es manual desde el panel de clientes. */
const PLANES = [
  {
    id: 'basico', nombre: 'Básico', precio: 0, periodo: 'gratis',
    para: 'Para probar sin compromiso',
    incluye: ['1 aplicación activa', 'Uso en 1 dispositivo', 'Actualizaciones automáticas', 'Soporte por WhatsApp']
  },
  {
    id: 'pro', nombre: 'Pro', precio: 450, periodo: 'al mes',
    para: 'Para el comerciante que vive de su negocio',
    incluye: ['Todas las aplicaciones', 'Hasta 3 dispositivos', 'Ventas y facturación sin límite', 'Respaldo en la nube', 'Soporte prioritario']
  },
  {
    id: 'negocio', nombre: 'Negocio', precio: 1200, periodo: 'al mes',
    para: 'Para negocios con varios puestos o sucursales',
    incluye: ['Todo lo del plan Pro', 'Hasta 10 dispositivos', 'Varios usuarios y cajas', 'Reportes y analítica', 'Acompañamiento en la instalación']
  }
];

function viewLibrary() {
  const items = lib.all();
  const enriched = items.map((i) => state.apps.find((a) => a.slug === i.slug) || i);
  const actual = plan.get();
  const nombrePlan = actual ? actual.nombre : 'Básico';
  const esPago = !!(actual && actual.precio);
  const detallePlan = actual && actual.precio
    ? 'RD$' + num(actual.precio) + ' · ' + actual.periodo
    : 'Sin costo mensual';

  return `
    <section class="hero">
      <div class="ocultar-movil"><span class="eyebrow">Tu espacio</span>
      <h1 class="display">Mi biblioteca</h1>
      <p class="lede">Las aplicaciones que has descargado desde DGTech Store, listas para abrir en cualquier momento.</p></div>
    </section>

    <section class="plan-card2">
      <div class="pc2-head">
        <span class="pc2-tag">Plan actual</span>
        <span class="pc2-estado ${esPago ? 'activo' : 'gratis'}"><i></i>${esPago ? 'Activo' : 'Gratuito'}</span>
      </div>
      <div class="pc2-body">
        <div class="pc2-name">
          ${esPago ? `<h3>${esc(nombrePlan)}</h3><p>${esc(detallePlan)}</p>` : ''}
        </div>
        <div class="pc2-meta">
          <div><b>${enriched.length}</b><span>app${enriched.length === 1 ? '' : 's'}</span></div>
          <div><b>${esPago ? 'Ilimitado' : '1'}</b><span>${esPago ? 'acceso' : 'dispositivo'}</span></div>
          <div><b>${esPago ? 'Sí' : 'No'}</b><span>soporte</span></div>
        </div>
      </div>
      <div class="pc2-foot">
        <a class="btn-secondary" href="#/suscripciones" data-nav>Ver planes</a>
        <span class="pc2-nota">El cobro se coordina por WhatsApp y se activa desde el panel.</span>
      </div>
    </section>

    <div class="section-head"><h2>Aplicaciones</h2><span>${enriched.length}</span></div>

    ${enriched.length ? `<div class="lib-grid">${enriched.map((a) => `
      <a class="card lib-card" href="#/app/${esc(a.slug)}" data-nav>
        <div class="card-top">${iconOf(a)}</div>
        <h3>${esc(a.name)}</h3>
        <div class="card-foot">${scoreHTML(a)}</div>
        <span class="card-cat">${esc(a.category || 'Aplicación')}</span>
      </a>`).join('')}</div>`
      : `<div class="empty"><div class="em">◌</div><h3>Tu biblioteca está vacía</h3><p>Cuando descargues una aplicación aparecerá aquí.</p></div>`}

    <div style="height:26px"></div>
  `;
}

function viewSubs() {
  const actual = plan.get();
  const actualId = actual ? actual.id : 'basico';
  return `
    <section class="hero">
      <div class="ocultar-movil"><span class="eyebrow">Suscripciones</span>
      <h1 class="display">Un plan para cada tamaño de negocio.</h1>
      <p class="lede">Elige el plan que necesitas. La activación es manual: nos escribes, confirmamos el pago y tu plan queda activo el mismo día.</p></div>
    </section>

    <div class="planes">
      ${PLANES.map((p) => `
        <div class="plan ${p.id === actualId ? 'actual' : ''}">
          ${p.id === actualId ? '<span class="plan-badge">Tu plan</span>' : ''}
          <h3>${esc(p.nombre)}</h3>
          <p class="plan-para">${esc(p.para)}</p>
          <p class="plan-monto">${p.precio ? 'RD$' + num(p.precio) : 'Gratis'}<span>${p.precio ? ' / ' + esc(p.periodo) : ''}</span></p>
          <ul class="plan-incluye">
            ${p.incluye.map((x) => `<li>${esc(x)}</li>`).join('')}
          </ul>
          <button class="btn-primary plan-btn" data-plan="${p.id}">
            ${p.id === actualId ? 'Plan actual' : 'Solicitar este plan'}
          </button>
        </div>`).join('')}
    </div>

    <div class="nota-pago">
      <h4>Cómo se paga</h4>
      <p>Por ahora el cobro se coordina directo con DGTech por WhatsApp al <b>829-646-9885</b>. Al confirmarse el pago, el plan se activa desde el panel de clientes y aparece de inmediato en Mi biblioteca. La pasarela de pago en línea llega en la siguiente fase.</p>
    </div>
    <div style="height:26px"></div>
  `;
}

function viewStudio() {
  const total = state.apps.length;
  const pasos = [
    ['1', 'Instalas DGTech', 'Una sola descarga. El ecosistema completo queda en tu dispositivo, listo en segundos.'],
    ['2', 'Abres tu Escritorio', 'Todas las aplicaciones viven ahí, organizadas y a un toque de distancia.'],
    ['3', 'Trabajas sin fricción', 'Cada app abre a pantalla completa, con tu sesión y tus datos ya cargados.']
  ];
  const pilares = [
    ['Sistema, no catálogo', 'Tienda, escritorio y ejecución de aplicaciones en un mismo entorno. No dependes de Android, Windows ni iOS: funciona en el navegador y se instala si lo quieres.',
      '<rect x="3" y="3.5" width="18" height="13" rx="2.5"/><path d="M8 20.5h8"/><path d="M12 16.5v4"/>'],
    ['Cero instalaciones por app', 'Instalas la tienda una vez y ya tienes todas las aplicaciones. Cada nueva app aparece en tu escritorio sin descargar nada.',
      '<path d="M12 3v11"/><path d="M7.5 9.5L12 14l4.5-4.5"/><path d="M4 20h16"/>'],
    ['Todo bajo un dominio', 'Las aplicaciones se ejecutan dentro de DGTech, no en enlaces externos. Controlas el acceso, las versiones y quién entra.',
      '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.6 2.4 2.6 14.6 0 17"/>'],
    ['Sesión que no se repite', 'Entras una vez y trabajas en todas. Al volver al escritorio, cada app sigue donde la dejaste.',
      '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c1.6-3.4 4-5 7-5s5.4 1.6 7 5"/>']
  ];

  return `
  <section class="ld-hero">
    <div class="ld-glow"></div>
    <div class="ld-hero-in">
      <span class="ld-eyebrow">DGTech · Sistema operativo web</span>
      <h1 class="ld-title">Tu escritorio,<br>en cualquier pantalla.</h1>
      <p class="ld-sub">DGTech dejó de ser una tienda de aplicaciones. Ahora es el entorno donde viven, se organizan y se ejecutan todas tus apps. Instalas una vez y trabajas en todas.</p>
      <div class="ld-cta">
        <a class="ld-btn" href="/escritorio">Abrir mi escritorio</a>
        <a class="ld-btn ghost" href="#/">Ver aplicaciones</a>
      </div>
      <div class="ld-stats">
        <div><b>${total}</b><span>aplicaciones activas</span></div>
        <div><b>1</b><span>instalación total</span></div>
        <div><b>0</b><span>descargas por app</span></div>
        <div><b>3</b><span>plataformas</span></div>
      </div>
    </div>
  </section>

  <section class="ld-section">
    <h2 class="ld-h2">Un entorno, no un escaparate</h2>
    <div class="ld-grid">
      ${pilares.map(([t, d, ic]) => `
        <article class="ld-card">
          <span class="ld-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></span>
          <h3>${t}</h3>
          <p>${d}</p>
        </article>`).join('')}
    </div>
  </section>

  <section class="ld-section">
    <h2 class="ld-h2">Así funciona</h2>
    <div class="ld-steps">
      ${pasos.map(([n, t, d]) => `
        <div class="ld-step">
          <span class="ld-num">${n}</span>
          <div><h3>${t}</h3><p>${d}</p></div>
        </div>`).join('')}
    </div>
  </section>

  <section class="ld-section">
    <div class="ld-quote">
      <p>“Software que se instala una vez y se usa para siempre. Sin tiendas intermedias, sin enlaces sueltos, sin depender del sistema de nadie.”</p>
      <span>DGTech · República Dominicana</span>
    </div>
  </section>

  <section class="ld-section">
    <div class="ld-final">
      <div>
        <h3>¿Necesitas una aplicación para tu negocio?</h3>
        <p>La construimos, la publicamos y la dejamos dentro de tu escritorio. Un solo ecosistema para todo lo que haces.</p>
      </div>
      <a class="ld-btn" href="https://wa.me/18296469885" target="_blank" rel="noopener">Hablemos</a>
    </div>
  </section>
  ${planesSection()}
  <div style="height:28px"></div>`;
}

/* Codigo de acceso al panel interno: se pide antes de montar la pantalla. */
function panelAbierto() {
  /* Acceso libre por ahora: se abre al pulsar Entrar, sin codigo. */
  return true;
}

function usuarioActual() {
  try { return JSON.parse(localStorage.getItem('dg.user') || 'null'); } catch (e) { return null; }
}

async function entrarConPuter() {
  if (!window.puter || !puter.auth) { toast('El inicio de sesión no está disponible ahora mismo.'); return; }
  try {
    await puter.auth.signIn();
    const u = await puter.auth.getUser();
    const nombre = (u && (u.username || u.email)) || 'Usuario';
    localStorage.setItem('dg.user', JSON.stringify({ username: nombre, desde: new Date().toISOString() }));
    toast('Sesión iniciada como ' + nombre);
    route();
  } catch (e) {
    toast('No se pudo iniciar sesión.');
  }
}

function salirCuenta() {
  localStorage.removeItem('dg.user');
  try { if (window.puter && puter.auth && puter.auth.signOut) puter.auth.signOut(); } catch (e) {}
  toast('Sesión cerrada');
  route();
}

function viewPerfil() {
  const u = usuarioActual();
  const mis = state.apps.filter((x) => lib.has(x.slug));
  const planActual = plan.get();
  const ia = !!(window.puter && puter.ai);
  return `
    <section class="hero perfil-hero">
      <span class="eyebrow">Tu cuenta</span>
      <h1 class="display">${u ? esc(u.username) : 'Entra a DGTech'}</h1>
      <p class="lede">${u ? 'Sesión activa en este dispositivo.' : 'Inicia sesión para que tus aplicaciones compartan tu cuenta y tu acceso a la IA.'}</p>
    </section>
    <div class="perfil-card">
      <div class="perfil-row"><span>Aplicaciones instaladas</span><b>${mis.length}</b></div>
      <div class="perfil-row"><span>Plan activo</span><b>${planActual ? planActual.nombre : 'Ninguno'}</b></div>
      <div class="perfil-row"><span>Asistente de IA</span><b>${ia ? (u ? 'Listo' : 'Pide sesión') : 'No disponible'}</b></div>
    </div>
    ${u ? '<button class="btn-primary" id="perfil-salir">Cerrar sesión</button>'
        : '<button class="btn-primary" id="perfil-entrar">Entrar con Puter</button>'}
    <div class="perfil-links">
      <a class="btn-secondary" href="#/biblioteca" data-nav>Mis aplicaciones</a>
      <a class="btn-secondary" href="#/suscripciones" data-nav>Ver planes</a>
      <a class="btn-secondary" href="#/admin" data-nav>Panel interno</a>
    </div>
    <div style="height:26px"></div>`;
}

function wirePerfil() {
  const entrar = document.getElementById('perfil-entrar');
  if (entrar) entrar.onclick = entrarConPuter;
  const salir = document.getElementById('perfil-salir');
  if (salir) salir.onclick = salirCuenta;
}

function viewAdmin() { return window.viewAdminPanel(); }
function wireAdmin() { return window.mountAdminPanel(); }

/* ---------------- Hoja de descarga ---------------- */

function openSheet(app) {
  const p = platform();
  const steps = p === 'ios' ? [
    'Toca <b>Descargar ahora</b> para abrir la aplicación.',
    'En Safari, pulsa el botón <b>Compartir</b>.',
    'Elige <b>Añadir a pantalla de inicio</b>.',
    'Confirma con <b>Añadir</b>. Listo.'
  ] : p === 'android' ? [
    'Toca <b>Descargar ahora</b> para abrir la aplicación.',
    'Pulsa el menú <b>⋮</b> del navegador.',
    'Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla principal</b>.',
    'Confirma. El icono quedará en tu inicio.'
  ] : [
    'Toca <b>Descargar ahora</b> para abrir la aplicación.',
    'En la barra de direcciones pulsa el icono de <b>instalar</b>.',
    'Confirma con <b>Instalar</b>.',
    'Se abrirá en su propia ventana, como una app de escritorio.'
  ];

  const scrim = $('#scrim');
  const sheet = $('#sheet');

  sheet.innerHTML = `
    <div class="grab"></div>
    <div class="app-head" style="gap:13px">
      <div class="appicon" style="width:52px;height:52px;border-radius:16px;font-size:24px">${esc(app.emoji)}</div>
      <div>
        <h3>${esc(app.name)}</h3>
        <p class="sheet-sub" style="margin:2px 0 0">Se instalará en tu dispositivo</p>
      </div>
    </div>
    <ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <p class="note">La tienda no muestra enlaces: al continuar, la aplicación se abre en esta misma pestaña para completar la instalación con el navegador, que es el único que puede añadirla a tu pantalla de inicio.</p>
    <div style="margin-top:16px"><button class="btn-primary" id="go">Descargar ahora</button></div>
    <div style="margin-top:10px"><button class="btn-secondary" id="cancel">Cancelar</button></div>
  `;

  scrim.hidden = false;
  sheet.hidden = false;
  requestAnimationFrame(() => {
    scrim.classList.add('show');
    sheet.classList.add('show');
  });

  const close = () => {
    scrim.classList.remove('show');
    sheet.classList.remove('show');
    setTimeout(() => { scrim.hidden = true; sheet.hidden = true; }, 460);
  };

  scrim.onclick = close;
  $('#cancel').onclick = close;

  $('#go').onclick = async () => {
    const btn = $('#go');
    btn.disabled = true;
    btn.textContent = 'Preparando descarga…';
    lib.add(app);
    fetch(`/api/apps/${encodeURIComponent(app.slug)}/install`, { method: 'POST' }).catch(() => {});
    await new Promise((r) => setTimeout(r, 620));
    btn.textContent = 'Abriendo aplicación…';
    await new Promise((r) => setTimeout(r, 380));
    if (app.installUrl) {
      goDownload(app);
    } else {
      btn.disabled = false;
      btn.textContent = 'Descargar ahora';
      toast('Esta aplicación aún no está disponible');
    }
  };
}

/* ---------------- Router ---------------- */

function setActive(route) {
  const key = route.startsWith('#/biblioteca') ? 'biblioteca'
    : route.startsWith('#/estudio') ? 'estudio'
    : route.startsWith('#/suscripciones') ? 'suscripciones'
    : route.startsWith('#/admin') ? 'admin' : 'inicio';
  document.querySelectorAll('[data-nav][data-tab], [data-nav][data-rail]').forEach((el) => {
    const id = el.dataset.tab || el.dataset.rail;
    el.classList.toggle('active', id === key);
  });
}

async function route() {
  unmountDock();
  const hash = location.hash || '#/';
  setActive(hash);

  if (hash.startsWith('#/app/')) {
    await loadCatalog();
    const slug = decodeURIComponent(hash.replace('#/app/', ''));
    render(viewDetail(slug), { after: wireDetail });
    return;
  }
  if (hash.startsWith('#/biblioteca')) {
    await loadCatalog();
    render(viewLibrary(), { after: wireLibrary });
    return;
  }
  if (hash.startsWith('#/suscripciones')) { location.replace('#/estudio'); return; }
  if (hash.startsWith('#/estudio')) {
    render(viewStudio(), { after: wirePlanButtons });
    return;
  }
  if (hash.startsWith('#/admin')) {
    render(viewAdmin(), { after: wireAdmin });
    return;
  }
  await loadCatalog();
  render(viewHome(), { after: wireHome });
}

/* ---------------- Enlaces internos ---------------- */

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  if (!a) return;
  e.preventDefault();
  const href = a.getAttribute('href');
  if (location.hash === href) return;
  history.pushState(null, '', href);
  route();
});

window.addEventListener('popstate', route);
window.addEventListener('hashchange', () => {
  if (history.state === null) route();
});

/* ---------------- Cableado de vistas ---------------- */

function wireHome() {
  const q = $('#q');
  if (q) {
    q.addEventListener('input', (e) => {
      state.query = e.target.value;
      const sel = document.activeElement === q;
      const pos = q.selectionStart;
      render(viewHome(), {
        animate: false,
        after: () => {
          wireHome();
          if (sel) {
            const nq = $('#q');
            nq.focus();
            nq.setSelectionRange(pos, pos);
          }
        }
      });
    });
  }
  document.querySelectorAll('#chips .chip').forEach((chip) => {
    chip.onclick = () => {
      state.filter = chip.dataset.cat;
      render(viewHome(), { animate: false, after: wireHome });
    };
  });
}

function wireDetail() {
  const sw = $('#devswitch');
  if (sw) {
    sw.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-dev]');
      if (b) setDevice(b.dataset.dev);
    });
  }
  setTimeout(fitFrame, 80);
  if (window.__dgFit) window.removeEventListener('resize', window.__dgFit);
  window.__dgFit = () => fitFrame();
  window.addEventListener('resize', window.__dgFit);
  const frame = $('#frame');
  const pv = $('#pv');
  if (frame && pv) {
    let settled = false;
    const ready = () => { settled = true; frame.classList.add('ready'); };
    pv.addEventListener('load', ready);
    setTimeout(() => {
      if (!settled) {
        frame.classList.add('ready');
        frame.innerHTML = `
          <div class="fallback">
            <div class="appicon lg">${esc(state.current?.emoji || '📦')}</div>
            <h4>Vista previa protegida</h4>
            <p>Esta aplicación no permite mostrarse dentro de otra. Puedes descargarla y abrirla completa en tu dispositivo.</p>
          </div>`;
      }
    }, 7000);
  }
  /* Vista previa contraíble (solo móvil vertical) */
  const pvBlock = $('#pvBlock');
  const pvToggle = $('#pvToggle');
  if (pvBlock && pvToggle) {
    const aplicar = (abierto) => {
      pvBlock.classList.toggle('open', abierto);
      pvToggle.setAttribute('aria-expanded', abierto ? 'true' : 'false');
      const txt = pvToggle.querySelector('.pv-txt');
      if (txt) txt.textContent = abierto ? 'Ocultar vista previa' : 'Ver vista previa';
      pvToggle.classList.toggle('abierto', abierto);
    };
    aplicar(false);
    pvToggle.onclick = () => aplicar(!pvBlock.classList.contains('open'));
  }

  const app = state.current;
  const soon = !app || app.status === 'soon' || !app.available;
  const inLib = lib.has(app?.slug);
  mountDock(`<button class="btn-primary" id="download-fixed" ${soon ? 'disabled' : ''}>
      ${soon ? 'Aún no disponible' : (inLib ? 'Descargar de nuevo' : 'Descargar')}
    </button>`);

  const open = () => goDownload(state.current);
  const dl = $('#download');
  const fixed = $('#download-fixed');
  if (dl) dl.onclick = open;
  if (fixed) fixed.onclick = open;

  /* Calificacion: estrellas y comentario desde la vista previa en vivo */
  const pick = $('#stars-pick');
  if (pick) {
    let elegidas = 0;
    const botones = [...pick.querySelectorAll('button')];
    botones.forEach((b) => {
      b.onclick = () => {
        elegidas = Number(b.dataset.v);
        botones.forEach((x) => x.classList.toggle('on', Number(x.dataset.v) <= elegidas));
      };
    });
    const enviar = $('#rate-send');
    if (enviar) enviar.onclick = () => {
      if (!elegidas) return toast('Elige de 1 a 5 estrellas');
      const texto = ($('#rate-comment')?.value || '').trim();
      ratings.add(app.slug, elegidas, texto);
      fetch('/api/apps/' + encodeURIComponent(app.slug) + '/rate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ stars: elegidas, comment: texto })
      }).catch(() => {});
      toast('Gracias por calificar');
      render(viewDetail(app.slug), { after: wireDetail });
    };
  }
}

function wireSubs() {
  document.querySelectorAll('[data-plan]').forEach((b) => {
    b.onclick = () => {
      const p = PLANES.find((x) => x.id === b.dataset.plan);
      if (!p) return;
      if (p.id === 'basico') {
        plan.set({ id: p.id, nombre: p.nombre, precio: 0, periodo: p.periodo });
        toast('Plan Básico activado');
        render(viewSubs(), { after: wireSubs });
        return;
      }
      const msg = encodeURIComponent('Hola DGTech, quiero activar el plan ' + p.nombre + ' de DGTech Store (RD$' + num(p.precio) + ' ' + p.periodo + ').');
      window.open('https://wa.me/18296469885?text=' + msg, '_blank', 'noopener');
      toast('Te escribimos por WhatsApp para activar tu plan');
    };
  });
}

function goDownload(app) {
  if (!app || !app.available || app.status === 'soon') return toast('Aún no disponible');
  lib.add(app);
  const propia = (window.DGDESCARGAS || {})[app.slug];
  const url = propia || new URL(app.installUrl || app.previewUrl, location.origin).href;
  const pwa = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (pwa) toast('Abriendo en el navegador. Ahí pulsa Instalar.');
  else toast('Abriendo en una pestaña nueva.');
}

function wireLibrary() {
  document.querySelectorAll('[data-open]').forEach((btn) => {
    btn.onclick = () => {
      const app = state.apps.find((a) => a.slug === btn.dataset.open);
      if (!app || !app.installUrl) return toast('Aplicación no disponible');
      goDownload(app);
    };
  });
}

/* ---------------- Hoja de descarga ---------------- */

function openSheet(app) {
  const p = platform();
  const steps = p === 'ios' ? [
    'Toca <b>Descargar ahora</b> para abrir la aplicación.',
    'En Safari, pulsa el botón <b>Compartir</b>.',
    'Elige <b>Añadir a pantalla de inicio</b>.',
    'Confirma con <b>Añadir</b>. Listo.'
  ] : p === 'android' ? [
    'Toca <b>Descargar ahora</b> para abrir la aplicación.',
    'Pulsa el menú <b>⋮</b> del navegador.',
    'Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla principal</b>.',
    'Confirma. El icono quedará en tu inicio.'
  ] : [
    'Toca <b>Descargar ahora</b> para abrir la aplicación.',
    'En la barra de direcciones pulsa el icono de <b>instalar</b>.',
    'Confirma con <b>Instalar</b>.',
    'Se abrirá en su propia ventana, como una app de escritorio.'
  ];

  const scrim = $('#scrim');
  const sheet = $('#sheet');

  sheet.innerHTML = `
    <div class="grab"></div>
    <div class="app-head" style="gap:13px">
      <div class="appicon" style="width:52px;height:52px;border-radius:16px;font-size:24px">${esc(app.emoji)}</div>
      <div>
        <h3>${esc(app.name)}</h3>
        <p class="sheet-sub" style="margin:2px 0 0">Se instalará en tu dispositivo</p>
      </div>
    </div>
    <ol class="steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
    <p class="note">La tienda no muestra enlaces: al continuar, la aplicación se abre en esta misma pestaña para completar la instalación con el navegador, que es el único que puede añadirla a tu pantalla de inicio.</p>
    <div style="margin-top:16px"><button class="btn-primary" id="go">Descargar ahora</button></div>
    <div style="margin-top:10px"><button class="btn-secondary" id="cancel">Cancelar</button></div>
  `;

  scrim.hidden = false;
  sheet.hidden = false;
  requestAnimationFrame(() => {
    scrim.classList.add('show');
    sheet.classList.add('show');
  });

  const close = () => {
    scrim.classList.remove('show');
    sheet.classList.remove('show');
    setTimeout(() => { scrim.hidden = true; sheet.hidden = true; }, 460);
  };

  scrim.onclick = close;
  $('#cancel').onclick = close;

  $('#go').onclick = async () => {
    const btn = $('#go');
    btn.disabled = true;
    btn.textContent = 'Preparando descarga…';
    lib.add(app);
    fetch(`/api/apps/${encodeURIComponent(app.slug)}/install`, { method: 'POST' }).catch(() => {});
    await new Promise((r) => setTimeout(r, 620));
    btn.textContent = 'Abriendo aplicación…';
    await new Promise((r) => setTimeout(r, 380));
    if (app.installUrl) {
      goDownload(app);
    } else {
      btn.disabled = false;
      btn.textContent = 'Descargar ahora';
      toast('Esta aplicación aún no está disponible');
    }
  };
}

/* ---------------- Router ---------------- */

function setActive(route) {
  const key = route.startsWith('#/biblioteca') ? 'biblioteca'
    : route.startsWith('#/estudio') ? 'estudio'
    : route.startsWith('#/suscripciones') ? 'suscripciones'
    : route.startsWith('#/admin') ? 'admin' : 'inicio';
  document.querySelectorAll('[data-nav][data-tab], [data-nav][data-rail]').forEach((el) => {
    const id = el.dataset.tab || el.dataset.rail;
    el.classList.toggle('active', id === key);
  });
}

async function route() {
  unmountDock();
  const hash = location.hash || '#/';
  setActive(hash);

  if (hash.startsWith('#/app/')) {
    await loadCatalog();
    const slug = decodeURIComponent(hash.replace('#/app/', ''));
    render(viewDetail(slug), { after: wireDetail });
    return;
  }
  if (hash.startsWith('#/biblioteca')) {
    await loadCatalog();
    render(viewLibrary(), { after: wireLibrary });
    return;
  }
  if (hash.startsWith('#/suscripciones')) { location.replace('#/estudio'); return; }
  if (hash.startsWith('#/estudio')) {
    render(viewStudio(), { after: wirePlanButtons });
    return;
  }
  if (hash.startsWith('#/perfil')) {
    await loadCatalog();
    render(viewPerfil(), { after: wirePerfil });
    return;
  }
  if (hash.startsWith('#/admin')) {
    render(viewAdmin(), { after: wireAdmin });
    return;
  }
  await loadCatalog();
  render(viewHome(), { after: wireHome });
}

/* ---------------- Enlaces internos ---------------- */

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  if (!a) return;
  e.preventDefault();
  const href = a.getAttribute('href');
  if (location.hash === href) return;
  history.pushState(null, '', href);
  route();
});

window.addEventListener('popstate', route);
window.addEventListener('hashchange', () => {
  if (history.state === null) route();
});

/* ---------------- Cableado de vistas ---------------- */

function wireHome() {
  const q = $('#q');
  if (q) {
    q.addEventListener('input', (e) => {
      state.query = e.target.value;
      const sel = document.activeElement === q;
      const pos = q.selectionStart;
      render(viewHome(), {
        animate: false,
        after: () => {
          wireHome();
          if (sel) {
            const nq = $('#q');
            nq.focus();
            nq.setSelectionRange(pos, pos);
          }
        }
      });
    });
  }
  document.querySelectorAll('#chips .chip').forEach((chip) => {
    chip.onclick = () => {
      state.filter = chip.dataset.cat;
      render(viewHome(), { animate: false, after: wireHome });
    };
  });
}

function wireDetail() {
  const frame = $('#frame');
  const pv = $('#pv');
  if (frame && pv) {
    let settled = false;
    const ready = () => { settled = true; frame.classList.add('ready'); };
    pv.addEventListener('load', ready);
    setTimeout(() => {
      if (!settled) {
        frame.classList.add('ready');
        frame.innerHTML = `
          <div class="fallback">
            <div class="appicon lg">${esc(state.current?.emoji || '📦')}</div>
            <h4>Vista previa protegida</h4>
            <p>Esta aplicación no permite mostrarse dentro de otra. Puedes descargarla y abrirla completa en tu dispositivo.</p>
          </div>`;
      }
    }, 7000);
  }
  const app = state.current;
  const soon = !app || app.status === 'soon' || !app.available;
  const inLib = installed.has(app?.slug);
  const ib = $('#install-btn');
  if (ib && !soon) ib.onclick = () => instalarEnEscritorio(state.current, ib);

  /* Calificacion: estrellas y comentario desde la vista previa en vivo */
  const pick = $('#stars-pick');
  if (pick) {
    let elegidas = 0;
    const botones = [...pick.querySelectorAll('button')];
    botones.forEach((b) => {
      b.onclick = () => {
        elegidas = Number(b.dataset.v);
        botones.forEach((x) => x.classList.toggle('on', Number(x.dataset.v) <= elegidas));
      };
    });
    const enviar = $('#rate-send');
    if (enviar) enviar.onclick = () => {
      if (!elegidas) return toast('Elige de 1 a 5 estrellas');
      const texto = ($('#rate-comment')?.value || '').trim();
      ratings.add(app.slug, elegidas, texto);
      fetch('/api/apps/' + encodeURIComponent(app.slug) + '/rate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ stars: elegidas, comment: texto })
      }).catch(() => {});
      toast('Gracias por calificar');
      render(viewDetail(app.slug), { after: wireDetail });
    };
  }
}


/* Instala la app en el escritorio DGTech: animación y aviso de confirmación */
function instalarEnEscritorio(app, btn) {
  if (!app) return;
  if (btn.classList.contains('done')) { location.href = '/escritorio/'; return; }
  if (btn.classList.contains('busy')) return;
  btn.classList.add('busy');
  const label = btn.querySelector('.bi-label');
  const bar = btn.querySelector('.bi-prog i');
  label.textContent = 'Instalando App';
  let p = 0;
  const t = setInterval(() => {
    p = Math.min(100, p + 4 + Math.random() * 7);
    bar.style.width = p + '%';
    if (p >= 100) {
      clearInterval(t);
      try {
        lib.add(app);
        installed.add(app.slug);
        const K = 'dg.desk.v2';
        const d = JSON.parse(localStorage.getItem(K) || 'null');
        if (d && Array.isArray(d.items)) {
          const ya = d.items.some((it) => (it.t === 'app' && it.s === app.slug) || (it.t === 'folder' && (it.apps || []).includes(app.slug)));
          if (!ya) { d.items.push({ t: 'app', s: app.slug }); localStorage.setItem(K, JSON.stringify(d)); }
        }
      } catch (e) {}
      setTimeout(() => {
        btn.classList.remove('busy');
        btn.classList.add('done');
        label.textContent = 'Abrir en mi escritorio';
        bar.style.width = '0%';
        mostrarInstalada(app);
      }, 260);
    }
  }, 90);
}

function mostrarInstalada(app) {
  const old = document.getElementById('inst-modal');
  if (old) old.remove();
  const m = document.createElement('div');
  m.className = 'inst-modal';
  m.id = 'inst-modal';
  m.innerHTML = `
    <div class="inst-card" role="dialog" aria-modal="true" aria-label="Aplicación instalada">
      <div class="inst-check"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      ${iconOf(app, 'lg')}
      <h3>${esc(app.name)} ya está lista</h3>
      <p>La aplicación ya está disponible en tu escritorio DGTech.</p>
      <div class="inst-acts">
        <a class="btn-primary" href="/escritorio">Ir al escritorio</a>
        <button type="button" class="btn-ghost" id="inst-close">Seguir viendo</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add('on'));
  const cerrar = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 260); };
  m.querySelector('#inst-close').onclick = cerrar;
  m.addEventListener('click', (e) => { if (e.target === m) cerrar(); });
}

function wireSubs() {
  document.querySelectorAll('[data-plan]').forEach((b) => {
    b.onclick = () => {
      const p = PLANES.find((x) => x.id === b.dataset.plan);
      if (!p) return;
      if (p.id === 'basico') {
        plan.set({ id: p.id, nombre: p.nombre, precio: 0, periodo: p.periodo });
        toast('Plan Básico activado');
        render(viewSubs(), { after: wireSubs });
        return;
      }
      const msg = encodeURIComponent('Hola DGTech, quiero activar el plan ' + p.nombre + ' de DGTech Store (RD$' + num(p.precio) + ' ' + p.periodo + ').');
      window.open('https://wa.me/18296469885?text=' + msg, '_blank', 'noopener');
      toast('Te escribimos por WhatsApp para activar tu plan');
    };
  });
}

function goDownload(app) {
  if (!app || !app.available || app.status === 'soon') return toast('Aún no disponible');
  lib.add(app);
  const propia = (window.DGDESCARGAS || {})[app.slug];
  const url = propia || new URL(app.installUrl || app.previewUrl, location.origin).href;
  const pwa = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (pwa) toast('Abriendo en el navegador. Ahí pulsa Instalar.');
  else toast('Abriendo en una pestaña nueva.');
}

function wireLibrary() {
  document.querySelectorAll('[data-open]').forEach((btn) => {
    btn.onclick = () => {
      const app = state.apps.find((a) => a.slug === btn.dataset.open);
      if (!app || !app.installUrl) return toast('Aplicación no disponible');
      goDownload(app);
    };
  });
}

/* ---------------- Arranque ---------------- */

window.addEventListener('scroll', () => {
  $('#topbar')?.classList.toggle('is-scrolled', window.scrollY > 6);
}, { passive: true });

$('#search-toggle')?.addEventListener('click', () => {
  const enInicio = !location.hash || location.hash === '#/';
  const abierto = document.body.classList.contains('buscando');
  if (enInicio && abierto) { cerrarBuscador(); return; }
  if (!enInicio) {
    location.hash = '#/';
    setTimeout(() => abrirBuscador(), 260);
  } else {
    abrirBuscador();
  }
});

function cerrarBuscador() {
  document.body.classList.remove('buscando');
  const q = document.getElementById('q');
  if (q) { q.value = ''; q.blur(); }
}

function abrirBuscador() {
  document.body.classList.add('buscando');
  const q = document.getElementById('q');
  if (q) {
    q.focus();
    q.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = $('#install-store');
  if (btn) btn.hidden = false;
});

$('#install-store')?.addEventListener('click', async () => {
  if (!deferredPrompt) return toast('Usa el menú del navegador para instalar la tienda');
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('#install-store').hidden = true;
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

route();

/* build 1795667575 */

/* ===== Asistente IA de la tienda (Puter.js) =====
   El SDK de Puter lo cubre el usuario con su propia cuenta: la tienda no paga IA
   ni guarda llaves. Si no hay Puter o falla la red, se avisa y nada mas se rompe. */
(function () {
  const fab = document.getElementById('ia-fab');
  const wrap = document.getElementById('ia-wrap');
  const btnX = document.getElementById('ia-x');
  const form = document.getElementById('ia-form');
  const q = document.getElementById('ia-q');
  const cuerpo = document.getElementById('ia-body');
  const enviar = document.getElementById('ia-send');
  if (!fab || !wrap || !form) return;

  let catalogo = null;
  let ocupado = false;

  function pintar(clase, texto) {
    const d = document.createElement('div');
    d.className = 'ia-msg ' + clase;
    d.textContent = texto;
    cuerpo.appendChild(d);
    cuerpo.scrollTop = cuerpo.scrollHeight;
    return d;
  }

  function textoDe(r) {
    if (!r) return '';
    if (typeof r === 'string') return r;
    if (r.message && r.message.content) {
      const c = r.message.content;
      if (typeof c === 'string') return c;
      if (Array.isArray(c)) return c.map((x) => (x && x.text) || '').join('');
    }
    if (r.text) return r.text;
    return String(r);
  }

  async function cargarCatalogo() {
    if (catalogo) return catalogo;
    try {
      const r = await fetch('/api/apps');
      const d = await r.json();
      const lista = d.apps || d || [];
      catalogo = lista
        .filter((a) => a.status !== 'soon')
        .map((a) => `- ${a.name} (${a.category || 'sin categoria'}): ${a.tagline || a.description || ''}`)
        .join('\n');
    } catch (e) {
      catalogo = '';
    }
    return catalogo;
  }

  function abrir() {
    wrap.hidden = false;
    setTimeout(() => q && q.focus(), 120);
  }
  function cerrar() {
    wrap.hidden = true;
  }

  fab.addEventListener('click', abrir);
  if (btnX) btnX.addEventListener('click', cerrar);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) cerrar(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wrap.hidden) cerrar(); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (ocupado) return;
    const texto = (q.value || '').trim();
    if (!texto) return;

    pintar('yo', texto);
    q.value = '';
    ocupado = true;
    if (enviar) enviar.disabled = true;
    const espera = pintar('ia', 'Pensando...');

    try {
      if (!window.puter || !puter.ai) throw new Error('sin-puter');
      const lista = await cargarCatalogo();
      const prompt =
        'Eres el asistente de DGTech Store, una tienda de aplicaciones para negocios dominicanos. ' +
        'Respondes corto, claro y en espanol dominicano neutro, sin inventar funciones que no existan. ' +
        'Aplicaciones disponibles:\n' + (lista || '(catalogo no disponible)') +
        '\n\nPregunta del usuario: ' + texto;
      const r = await puter.ai.chat(prompt);
      const respuesta = (textoDe(r) || '').trim() || 'No obtuve respuesta. Intenta de nuevo.';
      espera.textContent = respuesta;
      espera.className = 'ia-msg ia';
    } catch (err) {
      const m = String((err && err.message) || err);
      espera.className = 'ia-msg err';
      if (m === 'sin-puter') {
        espera.textContent = 'El asistente no cargo. Revisa tu conexion y vuelve a abrir la tienda.';
      } else if (/sign|auth|login|session/i.test(m)) {
        espera.textContent = 'Necesitas iniciar sesion en Puter para usar la IA. Vuelve a enviar la pregunta y acepta el aviso.';
      } else {
        espera.textContent = 'No pude responder ahora: ' + m;
      }
    } finally {
      ocupado = false;
      if (enviar) enviar.disabled = false;
      cuerpo.scrollTop = cuerpo.scrollHeight;
    }
  });
})();

/* ===== Manifiesto de capacidades por aplicacion ===== */
(function () {
  const ETIQUETA = {
    ocr: 'Lee fotos y documentos',
    chat: 'Responde preguntas',
    voz: 'Voz',
    imagen: 'Genera imagenes',
    offline: 'Funciona sin internet'
  };
  const cache = {};

  async function caps(slug) {
    if (cache[slug] !== undefined) return cache[slug];
    try {
      const r = await fetch('/api/caps?slug=' + encodeURIComponent(slug));
      const d = await r.json();
      const fila = d && d.data;
      cache[slug] = fila && fila.capabilities ? JSON.parse(fila.capabilities) : null;
    } catch (e) {
      cache[slug] = null;
    }
    return cache[slug];
  }

  async function inyectar() {
    const h = location.hash || '';
    if (!h.startsWith('#/app/')) return;
    const slug = decodeURIComponent(h.replace('#/app/', '').split('?')[0]);
    const det = document.querySelector('.detail');
    if (!det || det.querySelector('.caps-box')) return;
    const c = await caps(slug);
    if (!c) return;
    const items = [];
    (c.ia || []).forEach((k) => items.push(['IA', ETIQUETA[k] || k]));
    (c.requiere || []).forEach((k) => items.push(['', ETIQUETA[k] || k]));
    if (!items.length) return;
    const box = document.createElement('div');
    box.className = 'caps-box';
    box.innerHTML = '<span class="caps-tt">Capacidades</span>' +
      items.map(([g, t]) => '<span class="caps-chip">' + (g ? '<b>' + g + '</b> ' : '') + t + '</span>').join('');
    det.appendChild(box);
  }

  const view = document.getElementById('views');
  if (view) new MutationObserver(() => { inyectar(); }).observe(view, { childList: true });
  window.addEventListener('hashchange', () => setTimeout(inyectar, 120));
  window.addEventListener('load', () => setTimeout(inyectar, 300));
})();


/* ===== Modo detalle: fuera encabezado y barra inferior ===== */
(function () {
  function marcar() {
    var h = location.hash || '';
    document.body.classList.toggle('en-detalle', h.indexOf('#/app/') === 0);
    if (h.indexOf('#/app/') !== 0) document.body.classList.remove('buscando');
  }
  window.addEventListener('hashchange', function () { setTimeout(marcar, 30); });
  marcar();
})();

/* ===== Asistente DGTech: version reescrita =====
   No depende de que el HTML traiga sus nodos ni del orden de carga:
   la capa se crea si no existe y los eventos van por delegacion. */
(function () {
  let ocupado = false;

  function asegurar() {
    let wrap = document.getElementById('ia-wrap');
    if (wrap) {
      if (wrap.parentElement !== document.body) document.body.appendChild(wrap);
      return wrap;
    }
    wrap = document.createElement('div');
    wrap.id = 'ia-wrap';
    wrap.className = 'ia-wrap';
    wrap.setAttribute('hidden', '');
    wrap.innerHTML =
      '<div class="ia-panel" role="dialog" aria-modal="true" aria-label="Asistente DGTech">' +
        '<div class="ia-head"><b>Asistente DGTech</b>' +
          '<button type="button" id="ia-x" aria-label="Cerrar">Cerrar</button></div>' +
        '<div class="ia-body" id="ia-body"></div>' +
        '<form id="ia-form" class="ia-form">' +
          '<input id="ia-q" type="text" placeholder="Pregunta lo que quieras" autocomplete="off">' +
          '<button id="ia-send" type="submit">Enviar</button>' +
        '</form>' +
      '</div>';
    document.body.appendChild(wrap);
    return wrap;
  }

  function pintar(clase, texto) {
    const cuerpo = document.getElementById('ia-body');
    if (!cuerpo) return null;
    const d = document.createElement('div');
    d.className = 'ia-msg ' + clase;
    d.textContent = texto;
    cuerpo.appendChild(d);
    cuerpo.scrollTop = cuerpo.scrollHeight;
    return d;
  }

  function abrir() {
    const wrap = asegurar();
    wrap.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
    const q = document.getElementById('ia-q');
    if (q) setTimeout(function () { q.focus(); }, 120);
    const cuerpo = document.getElementById('ia-body');
    if (cuerpo && !cuerpo.children.length) {
      pintar('ia-bot', 'Hola. Soy el asistente de DGTech. Puedo ayudarte a elegir una aplicación o explicarte qué hace cada una.');
    }
  }

  function cerrar() {
    const wrap = document.getElementById('ia-wrap');
    if (wrap) wrap.setAttribute('hidden', '');
    document.body.style.overflow = '';
  }

  function textoDe(r) {
    if (!r) return '';
    if (typeof r === 'string') return r;
    if (r.message && r.message.content) {
      const c = r.message.content;
      if (typeof c === 'string') return c;
      if (Array.isArray(c)) return c.map(function (x) { return (x && x.text) || ''; }).join('');
    }
    if (r.text) return r.text;
    return String(r);
  }

  async function preguntar(texto) {
    if (ocupado) return;
    const q = document.getElementById('ia-q');
    const boton = document.getElementById('ia-send');
    if (!texto) return;
    ocupado = true;
    if (boton) boton.disabled = true;
    pintar('ia-yo', texto);
    if (q) q.value = '';
    const esperando = pintar('ia-bot', 'Pensando…');
    try {
      if (!window.puter || !puter.ai) throw new Error('sin-puter');
      const contexto = (window.state && state.apps ? state.apps : [])
        .filter(function (x) { return x.status !== 'soon'; })
        .map(function (x) { return '- ' + x.name + ' (' + (x.category || 'General') + '): ' + (x.tagline || ''); })
        .join('\n');
      const prompt = 'Eres el asistente de DGTech Store, una tienda de aplicaciones dominicana. ' +
        'Responde breve, claro y en español.\n\nCatalogo disponible:\n' + contexto +
        '\n\nPregunta del usuario: ' + texto;
      const r = await puter.ai.chat(prompt);
      if (esperando) esperando.remove();
      pintar('ia-bot', textoDe(r) || 'No obtuve respuesta.');
    } catch (e) {
      if (esperando) esperando.remove();
      const m = String((e && e.message) || e);
      if (m.indexOf('sin-puter') >= 0) {
        pintar('ia-bot', 'El asistente necesita la sesión de Puter. Entra desde tu cuenta y vuelve a intentarlo.');
      } else {
        pintar('ia-bot', 'No pude responder ahora mismo. Revisa tu conexión o tu sesión de Puter.');
      }
    } finally {
      ocupado = false;
      if (boton) boton.disabled = false;
    }
  }

  document.addEventListener('click', function (e) {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#ia-fab')) { e.preventDefault(); abrir(); return; }
    if (t.closest('#ia-x')) { e.preventDefault(); cerrar(); return; }
    const wrap = document.getElementById('ia-wrap');
    if (wrap && !wrap.hasAttribute('hidden') && t === wrap) cerrar();
  });

  document.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'ia-form') return;
    e.preventDefault();
    const q = document.getElementById('ia-q');
    preguntar(q ? q.value.trim() : '');
  });
})();


/* ===== URL propia de descarga por aplicacion =====
   Cada app debe instalarse desde su propio origen: si vive bajo el dominio de la
   tienda, el navegador la resuelve como la tienda instalada y no ofrece instalar. */
(function () {
  window.DGDESCARGAS = window.DGDESCARGAS || {};
  fetch('/api/caps')
    .then(function (r) { return r.json(); })
    .then(function (d) {
      (d.data || []).forEach(function (x) {
        if (x && x.slug && x.download_url) window.DGDESCARGAS[x.slug] = x.download_url;
      });
    })
    .catch(function () {});
})();

/* Vista previa contraíble (delegado global: funciona en cualquier ruta del detalle) */
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('#pvToggle');
  if (!t) return;
  e.preventDefault();
  const block = document.getElementById('pvBlock');
  if (!block) return;
  const abrir = !block.classList.contains('open');
  block.classList.toggle('open', abrir);
  t.setAttribute('aria-expanded', abrir ? 'true' : 'false');
  t.classList.toggle('abierto', abrir);
  const txt = t.querySelector('.pv-txt');
  if (txt) txt.textContent = abrir ? 'Ocultar vista previa' : 'Ver vista previa';
}, true);


/* DGTech OS v3.8.0 — sección Planes */
function planesSection(){
  const actual = plan.get();
  const actualId = actual ? actual.id : 'basico';
  return '<section class="ld-section" id="planes"><h2 class="ld-h2">Planes</h2><div class="planes">' +
    PLANES.map(function(p){
      return '<div class="plan ' + (p.id === actualId ? 'actual' : '') + '">' +
        (p.id === actualId ? '<span class="plan-badge">Tu plan</span>' : '') +
        '<h3>' + esc(p.nombre) + '</h3>' +
        '<p class="plan-para">' + esc(p.para) + '</p>' +
        '<p class="plan-monto">' + (p.precio ? 'RD$' + num(p.precio) : 'Gratis') +
          '<span>' + (p.precio ? ' / ' + esc(p.periodo) : '') + '</span></p>' +
        '<ul class="plan-incluye">' + p.incluye.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<button class="btn-primary plan-btn" data-plan="' + p.id + '">' +
          (p.id === actualId ? 'Plan actual' : 'Elegir ' + esc(p.nombre)) + '</button></div>';
    }).join('') + '</div></section>';
}
function wirePlanButtons(){
  document.querySelectorAll('[data-plan]').forEach(function(b){
    b.onclick = function(){
      const p = PLANES.find(function(x){ return x.id === b.dataset.plan; });
      if(!p) return;
      plan.set(p);
      toast('Plan ' + p.nombre + ' seleccionado');
      render(viewStudio(), { after: wirePlanButtons });
    };
  });
}
