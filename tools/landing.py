#!/usr/bin/env python3
"""
Herramienta sin dependencias (solo librería estándar) para las landings.

  python3 tools/landing.py check
      Verifica que cada clave usada en el HTML exista en ES y EN, y avisa de claves sobrantes.

  python3 tools/landing.py extraer v1
      Imprime en JSON los textos en español que están escritos dentro del HTML
      (útil si editan el HTML primero y después quieren armar textos.js).

  python3 tools/landing.py build --base-url https://tudominio.com [--variantes v1,v2] [--default es] [--out dist] [--raiz]
      Genera páginas 100% estáticas por idioma, listas para subir al hosting:
        dist/v1/es/index.html   (texto en español escrito en el HTML)
        dist/v1/en/index.html   (texto en inglés escrito en el HTML)
      con <html lang>, canonical, hreflang recíprocos + x-default, datos de contacto
      de config.js escritos en el HTML y un sitemap.xml. Mantiene la home, la barra v1/v2/v3
      y las notas de wireframe, para compartir el prototipo online.
      Así Google y los buscadores con IA leen cada idioma sin depender de JavaScript.
      Con --raiz (y una sola variante) queda como sitio final: dist/es/, dist/en/ y dist/index.html,
      sin home de prototipos, sin barra de versiones y sin notas.

Reglas para que funcione:
  * Un elemento con data-i18n contiene SOLO texto (sin etiquetas adentro).
  * textos.js, textos-comunes.js y config.js tienen JSON válido entre la primera "{" y la última "}".
"""
import argparse
import html
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LANGS = ["es", "en"]

RE_I18N_EL = re.compile(
    r'<(?P<tag>[a-zA-Z][a-zA-Z0-9]*)(?P<attrs>[^>]*?\sdata-i18n="(?P<key>[^"]+)"[^>]*)>(?P<inner>.*?)</(?P=tag)>',
    re.S,
)
RE_OPEN_TAG = re.compile(r"<[a-zA-Z][a-zA-Z0-9]*\b[^>]*>")
RE_ATTR_PAIRS = re.compile(r'\sdata-i18n-attr="([^"]+)"')


# ----------------------------------------------------------------------------- utilidades
def load_js_json(path: Path) -> dict:
    text = path.read_text(encoding="utf-8")
    body = text[text.index("{", text.index("=")): text.rindex("}") + 1]
    try:
        return json.loads(body)
    except json.JSONDecodeError as e:
        sys.exit(f"ERROR: {path} no tiene JSON válido entre llaves: {e}")


def variants(selected=None):
    out = sorted(p for p in ROOT.glob("v[0-9]*") if p.is_dir() and (p / "index.html").exists())
    if selected:
        wanted = {s.strip() if s.strip().startswith("v") else f"v{s.strip()}" for s in selected.split(",")}
        out = [p for p in out if p.name in wanted]
    return out


def merged_dict(variant: Path, lang: str) -> dict:
    common = load_js_json(ROOT / "assets/js/textos-comunes.js").get(lang, {})
    page = load_js_json(variant / "textos.js").get(lang, {})
    return {**common, **page}


def used_keys(src: str) -> set:
    keys = {m.group("key") for m in RE_I18N_EL.finditer(src)}
    for m in RE_ATTR_PAIRS.finditer(src):
        for pair in m.group(1).split(";"):
            if ":" in pair:
                keys.add(pair.split(":", 1)[1].strip())
    return keys


def set_attr(tag: str, name: str, value: str) -> str:
    value = html.escape(value, quote=True)
    pat = re.compile(r'(\s%s=")[^"]*(")' % re.escape(name))
    if pat.search(tag):
        return pat.sub(lambda m: m.group(1) + value + m.group(2), tag, count=1)
    return re.sub(r"\s*/?>$", lambda m: f' {name}="{value}"' + m.group(0), tag, count=1)


def remove_attr(tag: str, name: str) -> str:
    return re.sub(r'\s%s(="[^"]*")?(?=[\s>/])' % re.escape(name), "", tag)


