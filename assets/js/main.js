/* Comportamiento común: datos de contacto, menú mobile, formulario, año del footer y notas de wireframe. */
(function () {
  var cfg = window.SITE_CONFIG || {};

  // --- Datos de contacto desde config.js (una sola fuente de verdad) ---
  function fillConfig(lang) {
    document.querySelectorAll("[data-config-text]").forEach(function (el) {
      var k = el.getAttribute("data-config-text");
      if (cfg[k]) el.textContent = cfg[k];
    });
    document.querySelectorAll("[data-config-href]").forEach(function (el) {
      var k = el.getAttribute("data-config-href");
      var href = null;
      if (k === "email" && cfg.email) href = "mailto:" + cfg.email;
      else if (k === "whatsapp" && cfg.whatsapp) {
        var msg = (cfg.whatsappMessage || {})[lang] || "";
        href = "https://wa.me/" + cfg.whatsapp + (msg ? "?text=" + encodeURIComponent(msg) : "");
      } else if (cfg[k]) href = cfg[k];
      if (href) el.setAttribute("href", href);
      if (/^https?:/.test(href || "")) {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener");
      }
    });
  }
  fillConfig(window.CURRENT_LANG || "es");
  document.addEventListener("i18n:applied", function (e) { fillConfig(e.detail.lang); });

  // --- Barra de prototipo: al saltar entre v1/v2/v3 se mantiene el idioma ---
  function syncProtoLinks(lang) {
    document.querySelectorAll("[data-proto-link]").forEach(function (a) {
      var base = a.getAttribute("href").split("?")[0];
      a.setAttribute("href", base + "?lang=" + lang);
    });
  }
  if (!document.documentElement.getAttribute("data-lang-fixed")) {
    syncProtoLinks(window.CURRENT_LANG || "es");
    document.addEventListener("i18n:applied", function (e) { syncProtoLinks(e.detail.lang); fixFileLinks(); });
  }

  // --- Abriendo los archivos con doble clic (file://) las carpetas no cargan solas su index.html ---
  function fixFileLinks() {
    if (location.protocol !== "file:") return;
    document.querySelectorAll("a[href]").forEach(function (a) {
      var h = a.getAttribute("href");
      if (/^(https?:|mailto:|#|\/)/.test(h)) return;
      var parts = h.split("?");
      if (parts[0] === "" || parts[0].slice(-1) === "/" || parts[0] === "." || parts[0] === "..") {
        var path = parts[0] === "" ? "./" : parts[0].replace(/\/?$/, "/");
        a.setAttribute("href", path + "index.html" + (parts[1] ? "?" + parts[1] : ""));
      }
    });
  }
  fixFileLinks();

  // --- Modo claro / oscuro (el tema inicial lo pone un script en el <head>) ---
  var themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) {
    var root = document.documentElement;
    var paint = function () {
      var light = root.getAttribute("data-theme") === "light";
      themeBtn.textContent = light ? "☾" : "☀";
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", light ? "#f8fafc" : "#0b1220");
    };
    paint();
    themeBtn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      if (next === "light") root.setAttribute("data-theme", "light"); else root.removeAttribute("data-theme");
      try { localStorage.setItem("theme", next); } catch (e) {}
      paint();
    });
  }

  // --- Año vigente en el footer ---
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  // --- Menú mobile ---
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById(toggle ? toggle.getAttribute("aria-controls") : "");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a") && !e.target.closest("[data-set-lang]")) {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
        toggle.focus();
      }
    });
  }

  // --- Formularios (contacto y newsletter) ---
  var t = function (k) { return window.i18n ? window.i18n.t(k) : k; };
  document.querySelectorAll("form[data-form]").forEach(function (form) {
    var status = form.querySelector(".form-status");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var data = new FormData(form);
      if (data.get("_gotcha")) return; // honeypot anti-spam
      data.append("idioma", window.CURRENT_LANG || "");
      data.append("pagina", location.pathname);
      if (!cfg.formEndpoint) { status.textContent = t("form.demo"); return; }
      var btn = form.querySelector("[type=submit]");
      btn.disabled = true;
      status.textContent = t("form.sending");
      fetch(cfg.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          form.reset();
          status.textContent = t("form.ok");
        })
        .catch(function () { status.textContent = t("form.error"); })
        .finally(function () { btn.disabled = false; });
    });
  });

  // --- Notas de wireframe (solo desarrollo; tools/landing.py las quita al generar) ---
  var notesBtn = document.querySelector("[data-notes-toggle]");
  if (notesBtn) {
    var on = true;
    try { on = localStorage.getItem("notas") !== "off"; } catch (e) {}
    var render = function () {
      document.body.classList.toggle("show-notes", on);
      notesBtn.setAttribute("aria-pressed", String(on));
    };
    render();
    notesBtn.addEventListener("click", function () {
      on = !on;
      try { localStorage.setItem("notas", on ? "on" : "off"); } catch (e) {}
      render();
    });
  }
})();
