/* «Enquêtes en cours»: поиск, фильтры и поле точек. Данные: enquetes/data/<язык>.json, их каждый день
   обновляет робот (site/registry/registry.py). Чужие тексты вставляются только через textContent,
   ссылки принимаются только http(s). Стили задаются через CSSOM: политика сайта (CSP) запрещает
   style="…" в разметке. */
(function () {
  "use strict";
  var root = document.querySelector("[data-registry]");
  if (!root || !window.fetch) return;
  var lang = root.getAttribute("data-lang");
  var T = JSON.parse(root.querySelector("[data-texts]").textContent);
  var PAGE = 10, SVG = "http://www.w3.org/2000/svg";
  var LINKS = {
    theses: "https://theses.fr/{i}", anr: "https://anr.fr/Projet-{i}", horizon: "https://cordis.europa.eu/project/id/{i}",
    nsf: "https://www.nsf.gov/awardsearch/show-award?AWD_ID={i}", rscf: "https://rscf.ru/project/{i}/",
    ukri: "https://gtr.ukri.org/find-research-and-innovation/project/{i}", arc: "https://dataportal.arc.gov.au/RGS/Web/Grants"
  };
  var $ = function (s) { return root.querySelector(s); };
  var all = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
  var number = new Intl.NumberFormat(lang === "en" ? "en-GB" : lang);
  var locale = lang === "en" ? "en-GB" : lang;
  var state = { q: "", k: "", h: "", p: "", y: "", shown: PAGE };
  var KEYS = ["q", "k", "h", "p", "y"];
  var items = [], labels = Object.create(null), kinds = Object.create(null), places = Object.create(null), years = Object.create(null), found = [];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function fold(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ё/g, "е").replace(/[’']/g, " ");
  }
  /* Русские падежи: «миграция» должна находить «миграции» и «миграционный». */
  function stem(word) { return lang === "ru" && word.length > 4 ? word.slice(0, 4) + word.slice(4).replace(/[аеиоуыэюяьй]{1,2}$/, "") : word; }
  function plural(key, n) {
    var form = "many";
    if (lang === "ru") {
      var d = n % 10, h = n % 100;
      form = d === 1 && h !== 11 ? "one" : d >= 2 && d <= 4 && (h < 12 || h > 14) ? "few" : "many";
    } else if (n === 1 || (lang === "fr" && n === 0)) form = "one";
    return T[key + "_" + form].replace("{n}", number.format(n));
  }
  function when(iso) {
    if (/^\d{4}$/.test(iso)) return iso;
    var d = new Date(iso.slice(0, 7) + "-15T12:00:00Z");
    return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  }
  function day(iso) {
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
      .format(new Date(iso + "T12:00:00Z")).replace(/\s?г\.$/, "");
  }
  function link(r) {
    var url = r.u || (LINKS[r.s] || "").replace("{i}", encodeURIComponent(r.i));
    return /^https?:\/\//.test(url) ? url : "";
  }
  function place(r) { return Object.prototype.hasOwnProperty.call(T.places, r.p) ? T.places[r.p] : r.p || ""; }
  function period(r) {
    if (r.k === "labo") return plural("theses", r.c);
    if (!r.d) return "";
    if (r.s === "cnis") return T.range.replace("{a}", r.d.slice(0, 4)).replace("{b}", r.e.slice(0, 4));
    // Источник назвал только годы (в базе конец 31 декабря): месяц не придумываем.
    if (r.s === "manuel" && r.d.length === 4 && /-12-31$/.test(r.e || "")) return T.years.replace("{a}", r.d).replace("{b}", r.e.slice(0, 4));
    var future = r.d.length > 4 ? r.d > new Date().toISOString().slice(0, 10) : +r.d > new Date().getFullYear();
    var a = (future ? T.from : r.d.length === 4 ? T.call : T.since).replace("{d}", when(r.d));
    return r.e ? a + ", " + T.until.replace("{d}", when(r.e)) : a;
  }

  /* --- Список --- */
  function row(r) {
    var li = el("li"), main = el("div", "reg-main"), side = el("div", "reg-side"), url = link(r);
    var kind = el("p", "reg-kind", T.kind[r.k]);
    if (r.n) kind.appendChild(el("mark", "", T["new"]));
    var h = el("h3");
    if (url) {
      var a = el("a", "", r.t);
      a.href = url; a.rel = "noopener"; a.target = "_blank";
      a.appendChild(el("span", "visually-hidden", " (" + T.open + ")"));
      h.appendChild(a);
    } else h.textContent = r.t;
    main.appendChild(kind); main.appendChild(h);
    var org = [r.o, r.l, place(r)].filter(function (v, i, list) {
      return v && !list.slice(0, i).some(function (w) { return w && w.indexOf(v) !== -1; });
    });
    if (org.length) main.appendChild(el("p", "reg-org", org.join(" · ")));
    if (r.f) main.appendChild(el("p", "reg-org", r.f));
    var p = period(r);
    if (p) side.appendChild(el("p", "", p.charAt(0).toUpperCase() + p.slice(1)));
    if (r.h.length) {
      var tags = el("ul", "reg-tags");
      r.h.forEach(function (slug) { if (labels[slug]) tags.appendChild(el("li", "", labels[slug])); });
      side.appendChild(tags);
    }
    li.appendChild(main); li.appendChild(side);
    return li;
  }
  function matches(r, words, skip) {
    return (skip === "k" || !state.k || r.k === state.k) && (!state.h || r.h.indexOf(state.h) !== -1) &&
      (!state.p || r.p === state.p) && (!state.y || (r.d || "").slice(0, 4) === state.y) &&
      words.every(function (w) { return r._.indexOf(w) !== -1; });
  }
  function draw(focusFrom) {
    var words = fold(state.q).split(/[^a-zа-я0-9]+/).filter(Boolean).map(stem);
    found = items.filter(function (r) { return matches(r, words); });
    var list = $("[data-list]");
    list.textContent = "";
    found.slice(0, state.shown).forEach(function (r) { list.appendChild(row(r)); });
    $("[data-total]").textContent = found.length ? plural("found", found.length) : T.none;
    $("[data-more]").hidden = found.length <= state.shown;
    $("[data-reset]").hidden = !(state.q || state.k || state.h || state.p || state.y);
    var kinds = items.filter(function (r) { return matches(r, words, "k"); });
    all("[data-kind]").forEach(function (b) {
      var k = b.getAttribute("data-kind");
      b.setAttribute("aria-pressed", String(k === state.k));
      var small = b.querySelector("small") || b.appendChild(el("small"));
      small.textContent = number.format(kinds.filter(function (r) { return !k || r.k === k; }).length);
    });
    $("[data-theme-select]").value = state.h; $("[data-place-select]").value = state.p; $("[data-year-select]").value = state.y;
    [$("#reg-q"), $("[data-q2]")].forEach(function (i) { if (i.value !== state.q && document.activeElement !== i) i.value = state.q; });
    if (focusFrom !== undefined && list.children[focusFrom]) {
      var target = list.children[focusFrom].querySelector("a");
      if (target) target.focus({ preventScroll: true });
    }
  }
  /* Фильтры живут в адресе. Нажатие добавляет шаг в историю («назад» его отменяет), набор текста нет. */
  function remember(typing) {
    try {
      var url = new URL(location.href);
      KEYS.forEach(function (key) { if (state[key]) url.searchParams.set(key, state[key]); else url.searchParams.delete(key); });
      if (url.href !== location.href) history[typing ? "replaceState" : "pushState"](null, "", url);
    } catch (e) { /* адрес не обновился: не страшно */ }
  }
  function recall() {
    var query = new URLSearchParams(location.search), known = { k: kinds, h: labels, p: places, y: years };
    KEYS.forEach(function (key) {
      var value = query.get(key) || "";
      state[key] = known[key] && !known[key][value] ? "" : value;
    });
  }
  function set(change, jump, typing) {
    Object.keys(change).forEach(function (key) { state[key] = change[key]; });
    state.shown = PAGE;
    remember(typing);
    draw();
    if (jump) {
      document.getElementById("liste").scrollIntoView();
      var title = document.getElementById("list-title");  // клавиатура и чтение с экрана продолжают со списка
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }

  /* --- Поле точек --- */
  var tip = el("div", "dot-tip");
  tip.hidden = true;
  function field() {
    var rows = all("[data-theme]"), most = 0, groups = {};
    items.forEach(function (r) { if (r.k !== "labo") r.h.forEach(function (h) { (groups[h] = groups[h] || []).push(r); }); });
    Object.keys(groups).forEach(function (h) { most = Math.max(most, groups[h].length); });
    if (!rows.length || !most) return;
    var order = { these: 0, projet: 1, centre: 2, enquete: 3 };
    var width = rows[0].querySelector(".dots-field").clientWidth || rows[0].clientWidth;
    var few = most < 60, pitch = few ? 14 : width < 480 ? 7 : 9.5, radius = few ? 4.5 : width < 480 ? 2.3 : 3.2;
    var lines = Math.max(1, Math.ceil(most * pitch / width));
    rows.forEach(function (li) {
      var h = li.getAttribute("data-theme"), list = (groups[h] || []).slice(), box = li.querySelector(".dots-field");
      list.sort(function (a, b) { return order[a.k] - order[b.k]; });
      li.querySelector("b").textContent = number.format(list.length);
      box.textContent = "";
      var svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("width", Math.ceil(list.length / lines) * pitch);
      svg.setAttribute("height", lines * pitch);
      list.forEach(function (r, i) {
        var c = document.createElementNS(SVG, "circle");
        c.setAttribute("cx", (Math.floor(i / lines) + .5) * pitch);
        c.setAttribute("cy", (i % lines + .5) * pitch);
        c.setAttribute("r", radius);
        c.setAttribute("class", "dot dot-" + r.k);
        c._r = r;
        svg.appendChild(c);
      });
      box.appendChild(svg);
    });
  }
  /* Пальцем в точку размером 5 px не попасть: берём ближайшую в той же строке. */
  function nearest(event) {
    var svg = event.target.closest && event.target.closest("svg"), best = null, min = 24 * 24;
    if (svg) Array.prototype.forEach.call(svg.children, function (c) {
      var b = c.getBoundingClientRect(), x = b.left + b.width / 2 - event.clientX, y = b.top + b.height / 2 - event.clientY;
      if (x * x + y * y < min) { min = x * x + y * y; best = c; }
    });
    return best;
  }
  function tipOn(event) {
    var c = event.pointerType === "touch" ? nearest(event) : event.target, r = c && c._r;
    if (!r) { tipOff(); return; }
    all("circle.on").forEach(function (n) { n.classList.remove("on"); });
    c.classList.add("on");
    tip.textContent = r.t;
    tip.appendChild(el("small", "", [T.kind[r.k], r.o].filter(Boolean).join(" · ")));
    tip.hidden = false;
    var box = c.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(12, Math.min(innerWidth - w - 12, box.left + box.width / 2 - w / 2)) + "px";
    tip.style.top = (box.top - h - 10 > 70 ? box.top - h - 10 : box.bottom + 10) + "px";
  }
  function tipOff() { tip.hidden = true; all("circle.on").forEach(function (n) { n.classList.remove("on"); }); }

  function options(select, values, name) {
    values.forEach(function (v) { var o = el("option", "", name(v)); o.value = v; select.appendChild(o); });
  }

  function start(data) {
    all("[data-theme]").forEach(function (li) { labels[li.getAttribute("data-theme")] = li.querySelector("a").textContent; });
    var today = new Date().toISOString().slice(0, 10);
    items = data.items.filter(function (r) { return !r.e || r.e >= today; });
    items.forEach(function (r) {
      r._ = fold([r.t, r.o, r.l, r.a, place(r), r.f, r.i].join(" "));
      kinds[r.k] = (kinds[r.k] || 0) + 1;
      if (r.p) places[r.p] = (places[r.p] || 0) + 1;
      if (r.d) years[r.d.slice(0, 4)] = 1;
    });
    all("[data-count]").forEach(function (b) { b.textContent = number.format(kinds[b.getAttribute("data-count")] || 0); });
    var time = $("[data-updated]");
    time.textContent = day(data.updated); time.setAttribute("datetime", data.updated);
    all("[data-src-date]").forEach(function (t) {
      var s = data.sources[t.getAttribute("data-src-date")];
      if (s && s.updated) { t.textContent = day(s.updated); t.setAttribute("datetime", s.updated); }
    });
    all("[data-src-count]").forEach(function (b) {
      var s = data.sources[b.getAttribute("data-src-count")];
      if (s) b.textContent = number.format(s.count);
    });
    options($("[data-place-select]"), Object.keys(places).sort(function (a, b) { return place({ p: a }).localeCompare(place({ p: b }), lang); }),
      function (v) { return place({ p: v }) + " (" + number.format(places[v]) + ")"; });
    options($("[data-year-select]"), Object.keys(years).sort().reverse(), function (v) { return v; });
    ["[data-search]", "[data-try]", "[data-filters]", "[data-status]", "[data-legend]"].forEach(function (s) { $(s).hidden = false; });

    recall();
    window.addEventListener("popstate", function () { recall(); $("#reg-q").value = $("[data-q2]").value = state.q; draw(); });

    var timer;
    [$("#reg-q"), $("[data-q2]")].forEach(function (input) {
      input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { set({ q: input.value.trim() }, false, true); }, 150); });
    });
    $("[data-search]").addEventListener("submit", function (event) { event.preventDefault(); clearTimeout(timer); set({ q: $("#reg-q").value.trim(), k: "", h: "", p: "", y: "" }, true); });
    all("[data-word]").forEach(function (b) { b.addEventListener("click", function () { set({ q: b.getAttribute("data-word"), k: "", h: "", p: "", y: "" }, true); }); });
    all("[data-kind]").forEach(function (b) { b.addEventListener("click", function () { set({ k: b.getAttribute("data-kind") }); }); });
    all("[data-kind-link]").forEach(function (a) { a.addEventListener("click", function (event) { event.preventDefault(); set({ k: a.getAttribute("data-kind-link"), q: "", h: "", p: "", y: "" }, true); }); });
    all("[data-theme-link]").forEach(function (a) { a.addEventListener("click", function (event) { event.preventDefault(); set({ h: a.getAttribute("data-theme-link"), q: "", k: "", p: "", y: "" }, true); }); });
    [["[data-theme-select]", "h"], ["[data-place-select]", "p"], ["[data-year-select]", "y"]].forEach(function (pair) {
      $(pair[0]).addEventListener("change", function (event) { var c = {}; c[pair[1]] = event.target.value; set(c); });
    });
    $("[data-reset]").addEventListener("click", function () { $("#reg-q").value = $("[data-q2]").value = ""; set({ q: "", k: "", h: "", p: "", y: "" }); $("[data-q2]").focus({ preventScroll: true }); });
    $("[data-more] button").addEventListener("click", function () { var from = state.shown; state.shown += PAGE; draw(from); });

    document.body.appendChild(tip);
    var dots = $("[data-dots]");
    dots.addEventListener("pointerover", tipOn);
    dots.addEventListener("pointerleave", function (event) { if (event.pointerType !== "touch") tipOff(); });
    document.addEventListener("pointerdown", function (event) { if (!dots.contains(event.target)) tipOff(); });
    window.addEventListener("scroll", tipOff, { passive: true });
    dots.addEventListener("click", function (event) {
      var r = event.target._r;
      if (r && link(r) && matchMedia("(hover: hover)").matches) window.open(link(r), "_blank", "noopener");
    });
    field();
    var last = dots.clientWidth, wait;
    window.addEventListener("resize", function () { clearTimeout(wait); wait = setTimeout(function () { if (dots.clientWidth !== last) { last = dots.clientWidth; field(); } }, 150); });
    draw();
  }

  fetch(root.getAttribute("data-registry"), { cache: "no-cache" })
    .then(function (response) { if (!response.ok) throw new Error(response.status); return response.json(); })
    .then(start)
    .catch(function () { $("[data-error]").hidden = false; });
})();