# ----------------------------------------------------------------------------- check
def cmd_check(args):
    ok = True
    common_keys = set(load_js_json(ROOT / "assets/js/textos-comunes.js").get("es", {}))
    for v in variants(args.variantes):
        src = (v / "index.html").read_text(encoding="utf-8")
        keys = used_keys(src)
        own = load_js_json(v / "textos.js")
        for lang in LANGS:
            d = merged_dict(v, lang)
            missing = sorted(keys - set(d))
            if missing:
                ok = False
                print(f"✗ {v.name} [{lang}] faltan {len(missing)} claves: {', '.join(missing)}")
            unused = sorted(set(own.get(lang, {})) - keys)
            if unused:
                print(f"  {v.name} [{lang}] claves sin usar: {', '.join(unused)}")
            for bad in RE_I18N_EL.finditer(src):
                if "<" in bad.group("inner"):
                    ok = False
                    print(f"✗ {v.name}: data-i18n=\"{bad.group('key')}\" tiene etiquetas adentro")
        es_n, en_n = len(own.get("es", {})), len(own.get("en", {}))
        print(f"✓ {v.name}: {len(keys)} claves usadas ({len(keys & common_keys)} comunes) · textos.js es={es_n} en={en_n}")
    sys.exit(0 if ok else 1)


# ----------------------------------------------------------------------------- extraer
def cmd_extraer(args):
    v = ROOT / args.variante
    src = (v / "index.html").read_text(encoding="utf-8")
    common = load_js_json(ROOT / "assets/js/textos-comunes.js").get("es", {})
    out = {}
    for m in RE_I18N_EL.finditer(src):
        k = m.group("key")
        if k in common or k in out:
            continue
        out[k] = " ".join(html.unescape(m.group("inner")).split())
    for tag in RE_OPEN_TAG.findall(src):
        m = RE_ATTR_PAIRS.search(tag)
        if not m:
            continue
        for pair in m.group(1).split(";"):
            attr, k = [s.strip() for s in pair.split(":", 1)]
            if k in common or k in out:
                continue
            am = re.search(r'\s%s="([^"]*)"' % re.escape(attr), tag)
            if am:
                out[k] = html.unescape(am.group(1))
    print(json.dumps(out, ensure_ascii=False, indent=4))


