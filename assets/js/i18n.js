/*
 * Motor de idiomas mínimo, sin dependencias.
 *
 * Atributos que entiende:
 *   data-i18n="clave"                    -> reemplaza el texto del elemento (solo texto, sin etiquetas hijas)
 *   data-i18n-attr="attr:clave;attr2:clave2" -> reemplaza atributos (placeholder, aria-label, content…)
 *   data-lang-only="es"                  -> el elemento solo se muestra en ese idioma (p. ej. WhatsApp en ES)
 *   data-set-lang="en"                   -> botón/enlace para cambiar de idioma
 *
 * Idioma elegido (en desarrollo): ?lang= en la URL > localStorage > idioma del navegador > "es".
 * En las páginas generadas por tools/landing.py el idioma viene fijo en <html data-lang-fixed="…">
 * y el selector navega a /es/ o /en/ (URLs separadas, mejor para SEO).
 */
(function () {
  var SUPPORTED = ["es", "en"];
  var DEFAULT = "es";
  var root = document.documentElement;
  var fixed = root.getAttribute("data-lang-fixed");

  function dict(lang) {
    var common = (window.I18N_COMMON || {})[lang] || {};
    var page = (window.I18N_TEXTS || {})[lang] || {};
    var out = {};
    for (var k in common) out[k] = common[k];
    for (var j in page) out[j] = page[j];
    return out;
  }

  function detect() {
    if (fixed) return fixed;
    var p = new URLSearchParams(location.search).get("lang");
    if (SUPPORTED.indexOf(p) !== -1) return p;
    try {
      var s = localStorage.getItem("lang");
      if (SUPPORTED.indexOf(s) !== -1) return s;
    } catch (e) {}
    var n = (navigator.language || "").slice(0, 2).toLowerCase();
    return SUPPORTED.indexOf(n) !== -1 ? n : DEFAULT;
  }

  function apply(lang) {
    var d = dict(lang);
    root.lang = lang;

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      if (k in d) el.textContent = d[k];
      else console.warn("[i18n] falta la clave", lang, k);
    });

    document.querySelectorAll("[data-i18n-attr]").forEach(function (el) {
      el.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var parts = pair.split(":");
        var attr = (parts[0] || "").trim();
        var k = (parts[1] || "").trim();
        if (!attr || !k) return;
        if (k in d) el.setAttribute(attr, d[k]);
        else console.warn("[i18n] falta la clave", lang, k);
      });
    });

    document.querySelectorAll("[data-lang-only]").forEach(function (el) {
      el.hidden = el.getAttribute("data-lang-only") !== lang;
    });

    document.querySelectorAll("[data-set-lang]").forEach(function (el) {
      if (el.getAttribute("data-set-lang") === lang) el.setAttribute("aria-current", "true");
      else el.removeAttribute("aria-current");
    });

    window.CURRENT_LANG = lang;
    document.dispatchEvent(new CustomEvent("i18n:applied", { detail: { lang: lang } }));
  }

  function setLang(lang) {
    if (SUPPORTED.indexOf(lang) === -1) return;
    try { localStorage.setItem("lang", lang); } catch (e) {}
    var u = new URL(location.href);
    u.searchParams.set("lang", lang);
    history.replaceState(null, "", u);
    apply(lang);
  }

  if (fixed) {
    // páginas generadas: recordar el idioma elegido para la redirección de la raíz
    try { localStorage.setItem("lang", fixed); } catch (e) {}
    // cambio de idioma a mano: el middleware de la raíz (middleware.js) lo respeta en la próxima visita
    document.addEventListener("click", function (e) {
      var a = e.target.closest("[data-set-lang]");
      var lang = a && a.getAttribute("data-set-lang");
      if (SUPPORTED.indexOf(lang) !== -1) document.cookie = "lang=" + lang + "; path=/; max-age=31536000; SameSite=Lax";
    });
  } else {
    document.addEventListener("click", function (e) {
      var a = e.target.closest("[data-set-lang]");
      if (!a) return;
      e.preventDefault();
      setLang(a.getAttribute("data-set-lang"));
    });
  }

  window.i18n = {
    apply: apply,
    setLang: setLang,
    t: function (k) { return dict(window.CURRENT_LANG || DEFAULT)[k] || k; }
  };

  apply(detect());
})();
