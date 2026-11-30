# DGTech Tienda

Tienda de aplicaciones del ecosistema DGTech, como aplicación independiente.

- **En vivo:** https://dgtech-tienda.pages.dev
- **Instalable:** manifiesto, service worker e iconos propios (192, 512 y maskable)

El catálogo se sirve desde el backend de DGTech Store; `_worker.js` reenvía `/api/*`
a ese servicio para que la aplicación funcione sola, sin depender del dominio del
sistema operativo.

```bash
wrangler pages deploy . --project-name=dgtech-tienda --branch=main
```