# ----------------------------------------------------------------------------- build
def render(src: str, variant: str, lang: str, d: dict, cfg: dict, base: str, default: str, raiz: bool = False) -> str:
    out = src

    # 1) textos
    def repl_el(m):
        k = m.group("key")
        if k not in d:
            sys.exit(f"ERROR: falta la clave '{k}' en {variant or 'raíz'} [{lang}] (corré check)")
        return f"<{m.group('tag')}{m.group('attrs')}>{html.escape(d[k], quote=False)}</{m.group('tag')}>"
    out = RE_I18N_EL.sub(repl_el, out)

    # 2) atributos, visibilidad por idioma, selector de idioma y datos de contacto
    def repl_tag(m):
        tag = m.group(0)
        am = RE_ATTR_PAIRS.search(tag)
        if am:
            for pair in am.group(1).split(";"):
                attr, k = [s.strip() for s in pair.split(":", 1)]
                tag = set_attr(tag, attr, d[k])
        lo = re.search(r'\sdata-lang-only="([^"]+)"', tag)
        if lo:
            tag = remove_attr(tag, "hidden")
            if lo.group(1) != lang:
                tag = re.sub(r"\s*>$", " hidden>", tag)
        sl = re.search(r'\sdata-set-lang="([^"]+)"', tag)
        if sl:
            tag = set_attr(tag, "href", f"../{sl.group(1)}/")
            tag = remove_attr(tag, "aria-current")
            if sl.group(1) == lang:
                tag = re.sub(r"\s*>$", ' aria-current="true">', tag)
        ch = re.search(r'\sdata-config-href="([^"]+)"', tag)
        if ch:
            k = ch.group(1)
            href = None
            if k == "email" and cfg.get("email"):
                href = "mailto:" + cfg["email"]
            elif k == "whatsapp" and cfg.get("whatsapp"):
                msg = cfg.get("whatsappMessage", {}).get(lang, "")
                from urllib.parse import quote
                href = f"https://wa.me/{cfg['whatsapp']}" + (f"?text={quote(msg)}" if msg else "")
            elif cfg.get(k):
                href = cfg[k]
            if href:
                tag = set_attr(tag, "href", href)
                if href.startswith("http"):
                    tag = set_attr(tag, "target", "_blank")
                    tag = set_attr(tag, "rel", "noopener")
        return tag
    out = RE_OPEN_TAG.sub(repl_tag, out)

    # 3) textos de config (data-config-text)
    def repl_cfg_text(m):
        k = m.group("key")
        val = cfg.get(k)
        return m.group(0) if not val else f"<{m.group('tag')}{m.group('attrs')}>{html.escape(val, quote=False)}</{m.group('tag')}>"
    out = re.sub(
        r'<(?P<tag>[a-zA-Z][a-zA-Z0-9]*)(?P<attrs>[^>]*?\sdata-config-text="(?P<key>[^"]+)"[^>]*)>(?P<inner>[^<]*)</(?P=tag)>',
        repl_cfg_text, out)

    # 4) <html lang>, canonical y hreflang
    out = re.sub(r"<html[^>]*>", f'<html lang="{lang}" data-lang-fixed="{lang}">', out, count=1)
    pre = base.rstrip("/") + ("" if raiz else f"/{variant}")
    links = [f'<link rel="canonical" href="{pre}/{lang}/">']
    links += [f'<link rel="alternate" hreflang="{l}" href="{pre}/{l}/">' for l in LANGS]
    links.append(f'<link rel="alternate" hreflang="x-default" href="{pre}/{default}/">')
    links.append(f'<meta property="og:locale" content="{"es_AR" if lang == "es" else "en_US"}">')
    out = out.replace("<!-- hreflang -->", "\n  ".join(links))

    # 5) rutas: la página baja un nivel (vN/es/ o, con --raiz, es/)
    if not raiz:
        out = out.replace('="../assets/', '="../../assets/')
    out = out.replace('src="textos.js"', 'src="../textos.js"')

    # 6) sitio final (--raiz): quitar lo que es solo del prototipo (notas y bloques <!-- dev:start/end -->).
    #    Build del prototipo: se mantienen, y la barra v1/v2/v3 apunta a las carpetas del mismo idioma.
    if raiz:
        out = re.sub(r'\sdata-note="[^"]*"', "", out)
        out = re.sub(r"\s*<!-- dev:start -->.*?<!-- dev:end -->", "", out, flags=re.S)
    else:
        out = re.sub(r'href="\.\./(v[0-9]+(?:-demo)?)/"([^>]*\sdata-proto-link)', r'href="../../\1/%s/"\2' % lang, out)

    # 7) el logo vuelve al inicio del sitio (la página quedó un nivel más abajo)
    home = "./" if raiz else "../../"  # sitio final: el logo lleva al inicio del mismo idioma
    out = re.sub(r'(<a\b[^>]*\sdata-home\b[^>]*\shref=")[^"]*(")|(<a\b[^>]*\shref=")[^"]*("[^>]*\sdata-home\b)',
                 lambda m: (m.group(1) + home + m.group(2)) if m.group(1) else (m.group(3) + home + m.group(4)), out)
    out = re.sub(r"\s*<!--(?!\s*\[).*?-->", "", out, flags=re.S)
    return out


