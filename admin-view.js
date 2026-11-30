/* DGTech Store — Panel administrativo (pantalla nativa de la plataforma, sin contraseña) */
(function () {
  const A = { tab: 'resumen', apps: [], customers: [], plans: {}, summary: null, q: '', filterApp: '', busy: false };

  const e = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => 'RD$' + new Intl.NumberFormat('es-DO').format(Math.round(n || 0));
  const fdate = (s) => { if (!s) return '—'; try { return new Date(s).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' }); } catch (x) { return s; } };

  async function api(path, opt) {
    opt = opt || {};
    const r = await fetch('/api' + path, { ...opt, headers: { 'content-type': 'application/json', ...(opt.headers || {}) } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || ('Error ' + r.status));
    return d;
  }
  const note = (m) => { if (typeof toast === 'function') toast(m); };

  const IC = {
    resumen: '<path d="M4 19V9M10 19V5M16 19v-7M21 19H3"/>',
    apps: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    clientes: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5"/><path d="M16.5 5.2a3 3 0 0 1 0 5.6M18 14.2c1.8.6 3 2.2 3.3 4.8"/>',
    nuevo: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'
  };
  const ico = (k, n) => '<svg viewBox="0 0 24 24" width="' + (n || 18) + '" height="' + (n || 18) + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (IC[k] || '') + '</svg>';

  const stateTxt = { active: ['Activo', 'ok'], grace: ['Por vencer', 'warn'], expired: ['Vencido', 'bad'], suspended: ['Suspendido', 'bad'] };
  const pill = (s) => { const m = stateTxt[s] || ['—', '']; return '<span class="ad-pill ' + m[1] + '">' + m[0] + '</span>'; };
  const appName = (slug) => { const a = A.apps.find((x) => x.slug === slug); return a ? a.name : slug; };
  const appIcon = (slug, big) => '<span class="ad-ic' + (big ? ' big' : '') + '"><img src="/icons/' + e(slug) + '.png" alt="" onerror="this.style.visibility=\'hidden\'"></span>';

  async function load() {
    const [apps, cust, sum] = await Promise.all([
      api('/admin/apps?status=approved').catch(() => ({ apps: [] })),
      api('/admin/customers').catch(() => ({ customers: [], plans: {} })),
      api('/admin/summary').catch(() => null)
    ]);
    A.apps = apps.apps || [];
    A.customers = cust.customers || [];
    A.plans = cust.plans || {};
    A.summary = sum;
  }

  function shell(inner) {
    const tabs = [['resumen', 'Resumen'], ['apps', 'Apps'], ['clientes', 'Clientes'], ['nuevo', 'Nuevo']];
    return `
    <section class="ad">
      <div class="ad-bar">
        <nav class="ad-tabs" id="ad-tabs">
          ${tabs.map((t) => '<button type="button" data-t="' + t[0] + '" class="' + (A.tab === t[0] ? 'on' : '') + '">' + ico(t[0], 16) + '<span>' + t[1] + '</span></button>').join('')}
        </nav>
        <button class="ad-refresh" id="ad-refresh" type="button" aria-label="Actualizar datos">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>
        </button>
      </div>
      <div class="ad-body" id="ad-body">${inner}</div>
    </section>`;
  }

  function vResumen() {
    const s = A.summary || {};
    const k = [
      ['Clientes', s.customers || A.customers.length, ''],
      ['Activos', s.active || 0, 'ok'],
      ['Por vencer', s.grace || 0, 'warn'],
      ['Suspendidos', s.suspended || 0, 'bad'],
      ['Ingreso mensual', money(s.mrr || 0), 'money'],
      ['Licencias', s.licenses || 0, ''],
      ['Equipos', s.devices || 0, ''],
      ['Apps publicadas', A.apps.length, '']
    ];
    const porApp = A.apps.map((a) => {
      const n = A.customers.filter((c) => (c.licenses || []).some((l) => l.app === a.slug)).length;
      return '<button type="button" class="ad-row" data-goapp="' + e(a.slug) + '">' + appIcon(a.slug) + '<div class="ad-grow"><b>' + e(a.name) + '</b><span>' + e(a.category) + '</span></div><div class="ad-num"><b>' + n + '</b><span class="ad-ic-lbl" aria-label="clientes" title="Clientes">' + ico('clientes', 15) + '</span></div></button>';
    }).join('');
    return `
      <div class="ad-kpis">${k.map((x) => '<div class="ad-kpi ' + x[2] + '"><span>' + x[0] + '</span><b>' + e(x[1]) + '</b></div>').join('')}</div>
      <h2 class="ad-h2">Clientes por aplicación</h2>
      <div class="ad-card">${porApp || '<p class="ad-empty">Sin aplicaciones.</p>'}</div>`;
  }

  function vApps() {
    const cards = A.apps.map((a) => {
      const n = A.customers.filter((c) => (c.licenses || []).some((l) => l.app === a.slug)).length;
      return `
      <article class="ad-card ad-app">
        <div class="ad-app-top">
          ${appIcon(a.slug, true)}
          <div class="ad-grow"><h3>${e(a.name)}</h3><span class="ad-meta-ic">${e(a.category)} · <i class="ad-ic-lbl" title="Clientes" aria-label="Clientes">${ico('clientes', 14)}</i> ${n} · <i class="ad-ic-lbl" title="Descargas" aria-label="Descargas"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M5 20h14"/></svg></i> ${e(a.installs || 0)}</span></div>
          ${a.featured ? '<span class="ad-pill ok">Destacada</span>' : ''}
        </div>
        <div class="ad-actions">
          <button type="button" data-edit="${e(a.slug)}">Editar</button>
          <button type="button" data-feat="${e(a.slug)}">${a.featured ? 'Quitar destacado' : 'Destacar'}</button>
          <button type="button" data-verify="${e(a.slug)}">Verificar PWA</button>
          <button type="button" data-goapp="${e(a.slug)}">Ver clientes</button>
        </div>
        <div class="ad-edit" id="edit-${e(a.slug)}" hidden>
          <label>Nombre<input data-f="name" value="${e(a.name)}"></label>
          <label>Categoría<input data-f="category" value="${e(a.category)}"></label>
          <label>Frase corta<input data-f="tagline" value="${e(a.tagline || '')}"></label>
          <label>Descripción<textarea data-f="description" rows="3">${e(a.description || '')}</textarea></label>
          <div class="ad-actions"><button type="button" class="pri" data-save="${e(a.slug)}">Guardar cambios</button><button type="button" data-cancel="${e(a.slug)}">Cancelar</button></div>
        </div>
      </article>`;
    }).join('');
    return cards || '<p class="ad-empty">Sin aplicaciones publicadas.</p>';
  }

  function vClientes() {
    const q = A.q.trim().toLowerCase();
    const list = A.customers.filter((c) => {
      const okQ = !q || ((c.name || '') + ' ' + (c.business || '') + ' ' + (c.phone || '') + ' ' + (c.accessCode || '')).toLowerCase().includes(q);
      const okA = !A.filterApp || (c.licenses || []).some((l) => l.app === A.filterApp);
      return okQ && okA;
    });
    const chips = '<button type="button" class="ad-chip ' + (!A.filterApp ? 'on' : '') + '" data-fapp="">Todas</button>' + A.apps.map((a) => '<button type="button" class="ad-chip ' + (A.filterApp === a.slug ? 'on' : '') + '" data-fapp="' + e(a.slug) + '">' + e(a.name) + '</button>').join('');
    const rows = list.map((c) => `
      <article class="ad-card ad-cli">
        <div class="ad-cli-top">
          <div class="ad-avatar">${e((c.name || '?').trim().charAt(0).toUpperCase())}</div>
          <div class="ad-grow"><h3>${e(c.name)}</h3><span>${e(c.business || '')}${c.phone ? ' · ' + e(c.phone) : ''}</span></div>
          ${pill(c.status)}
        </div>
        <div class="ad-cli-meta">
          <div><span>Plan</span><b>${e(c.planLabel || c.plan)}</b></div>
          <div><span>Pagado</span><b>${money(c.paid)}</b></div>
          <div><span>Código</span><b class="ad-code">${e(c.accessCode || '—')}</b></div>
        </div>
        <div class="ad-lics">${(c.licenses || []).map((l) => '<div class="ad-lic">' + appIcon(l.app) + '<div class="ad-grow"><b>' + e(appName(l.app)) + '</b><span>Vence ' + fdate(l.expires) + ' · ' + (l.state === 'expired' ? 'vencida' : (l.daysLeft != null ? l.daysLeft + ' días' : '')) + '</span></div><span class="ad-dev">' + l.devices + '/' + l.devicesLimit + ' equipos</span></div>').join('') || '<p class="ad-empty">Sin licencias.</p>'}</div>
        <div class="ad-actions">
          <button type="button" class="pri" data-renew="${c.id}">Renovar 30 días</button>
          <button type="button" data-${c.status === 'suspended' ? 'activate' : 'suspend'}="${c.id}">${c.status === 'suspended' ? 'Reactivar' : 'Suspender'}</button>
          <button type="button" data-devices="${c.id}">Liberar equipos</button>
          ${c.phone ? '<a class="ad-wa" target="_blank" rel="noopener" href="https://wa.me/1' + e(String(c.phone).replace(/\D/g, '').replace(/^1/, '')) + '">WhatsApp</a>' : ''}
        </div>
      </article>`).join('');
    return `
      <label class="ad-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.4"/><path d="M16 16l4.2 4.2"/></svg><input id="ad-q" type="search" placeholder="Buscar cliente, negocio o código" value="${e(A.q)}"></label>
      <div class="ad-chips">${chips}</div>
      ${rows || '<p class="ad-empty">Sin clientes que coincidan.</p>'}`;
  }

  function vNuevo() {
    const planOpts = Object.keys(A.plans).map((k) => '<option value="' + k + '">' + e(A.plans[k].label) + ' · ' + money(A.plans[k].price) + '</option>').join('');
    const appOpts = A.apps.map((a) => '<label class="ad-check"><input type="checkbox" value="' + e(a.slug) + '" checked><span>' + e(a.name) + '</span></label>').join('');
    return `
    <form class="ad-card ad-form" id="ad-new">
      <h3>Nuevo cliente</h3>
      <label>Nombre<input name="name" required placeholder="Ramón Pérez"></label>
      <label>Negocio<input name="business" placeholder="Colmado La Esquinita"></label>
      <label>WhatsApp<input name="phone" inputmode="tel" placeholder="809 555 1234"></label>
      <label>Plan<select name="plan">${planOpts}</select></label>
      <fieldset><legend>Aplicaciones incluidas</legend><div class="ad-checks">${appOpts}</div></fieldset>
      <div class="ad-two">
        <label>Días de acceso<input name="days" type="number" min="1" value="30"></label>
        <label>Monto pagado (RD$)<input name="amount" type="number" min="0" value="0"></label>
      </div>
      <label>Forma de pago<select name="method"><option>efectivo</option><option>transferencia</option><option>tarjeta</option></select></label>
      <button class="ad-save" type="submit">Crear cliente</button>
    </form>`;
  }

  function view() {
    if (A.tab === 'apps') return vApps();
    if (A.tab === 'clientes') return vClientes();
    if (A.tab === 'nuevo') return vNuevo();
    return vResumen();
  }

  function paint(keepFocus) {
    const host = document.getElementById('ad-host');
    if (!host) return;
    host.innerHTML = shell(view());
    wire();
    if (keepFocus) { const q = document.getElementById('ad-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  }

  async function run(label, fn) {
    try { await fn(); await load(); paint(); note(label); } catch (x) { note(x.message || 'No se pudo completar'); }
  }

  function wire() {
    const host = document.getElementById('ad-host');
    host.querySelectorAll('#ad-tabs button').forEach((b) => {
      b.onclick = () => {
        if (A.tab === b.dataset.t) return;
        const body = document.getElementById('ad-body');
        if (body) { body.classList.add('ad-out'); }
        setTimeout(() => { A.tab = b.dataset.t; paint(); }, 150);
      };
    });
    const rf = document.getElementById('ad-refresh');
    if (rf) rf.onclick = async () => { rf.classList.add('spin'); await load(); paint(); note('Datos actualizados'); };
    host.querySelectorAll('[data-goapp]').forEach((b) => { b.onclick = () => { A.filterApp = b.dataset.goapp; A.tab = 'clientes'; paint(); }; });
    host.querySelectorAll('[data-fapp]').forEach((b) => { b.onclick = () => { A.filterApp = b.dataset.fapp; paint(); }; });
    const q = document.getElementById('ad-q');
    if (q) q.oninput = () => { A.q = q.value; paint(true); };

    host.querySelectorAll('[data-edit]').forEach((b) => { b.onclick = () => { const p = document.getElementById('edit-' + b.dataset.edit); if (p) p.hidden = !p.hidden; }; });
    host.querySelectorAll('[data-cancel]').forEach((b) => { b.onclick = () => { const p = document.getElementById('edit-' + b.dataset.cancel); if (p) p.hidden = true; }; });
    host.querySelectorAll('[data-save]').forEach((b) => {
      b.onclick = () => {
        const slug = b.dataset.save, box = document.getElementById('edit-' + slug), body = {};
        box.querySelectorAll('[data-f]').forEach((i) => { body[i.dataset.f] = i.value; });
        run('Cambios guardados', () => api('/admin/apps/' + encodeURIComponent(slug), { method: 'PATCH', body: JSON.stringify(body) }));
      };
    });
    host.querySelectorAll('[data-feat]').forEach((b) => {
      b.onclick = () => { const a = A.apps.find((x) => x.slug === b.dataset.feat); run('Listo', () => api('/admin/apps/' + encodeURIComponent(a.slug), { method: 'POST', body: JSON.stringify({ action: a.featured ? 'unfeature' : 'feature' }) })); };
    });
    host.querySelectorAll('[data-verify]').forEach((b) => {
      b.onclick = () => run('PWA verificada', () => api('/admin/apps/' + encodeURIComponent(b.dataset.verify) + '/verify', { method: 'POST' }).catch(() => api('/admin/apps/' + encodeURIComponent(b.dataset.verify), { method: 'POST', body: JSON.stringify({ action: 'verify' }) })));
    });
    host.querySelectorAll('[data-renew]').forEach((b) => { b.onclick = () => { const c = A.customers.find((x) => x.id == b.dataset.renew); const pr = (A.plans[c.plan] || {}).price || 0; run('Renovado 30 días', () => api('/admin/customers/' + c.id, { method: 'POST', body: JSON.stringify({ action: 'renew', days: 30, amount: pr }) })); }; });
    host.querySelectorAll('[data-suspend]').forEach((b) => { b.onclick = () => run('Cliente suspendido', () => api('/admin/customers/' + b.dataset.suspend, { method: 'POST', body: JSON.stringify({ action: 'suspend' }) })); });
    host.querySelectorAll('[data-activate]').forEach((b) => { b.onclick = () => run('Cliente reactivado', () => api('/admin/customers/' + b.dataset.activate, { method: 'POST', body: JSON.stringify({ action: 'activate' }) })); });
    host.querySelectorAll('[data-devices]').forEach((b) => { b.onclick = () => run('Equipos liberados', () => api('/admin/customers/' + b.dataset.devices + '/devices', { method: 'POST' })); });

    const f = document.getElementById('ad-new');
    if (f) f.onsubmit = (ev) => {
      ev.preventDefault();
      const fd = new FormData(f);
      const apps = [...f.querySelectorAll('.ad-checks input:checked')].map((i) => i.value);
      if (!apps.length) return note('Elige al menos una aplicación');
      run('Cliente creado', async () => { await api('/admin/customers', { method: 'POST', body: JSON.stringify({ name: fd.get('name'), business: fd.get('business'), phone: fd.get('phone'), plan: fd.get('plan'), days: Number(fd.get('days')) || 30, amount: Number(fd.get('amount')) || 0, method: fd.get('method'), apps }) }); A.tab = 'clientes'; });
    };
  }

  window.viewAdminPanel = function () { return '<div id="ad-host"><div class="ad-loading"><div class="spin"></div>Cargando panel…</div></div>'; };
  window.mountAdminPanel = async function () {
    try { await load(); } catch (x) {}
    paint();
  };
})();
