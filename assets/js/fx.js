/*
 * Efectos de las versiones con datos. Sin dependencias, todo por atributos:
 *
 *   data-reveal            aparece al entrar en pantalla (el tema define cómo). style="--i:2" para escalonar.
 *   data-sequence          sus hijos [data-step] aparecen uno tras otro al entrar en pantalla;
 *                          los que tienen data-type se tipean letra por letra. data-loop="8000" lo repite.
 *   data-spotlight         un brillo sigue al mouse (setea --mx / --my).
 *   data-tilt              leve inclinación 3D siguiendo al mouse.
 *   data-scramble          el texto se "decodifica" al entrar en pantalla.
 *   data-progress          setea --p (0 a 1) según cuánto se recorrió el elemento al hacer scroll.
 *   data-tabs              pestañas accesibles (role=tab / role=tabpanel, flechas del teclado).
 *   data-copy="texto"      copia al portapapeles.
 *   data-words             parte el texto en palabras (.w, con --wi) para animarlas una por una.
 *   data-magnetic          el botón se corre levemente hacia el mouse.
 *   data-clock             muestra la hora local de Argentina (data-tz para otra zona).
 *   data-hover-preview     en una lista con hijos [data-img], muestra esa imagen siguiendo al mouse.
 *   data-scroller          carrusel horizontal: botones [data-scroll="prev|next"] dentro del contenedor.
 *
 * Con "reducir movimiento" activado en el sistema todo aparece directo, sin animación.
 */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;
  root.classList.add("fx-ready");
  if (reduce) root.classList.add("fx-reduced");

  // ---------- revelar al entrar en pantalla ----------
  var onView = function (els, cb, opts) {
    if (!("IntersectionObserver" in window) || reduce) { els.forEach(cb); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { cb(e.target); io.unobserve(e.target); }
      });
    }, opts || { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  };
  onView(Array.prototype.slice.call(document.querySelectorAll("[data-reveal]")), function (el) {
    el.classList.add("is-visible");
  });

  // ---------- secuencias (chat, terminal) ----------
  function runSequence(seq) {
    var token = (seq._token || 0) + 1;
    seq._token = token;
    var steps = Array.prototype.slice.call(seq.querySelectorAll("[data-step]"));
    steps.forEach(function (s) {
      s.classList.remove("is-shown");
      if (s.hasAttribute("data-type")) {
        if (s._full === undefined || s._lang !== window.CURRENT_LANG) { s._full = s.textContent; s._lang = window.CURRENT_LANG; }
        s.textContent = reduce ? s._full : "";
      }
    });
    if (reduce) { steps.forEach(function (s) { s.classList.add("is-shown"); }); return; }
    var i = 0;
    function next() {
      if (seq._token !== token) return;
      if (i >= steps.length) {
        var loop = parseInt(seq.getAttribute("data-loop") || "0", 10);
        if (loop) setTimeout(function () { if (seq._token === token) runSequence(seq); }, loop);
        return;
      }
      var s = steps[i++];
      var wait = parseInt(s.getAttribute("data-delay") || "700", 10);
      setTimeout(function () {
        if (seq._token !== token) return;
        s.classList.add("is-shown");
        if (s.hasAttribute("data-type")) {
          var full = s._full, n = 0, speed = parseInt(s.getAttribute("data-type") || "28", 10) || 28;
          (function tick() {
            if (seq._token !== token) return;
            s.textContent = full.slice(0, ++n);
            if (n < full.length) setTimeout(tick, speed); else next();
          })();
        } else next();
      }, wait);
    }
    next();
  }
  var seqs = Array.prototype.slice.call(document.querySelectorAll("[data-sequence]"));
  seqs.forEach(function (s) {
    s.querySelectorAll("[data-step][data-type]").forEach(function (t) { t._full = t.textContent; t._lang = window.CURRENT_LANG; });
  });
  onView(seqs, runSequence, { threshold: 0.35 });
  document.addEventListener("i18n:applied", function () {
    seqs.forEach(function (s) {
      s.querySelectorAll("[data-step][data-type]").forEach(function (t) { t._full = undefined; });
      if (s._token) runSequence(s);
    });
  });

  // ---------- spotlight y tilt ----------
  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll("[data-spotlight]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty("--mx", (e.clientX - r.left) + "px");
        el.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
    document.querySelectorAll("[data-tilt]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = "perspective(900px) rotateX(" + (-y * 5) + "deg) rotateY(" + (x * 6) + "deg)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  // ---------- texto que se decodifica ----------
  var glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>/_";
  function scramble(el) {
    if (reduce) return;
    var final = el.textContent, frame = 0, total = 18;
    (function step() {
      var out = "";
      for (var i = 0; i < final.length; i++) {
        var settle = (i / final.length) * total;
        out += (frame >= settle || final[i] === " ") ? final[i] : glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      el.textContent = out;
      if (++frame <= total + 1) requestAnimationFrame(step); else el.textContent = final;
    })();
  }
  onView(Array.prototype.slice.call(document.querySelectorAll("[data-scramble]")), scramble, { threshold: 0.6 });

  // ---------- progreso por scroll ----------
  var progs = Array.prototype.slice.call(document.querySelectorAll("[data-progress]"));
  if (progs.length) {
    var ticking = false;
    var update = function () {
      ticking = false;
      var vh = window.innerHeight;
      progs.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var p = reduce ? 1 : Math.min(1, Math.max(0, (vh * 0.75 - r.top) / (r.height || 1)));
        el.style.setProperty("--p", p.toFixed(3));
      });
    };
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  // ---------- pestañas ----------
  document.querySelectorAll("[data-tabs]").forEach(function (wrap) {
    var tabs = Array.prototype.slice.call(wrap.querySelectorAll('[role="tab"]'));
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(t); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          select(tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length], true);
        }
      });
    });
  });

  // ---------- copiar ----------
  document.querySelectorAll("[data-copy]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var txt = btn.getAttribute("data-copy");
      var done = function () { btn.classList.add("is-copied"); setTimeout(function () { btn.classList.remove("is-copied"); }, 1400); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, done); else done();
    });
  });
  // ---------- palabras una por una ----------
  function splitWords(el) {
    var text = el.textContent, i = 0;
    el.textContent = "";
    text.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(part)); return; }
      var w = document.createElement("span");
      w.className = "w";
      w.style.setProperty("--wi", i++);
      w.textContent = part;
      el.appendChild(w);
    });
  }
  var wordEls = Array.prototype.slice.call(document.querySelectorAll("[data-words]"));
  wordEls.forEach(splitWords);
  onView(wordEls, function (el) { el.classList.add("is-visible"); }, { threshold: 0.3 });
  document.addEventListener("i18n:applied", function () { wordEls.forEach(splitWords); });

  // ---------- botones magnéticos ----------
  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll("[data-magnetic]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        el.style.transform = "translate(" + (x * 0.25) + "px," + (y * 0.35) + "px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  // ---------- reloj local ----------
  var clocks = document.querySelectorAll("[data-clock]");
  function tickClock() {
    clocks.forEach(function (el) {
      var tz = el.getAttribute("data-tz") || "America/Argentina/Buenos_Aires";
      try {
        el.textContent = new Intl.DateTimeFormat(window.CURRENT_LANG === "en" ? "en-US" : "es-AR",
          { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date());
      } catch (e) {}
    });
  }
  if (clocks.length) { tickClock(); setInterval(tickClock, 20000); document.addEventListener("i18n:applied", tickClock); }

  // ---------- vista previa que sigue al mouse ----------
  if (!reduce && window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll("[data-hover-preview]").forEach(function (list) {
      var img = document.createElement("img");
      img.className = "hover-preview";
      img.alt = "";
      img.setAttribute("aria-hidden", "true");
      document.body.appendChild(img);
      list.querySelectorAll("[data-img]").forEach(function (row) {
        row.addEventListener("pointerenter", function () { img.src = row.getAttribute("data-img"); img.classList.add("is-on"); });
        row.addEventListener("pointerleave", function () { img.classList.remove("is-on"); });
        row.addEventListener("pointermove", function (e) {
          img.style.transform = "translate(" + (e.clientX + 24) + "px," + (e.clientY - 90) + "px)";
        });
      });
    });
  }

  // ---------- carrusel horizontal ----------
  document.querySelectorAll("[data-scroller]").forEach(function (wrap) {
    var track = wrap.querySelector(".scroller-track");
    if (!track) return;
    wrap.querySelectorAll("[data-scroll]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var dir = btn.getAttribute("data-scroll") === "prev" ? -1 : 1;
        track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" });
      });
    });

    // amague: la primera vez que el carrusel entra en pantalla, las tarjetas se corren un poco
    // y vuelven, para mostrar que se puede deslizar. Una sola vez, sin rotación automática,
    // y solo si hay algo para deslizar (en escritorio el equipo entra en una fila y no pasa nada).
    if (reduce || !("IntersectionObserver" in window)) return;
    var stopNudge = function () { track.classList.remove("is-nudging"); };
    onView([track], function () {
      if (track.scrollWidth - track.clientWidth < 8 || track.scrollLeft > 0) return;
      track.classList.add("is-nudging");
      track.addEventListener("animationend", stopNudge, { once: true });
      ["pointerdown", "touchstart", "wheel"].forEach(function (ev) {
        track.addEventListener(ev, stopNudge, { once: true, passive: true });
      });
    }, { threshold: 0.6 });
  });
})();
