/*
 * Datos de contacto: ÚNICA fuente de verdad para las 3 variantes.
 * Cambiar acá y se actualiza en header, hero, cierre y footer (en desarrollo por JS,
 * y en las páginas generadas por tools/landing.py queda escrito directo en el HTML).
 *
 * En el HTML:
 *   data-config-text="brand"     -> pone el texto
 *   data-config-href="email"     -> pone mailto:
 *   data-config-href="whatsapp"  -> pone wa.me con mensaje precargado según idioma
 *   data-config-href="calendar"  -> pone el link de la agenda
 *   data-config-href="github" / "linkedin" / "clutch"
 *
 * Notas de campos:
 *   whatsapp      formato internacional sin + ni espacios (ej. 5492211234567)
 *   formEndpoint  URL que recibe el POST del formulario (Formspree, Basin, Web3Forms o un endpoint
 *                 propio en FastAPI). Vacío = modo prueba: no envía nada y muestra un aviso.
 *
 * IMPORTANTE: lo que está entre las llaves tiene que ser JSON válido (comillas dobles, sin comentarios
 * ni comas finales), porque tools/landing.py lo lee para generar las páginas estáticas.
 */
window.SITE_CONFIG = {
  "brand": "Ondra Software",
  "email": "contacto@ondrasoftware.com",
  "whatsapp": "5490000000000",
  "whatsappMessage": {
    "es": "Hola! Vengo de la web y quiero consultar por un proyecto.",
    "en": "Hi! I found you on your website and I'd like to talk about a project."
  },
  "calendar": "https://cal.com/tu-usuario/30min",
  "github": "https://github.com/tu-org",
  "linkedin": "https://www.linkedin.com/company/tu-empresa",
  "clutch": "https://clutch.co/",
  "city": "La Plata, Argentina",
  "formEndpoint": ""
};
