/* The interactive codebase map. Renders window.OVAT_MODULES (modules.js)
   into package cards, a detail panel, filters, search and a guided run: one
   `ovat run`, file by file. Builds DOM with textContent only: no innerHTML from data. */
(function () {
  "use strict";

  var MODS = window.OVAT_MODULES || [];
  var GROUPS = window.OVAT_GROUPS || [];
  var LAYERS = window.OVAT_LAYERS || [];
  var TRACE = window.OVAT_TRACE || [];
  var REPO = "https://github.com/Lagmator22/ovat/blob/main/ovat/";
  var reduce = document.documentElement.classList.contains("reduce-motion");

  var root = document.getElementById("navigator");
  if (!root || !MODS.length) return;
  var pkgsEl = document.getElementById("pkgs");
  var chipsEl = document.getElementById("layer-chips");
  var searchEl = document.getElementById("mod-search");
  var detail = document.getElementById("detail");
  var countEl = document.getElementById("mod-count");
  var traceBtn = document.getElementById("trace-btn");

  var maxLines = MODS.reduce(function (m, x) { return Math.max(m, x.l); }, 1);
  var byPath = {};
  MODS.forEach(function (m) { byPath[m.p] = m; });
  var buttons = {};
  var layerName = {};
  LAYERS.forEach(function (l) { layerName[l.id] = l.name; });
  var state = { layer: "all", q: "", selected: null };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function slug(p) { return "m-" + p.replace(/[^a-z0-9]+/gi, "-").replace(/-+$/, ""); }
  function fileName(p) { return p.split("/").pop(); }

  /* ---- render the package cards ---- */
  var totalLines = 0;
  GROUPS.forEach(function (g) {
    var mods = MODS.filter(function (m) { return m.g === g.id; });
    if (!mods.length) return;
    var card = el("section", "pkg");
    card.setAttribute("aria-label", g.name);
    var head = el("div", "pkg-head");
    head.appendChild(el("h3", null, g.name));
    head.appendChild(el("p", null, g.note));
    card.appendChild(head);
    var list = el("ul", "mods");
    mods.forEach(function (m) {
      totalLines += m.l;
      var li = el("li");
      var b = el("button", "mod");
      b.type = "button";
      b.id = slug(m.p);
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-controls", "detail");
      b.setAttribute("aria-label", m.p + ", " + m.l + " lines: " + m.t);
      b.appendChild(el("span", "mod-name", fileName(m.p)));
      b.appendChild(el("span", "mod-lines", m.l + " ln"));
      var bar = el("span", "mod-bar");
      bar.setAttribute("aria-hidden", "true");
      var fill = el("i");
      fill.style.setProperty("--w", Math.max(3, Math.round((m.l / maxLines) * 100)) + "%");
      bar.appendChild(fill);
      b.appendChild(bar);
      b.addEventListener("click", function () { pauseRun(); select(m.p, true); });
      li.appendChild(b);
      list.appendChild(li);
      buttons[m.p] = b;
    });
    card.appendChild(list);
    pkgsEl.appendChild(card);
  });

  /* ---- layer chips ---- */
  LAYERS.forEach(function (l) {
    var c = el("button", "chip-btn", l.name);
    c.type = "button";
    c.setAttribute("aria-pressed", l.id === "all" ? "true" : "false");
    c.addEventListener("click", function () {
      state.layer = l.id;
      Array.prototype.forEach.call(chipsEl.children, function (x) { x.setAttribute("aria-pressed", "false"); });
      c.setAttribute("aria-pressed", "true");
      applyFilter();
    });
    chipsEl.appendChild(c);
  });

  searchEl.addEventListener("input", function () { state.q = searchEl.value.trim().toLowerCase(); applyFilter(); });

  function matches(m) {
    if (state.layer !== "all" && m.layer !== state.layer) return false;
    if (!state.q) return true;
    var hay = (m.p + " " + m.t + " " + m.what + " " + (m.why || "")).toLowerCase();
    return hay.indexOf(state.q) !== -1;
  }
  function applyFilter() {
    var n = 0;
    MODS.forEach(function (m) {
      var ok = matches(m);
      if (ok) n += 1;
      buttons[m.p].classList.toggle("is-dim", !ok);
    });
    countEl.textContent = n === MODS.length
      ? MODS.length + " modules, " + totalLines.toLocaleString("en-US") + " lines"
      : n + " of " + MODS.length + " modules match";
  }

  /* ---- detail panel ---- */
  function select(p, scroll, keepUrl) {
    var m = byPath[p];
    if (!m) return;
    state.selected = p;
    Object.keys(buttons).forEach(function (k) { buttons[k].setAttribute("aria-pressed", k === p ? "true" : "false"); });
    while (detail.firstChild) detail.removeChild(detail.firstChild);

    var head = el("div", "detail-head");
    head.appendChild(el("span", "detail-path", "ovat/" + m.p));
    var h = el("h2", null, m.t);
    h.id = "detail-title";
    head.appendChild(h);
    var meta = el("div", "detail-meta");
    meta.appendChild(el("span", "tag layer", layerName[m.layer] || m.layer));
    meta.appendChild(el("span", "tag", m.l + " lines"));
    if (m.layer === "tui" || m.layer === "atui") meta.appendChild(el("span", "tag tui", "tui extra"));
    head.appendChild(meta);
    detail.appendChild(head);

    var body = el("div", "detail-body");
    body.appendChild(el("h3", null, "What it does"));
    body.appendChild(el("p", null, m.what));
    if (m.why) {
      var why = el("div", "callout why");
      why.setAttribute("data-tag", "why");
      why.appendChild(el("p", null, m.why));
      body.appendChild(why);
    }
    if (m.rel && m.rel.length) {
      body.appendChild(el("h3", null, "Works with"));
      var rel = el("div", "detail-related");
      m.rel.forEach(function (r) {
        if (!byPath[r]) return;
        var b = el("button", null, r);
        b.type = "button";
        b.addEventListener("click", function () { pauseRun(); select(r, true); buttons[r].focus(); });
        rel.appendChild(b);
      });
      body.appendChild(rel);
    }
    var link = el("a", "btn btn-ghost", "Open " + fileName(m.p) + " on GitHub");
    link.href = REPO + m.p;
    link.rel = "noopener";
    body.appendChild(link);
    detail.appendChild(body);
    detail.setAttribute("aria-labelledby", "detail-title");

    if (!keepUrl) {
      try { history.replaceState(null, "", "#" + slug(m.p)); } catch (e) { /* file:// or sandbox */ }
    }
    if (scroll && window.matchMedia("(max-width: 1000px)").matches) {
      detail.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
  }

  /* ---- guided run ----
     One ovat run in a stage of fixed height. The folders it uses are a stacked
     deck: the folder in use is at the front with all its files, and the rest
     queue behind it in the order the run needs them. A mark glides to the file
     in use, and a robot walks the rail above. The map and the detail panel are
     left alone. With reduced motion it opens paused. */
  var DWELL = 3800;
  var runEl = document.getElementById("run");
  var stage = document.getElementById("run-stage");
  var deckEl = document.getElementById("deck");
  var bot = stage.querySelector(".run-bot");
  var toggleBtn = document.getElementById("run-toggle");
  var openBtn = document.getElementById("run-open");
  var cards = [], stops = [], phases = {}, folders = {}, folderIds = [];
  var run = { open: false, playing: false, i: 0, timer: 0, walk: 0 };

  TRACE.forEach(function (step, i) {
    var file = fileName(step.p);
    var again = TRACE.slice(0, i).some(function (s) { return s.p === step.p; });

    var li = el("li");
    var b = el("button", "run-stop");
    b.type = "button";
    b.setAttribute("aria-label", "Stop " + (i + 1) + ", " + file);
    b.addEventListener("click", function () { pauseRun(); showStop(i); });
    li.appendChild(b);
    document.getElementById("run-stops").appendChild(li);
    stops.push(b);

    var card = el("li", "run-card");
    card.setAttribute("data-phase", step.ph);
    card.appendChild(el("span", "run-dir", "ovat/" + step.p.slice(0, -file.length) + (again ? " (again)" : "")));
    card.appendChild(el("b", "run-file", file));
    card.appendChild(el("p", "run-say", step.say));
    var flow = el("p", "run-out");
    flow.appendChild(el("span", null, "gets"));
    flow.appendChild(el("code", null, i ? TRACE[i - 1].out : "ovat run"));
    flow.appendChild(el("span", null, i === TRACE.length - 1 ? "prints" : "passes on"));
    flow.appendChild(el("code", "is-out", step.out));
    card.appendChild(flow);
    document.getElementById("run-cards").appendChild(card);
    cards.push(card);

    if (!phases[step.ph]) {
      phases[step.ph] = { node: el("span", null, step.ph), n: 0 };
      document.getElementById("run-phases").appendChild(phases[step.ph].node);
    }
    phases[step.ph].n += 1;
    phases[step.ph].node.style.gridColumn = "span " + phases[step.ph].n;
  });

  /* ---- the deck ---- */
  TRACE.forEach(function (step, i) {
    var g = byPath[step.p].g;
    if (!folders[g]) {
      var group = GROUPS.filter(function (x) { return x.id === g; })[0];
      var mods = MODS.filter(function (m) { return m.g === g; });
      var d = { node: el("div", "deck-card"), rows: {}, uses: [], anim: null };
      var head = el("div", "deck-head");
      head.appendChild(el("b", null, group.name));
      head.appendChild(el("span", null, mods.length + (mods.length === 1 ? " file" : " files")));
      d.node.appendChild(head);
      d.body = el("div", "deck-body");
      d.list = el("div", "deck-files");
      d.mark = el("i", "deck-mark");
      d.list.appendChild(d.mark);
      mods.forEach(function (m) {
        d.rows[m.p] = el("span", "deck-file", fileName(m.p));
        d.list.appendChild(d.rows[m.p]);
      });
      d.body.appendChild(d.list);
      d.node.appendChild(d.body);
      d.node.addEventListener("click", function () {
        if (d.node.classList.contains("is-front")) return;
        pauseRun();
        showStop(nextUse(d, run.i));
      });
      deckEl.appendChild(d.node);
      folders[g] = d;
      folderIds.push(g);
    }
    folders[g].uses.push(i);
    folders[g].rows[step.p].classList.add("is-used");
  });
  deckEl.style.setProperty("--n", String(folderIds.length - 1));

  /* The stop where a folder is needed next, or its last one if it is done. */
  function nextUse(d, i) {
    var later = d.uses.filter(function (u) { return u >= i; });
    return later.length ? later[0] : d.uses[d.uses.length - 1];
  }
  function deckOrder(i) {
    return folderIds.slice().sort(function (a, b) {
      var x = nextUse(folders[a], i), y = nextUse(folders[b], i);
      if ((x >= i) !== (y >= i)) return x >= i ? -1 : 1;
      return x >= i ? x - y : y - x;
    });
  }
  /* Put the mark on a file, and slide a long list so that the file shows. */
  function placeMark(d, p) {
    var row = d.rows[p];
    var room = d.body.clientHeight;
    var y = Math.max(0, Math.min(d.list.offsetHeight - room, row.offsetTop + row.offsetHeight / 2 - room / 2));
    d.mark.style.width = row.offsetWidth + "px";
    d.mark.style.height = row.offsetHeight + "px";
    d.mark.style.transform = "translate(" + row.offsetLeft + "px," + row.offsetTop + "px)";
    d.list.style.transform = "translateY(" + -y + "px)";
  }
  function still(d, fn) {
    d.node.classList.add("is-still");
    fn();
    void d.node.offsetWidth;
    d.node.classList.remove("is-still");
  }
  function depthCss(k) {
    return "translateY(calc((var(--n) - " + k + ") * var(--peek))) scale(" + (1 - k * 0.022) + ")";
  }
  function showFolder(i) {
    var step = TRACE[i];
    var front = byPath[step.p].g;
    deckOrder(i).forEach(function (g, k) {
      var d = folders[g];
      var wasFront = d.node.classList.contains("is-front");
      var z = String(20 - k);
      var now = null;
      if (d.anim && d.anim.playState === "running") {   /* interrupted: go on from here */
        var cs = window.getComputedStyle(d.node);
        now = { transform: cs.transform, opacity: cs.opacity };
      }
      if (d.anim) { d.anim.cancel(); d.anim = null; }
      if (g === front) {
        if (wasFront) placeMark(d, step.p);
        else still(d, function () { placeMark(d, step.p); });
      }
      d.node.classList.toggle("is-front", g === front);
      d.node.style.zIndex = z;
      d.node.style.transform = depthCss(k);
      if (reduce || !d.node.animate) return;
      if (wasFront && g !== front) {
        /* The front folder drops away, then slips in at the back of the deck. */
        d.anim = d.node.animate([
          { transform: now ? now.transform : depthCss(0), opacity: now ? now.opacity : 1, zIndex: 40, easing: "cubic-bezier(0.5, 0, 0.75, 0.4)" },
          { transform: depthCss(0) + " translateY(44px)", opacity: 0, zIndex: 40, offset: 0.42 },
          { transform: depthCss(k) + " translateY(14px)", opacity: 0, zIndex: z, offset: 0.44, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          { transform: depthCss(k), opacity: 1, zIndex: z }
        ], { duration: 1050 });
      } else if (now) {
        d.anim = d.node.animate([now, { transform: depthCss(k), opacity: 1 }], { duration: 600, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      }
    });
  }
  function showStop(i) {
    var step = TRACE[i];
    var moved = i !== run.i;
    run.i = i;
    stage.style.setProperty("--i", String(i));
    stage.setAttribute("data-phase", i === TRACE.length - 1 ? "done" : step.ph);
    cards.forEach(function (c, j) {
      c.classList.toggle("is-current", j === i);
      if (j === i) c.setAttribute("aria-current", "step"); else c.removeAttribute("aria-current");
      stops[j].classList.toggle("is-past", j < i);
      if (j === i) stops[j].setAttribute("aria-current", "step"); else stops[j].removeAttribute("aria-current");
    });
    Object.keys(phases).forEach(function (k) { phases[k].node.classList.toggle("is-on", k === step.ph); });
    document.getElementById("run-count").textContent = (i + 1) + " / " + TRACE.length;
    document.getElementById("run-prev").disabled = i === 0;
    document.getElementById("run-next").disabled = i === TRACE.length - 1;
    document.getElementById("run-say").textContent = "Stop " + (i + 1) + " of " + TRACE.length + ", " + fileName(step.p) + ": " + step.say;
    openBtn.querySelector("span").textContent = "about " + fileName(step.p);
    showFolder(i);
    if (moved && !reduce) {
      bot.classList.add("is-walking");
      window.clearTimeout(run.walk);
      run.walk = window.setTimeout(function () { bot.classList.remove("is-walking"); }, 900);
    }
    syncToggle();
  }
  function syncToggle() {
    var label = run.playing ? "Pause" : (run.i === TRACE.length - 1 ? "Replay" : "Play");
    toggleBtn.querySelector(".lbl").textContent = label;
    Array.prototype.forEach.call(toggleBtn.querySelectorAll("[data-icon]"), function (ic) {
      ic.toggleAttribute("hidden", ic.getAttribute("data-icon") !== (run.playing ? "pause" : "play"));
    });
  }
  function onScreen() {
    var r = stage.getBoundingClientRect();
    return !document.hidden && r.bottom > 80 && r.top < window.innerHeight;
  }
  function tick() {
    window.clearTimeout(run.timer);
    run.timer = window.setTimeout(function () {
      if (!run.playing) return;
      if (!onScreen()) { tick(); return; }   /* wait for the reader to come back */
      if (run.i + 1 === TRACE.length - 1) run.playing = false;
      showStop(run.i + 1);
      if (run.playing) tick();
    }, DWELL);
  }
  function playRun() {
    if (run.i === TRACE.length - 1) showStop(0);
    run.playing = true;
    syncToggle();
    tick();
  }
  function pauseRun() {
    window.clearTimeout(run.timer);
    run.playing = false;
    syncToggle();
  }
  /* The one scroll of the whole run: bring the stage fully into view. */
  function frameStage() {
    var bar = document.querySelector(".top");
    var header = (bar ? bar.offsetHeight : 0) + 8;
    var room = window.innerHeight - header;
    var top = runEl.getBoundingClientRect().top;
    var h = runEl.firstElementChild.offsetHeight + stage.firstElementChild.scrollHeight;
    if (top >= header && top + h <= window.innerHeight) return;
    window.scrollTo({
      top: window.scrollY + top - header - Math.max(0, (room - h) / 2),
      behavior: reduce ? "auto" : "smooth"
    });
  }
  function setRunOpen(open) {
    run.open = open;
    runEl.classList.toggle("is-open", open);
    stage.toggleAttribute("inert", !open);
    traceBtn.setAttribute("aria-expanded", open ? "true" : "false");
    traceBtn.textContent = open ? "Close the run" : "Follow one ovat run";
    if (!open) { pauseRun(); return; }
    showStop(0);
    frameStage();
    if (!reduce) playRun();
  }
  traceBtn.addEventListener("click", function () { setRunOpen(!run.open); });
  toggleBtn.addEventListener("click", function () { if (run.playing) pauseRun(); else playRun(); });
  function stepBy(d) {
    pauseRun();
    showStop(Math.max(0, Math.min(TRACE.length - 1, run.i + d)));
  }
  document.getElementById("run-prev").addEventListener("click", function () { stepBy(-1); });
  document.getElementById("run-next").addEventListener("click", function () { stepBy(1); });
  stage.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); stepBy(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); stepBy(1); }
  });
  openBtn.addEventListener("click", function () {
    var p = TRACE[run.i].p;
    pauseRun();
    clearFilters();
    select(p, true);
    if (!window.matchMedia("(max-width: 1000px)").matches) {
      buttons[p].focus({ preventScroll: true });
      buttons[p].scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }
  });
  function clearFilters() {
    state.layer = "all";
    state.q = "";
    searchEl.value = "";
    Array.prototype.forEach.call(chipsEl.children, function (x, i) { x.setAttribute("aria-pressed", i === 0 ? "true" : "false"); });
    applyFilter();
  }
  /* A resize must not animate the mark into its new place. */
  window.addEventListener("resize", function () {
    var step = TRACE[run.i];
    var d = folders[byPath[step.p].g];
    still(d, function () { placeMark(d, step.p); });
  });
  showStop(0);

  applyFilter();
  var fromHash = (location.hash || "").slice(1);
  var initial = MODS.filter(function (m) { return slug(m.p) === fromHash; })[0];
  select(initial ? initial.p : "agent/loop.py", false, true);
})();
