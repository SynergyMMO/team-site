/* Review gallery: renders every cosmetic of a slot in all six views (lazy). */
(async function () {
  const PINK = [255, 20, 147];
  const cat = await loadCatalog();
  const items = cat.items;
  const byKey = Object.fromEntries(items.map(i => [i.key, i]));
  const VIEWS = cat.views, VIEW_LABEL = { battle: "Battle", back: "Back", front: "Front", side: "Side", female: "Female", male: "Male" };

  const sheets = {};
  function loadSheet(src, cells) {
    if (sheets[src]) return sheets[src];
    return sheets[src] = new Promise((res, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Failed to load cosmetic sheet: ${src}`));
      img.onload = () => res(cells.map((sz, i) => {
        const [w, h] = sz, c = document.createElement("canvas"); c.width = w; c.height = h;
        const g = c.getContext("2d"); g.drawImage(img, (i % 16) * 80, Math.floor(i / 16) * 80, w, h, 0, 0, w, h);
        const id = g.getImageData(0, 0, w, h), d = id.data; let mask = null;
        for (let p = 0; p < d.length; p += 4)
          if (d[p] === PINK[0] && d[p + 1] === PINK[1] && d[p + 2] === PINK[2] && d[p + 3]) { (mask ||= new Uint8Array(w * h).fill(1))[p / 4] = 0; d[p + 3] = 0; }
        g.putImageData(id, 0, 0);
        return { canvas: c, w, h, mask };
      }));
      img.src = src;
    });
  }
  function masked(canvas, mask, dx = 0, dy = 0) {
    const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
    const g = c.getContext("2d"); g.drawImage(canvas, 0, 0);
    const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < mask.length; i++) if (!mask[i]) {
      const x = i % c.width + dx, y = Math.floor(i / c.width) + dy;
      if (x >= 0 && x < c.width && y >= 0 && y < c.height) d[(y * c.width + x) * 4 + 3] = 0;
    }
    g.putImageData(id, 0, 0); return c;
  }

  const baseCells = await loadSheet(cat.bases.sheet, cat.bases.cells);
  // default outfit drawn under every reviewed item: Default Hair, T-Shirt, Boots, Pants
  const OUTFIT = ["2_5", "6_3", "8_0", "9_0"].map(k => byKey[k]).filter(Boolean);
  const outfitCells = {};
  for (const o of OUTFIT) outfitCells[o.key] = await loadCosmeticSheet(o, loadSheet);

  function renderItem(it, el, cells, step) {
    const z = 2, withOutfit = hairChk.checked;
    for (const view of VIEWS) {
      const base = baseCells[cat.bases.skins[1][view][0].c];
      const cv = el.querySelector(`canvas[data-view=${view}]`);
      cv.width = base.w * z; cv.height = base.h * z;
      const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
      const layers = [];
      if (withOutfit) for (const o of OUTFIT) {
        if (o.slot === it.slot) continue;                      // reviewed item replaces the default garment of its slot
        for (const fr of o.styles[0][0][view] || []) layers.push({ depth: fr.b ? -1 : (cat.slot_order[o.slot] ?? 5), slot: o.slot, canvas: outfitCells[o.key][fr.c].canvas });
      }
      for (const fr of it.styles[0][step]?.[view] || []) {
        const cell = cells[fr.c];
        layers.push({ depth: fr.b ? -1 : (cat.slot_order[it.slot] ?? 5), slot: it.slot, canvas: cell.canvas, mask: cell.mask, x: fr.x, y: fr.y });
      }
      for (const hat of layers) if (hat.slot === 1 && hat.mask) for (const l of layers) if (l.slot === 2) l.canvas = masked(l.canvas, hat.mask, hat.x, hat.y);
      layers.sort((a, b) => a.depth - b.depth);
      let body = false;
      for (const l of layers) { if (l.depth >= 0 && !body) { g.drawImage(base.canvas, 0, 0, cv.width, cv.height); body = true; } g.drawImage(l.canvas, (l.x || 0) * z, (l.y || 0) * z, cv.width, cv.height); }
      if (!body) g.drawImage(base.canvas, 0, 0, cv.width, cv.height);
    }
  }

  const slotSel = document.getElementById("slot"), filterSel = document.getElementById("filter"),
        hairChk = document.getElementById("hair"), grid = document.getElementById("grid");
  for (const [s, label] of Object.entries(cat.slots)) if (items.some(i => i.slot == s)) slotSel.add(new Option(label, s));
  slotSel.value = "1";

  const visible = new Map();
  function animStep(it, now) {
    return it.anim ? it.anim.seq[Math.floor(now / it.anim.ms) % it.anim.seq.length] : 0;
  }
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting || !e.target.isConnected) { visible.delete(e.target); continue; }
      const it = byKey[e.target.dataset.key];
      const state = { it, cells: null, step: null };
      visible.set(e.target, state);
      loadCosmeticSheet(it, loadSheet).then(cells => {
        if (visible.get(e.target) !== state) return;
        state.cells = cells;
        state.step = animStep(it, performance.now());
        renderItem(it, e.target, cells, state.step);
      });
    }
  }, { rootMargin: "400px" });

  function tick(now) {
    for (const [el, state] of visible) {
      if (!state.cells || !state.it.anim) continue;
      const step = animStep(state.it, now);
      if (step === state.step) continue;
      state.step = step;
      renderItem(state.it, el, state.cells, step);
    }
    requestAnimationFrame(tick);
  }

  function build() {
    observer.disconnect();
    visible.clear();
    grid.innerHTML = "";
    let list = items.filter(i => i.slot == slotSel.value).sort((a, b) => a.name.localeCompare(b.name));
    const f = filterSel.value;
    if (f === "anim") list = list.filter(i => i.anim);
    document.getElementById("count").textContent = `${list.length} items`;
    for (const it of list) {
      const el = document.createElement("div"); el.className = "item"; el.dataset.key = it.key;
      const src = Object.values(it.source || {});
      const nO = src.filter(s => s === "oracle").length, nR = src.filter(s => s === "rule").length, nH = src.length - nO - nR;
      const calTag = ` · <b style="color:${nH ? '#ffb366' : '#7fe3a0'}">oracle ${nO} · rule ${nR} · guessed ${nH}</b>`;
      el.innerHTML = `<h3>${it.name} <small>#${it.game_ids.join(",") || "base"} · L${it.layers}${it.anim ? " · anim" : ""}${calTag}</small></h3>
        <div class="views">${VIEWS.map(v => `<div><canvas data-view="${v}"></canvas>${VIEW_LABEL[v]}</div>`).join("")}</div>`;
      grid.appendChild(el); observer.observe(el);
    }
  }
  slotSel.onchange = filterSel.onchange = hairChk.onchange = build;
  build();
  requestAnimationFrame(tick);
})();
