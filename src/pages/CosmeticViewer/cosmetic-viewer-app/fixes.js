/* Loads catalog.json and applies the hand-checked corrections in fixes.json.
 * fixes.json: item key -> optional name, style animation conversion, and per-view animation steps.
 * A layer is a sheet cell number, or {"c": cell, "x": dx, "y": dy} to move it by sprite pixels. */
window.loadCatalog = async function () {
  const load = async file => (await fetch(file + "?v=" + Date.now())).json();
  const [cat, fixes] = await Promise.all([load("catalog.json"), load("fixes.json")]);
  for (const item of cat.items) {
    const fix = fixes[item.key];
    if (!fix) continue;
    if (fix.name) item.name = fix.name;
    if (fix.extraSheet) item.extraSheet = fix.extraSheet;
    if (fix.stylesAsAnimation) {
      const { count, ms } = fix.stylesAsAnimation;
      const steps = item.styles.slice(0, count).map(style => style[0]);
      item.styles = [steps];
      item.anim = { seq: steps.map((_, n) => n), ms };
    }
    for (const view of cat.views) {
      const steps = fix[view];
      if (!steps) continue;
      steps.forEach((layers, n) => {
        item.styles[0][n][view] = layers.map(l => ({ b: false, ...(typeof l === "number" ? { c: l } : l) }));
      });
    }
  }
  return cat;
};

window.loadCosmeticSheet = async function (item, loadSheet) {
  const main = loadSheet(item.sheet, item.cells);
  if (!item.extraSheet) return main;
  const [cells, extra] = await Promise.all([main, loadSheet(item.extraSheet.sheet, item.extraSheet.cells)]);
  return cells.concat(extra);
};
