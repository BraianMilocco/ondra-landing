/*
 * Vercel Routing Middleware: elige el idioma al entrar por la raíz (/).
 *
 *   IP de un país de habla hispana -> /es/      el resto del mundo -> /en/
 *
 * Prioridad: ?lang= en la URL > idioma elegido a mano en el selector (cookie "lang")
 *            > país de la IP (header x-vercel-ip-country) > idioma del navegador.
 * Solo corre en Vercel. Sin middleware (en local), la raíz la resuelve dist/index.html.
 * Las páginas /es/ y /en/ no pasan por acá: un enlace directo siempre muestra ese idioma.
 */
export const config = { matcher: ["/", "/index.html"] };

// España, Hispanoamérica (sin Brasil ni los países de otra lengua oficial), Puerto Rico y Guinea Ecuatorial.
const HISPANOHABLANTES = new Set([
  "ES", "AR", "BO", "CL", "CO", "CR", "CU", "DO", "EC", "SV", "GT",
  "HN", "MX", "NI", "PA", "PY", "PE", "PR", "UY", "VE", "GQ",
]);
const IDIOMAS = ["es", "en"];

function elegirIdioma(request, url) {
  const param = url.searchParams.get("lang");
  if (IDIOMAS.includes(param)) return param;

  const cookie = /(?:^|;\s*)lang=(es|en)(?:;|$)/.exec(request.headers.get("cookie") || "");
  if (cookie) return cookie[1];

  const pais = (request.headers.get("x-vercel-ip-country") || "").toUpperCase();
  if (pais) return HISPANOHABLANTES.has(pais) ? "es" : "en";

  const navegador = (request.headers.get("accept-language") || "").trim().slice(0, 2).toLowerCase();
  return navegador === "es" ? "es" : "en";
}

export default function middleware(request) {
  const url = new URL(request.url);
  const lang = elegirIdioma(request, url);
  url.searchParams.delete("lang");
  const destino = new URL(`/${lang}/`, url);
  destino.search = url.search; // conserva utm_* y demás parámetros
  return Response.redirect(destino, 307);
}