REDIRECT = """<!doctype html>
<html lang="{default}">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex">
  <meta http-equiv="refresh" content="0; url={default}/">
  <link rel="canonical" href="{pre}/{default}/">
  <title>OndraSoft</title>
  <link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
  <script>
    /* Respaldo si no corre middleware.js (que decide por país de la IP): idioma ya visto > navegador en español > inglés. */
    var l = "{default}";
    try {{ l = localStorage.getItem("lang") || ((navigator.language || "").slice(0, 2) === "es" ? "es" : "en"); }} catch (e) {{}}
    if (["es", "en"].indexOf(l) === -1) l = "{default}";
    location.replace(l + "/");
  </script>
</head>
<body><a href="es/">Español</a> · <a href="en/">English</a></body>
</html>
"""


def cmd_build(args):
    out_dir = (ROOT / args.out).resolve()
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    shutil.copytree(ROOT / "assets", out_dir / "assets")
    cfg = load_js_json(ROOT / "assets/js/config.js")
    for extra in ["llms.txt"]:
        if (ROOT / extra).exists():
            shutil.copy(ROOT / extra, out_dir / extra)

    urls = []
    built = variants(args.variantes)
    if args.raiz and len(built) != 1:
        sys.exit("ERROR: --raiz necesita exactamente una variante (ej. --variantes v2 --raiz)")
    base = args.base_url.rstrip("/")
    for v in built:
        src = (v / "index.html").read_text(encoding="utf-8")
        target = out_dir if args.raiz else out_dir / v.name
        target.mkdir(exist_ok=True)
        shutil.copy(v / "textos.js", target / "textos.js")
        for lang in LANGS:
            page = render(src, v.name, lang, merged_dict(v, lang), cfg, args.base_url, args.default, args.raiz)
            (target / lang).mkdir()
            (target / lang / "index.html").write_text(page, encoding="utf-8")
            urls.append(("" if args.raiz else v.name + "/", lang))
        pre = base + ("" if args.raiz else f"/{v.name}")
        (target / "index.html").write_text(REDIRECT.format(default=args.default, pre=pre), encoding="utf-8")
        print(f"✓ {v.name}: es/ y en/" + (" en la raíz" if args.raiz else ""))

    if not args.raiz:
        # home del prototipo (enlaces vN/?lang=xx -> vN/xx/)
        idx = (ROOT / "index.html").read_text(encoding="utf-8")
        idx = re.sub(r'(v[0-9]+(?:-demo)?)/(?:index\.html)?\?lang=(es|en)', r"\1/\2/", idx)
        idx = re.sub(r'href="(v[0-9]+(?:-demo)?)/"', r'href="\1/es/"', idx)
        idx = re.sub(r"\s*<!-- dev:start -->.*?<!-- dev:end -->", "", idx, flags=re.S)
        (out_dir / "index.html").write_text(idx, encoding="utf-8")

    # sitemap con alternates por idioma
    rows = []
    for name, lang in urls:
        alts = "".join(
            f'\n    <xhtml:link rel="alternate" hreflang="{l}" href="{base}/{name}{l}/"/>' for l in LANGS)
        alts += f'\n    <xhtml:link rel="alternate" hreflang="x-default" href="{base}/{name}{args.default}/"/>'
        rows.append(f"  <url>\n    <loc>{base}/{name}{lang}/</loc>{alts}\n  </url>")
    (out_dir / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        + "\n".join(rows) + "\n</urlset>\n", encoding="utf-8")
    (out_dir / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {base}/sitemap.xml\n", encoding="utf-8")
    print(f"→ listo en {out_dir}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("check"); c.add_argument("--variantes"); c.set_defaults(fn=cmd_check)
    e = sub.add_parser("extraer"); e.add_argument("variante"); e.set_defaults(fn=cmd_extraer)
    b = sub.add_parser("build")
    b.add_argument("--base-url", default="https://tudominio.com")
    b.add_argument("--variantes", help="ej. v1,v3 o 1,3 (por defecto todas)")
    b.add_argument("--default", default="es", choices=LANGS, help="idioma para x-default")
    b.add_argument("--out", default="dist")
    b.add_argument("--raiz", action="store_true", help="publicar UNA variante en la raíz: dist/es/, dist/en/")
    b.set_defaults(fn=cmd_build)
    args = p.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
