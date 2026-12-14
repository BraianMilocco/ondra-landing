# OndraSoft — landing
## Marsaloide gatoide
Sitio en HTML, CSS y JS, sin frameworks ni dependencias. Una sola landing (la ex v5), en español e inglés, con los colores del logo.

```
index.html                 redirige a v5/
v5/index.html              la landing
v5/textos.js               textos ES y EN (fuente de verdad)
assets/css/base.css        estilos base
assets/css/tema-ondra.css  colores del logo, efectos
assets/js/config.js        marca, email, WhatsApp, agenda, redes, endpoint del formulario
assets/js/                 textos-comunes.js · i18n.js · main.js · fx.js
assets/img/ondra-onda.svg  onda del logo animada (hero)
assets/img/ondra-mark.svg  onda estática (header y favicon)
tools/landing.py           chequeo de textos y build estático por idioma
llms.txt                   resumen para buscadores con IA
```

## Colores (del logo)

| Uso | Color |
|---|---|
| Degradé de la onda | `#22D3EE` → `#0EA5E9` → `#1E4E7A` → `#0F172A` |
| Texto del nombre | `#111827` |
| Texto "SOFTWARE" / secundario | `#4B5563` |

## Cómo verlo

- Abrir `index.html` con doble clic, o `python3 -m http.server` y entrar a `http://localhost:8000`.
- Idioma: `?lang=es` / `?lang=en`, o el selector ES/EN.

## Editar

- Textos: `v5/textos.js` (claves `es` y `en`). El texto dentro del HTML es solo referencia.
- Contacto: `assets/js/config.js`. El email (`contacto@ondrasoft.com`) también está escrito en el HTML como respaldo sin JS.
- Formulario: sin `formEndpoint` funciona en modo prueba (no envía). Completar con Formspree, Web3Forms o un endpoint propio.

## Validar y publicar

```bash
python3 tools/landing.py check
python3 tools/landing.py build --base-url https://ondrasoft.com --variantes v5 --raiz
#   → dist/es/, dist/en/, dist/index.html (redirige según idioma)
```

## Subir a Vercel

Publicado en: https://ondra-landing-opal.vercel.app/es/

Ya está configurado en `vercel.json`: Vercel corre `tools/landing.py build` (Python, sin dependencias) y publica `dist/`.

- **Con GitHub:** subir la carpeta a un repo → en Vercel "Add New → Project" → importar el repo → Deploy. No hay que tocar ninguna opción.
- **Desde la terminal:** `npx vercel` (preview) y `npx vercel --prod` (producción).
- **Dominio:** en el proyecto de Vercel, Settings → Domains → `ondrasoft.com`. Si usan otro dominio, cambiar `--base-url` en `vercel.json` (se usa para canonical, hreflang y sitemap).

Resultado: `/` redirige a `/es/` o `/en/`; cada idioma es HTML estático con el texto ya escrito (bueno para SEO).

### Idioma según el país

`middleware.js` (Vercel Routing Middleware, sin dependencias) decide a dónde va la raíz `/`:

- IP de un país de habla hispana (España, Hispanoamérica sin Brasil, Puerto Rico, Guinea Ecuatorial) → `/es/`.
- El resto del mundo → `/en/`.
- Antes que el país: `?lang=es|en` en la URL y el idioma elegido a mano en el selector (cookie `lang`, 1 año).
- Sin dato de país: idioma del navegador (español → `/es/`, otro → `/en/`).

Las URLs `/es/` y `/en/` no se redirigen nunca. En local no hay middleware: la raíz la resuelve `dist/index.html` con el idioma del navegador.

## Pendiente

- LinkedIn de Nahuel Morena, fotos del equipo.
- WhatsApp, agenda, GitHub y LinkedIn de la empresa en `config.js`.
- `og:image`, JSON-LD de `Organization`.
- Nombre: se usa "OndraSoft" para no confundirse con otra empresa llamada OndraSoft. El logo todavía dice "OndraSoft SOFTWARE": actualizarlo cuando esté el nuevo.

Backup de las versiones anteriores (v1–v6 y la home de prototipos): `~/Escritorio/web-consultora-prototipos-backup-2026-12-11.tar.gz`.
