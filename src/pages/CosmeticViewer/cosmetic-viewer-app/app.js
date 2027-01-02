/* Cosmetic Viewer - composites PokeMMO cosmetic layers on canvas from catalog.json + sheets/ */
(async function () {
  const PINK = [255, 20, 147];
  const HAIR = 2, HAT = 1;
  const VIEW_LABEL = { battle: "Battle", back: "Back", front: "Front", side: "Side", female: "Female", male: "Male" };
  const SLOT_UI_ORDER = [5, 11, 3, 4, 7, 2, 1, 9, 8, 6];
  // Sideswept hair, T-Shirt, Boots, Pants - the character is never shown undressed
  const DEFAULTS = { 2: "2_5", 6: "6_3", 8: "8_0", 9: "9_0" };   // Sideswept = Fiereu baseline
  const ALWAYS_FILLED = [2, 3, 6, 8, 9];

  // In-game dye palette (8 x 6). Values sampled from the dye window; see web/dyes.json.
  const DYES = await (await fetch("dyes.json?v=" + Date.now())).json();

  const cat = await loadCatalog();
  const items = cat.items;
  const byKey = Object.fromEntries(items.map(i => [i.key, i]));
  const bySlot = {};
  for (const it of items) (bySlot[it.slot] ||= []).push(it);
  for (const k in bySlot) bySlot[k].sort((a, b) => a.name.localeCompare(b.name));

  // ---- sheet loading: split pink hair-mask out of each cell ----------------------------------
  const sheets = {};
  function loadSheet(src, cells) {
    if (sheets[src]) return sheets[src];
    return sheets[src] = new Promise((res, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Failed to load cosmetic sheet: ${src}`));
      img.onload = () => {
        const out = cells.map((sz, i) => {
          const [w, h] = sz, sx = (i % 16) * 80, sy = Math.floor(i / 16) * 80;
          const c = document.createElement("canvas"); c.width = w; c.height = h;
          const g = c.getContext("2d"); g.drawImage(img, sx, sy, w, h, 0, 0, w, h);
          const id = g.getImageData(0, 0, w, h), d = id.data;
          let mask = null;
          for (let p = 0; p < d.length; p += 4) {
            if (d[p] === PINK[0] && d[p + 1] === PINK[1] && d[p + 2] === PINK[2] && d[p + 3] > 0) {
              if (!mask) mask = new Uint8Array(w * h).fill(1);
              mask[p / 4] = 0; d[p + 3] = 0;
            }
          }
          g.putImageData(id, 0, 0);
          return { canvas: c, w, h, mask };
        });
        res(out);
      };
      img.src = src;
    });
  }

  function tinted(cell, hex) {
    const c = document.createElement("canvas"); c.width = cell.w; c.height = cell.h;
    const g = c.getContext("2d");
    g.drawImage(cell.canvas, 0, 0);
    g.globalCompositeOperation = "multiply"; g.fillStyle = hex; g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "destination-in"; g.drawImage(cell.canvas, 0, 0);
    return c;
  }

  // dx/dy: how far fixes.json moved the hat, so its hair mask moves with it
  function masked(canvas, mask, dx = 0, dy = 0) {
    const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
    const g = c.getContext("2d"); g.drawImage(canvas, 0, 0);
    const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < mask.length; i++) if (!mask[i]) {
      const x = i % c.width + dx, y = Math.floor(i / c.width) + dy;
      if (x >= 0 && x < c.width && y >= 0 && y < c.height) d[(y * c.width + x) * 4 + 3] = 0;
    }
    g.putImageData(id, 0, 0);
    return c;
  }

  // ---- state ----------------------------------------------------------------------------------
  const state = { skin: 1, equip: {}, zoom: 3, animate: true, handInBattle: false };   // equip[slot] = {key, style, dye}
  const baseCells = await loadSheet(cat.bases.sheet, cat.bases.cells);

  // ---- UI -------------------------------------------------------------------------------------
  const viewsEl = document.getElementById("views");
  const canvases = {};
  for (const v of cat.views) {
    const d = document.createElement("div"); d.className = "view";
    d.innerHTML = `<label>${VIEW_LABEL[v]}</label><div class="box"><canvas></canvas></div>`;
    viewsEl.appendChild(d); canvases[v] = d.querySelector("canvas");
  }
  const skinSel = document.getElementById("skin");
  cat.bases.skins.forEach((_, i) => skinSel.add(new Option(`Tone ${i + 1}`, i)));
  skinSel.value = state.skin;
  skinSel.onchange = () => { state.skin = +skinSel.value; draw(); };

  document.getElementById("animate").onchange = e => { state.animate = e.target.checked; };
  document.getElementById("handInBattle").onchange = e => { state.handInBattle = e.target.checked; draw(); };
  document.getElementById("count").textContent = `${items.filter(i => i.game_ids.length).length} cosmetics`;

  const slotsEl = document.getElementById("slots");
  const cards = {};
  for (const slot of SLOT_UI_ORDER) {
    if (!bySlot[slot]) continue;
    const card = document.createElement("div"); card.className = "card";
    card.innerHTML = `<h3>${cat.slots[slot]}</h3>
      <div class="pick"><select class="item"></select>
        <div class="dye" hidden><button class="cur" title="Dye"></button><div class="pop"><div class="swatches"></div></div></div></div>
      <div class="row"><span class="info"></span></div>`;
    slotsEl.appendChild(card);
    const sel = card.querySelector("select.item");
    sel.onchange = () => { setItem(slot, sel.value || null); };
    const dyeBox = card.querySelector(".dye"), sw = card.querySelector(".swatches"), cur = card.querySelector(".cur");
    cur.onclick = (e) => { e.stopPropagation(); document.querySelectorAll(".dye.open").forEach(d => d !== dyeBox && d.classList.remove("open")); dyeBox.classList.toggle("open"); };
    const setDye = (hex) => {
      state.equip[slot].dye = hex;
      cur.style.background = hex || "";
      sw.querySelectorAll("button").forEach(b => b.classList.toggle("sel", (b.dataset.hex || null) === hex));
      dyeBox.classList.remove("open");
      draw();
    };
    const none = document.createElement("button"); none.className = "none sel"; none.title = "no dye"; none.onclick = () => setDye(null); sw.appendChild(none);
    DYES.forEach(d => { const b = document.createElement("button"); b.style.background = d.hex; b.dataset.hex = d.hex; b.title = d.name; b.onclick = () => setDye(d.hex); sw.appendChild(b); });
    cards[slot] = { card, sel, dyeBox, setDye, info: card.querySelector(".info") };
    fillOptions(slot, "");
  }

  function fillOptions(slot, filter) {
    const { sel } = cards[slot];
    const cur = state.equip[slot]?.key || "";
    sel.innerHTML = "";
    sel.add(new Option(`No ${cat.slots[slot].toLowerCase()} cosmetic`, ""));
    for (const it of bySlot[slot]) {
      if (!matchesSearch(it, filter)) continue;
      const tag = (it.new ? " — New" : "") + (it.unreleased ? " (unreleased)" : it.npc_only ? " (NPC only)" : it.game_ids.length ? "" : " (base)");
      sel.add(new Option(it.name + tag, it.key));
    }
    sel.value = cur;
  }

  function matchesSearch(it, filter) {
    return !filter || it.name.toLowerCase().includes(filter) || it.game_ids.some(g => String(g) === filter);
  }

  const search = document.getElementById("search");
  const searchForm = document.getElementById("searchForm");
  const applySearch = document.getElementById("applySearch");
  const searchStatus = document.getElementById("searchStatus");
  const suggestions = document.getElementById("searchSuggestions");
  let matches = [];
  let activeSuggestion = -1;
  let firstMatch = null;

  function closeSuggestions() {
    suggestions.hidden = true;
    search.setAttribute("aria-expanded", "false");
    search.removeAttribute("aria-activedescendant");
    if (activeSuggestion >= 0) suggestions.children[activeSuggestion].setAttribute("aria-selected", "false");
    activeSuggestion = -1;
  }

  function showSuggestions() {
    if (!matches.length) return;
    const wasHidden = suggestions.hidden;
    suggestions.hidden = false;
    if (wasHidden) suggestions.scrollTop = 0;
    search.setAttribute("aria-expanded", "true");
  }

  function updateSearch(showList = true) {
    const filter = search.value.trim().toLowerCase();
    for (const s in cards) fillOptions(s, filter);
    matches = filter
      ? SLOT_UI_ORDER.flatMap(slot => (bySlot[slot] || []).filter(it => matchesSearch(it, filter)))
      : [];
    firstMatch = matches[0] || null;
    applySearch.disabled = !firstMatch;
    searchStatus.textContent = firstMatch
      ? `First match: ${firstMatch.name} (${cat.slots[firstMatch.slot]})`
      : filter ? "No cosmetics found." : "";
    closeSuggestions();
    suggestions.replaceChildren();
    const fragment = document.createDocumentFragment();
    matches.forEach((it, index) => {
      const option = document.createElement("li");
      option.id = `search-option-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      const name = document.createElement("span");
      name.textContent = it.name;
      const meta = document.createElement("span");
      meta.className = "suggestion-meta";
      meta.textContent = cat.slots[it.slot] + (it.game_ids.length ? ` · ${it.game_ids.join(", ")}` : " · base");
      option.append(name, meta);
      option.onpointerdown = e => { if (e.pointerType === "mouse") e.preventDefault(); };
      option.onclick = () => selectSuggestion(it);
      fragment.appendChild(option);
    });
    suggestions.appendChild(fragment);
    if (showList) showSuggestions();
  }

  function selectSuggestion(it) {
    search.value = it.name;
    updateSearch(false);
    firstMatch = it;
    searchStatus.textContent = `Selected ${it.name} (${cat.slots[it.slot]}). Press Apply or Enter.`;
  }

  search.oninput = () => updateSearch();
  search.onfocus = showSuggestions;
  search.onclick = showSuggestions;
  search.onkeydown = e => {
    if (e.key === "Escape") {
      closeSuggestions();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && matches.length) {
      e.preventDefault();
      if (suggestions.hidden) showSuggestions();
      activeSuggestion = e.key === "ArrowDown"
        ? Math.min(activeSuggestion + 1, matches.length - 1)
        : activeSuggestion < 0 ? matches.length - 1 : Math.max(activeSuggestion - 1, 0);
      for (const option of suggestions.children) option.setAttribute("aria-selected", "false");
      const active = suggestions.children[activeSuggestion];
      active.setAttribute("aria-selected", "true");
      search.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    }
  };
  searchForm.onfocusout = e => {
    if (e.relatedTarget && !searchForm.contains(e.relatedTarget)) closeSuggestions();
  };
  searchForm.onsubmit = e => {
    e.preventDefault();
    if (!suggestions.hidden && activeSuggestion >= 0) selectSuggestion(matches[activeSuggestion]);
    if (!firstMatch) return;
    setItem(firstMatch.slot, firstMatch.key);
    searchStatus.textContent = `Applied ${firstMatch.name} (${cat.slots[firstMatch.slot]}).`;
    closeSuggestions();
  };

  function setItem(slot, key) {
    const c = cards[slot];
    if (!key && DEFAULTS[slot] && byKey[DEFAULTS[slot]]) key = DEFAULTS[slot];   // fall back to the default garment
    if (!key) { delete state.equip[slot]; c.dyeBox.hidden = true; c.info.textContent = ""; }
    else {
      const it = byKey[key];
      state.equip[slot] = { key, style: 0, dye: null };
      c.dyeBox.hidden = !it.colorable;
      c.dyeBox.querySelector(".cur").style.background = "";
      c.dyeBox.querySelectorAll(".swatches button").forEach(b => b.classList.toggle("sel", !b.dataset.hex));
      c.info.textContent = `Item ID ${it.game_ids.join(", ") || "-"} · addon ${it.slot}/${it.addon_id}` +
        (it.anim ? ` · animated ${it.anim.seq.length} steps @ ${it.anim.ms}ms` : "") +
        (it.colorable ? " · dyeable" : "");
    }
    c.sel.value = key || "";
    document.getElementById("equipped").textContent =
      `${Object.values(state.equip).filter(e => byKey[e.key].game_ids.length).length} items equipped`;
    draw();
  }

  document.getElementById("randomize").onclick = () => {
    for (const slot of SLOT_UI_ORDER) {
      const pool = (bySlot[slot] || []).filter(i => (i.game_ids.length || [2, 3].includes(slot)) && !i.npc_only && !i.unreleased);
      if (!pool.length) continue;
      if (!ALWAYS_FILLED.includes(slot) && Math.random() < 0.25) { setItem(slot, null); continue; }
      const it = pool[Math.floor(Math.random() * pool.length)];
      setItem(slot, it.key);
      if (it.colorable && Math.random() < 0.6) cards[slot].setDye(DYES[Math.floor(Math.random() * DYES.length)].hex);
    }
    draw();
  };
  // New items dropdown: pick one to equip it
  const newSel = document.getElementById("newItems");
  const newItems = items.filter(i => i.new).sort((a, b) => a.name.localeCompare(b.name));
  newSel.options[0].text = `New items (${cat.new_event || "latest"}) — ${newItems.length}`;
  for (const it of newItems) newSel.add(new Option(`${it.name} · ${cat.slots[it.slot]}`, it.key));
  newSel.onchange = () => { if (newSel.value) { const it = byKey[newSel.value]; setItem(it.slot, it.key); newSel.value = ""; } };
  document.getElementById("reset").onclick = () => { for (const s in cards) setItem(s, DEFAULTS[s] || null); };
  document.addEventListener("click", e => {
    document.querySelectorAll(".dye.open").forEach(d => d.classList.remove("open"));
    if (!searchForm.contains(e.target)) closeSuggestions();
  });
  document.querySelectorAll(".dye .pop").forEach(p => p.onclick = e => e.stopPropagation());

  // ---- rendering ------------------------------------------------------------------------------
  function animStep(it, now) {
    if (!it.anim) return 0;
    return it.anim.seq[Math.floor(now / it.anim.ms) % it.anim.seq.length];
  }

  async function draw(now = performance.now()) {
    const equips = Object.entries(state.equip).map(([slot, e]) => ({ slot: +slot, it: byKey[e.key], e }));
    const loaded = {};
    await Promise.all(equips.map(async q => { loaded[q.it.key] = await loadCosmeticSheet(q.it, loadSheet); }));
    for (const view of cat.views) {
      const layers = [];                                           // {depth, slot, canvas, mask}
      for (const { slot, it, e } of equips) {
        if (view === "battle" && slot === 7 && !state.handInBattle) continue;   // held items aren't shown in battle
        const cells = loaded[it.key];
        const step = animStep(it, now);
        const frames = it.styles[e.style][step]?.[view] || [];
        for (const fr of frames) {
          const cell = cells[fr.c];
          let cv = e.dye && it.colorable ? tinted(cell, e.dye) : cell.canvas;
          layers.push({ depth: fr.b ? -1 : cat.slot_order[slot] ?? 5, slot, canvas: cv, mask: cell.mask, x: fr.x, y: fr.y });
        }
      }
      // hat hair-mask clips hair layers
      for (const hat of layers) if (hat.slot === HAT && hat.mask)
        for (const l of layers) if (l.slot === HAIR) l.canvas = masked(l.canvas, hat.mask, hat.x, hat.y);
      layers.sort((a, b) => a.depth - b.depth);
      const base = baseCells[cat.bases.skins[state.skin][view][0].c];
      const z = state.zoom, cv = canvases[view];
      cv.width = base.w * z; cv.height = base.h * z;
      const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, cv.width, cv.height);
      let bodyDrawn = false;
      for (const l of layers) {
        if (l.depth >= 0 && !bodyDrawn) { g.drawImage(base.canvas, 0, 0, cv.width, cv.height); bodyDrawn = true; }
        g.drawImage(l.canvas, (l.x || 0) * z, (l.y || 0) * z, cv.width, cv.height);
      }
      if (!bodyDrawn) g.drawImage(base.canvas, 0, 0, cv.width, cv.height);
      // equipped items that have no sprite for this view in the game data
      const missing = equips.filter(({ slot, it, e }) => (view === "male" || view === "female") && it.npc_only
        && (it.styles[e.style][animStep(it, now)]?.[view] || []).length === 0).map(q => q.it.name);
      if (missing.length) {
        g.font = "11px system-ui"; g.fillStyle = "rgba(255,180,100,0.95)"; g.textAlign = "center";
        g.fillText("NPC-only outfit, no summary sprite:", cv.width / 2, 12);
        missing.forEach((n, i) => g.fillText(n, cv.width / 2, 24 + i * 12));
      }
    }
  }

  let lastStep = "";
  function tick(now) {
    if (state.animate) {
      const sig = Object.values(state.equip).map(e => animStep(byKey[e.key], now)).join(",");
      if (sig !== lastStep) { lastStep = sig; draw(now); }
    }
    requestAnimationFrame(tick);
  }

  // defaults: hair, shirt, pants, boots + first eyes
  for (const s in DEFAULTS) setItem(+s, DEFAULTS[s]);
  if (bySlot[3]?.length) setItem(3, bySlot[3][0].key);
  requestAnimationFrame(tick);
})();
