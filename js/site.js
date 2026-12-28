/* Единственный скрипт сайта. Без него всё работает: меню видно строкой, ленты листаются
   пальцем и колесом, блоки видны сразу. С ним: меню под кнопкой на телефоне, кнопки ←/→
   у лент, точки у карусели статей, мягкое появление блоков при прокрутке.
   Движение выключается, если в системе включено «уменьшить движение». */
(function () {
  // Скрипт подключён в <head> без defer: класс js ставится до первой отрисовки, чтобы блоки
  // с плавным появлением не мигали. Всё остальное: после разбора страницы.
  document.documentElement.classList.add("js");
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

function init() {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Ролик на первом экране идёт сам и без звука; тем, кто просил меньше движения, он не запускается.
  if (reduce) Array.prototype.forEach.call(document.querySelectorAll("video[data-quiet-motion]"), function (video) {
    video.removeAttribute("autoplay"); video.pause();
  });

  /* --- «Проявка» снимков и линия происхождения: при появлении на экране --- */
  (function () {
    var photos = document.querySelectorAll("img.polaroid-photo");
    var lines = document.querySelectorAll("[data-draw]");
    if (reduce || !("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(lines, function (el) { el.classList.add("drawn"); });
      return;
    }
    Array.prototype.forEach.call(photos, function (img) { img.classList.add("undeveloped"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        var go = function () { el.classList.remove("undeveloped"); el.classList.add("drawn"); };
        if (el.tagName === "IMG" && !el.complete) el.addEventListener("load", go, { once: true });
        else go();
        io.unobserve(el);
      });
    }, { threshold: 0.35 });
    Array.prototype.forEach.call(photos, function (el) { io.observe(el); });
    Array.prototype.forEach.call(lines, function (el) { io.observe(el); });
    window.addEventListener("beforeprint", function () {
      Array.prototype.forEach.call(photos, function (el) { el.classList.remove("undeveloped"); });
      Array.prototype.forEach.call(lines, function (el) { el.classList.add("drawn"); });
    });
  })();

  /* --- Меню на узком экране --- */
  var header = document.querySelector("[data-masthead]");
  if (header) {
    var button = header.querySelector(".menu-toggle");
    header.setAttribute("data-open", "false");
    button.hidden = false;
    var setOpen = function (open) {
      header.setAttribute("data-open", open ? "true" : "false");
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.textContent = open ? button.getAttribute("data-close") : button.getAttribute("data-open");
    };
    button.addEventListener("click", function () {
      setOpen(header.getAttribute("data-open") !== "true");
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && header.getAttribute("data-open") === "true") {
        setOpen(false);
        button.focus();
      }
    });
  }

  /* --- Ленты (скриншоты, статьи): кнопки ←/→ и точки --- */
  function step(track) {
    var item = track.firstElementChild;
    if (!item) return track.clientWidth;
    var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return item.getBoundingClientRect().width + gap;
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-strip]"), function (strip) {
    var track = strip.querySelector("[data-track]");
    var controls = strip.querySelector("[data-controls]");
    if (!track || !controls) return;
    var prev = controls.querySelector("[data-prev]");
    var next = controls.querySelector("[data-next]");
    var dots = strip.querySelector("[data-dots]");
    var items = Array.prototype.slice.call(track.children);
    controls.hidden = false;
    var items0 = track.children;
    if (items0.length === 0) return;

    function index() {
      return Math.round(track.scrollLeft / step(track));
    }
    function go(i) {
      track.scrollTo({ left: i * step(track), behavior: reduce ? "auto" : "smooth" });
    }
    function update() {
      var max = track.scrollWidth - track.clientWidth - 4;
      var fits = track.scrollWidth <= track.clientWidth + 8;
      controls.hidden = fits;
      if (dots) dots.hidden = fits;
      prev.disabled = track.scrollLeft <= 8;
      next.disabled = track.scrollLeft >= max;
      if (dots) {
        var current = Math.min(index(), items.length - 1);
        Array.prototype.forEach.call(dots.querySelectorAll("button"), function (dot, i) {
          dot.setAttribute("aria-current", i === current ? "true" : "false");
        });
      }
    }

    prev.addEventListener("click", function () { go(index() - 1); });
    next.addEventListener("click", function () { go(index() + 1); });
    track.addEventListener("scroll", function () { window.requestAnimationFrame(update); }, { passive: true });
    window.addEventListener("resize", update);

    if (dots) {
      items.forEach(function (item, i) {
        var li = document.createElement("li");
        var dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", (dots.getAttribute("data-label") || "") + " " + (i + 1));
        dot.addEventListener("click", function () { go(i); });
        li.appendChild(dot);
        dots.appendChild(li);
      });
    }
    update();

    /* Карусель статей сама листается раз в 7 секунд, пока на неё не смотрят и не трогают. */
    if (strip.hasAttribute("data-auto") && !reduce && items.length > 1) {
      var paused = false;
      ["mouseenter", "focusin", "touchstart", "pointerdown"].forEach(function (name) {
        strip.addEventListener(name, function () { paused = true; }, { passive: true });
      });
      strip.addEventListener("mouseleave", function () { paused = false; });
      window.setInterval(function () {
        if (paused || document.hidden) return;
        var atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 4;
        go(atEnd ? 0 : index() + 1);
      }, 7000);
    }
  });


  /* --- Ссылка на ответ в «Вопросах» раскрывает его --- */
  function openTarget() {
    var id = decodeURIComponent(location.hash.slice(1));
    var el = id && document.getElementById(id);
    if (el && el.tagName === "DETAILS") el.open = true;
  }
  window.addEventListener("hashchange", openTarget);
  openTarget();

  /* --- Мягкое появление блоков --- */
  var blocks = document.querySelectorAll(".reveal");
  if (!reduce && "IntersectionObserver" in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          seen.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    Array.prototype.forEach.call(blocks, function (block) { seen.observe(block); });
  } else {
    Array.prototype.forEach.call(blocks, function (block) { block.classList.add("is-in"); });
  }
}
  /* Страница блокнота: показать инструкцию для устройства посетителя, остальные по кнопке. */
  function installGuide() {
    var grid = document.querySelector(".install-grid");
    if (!grid) return;
    var ua = navigator.userAgent || "";
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var device = ios ? "ios" : /Android/i.test(ua) ? "android" : "desktop";
    document.documentElement.setAttribute("data-device", device);
    Array.prototype.forEach.call(document.querySelectorAll(".device-note"), function (note) {
      note.hidden = note.getAttribute("data-for") !== device;
    });
    var mine = grid.querySelector('[data-for="' + device + '"]');
    if (!mine) return;
    grid.classList.add("is-one");
    mine.classList.add("is-mine");
    var title = mine.querySelector("h3");
    if (title && grid.getAttribute("data-yours")) {
      var mark = document.createElement("span");
      mark.className = "sticker";
      mark.textContent = grid.getAttribute("data-yours");
      title.appendChild(mark);
    }
    var more = document.querySelector(".install-others");
    if (more) {
      more.hidden = false;
      more.querySelector("button").addEventListener("click", function () {
        grid.classList.remove("is-one");
        more.hidden = true;
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", installGuide); else installGuide();

})();
